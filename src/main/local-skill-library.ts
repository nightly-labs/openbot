import { createHash, randomUUID } from "node:crypto";
import { lstat, mkdir, readdir, readFile, realpath, rename, rm, stat, writeFile } from "node:fs/promises";
import { isAbsolute, join, relative, resolve, sep } from "node:path";
import type { AgentSummary, MarketplaceSkillDetail } from "@openbot/contracts/ipc";
import { isDynamicRecord, isString } from "@openbot/contracts/runtime-values";
import { sourceText } from "@openbot/i18n/source";
import { createOpenBotLogger } from "@openbot/logging";
import { Effect, Result, Schema, Semaphore } from "effect";
import { zipSync } from "fflate";
import { parse as parseYaml } from "yaml";
import type { LocalSkillListing, UnreadableLocalSkill } from "../backend/agent/skill-tools";
import { isHeldTargetError } from "../backend/atomic-json-file";
import { causeHelpers } from "../backend/effect-boundary";
import { MANAGED_SKILL_SLUGS } from "./managed-skill-service";
import {
  archiveDirectory,
  inspectArchive,
  normalizedFiles,
  numberedSkillBundle,
  readSkillArchive,
  SKILL_FRONTMATTER,
  sameSkillFiles,
  skillZippable,
} from "./skill-package";

const logger = createOpenBotLogger("local-skill-library");

export interface ImportedLocalSkill {
  skill: MarketplaceSkillDetail;
  published: boolean;
  renamedFrom: string | null;
}

export class LocalSkillLibrary {
  readonly #writes = Semaphore.makeUnsafe(1);
  constructor(
    readonly root: string,
    private readonly agents: () => AgentSummary[],
  ) {}

  list(): Effect.Effect<MarketplaceSkillDetail[], LocalSkillFailure> {
    return this.listWithUnreadable().pipe(Effect.map(({ skills }) => skills));
  }

  listWithUnreadable(): Effect.Effect<LocalSkillListing, LocalSkillFailure> {
    return Effect.gen({ self: this }, function* (): Effect.fn.Return<LocalSkillListing, LocalSkillFailure> {
      yield* localIO(() => mkdir(this.root, { recursive: true, mode: 0o700 }));
      const entries = yield* localIO(() => readdir(this.root, { withFileTypes: true }));
      const published = [];
      for (const entry of entries) {
        if (!entry.isDirectory() || !/^local-skill-[\da-f-]{36}$/u.test(entry.name)) continue;
        const revisions = yield* localIO(() => readdir(join(this.root, entry.name)));
        if (revisions.some((name) => /^[1-9]\d*$/u.test(name))) published.push(entry.name);
      }
      const results = yield* Effect.forEach(published, (id) => Effect.result(this.get(id)), {
        concurrency: "unbounded",
      });
      const skills: MarketplaceSkillDetail[] = [];
      const unreadable: UnreadableLocalSkill[] = [];
      for (const [index, result] of results.entries()) {
        if (Result.isSuccess(result)) {
          skills.push(result.success);
          continue;
        }
        const skillId = published[index] ?? "";
        logger.warn(`OpenBot skipped local skill ${skillId}: its latest revision could not be read.`);
        const cause = result.failure.cause;
        unreadable.push({ skillId, error: cause instanceof Error ? cause.message : String(cause) });
      }
      return {
        skills: skills
          .filter((skill) => !MANAGED_SKILL_SLUGS.has(skill.slug))
          .sort((a, b) => a.name.localeCompare(b.name)),
        unreadable,
      };
    });
  }

  private directory(id: string): string {
    if (!isLocalSkillId(id)) throw new Error("Invalid local skill ID.");
    return join(this.root, id);
  }

  revision(id: string, requested?: number): Effect.Effect<number, LocalSkillFailure> {
    return Effect.gen({ self: this }, function* (): Effect.fn.Return<number, LocalSkillFailure> {
      if (requested !== undefined && (!Number.isSafeInteger(requested) || requested < 1))
        return yield* new LocalSkillFailure({ cause: new Error("Invalid skill revision.") });
      const revisions = yield* this.revisions(id);
      if (!revisions.length)
        return yield* new LocalSkillFailure({ cause: new Error(sourceText("error.skill.localNoRevisions")) });
      const latest = Math.max(...revisions);
      if (requested === undefined) return latest;
      if (!revisions.includes(requested))
        return yield* new LocalSkillFailure({
          cause: new Error(
            sourceText("error.skill.localRevisionNotFound", { revision: String(requested), latest: String(latest) }),
          ),
        });
      return requested;
    });
  }

