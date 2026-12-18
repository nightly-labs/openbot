import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import type { AgentSummary, SkillConversationEvent } from "@openbot/contracts/ipc";
import { Effect, Exit, Schema } from "effect";
import { zipSync } from "fflate";
import { runLocalSkillTool } from "../src/backend/agent/skill-tools";
import { isMissingFileError } from "../src/backend/file-errors";
import { LocalSkillLibrary } from "../src/main/local-skill-library";
import { localSkillTools } from "../src/main/local-skill-tools";
import { SkillMarketplaceService } from "../src/main/skill-marketplace-service";

interface CaseReport {
  name: string;
  status: "pass" | "fail";
  reason?: string;
}

const report: {
  status: "running" | "pass" | "fail";
  cases: CaseReport[];
  events: SkillConversationEvent[];
} = { status: "running", cases: [], events: [] };

const decodeLock = Schema.decodeUnknownSync(
  Schema.fromJsonString(
    Schema.Struct({
      skills: Schema.Record(
        Schema.String,
        Schema.Struct({ version: Schema.Number, files: Schema.Record(Schema.String, Schema.String) }),
      ),
    }),
  ),
);

const SLUG = "report-format";
const ROOTS = [".agents/skills", ".claude/skills"];
const skillFile = (body: string) =>
  `---\nname: ${SLUG}\ndescription: Write the weekly report in the user's format.\n---\n${body}\n`;
const V1 = skillFile("1. Collect the numbers.\n2. Write a long summary.");
const V2 = skillFile("1. Collect the numbers.\n2. Write three bullets, no summary.");
const V3 = skillFile("1. Collect the numbers from the CSV column `total_eur`.\n2. Write three bullets, no summary.");
const hash = (text: string) => createHash("sha256").update(text).digest("hex");

function agent(id: string, workspacePath: string): AgentSummary {
  return {
    id,
    name: id,
    title: "",
    description: "",
    notifications: false,
    provider: "codex",
    model: "gpt-5",
    reasoningEffort: "medium",
    threadId: null,
    workspacePath,
    preview: "",
    updatedAt: null,
    avatarSeed: id,
    avatarHue: null,
    avatarUrl: null,
  };
}

async function writeSkill(workspace: string, folder: string, text: string): Promise<void> {
  const path = join(workspace, folder, "SKILL.md");
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, text);
}

async function installed(workspace: string): Promise<{ version: number; texts: string[] } | null> {
  const lock = decodeLock(await readFile(join(workspace, ".openbot/skills-lock.json"), "utf8"));
  const entry = Object.values(lock.skills)[0];
  if (!entry) return null;
  const texts = await Promise.all(ROOTS.map((root) => readFile(join(workspace, root, SLUG, "SKILL.md"), "utf8")));
  return { version: entry.version, texts };
}

