import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { access, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import type { AgentSummary, SkillConversationEvent } from "@openbot/contracts/ipc";
import { Effect, Exit, Schema } from "effect";
import { zipSync } from "fflate";
import { runLocalSkillTool } from "../src/backend/agent/skill-tools";
import { isMissingFileError } from "../src/backend/file-errors";
import { localSkillLearner } from "../src/main/local-skill-learner";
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
const namedSkill = (name: string, body: string) => `---\nname: ${name}\ndescription: Write a report.\n---\n${body}\n`;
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

async function pathExists(path: string): Promise<boolean> {
  try {
    await access(path);
    return true;
  } catch (error) {
    if (isMissingFileError(error)) return false;
    throw error;
  }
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
  await mkdir(callerWorkspace);
  await mkdir(otherWorkspace);
  const agents = [agent("caller", callerWorkspace), agent("other", otherWorkspace)];
  const library = new LocalSkillLibrary(join(base, "library"), () => agents);
  const network = () => Effect.die(new Error("A local skill must not use the marketplace."));
  const runner = (skillLibrary: LocalSkillLibrary) => {
    const service = new SkillMarketplaceService(
      { requestAuthorized: network, downloadAuthorized: network, resolveApiUrl: (value) => value },
      () => agents,
      () => Effect.void,
      skillLibrary,
    );
    const tools = localSkillTools(service);
    return (agentId: string, tool: string, args: unknown) =>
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
  };
  const run = runner(library);
  const refusedFolder = (exit: Exit.Exit<unknown, unknown>) =>
    Exit.isFailure(exit) &&
    String(exit.cause).includes("Use a relative skill folder inside the current agent workspace.");
  let skillId = "";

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

      const installedOld = await run("other", "install_local_skill", { skillId: legacyId, revision: 1 });
      assert.ok(Exit.isSuccess(installedOld));
      for (const root of ROOTS) {
        const text = await readFile(join(otherWorkspace, root, "docs-audit/SKILL.md"), "utf8");
        assert.ok(text.includes(`description: ${JSON.stringify(description)}`));
      }
      const states = await Effect.runPromise(service.listInstalled("other"));
      assert.equal(states.find((skill) => skill.skillId === legacyId)?.state, "installed");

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

    await scenario("a learned update revises a stored revision with an unquoted colon", async () => {
      const legacyId = "local-skill-00000000-0000-4000-8000-000000000033";
      const legacy = "---\nname: release-check\ndescription: Check the release: tags and notes\n---\nCheck the tag.\n";
      const stored = zipSync({ "SKILL.md": new TextEncoder().encode(legacy) });
      await mkdir(join(base, "library", legacyId, "1"), { recursive: true });
      await writeFile(join(base, "library", legacyId, "1", "bundle.zip"), stored);

      const description = "Check the release: tags, notes and assets";
      const learned = await Effect.runPromiseExit(
        localSkillLearner(service).save("caller", {
          action: "update",
          skillId: legacyId,
          expectedRevision: 1,
          description,
          instructions: "Check the tag and the assets.",
        }),
      );
      assert.ok(Exit.isSuccess(learned));
      assert.equal(learned.value.revision, 2);
      const saved = await Effect.runPromise(library.get(legacyId, 2));
      assert.equal(saved.name, "release-check");
      assert.equal(saved.description, description);
      assert.equal(saved.instructions, "Check the tag and the assets.");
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

    await scenario("a folder path that ends with a slash is accepted", async () => {
      const runLinux = runner(new LocalSkillLibrary(join(base, "linux-library"), () => agents, "linux"));
      await writeSkill(otherWorkspace, "drafts/trailing", namedSkill("trailing-report", "Write it."));
      assert.ok(Exit.isSuccess(await runLinux("other", "create_skill", { sourcePath: "drafts/trailing/" })));
      assert.ok(refusedFolder(await runLinux("other", "create_skill", { sourcePath: "drafts\\trailing" })));
      await writeSkill(otherWorkspace, ".agents/skills/managed-linux", namedSkill("managed-linux", "Write it."));
      assert.ok(
        Exit.isSuccess(await runLinux("other", "create_skill", { sourcePath: ".agents/skills/managed-linux/" })),
      );
      assert.equal(await pathExists(join(otherWorkspace, ".claude/skills/managed-linux")), false);
    });

    await scenario("Windows folder paths with backslashes are accepted on Windows", async () => {
      const runWindows = runner(new LocalSkillLibrary(join(base, "windows-library"), () => agents, "win32"));
      await writeSkill(otherWorkspace, "drafts/windows-v1", namedSkill("windows-report", "Write it."));
      await writeSkill(otherWorkspace, "drafts/windows-v2", namedSkill("windows-report", "Write it in three bullets."));
      assert.ok(Exit.isSuccess(await runWindows("other", "create_skill", { sourcePath: ".\\drafts\\windows-v1" })));
      const windowsSkillId = report.events.at(-1)?.skillId ?? "";
      const revised = await runWindows("other", "revise_skill", {
        skillId: windowsSkillId,
        expectedRevision: 1,
        sourcePath: "drafts\\windows-v2\\",
      });
      assert.ok(Exit.isSuccess(revised));
      assert.equal(report.events.at(-1)?.revision, 2);
      await writeSkill(otherWorkspace, ".agents/skills/managed-windows", namedSkill("managed-windows", "Write it."));
      assert.ok(
        Exit.isSuccess(
          await runWindows("other", "create_skill", { sourcePath: ".\\.agents\\skills\\managed-windows\\" }),
        ),
      );
      assert.equal(await pathExists(join(otherWorkspace, ".claude/skills/managed-windows")), false);
      for (const sourcePath of [
        "..\\caller\\drafts\\v1",
        "drafts\\..\\..\\caller\\drafts\\v1",
        "C:drafts\\windows-v1",
        "C:\\drafts\\windows-v1",
        "\\drafts\\windows-v1",
        "\\\\server\\share\\windows-v1",
        "drafts\\\\windows-v1",
      ]) {
        assert.ok(refusedFolder(await runWindows("other", "create_skill", { sourcePath })), sourcePath);
      }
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