  revisions(id: string): Effect.Effect<number[], LocalSkillFailure> {
    return Effect.gen({ self: this }, function* (): Effect.fn.Return<number[], LocalSkillFailure> {
      const listed = yield* Effect.result(localIO(() => readdir(this.directory(id), { withFileTypes: true })));
      if (Result.isFailure(listed)) {
        const error = listed.failure.cause;
        if (isDynamicRecord(error) && error.code === "ENOENT")
          return yield* new LocalSkillFailure({ cause: new Error(sourceText("error.skill.localNotFound")) });
        return yield* listed.failure;
      }
      return listed.success
        .filter((entry) => entry.isDirectory() && /^[1-9]\d*$/u.test(entry.name))
        .map((entry) => Number(entry.name));
    });
  }

  bundle(id: string, revision: number): Effect.Effect<Uint8Array, LocalSkillFailure> {
    return Effect.gen({ self: this }, function* (): Effect.fn.Return<Uint8Array, LocalSkillFailure> {
      const directory = yield* localSync(() => this.directory(id));
      const path = join(directory, String(yield* this.revision(id, revision)), "bundle.zip");
      yield* rejectLinks(this.root, path);
      return new Uint8Array(yield* localIO(() => readFile(path)));
    });
  }

  get(id: string, requested?: number): Effect.Effect<MarketplaceSkillDetail, LocalSkillFailure> {
    return Effect.gen({ self: this }, function* (): Effect.fn.Return<MarketplaceSkillDetail, LocalSkillFailure> {
      const revision = yield* this.revision(id, requested);
      const bytes = yield* this.bundle(id, revision);
      const info = yield* localSync(() => inspectArchive(bytes));
      const files = yield* localSync(() => normalizedFiles(bytes));
      const text = new TextDecoder().decode(files["SKILL.md"]);
      const match = text.match(SKILL_FRONTMATTER);
      const metadata = yield* localSync(() => parseYaml(match?.[1] ?? ""));
      const example =
        isDynamicRecord(metadata) && isString(metadata["example-prompt"]) ? metadata["example-prompt"].trim() : "";
      const icon = files["assets/icon.png"];
      const iconUrl =
        icon && icon.byteLength <= 512 * 1024 && Buffer.from(icon.subarray(0, 8)).toString("hex") === "89504e470d0a1a0a"
          ? `data:image/png;base64,${Buffer.from(icon).toString("base64")}`
          : null;
      return {
        ...info,
        id,
        version: revision,
        versionId: String(revision),
        category: "other",
        creatorName: "Local",
        installs: 0,
        featured: false,
        iconUrl,
        updatedAt: (yield* localIO(() => stat(join(this.directory(id), String(revision))))).mtime.toISOString(),
        bundleSha256: createHash("sha256").update(bytes).digest("hex"),
        instructions: text.slice(match?.[0].length ?? 0).trim(),
        ...(example && example.length <= 1000 ? { examplePrompt: example } : {}),
      };
    });
  }

  create(agentId: string, sourcePath: string): Effect.Effect<MarketplaceSkillDetail, LocalSkillFailure> {
    return this.serialize(
      Effect.gen({ self: this }, function* () {
        return yield* this.publishNew(yield* this.sourceEffect(agentId, sourcePath));
      }),
    );
  }

  createFromBundle(bytes: Uint8Array): Effect.Effect<MarketplaceSkillDetail, LocalSkillFailure> {
    return this.serialize(Effect.suspend(() => this.publishNew(bytes)));
  }

  revise(
    agentId: string,
    id: string,
    expectedRevision: number,
    sourcePath: string,
  ): Effect.Effect<MarketplaceSkillDetail, LocalSkillFailure> {
    return this.serialize(
      Effect.gen({ self: this }, function* () {
        const current = yield* this.currentAt(id, expectedRevision);
        return yield* this.publishNext(current, yield* this.sourceEffect(agentId, sourcePath));
      }),
    );
  }

  reviseFromBundle(
    id: string,
    expectedRevision: number,
    bytes: Uint8Array,
  ): Effect.Effect<MarketplaceSkillDetail, LocalSkillFailure> {
    return this.serialize(
      Effect.gen({ self: this }, function* () {
        return yield* this.publishNext(yield* this.currentAt(id, expectedRevision), bytes);
      }),
    );
  }