async function main(): Promise<void> {
  const base = await mkdtemp(join(tmpdir(), "openbot-skill-revision-"));
  const callerWorkspace = join(base, "caller");
  const otherWorkspace = join(base, "other");
  const fullWorkspace = join(base, "full");
  const raceWorkspace = join(base, "race");
  for (const workspace of [callerWorkspace, otherWorkspace, fullWorkspace, raceWorkspace]) await mkdir(workspace);
  const agents = [
    agent("caller", callerWorkspace),
    agent("other", otherWorkspace),
    agent("full", fullWorkspace),
    agent("race", raceWorkspace),
  ];
  const library = new LocalSkillLibrary(join(base, "library"), () => agents);
  const network = () => Effect.die(new Error("A local skill must not use the marketplace."));
  const service = new SkillMarketplaceService(
    { requestAuthorized: network, downloadAuthorized: network, resolveApiUrl: (value) => value },
    () => agents,
    () => Effect.void,
    library,
  );
  const tools = localSkillTools(service);
  const run = (agentId: string, tool: string, args: unknown) =>
    Effect.runPromiseExit(
      runLocalSkillTool(
        tools,
        agentId,
        tool,
        args,
        (target) => target ?? agentId,
        (event) => report.events.push(event),
      ),
    );
  let skillId = "";
  const librarySize = async () => (await Effect.runPromise(library.list())).length;
  const createNamed = async (agentId: string, workspace: string, name: string, folder = `drafts/${name}`) => {
    await writeSkill(workspace, folder, `---\nname: ${name}\ndescription: Do the ${name} task.\n---\nDo it.\n`);
    return run(agentId, "create_skill", { sourcePath: folder });
  };
  const lockSize = async (workspace: string) =>
    Object.keys(decodeLock(await readFile(join(workspace, ".openbot/skills-lock.json"), "utf8")).skills).length;

  async function scenario(name: string, check: () => Promise<void>): Promise<void> {
    try {
      await check();
      report.cases.push({ name, status: "pass" });
    } catch (error) {
      const reason = error instanceof assert.AssertionError ? "Assertion failed." : "An operation failed.";
      report.cases.push({ name, status: "fail", reason });
    }
  }

  try {
    await scenario("create installs revision 1 for the caller", async () => {
      await writeSkill(callerWorkspace, "drafts/v1", V1);
      const created = await run("caller", "create_skill", { sourcePath: "drafts/v1" });
      assert.ok(Exit.isSuccess(created));
      skillId = report.events.at(-1)?.skillId ?? "";
      assert.match(skillId, /^local-skill-/u);
      assert.deepEqual(await installed(callerWorkspace), { version: 1, texts: [V1, V1] });
      assert.ok(Exit.isSuccess(await run("caller", "install_local_skill", { agentId: "other", skillId, revision: 1 })));
      assert.deepEqual(await installed(otherWorkspace), { version: 1, texts: [V1, V1] });
    });

    await scenario("revise installs the new revision for the caller only", async () => {
      await writeSkill(callerWorkspace, "drafts/v2", V2);
      const before = report.events.length;
      const revised = await run("caller", "revise_skill", { skillId, expectedRevision: 1, sourcePath: "drafts/v2" });
      assert.ok(Exit.isSuccess(revised));
      assert.deepEqual(
        report.events.slice(before).map((event) => [event.action, event.revision]),
        [["revised", 2]],
      );
      assert.deepEqual(await installed(callerWorkspace), { version: 2, texts: [V2, V2] });
      assert.deepEqual(await installed(otherWorkspace), { version: 1, texts: [V1, V1] });
    });

    await scenario("revise from the agent's edited installed copy", async () => {
      await writeFile(join(callerWorkspace, ".agents/skills", SLUG, "SKILL.md"), V3);
      const revised = await run("caller", "revise_skill", {
        skillId,
        expectedRevision: 2,
        sourcePath: `.agents/skills/${SLUG}`,
      });
      assert.ok(Exit.isSuccess(revised));
      assert.deepEqual(await installed(callerWorkspace), { version: 3, texts: [V3, V3] });
    });

    await scenario("a user's edit of the installed copy is kept", async () => {
      const edited = `${V3}\nMy own note.\n`;
      await writeFile(join(callerWorkspace, ".claude/skills", SLUG, "SKILL.md"), edited);
      await writeSkill(callerWorkspace, "drafts/v4", V2);
      const revised = await run("caller", "revise_skill", { skillId, expectedRevision: 3, sourcePath: "drafts/v4" });
      assert.ok(Exit.isFailure(revised));
      assert.ok(String(revised.cause).includes("was saved as revision 4"));
      assert.equal((await Effect.runPromise(library.get(skillId))).version, 4);
      assert.equal(await readFile(join(callerWorkspace, ".claude/skills", SLUG, "SKILL.md"), "utf8"), edited);
      assert.equal(hash(await readFile(join(callerWorkspace, ".agents/skills", SLUG, "SKILL.md"), "utf8")), hash(V3));
    });

    await scenario("create quotes an unquoted colon in the frontmatter", async () => {
      const description = "Use when: the user asks for the monthly report";
      const draft = `---\nname: monthly-report\ndescription: ${description}\n---\nWrite it.\n`;
      await writeSkill(otherWorkspace, "drafts/colon", draft);
      const created = await run("other", "create_skill", { sourcePath: "drafts/colon" });
      assert.ok(Exit.isSuccess(created));
      const saved = await Effect.runPromise(library.get(report.events.at(-1)?.skillId ?? ""));
      assert.equal(saved.description, description);
      assert.equal(saved.instructions, "Write it.");
      assert.equal(await readFile(join(otherWorkspace, "drafts/colon/SKILL.md"), "utf8"), draft);
    });

    await scenario("a stored revision with an unquoted colon can be listed, read, revised and installed", async () => {
      const legacyId = "local-skill-00000000-0000-4000-8000-000000000032";
      const description = "Audit the docs against an open pull request: check each changed page";
      const legacy = `---\nname: docs-audit\ndescription: ${description}\n---\nCheck the docs.\n`;
      const stored = zipSync({ "SKILL.md": new TextEncoder().encode(legacy) });
      await mkdir(join(base, "library", legacyId, "1"), { recursive: true });
      await writeFile(join(base, "library", legacyId, "1", "bundle.zip"), stored);

      const listed = await run("caller", "list_local_skills", {});
      assert.ok(Exit.isSuccess(listed));
      assert.ok(Array.isArray(listed.value));
      assert.ok(listed.value.some((skill: { id: string }) => skill.id === legacyId));

      const read = await run("caller", "read_local_skill", { skillId: legacyId });
      assert.ok(Exit.isSuccess(read));
      const detail = await Effect.runPromise(library.get(legacyId, 1));
      assert.equal(detail.description, description);
      assert.equal(detail.instructions, "Check the docs.");
      assert.equal(detail.bundleSha256, createHash("sha256").update(stored).digest("hex"));

      await writeSkill(callerWorkspace, "drafts/docs-audit", legacy.replace("Check the docs.", "Check every page."));
      const revised = await run("caller", "revise_skill", {
        skillId: legacyId,
        expectedRevision: 1,
        sourcePath: "drafts/docs-audit",
      });
      assert.ok(Exit.isSuccess(revised));
      const installedLegacy = await run("other", "install_local_skill", { skillId: legacyId, revision: 2 });
      assert.ok(Exit.isSuccess(installedLegacy));
      const installedText = await readFile(join(otherWorkspace, ".agents/skills/docs-audit/SKILL.md"), "utf8");
      assert.ok(installedText.includes(`description: ${JSON.stringify(description)}`));
      assert.deepEqual(
        new Uint8Array(await readFile(join(base, "library", legacyId, "1", "bundle.zip"))),
        new Uint8Array(stored),
      );
    });

    await scenario("create saves a name with no Latin letter", async () => {
      const name = "月次レポート";
      await writeSkill(
        otherWorkspace,
        "drafts/japanese",
        `---\nname: ${name}\ndescription: 月次レポートを書く\n---\n書く。\n`,
      );
      const created = await run("other", "create_skill", { sourcePath: "drafts/japanese" });
      assert.ok(Exit.isSuccess(created));
      const saved = await Effect.runPromise(library.get(report.events.at(-1)?.skillId ?? ""));
      assert.equal(saved.name, name);
    });

    await scenario("create at the skill limit saves nothing", async () => {
      for (let index = 0; index < 32; index += 1)
        assert.ok(Exit.isSuccess(await createNamed("full", fullWorkspace, `limit-skill-${index}`)));
      assert.equal(await lockSize(fullWorkspace), 32);
      const before = await librarySize();
      const refused = await createNamed("full", fullWorkspace, "limit-skill-extra");
      assert.ok(Exit.isFailure(refused));
      assert.ok(String(refused.cause).includes("up to 32 skills"));
      assert.ok(!String(refused.cause).includes("was saved"));
      assert.equal(await librarySize(), before);
      assert.equal(await lockSize(fullWorkspace), 32);
    });

    await scenario("create from the agent's own skill folder at the limit still saves it", async () => {
      const before = await librarySize();
      const saved = await createNamed("full", fullWorkspace, "own-folder-skill", ".agents/skills/own-folder-skill");
      assert.ok(Exit.isSuccess(saved));
      assert.equal(await librarySize(), before + 1);
      assert.equal(await lockSize(fullWorkspace), 32);
    });

    await scenario("create from a skill folder with another name at the limit saves nothing", async () => {
      const before = await librarySize();
      await writeSkill(
        fullWorkspace,
        ".agents/skills/odd-folder",
        "---\nname: odd-name\ndescription: Do the odd task.\n---\nDo it.\n",
      );
      const refused = await run("full", "create_skill", { sourcePath: ".agents/skills/odd-folder" });
      assert.ok(Exit.isFailure(refused));
      assert.ok(String(refused.cause).includes("up to 32 skills"));
      assert.ok(!String(refused.cause).includes("was saved"));
      assert.equal(await librarySize(), before);
      assert.equal(await lockSize(fullWorkspace), 32);
    });

    await scenario("two creates at one free slot install one and save only that one", async () => {
      for (let index = 0; index < 31; index += 1)
        assert.ok(Exit.isSuccess(await createNamed("race", raceWorkspace, `race-skill-${index}`)));
      const before = await librarySize();
      const results = await Promise.all([
        createNamed("race", raceWorkspace, "race-skill-a"),
        createNamed("race", raceWorkspace, "race-skill-b"),
      ]);
      assert.equal(results.filter(Exit.isSuccess).length, 1);
      const refused = results.find(Exit.isFailure);
      assert.ok(refused && String(refused.cause).includes("up to 32 skills"));
      assert.ok(!String(refused.cause).includes("was saved"));
      assert.equal(await librarySize(), before + 1);
      assert.equal(await lockSize(raceWorkspace), 32);
    });
  } finally {
    await rm(base, { recursive: true, force: true }).catch((error: unknown) => {
      if (!isMissingFileError(error)) throw error;
    });
  }
  report.status = report.cases.every((item) => item.status === "pass") ? "pass" : "fail";
}

await main().catch(() => {
  report.status = "fail";
});
await mkdir(".openbot-build", { recursive: true });
await writeFile(".openbot-build/skill-revision-e2e.json", `${JSON.stringify(report, null, 2)}\n`);
process.stdout.write(`${JSON.stringify({ status: report.status, cases: report.cases })}\n`);
process.exitCode = report.status === "pass" ? 0 : 1;