  importSkill(
    agentId: string,
    sourcePath: string,
    installed: (skillId: string) => Effect.Effect<boolean, LocalSkillFailure> = () => Effect.succeed(false),
  ): Effect.Effect<ImportedLocalSkill, LocalSkillFailure> {
    return this.serialize(
      Effect.gen({ self: this }, function* () {
        const bytes = yield* this.sourceEffect(agentId, sourcePath);
        const skills = yield* this.list();
        const original = yield* localSync(() => inspectArchive(bytes));
        for (let number = 1; number <= skills.length + 2; number += 1) {
          const candidate = number === 1 ? bytes : yield* localSync(() => numberedSkillBundle(bytes, number));
          const renamedFrom = number === 1 ? null : original.name;
          const { slug } = yield* localSync(() => inspectArchive(candidate));
          const current = skills.find((skill) => skill.slug === slug);
          if (!current) return { skill: yield* this.publishNew(candidate), published: true, renamedFrom };
          const same = yield* this.sameRevision(current.id, candidate);
          if (same !== null) return { skill: yield* this.get(current.id, same), published: false, renamedFrom };
          if (yield* installed(current.id))
            return { skill: yield* this.publishNext(current, candidate), published: true, renamedFrom };
        }
        return yield* new LocalSkillFailure({ cause: new Error(sourceText("error.skill.localNameTaken")) });
      }),
    );
  }

  private sameRevision(id: string, bytes: Uint8Array): Effect.Effect<number | null, LocalSkillFailure> {
    return Effect.gen({ self: this }, function* () {
      const incoming = yield* localSync(() => readSkillArchive(bytes));
      for (const revision of (yield* this.revisions(id)).sort((a, b) => b - a)) {
        const stored = yield* Effect.result(
          this.bundle(id, revision).pipe(Effect.flatMap((saved) => localSync(() => readSkillArchive(saved)))),
        );
        if (Result.isFailure(stored)) {
          logger.warn(`OpenBot skipped revision ${revision} of local skill ${id}: it could not be read.`);
          continue;
        }
        const { files, executable } = stored.success;
        if (
          sameSkillFiles(incoming.files, files) &&
          incoming.executable.size === executable.size &&
          [...incoming.executable].every((name) => executable.has(name))
        )
          return revision;
      }
      return null;
    });
  }

  private publishNew(bytes: Uint8Array): Effect.Effect<MarketplaceSkillDetail, LocalSkillFailure> {
    return Effect.gen({ self: this }, function* () {
      const info = yield* localSync(() => inspectArchive(bytes));
      if (MANAGED_SKILL_SLUGS.has(info.slug))
        return yield* new LocalSkillFailure({
          cause: new Error(sourceText("error.skill.managedSlug", { slug: info.slug })),
        });
      const taken = (yield* this.list()).find((skill) => skill.slug === info.slug);
      if (taken)
        return yield* new LocalSkillFailure({
          cause: new Error(
            taken.name === info.name
              ? sourceText("error.skill.localNameTaken")
              : sourceText("error.skill.localNameClash", { name: taken.name, slug: info.slug }),
          ),
        });
      const id = `local-skill-${randomUUID()}`;
      yield* this.publishEffect(id, 1, bytes);
      return yield* this.get(id, 1);
    });
  }

  private currentAt(id: string, expectedRevision: number): Effect.Effect<MarketplaceSkillDetail, LocalSkillFailure> {
    return Effect.gen({ self: this }, function* () {
      const current = yield* this.get(id);
      if (current.version === expectedRevision) return current;
      const revisions = { revision: String(expectedRevision), latest: String(current.version) };
      return yield* new LocalSkillFailure({
        cause: new Error(
          expectedRevision > current.version
            ? sourceText("error.skill.localRevisionAhead", revisions)
            : sourceText("error.skill.localRevisionChanged", revisions),
        ),
      });
    });
  }

  private publishNext(
    current: MarketplaceSkillDetail,
    bytes: Uint8Array,
  ): Effect.Effect<MarketplaceSkillDetail, LocalSkillFailure> {
    return Effect.gen({ self: this }, function* () {
      if ((yield* localSync(() => inspectArchive(bytes))).slug !== current.slug)
        return yield* new LocalSkillFailure({ cause: new Error(sourceText("error.skill.localKeepName")) });
      yield* this.publishEffect(current.id, current.version + 1, bytes);
      return yield* this.get(current.id, current.version + 1);
    });
  }

  delete(id: string): Effect.Effect<void, LocalSkillFailure> {
    return this.serialize(
      Effect.gen({ self: this }, function* () {
        const directory = yield* localSync(() => this.directory(id));
        if (!(yield* localIO(() => pathExists(directory)))) return;
        yield* rejectLinks(this.root, directory);
        yield* localIO(() => rm(directory, { recursive: true, force: true }));
      }),
    );
  }

  withdraw(id: string, revision: number): Effect.Effect<void, LocalSkillFailure> {
    return this.serialize(
      Effect.gen({ self: this }, function* () {
        const directory = yield* localSync(() => this.directory(id));
        const path = join(directory, String(yield* this.revision(id, revision)));
        yield* rejectLinks(this.root, path);
        yield* localIO(() => rm(path, { recursive: true, force: true }));
        if (!(yield* localIO(() => readdir(directory))).some((name) => /^[1-9]\d*$/u.test(name)))
          yield* localIO(() => rm(directory, { recursive: true, force: true }));
      }),
    );
  }

  private sourceEffect(agentId: string, sourcePath: string): Effect.Effect<Uint8Array, LocalSkillFailure> {
    return Effect.gen({ self: this }, function* (): Effect.fn.Return<Uint8Array, LocalSkillFailure> {
      const agent = this.agents().find((item) => item.id === agentId);
      if (!agent) return yield* new LocalSkillFailure({ cause: new Error(sourceText("error.skill.chooseLocalAgent")) });
      if (
        !sourcePath ||
        isAbsolute(sourcePath) ||
        sourcePath.includes("\\") ||
        sourcePath.split("/").some((part) => part === ".." || !part)
      )
        return yield* new LocalSkillFailure({ cause: new Error(sourceText("error.skill.localRelativeFolder")) });
      const root = yield* localIO(() => realpath(agent.workspacePath));
      const path = resolve(root, sourcePath);
      if (!path.startsWith(`${root}${sep}`))
        return yield* new LocalSkillFailure({ cause: new Error(sourceText("error.skill.localSourceOutside")) });
      yield* rejectLinks(root, path);
      if (!(yield* localIO(() => lstat(path))).isDirectory())
        return yield* new LocalSkillFailure({ cause: new Error(sourceText("error.skill.localSourceNotFolder")) });
      if (!(yield* localIO(() => lstat(join(path, "SKILL.md")))).isFile())
        return yield* new LocalSkillFailure({ cause: new Error(sourceText("error.skill.localMissingSkillFile")) });
      const archived = yield* archiveDirectory(path).pipe(
        Effect.mapError(({ cause }) => new LocalSkillFailure({ cause })),
      );
      const bytes = yield* localSync(() => withQuotedFrontmatter(archived));
      yield* localSync(() => inspectArchive(bytes));
      return bytes;
    });
  }

  private publishEffect(id: string, revision: number, bytes: Uint8Array): Effect.Effect<void, LocalSkillFailure> {
    return Effect.gen({ self: this }, function* (): Effect.fn.Return<void, LocalSkillFailure> {
      yield* localIO(() => mkdir(this.root, { recursive: true, mode: 0o700 }));
      const directory = yield* localSync(() => this.directory(id));
      yield* localIO(() => mkdir(directory, { recursive: true, mode: 0o700 }));
      yield* rejectLinks(this.root, directory);
      const stage = join(directory, `.stage-${randomUUID()}`);
      const target = join(directory, String(revision));
      yield* Effect.gen(function* () {
        yield* localIO(() => mkdir(stage, { mode: 0o700 }));
        yield* writeBundle(stage, bytes);
        const moved = yield* Effect.result(renameHeldFolder(stage, target));
        if (Result.isSuccess(moved)) return;
        if (!isHeldTargetError(moved.failure.cause)) return yield* moved.failure;
        const made = yield* Effect.result(localIO(() => mkdir(target, { mode: 0o700 })));
        if (Result.isFailure(made)) return yield* moved.failure;
        const written = yield* Effect.result(writeBundle(target, bytes));
        if (Result.isSuccess(written)) return;
        yield* localIO(() => rm(target, { recursive: true, force: true, maxRetries: 5 })).pipe(Effect.ignore);
        return yield* moved.failure;
      }).pipe(
        Effect.onError(() => removeUnpublishedSkill(directory)),
        Effect.ensuring(localIO(() => rm(stage, { recursive: true, force: true, maxRetries: 5 })).pipe(Effect.ignore)),
      );
    });
  }

  private serialize<A>(operation: Effect.Effect<A, LocalSkillFailure>): Effect.Effect<A, LocalSkillFailure> {
    return this.#writes.withPermit(Effect.uninterruptible(operation));
  }
}

const TOP_LEVEL_VALUE = /^([A-Za-z][\w-]*):[ \t]+(\S.*)$/u;
const NOT_PLAIN = /^["'|>[{&*!%@`#]/u;

function parsesAsYaml(text: string): boolean {
  try {
    parseYaml(text);
    return true;
  } catch {
    return false;
  }
}

function withQuotedFrontmatter(bytes: Uint8Array): Uint8Array {
  const { files, executable } = readSkillArchive(bytes);
  const skillFile = files["SKILL.md"];
  if (!skillFile) return bytes;
  const quoted = quotedSkillMarkdown(skillFile);
  return quoted ? zipSync(skillZippable({ ...files, "SKILL.md": quoted }, executable), { level: 6 }) : bytes;
}

export function isLocalSkillId(id: string): boolean {
  return /^local-skill-[\da-f-]{36}$/u.test(id);
}

export function quotedSkillMarkdown(skillFile: Uint8Array): Uint8Array | null {
  const text = new TextDecoder("utf-8", { fatal: true }).decode(skillFile);
  const match = SKILL_FRONTMATTER.exec(text);
  const frontmatter = match?.[1];
  if (!match || frontmatter === undefined || parsesAsYaml(frontmatter)) return null;
  const quoted = frontmatter
    .split("\n")
    .map((line) => {
      const value = TOP_LEVEL_VALUE.exec(line.trimEnd());
      const key = value?.[1];
      const plain = value?.[2];
      if (key === undefined || plain === undefined || NOT_PLAIN.test(plain) || !/:(?:\s|$)/u.test(plain)) return line;
      return `${key}: ${JSON.stringify(plain)}`;
    })
    .join("\n");
  if (!parsesAsYaml(quoted)) return null;
  const head = match[0].replace(frontmatter, () => quoted);
  return new TextEncoder().encode(`${head}${text.slice(match[0].length)}`);
}

async function pathExists(path: string): Promise<boolean> {
  try {
    await lstat(path);
    return true;
  } catch (error) {
    if (isDynamicRecord(error) && error.code === "ENOENT") return false;
    throw error;
  }
}

const HELD_FOLDER_WAITS_MS: readonly number[] = [10, 50, 100, 250, 500, 1000, 1000];

const renameHeldFolder = Effect.fn("LocalSkill.renameHeldFolder")(function* (from: string, to: string) {
  for (let attempt = 0; ; attempt += 1) {
    const renamed = yield* Effect.result(localIO(() => rename(from, to)));
    if (Result.isSuccess(renamed)) return;
    const wait = HELD_FOLDER_WAITS_MS[attempt];
    if (wait === undefined || !isHeldTargetError(renamed.failure.cause)) return yield* renamed.failure;
    yield* Effect.sleep(wait);
  }
});

const writeBundle = (folder: string, bytes: Uint8Array) =>
  localIO(() => writeFile(join(folder, "bundle.zip"), bytes, { mode: 0o600, flag: "wx" }));

const removeUnpublishedSkill = Effect.fn("LocalSkill.removeUnpublished")(
  function* (directory: string) {
    const entries = yield* localIO(() => readdir(directory));
    if (entries.some((name) => /^[1-9]\d*$/u.test(name))) return;
    yield* localIO(() => rm(directory, { recursive: true, force: true, maxRetries: 5 }));
  },
  (effect) => Effect.ignore(effect),
);

const rejectLinks = Effect.fn("LocalSkill.rejectLinks")(function* (root: string, path: string) {
  let current = root;
  for (const part of relative(root, path).split(sep).filter(Boolean)) {
    current = join(current, part);
    if ((yield* localIO(() => lstat(current))).isSymbolicLink())
      return yield* new LocalSkillFailure({ cause: new Error(sourceText("error.skill.pathSymlink")) });
  }
});

export class LocalSkillFailure extends Schema.TaggedError<LocalSkillFailure>()("LocalSkillFailure", {
  cause: Schema.Defect(),
}) {}

const { io: localIO, sync: localSync } = causeHelpers(LocalSkillFailure);
