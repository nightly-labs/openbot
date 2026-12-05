import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import type { AgentSummary } from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { Effect, Result } from "effect";
import { zipSync } from "fflate";
import { CentralAuthManager } from "../src/main/central-auth-manager";
import { LocalSkillLibrary } from "../src/main/local-skill-library";
import { localSkillTools } from "../src/main/local-skill-tools";
import { SkillMarketplaceService } from "../src/main/skill-marketplace-service";

const AGENT_ID = "agent-7072";
const REFUSED = sourceText("error.skill.replaceModified");

interface Context {
  workspace: string;
  library: LocalSkillLibrary;
  service: SkillMarketplaceService;
  tools: ReturnType<typeof localSkillTools>;
  skillId: string;
  slug: string;
}

function skillMarkdown(description: string, body: string): string {
  return `---\nname: Demo Skill\ndescription: ${description}\n---\n\n${body}\n`;
}

async function failure<A, E extends { cause: unknown }>(effect: Effect.Effect<A, E>): Promise<string | null> {
  const result = await Effect.runPromise(Effect.result(effect));
  if (Result.isSuccess(result)) return null;
  const cause = result.failure.cause;
  return cause instanceof Error ? cause.message : String(cause);
}

async function installedState(context: Context): Promise<string> {
  const [skill] = await Effect.runPromise(context.service.listInstalled(AGENT_ID));
  assert.ok(skill, "The agent has the skill.");
  return `${skill.state}@${skill.installedVersion}`;
}

async function writeCopies(context: Context, file: string, text: string): Promise<void> {
  for (const folder of [".agents/skills", ".claude/skills"])
    await writeFile(join(context.workspace, folder, context.slug, file), text);
}

async function reviseFrom(context: Context, expectedRevision: number, sourcePath: string): Promise<string | null> {
  return failure(context.tools.revise({ agentId: AGENT_ID, skillId: context.skillId, expectedRevision, sourcePath }));
}

const report: Array<{ name: string; passed: boolean; result?: Record<string, string | null>; error?: string }> = [];

async function scenario(name: string, run: (context: Context) => Promise<Record<string, string | null>>) {
  const root = await mkdtemp(join(tmpdir(), "openbot-skill-7072-"));
  try {
    const workspace = join(root, "workspace");
    await mkdir(join(workspace, "source"), { recursive: true });
    const agent: AgentSummary = {
      id: AGENT_ID,
      name: "Skill Agent",
      title: "",
      description: "",
      notifications: false,
      provider: "codex",
      model: "gpt-5",
      reasoningEffort: "medium",
      threadId: null,
      workspacePath: workspace,
      preview: "",
      updatedAt: null,
      avatarSeed: AGENT_ID,
      avatarHue: null,
      avatarUrl: null,
    };
    const agents = () => [agent];
    const library = new LocalSkillLibrary(join(root, "library"), agents);
    const auth = new CentralAuthManager({
      apiUrl: "https://example.invalid",
      storagePath: join(root, "auth.json"),
      canPersist: () => false,
      encrypt: (value) => Buffer.from(value),
      decrypt: (value) => value.toString("utf8"),
    });
    const service = new SkillMarketplaceService(auth, agents, () => Effect.void, library);
    const tools = localSkillTools(service);
    await writeFile(join(workspace, "source/SKILL.md"), skillMarkdown("First.", "Revision 1."));
    const created = await Effect.runPromise(tools.create({ agentId: AGENT_ID, sourcePath: "source" }));
    const result = await run({ workspace, library, service, tools, skillId: created.id, slug: created.slug });
    report.push({ name, passed: true, result });
  } catch (error) {
    report.push({ name, passed: false, error: error instanceof Error ? error.message : String(error) });
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}

await scenario("A Finder file in an installed copy is not a local change", async (context) => {
  await writeFile(join(context.workspace, ".agents/skills", context.slug, ".DS_Store"), "finder");
  const before = await installedState(context);
  assert.equal(before, "installed@1");
  await writeFile(join(context.workspace, "source/SKILL.md"), skillMarkdown("First.", "Revision 2."));
  const revise = await reviseFrom(context, 1, "source");
  assert.equal(revise, null);
  const after = await installedState(context);
  assert.equal(after, "installed@2");
  return { before, revise, after };
});

await scenario("B A save from the installed copy that quotes the frontmatter installs", async (context) => {
  await writeCopies(context, "SKILL.md", skillMarkdown("Use when: the user asks.", "Revision 1."));
  const revise = await reviseFrom(context, 1, `.agents/skills/${context.slug}`);
  assert.equal(revise, null);
  const after = await installedState(context);
  assert.equal(after, "installed@2");
  return { revise, after };
});

await scenario("C A copy with a newer saved revision than the lock installs", async (context) => {
  await mkdir(join(context.workspace, "other"), { recursive: true });
  await writeFile(join(context.workspace, "other/SKILL.md"), skillMarkdown("First.", "Revision 2."));
  await Effect.runPromise(context.library.revise(AGENT_ID, context.skillId, 1, "other"));
  await writeCopies(context, "SKILL.md", skillMarkdown("First.", "Revision 2."));
  const before = await installedState(context);
  assert.equal(before, "modified@1");
  await writeFile(join(context.workspace, "source/SKILL.md"), skillMarkdown("First.", "Revision 3."));
  const revise = await reviseFrom(context, 2, "source");
  assert.equal(revise, null);
  const after = await installedState(context);
  assert.equal(after, "installed@3");
  return { before, revise, after };
});

await scenario("D A save keeps an edit that no revision has as its own revision", async (context) => {
  const edited = skillMarkdown("First.", "An edit that is not saved.");
  await writeCopies(context, "SKILL.md", edited);
  await writeFile(join(context.workspace, "source/SKILL.md"), skillMarkdown("First.", "Revision 2."));
  const revise = await reviseFrom(context, 1, "source");
  assert.equal(revise, null);
  const after = await installedState(context);
  assert.equal(after, "installed@3");
  const kept = (await Effect.runPromise(context.library.get(context.skillId, 2))).instructions;
  assert.equal(kept, "An edit that is not saved.");
  const installed = await readFile(join(context.workspace, ".agents/skills", context.slug, "SKILL.md"), "utf8");
  assert.ok(installed.includes("Revision 2."), "The installed copy is the new revision.");
  return { revise, after, kept };
});

await scenario("D2 Different edits in the two copies are each kept", async (context) => {
  const skillFile = (folder: string) => join(context.workspace, folder, context.slug, "SKILL.md");
  await writeFile(skillFile(".agents/skills"), skillMarkdown("First.", "The first edit."));
  await writeFile(skillFile(".claude/skills"), skillMarkdown("First.", "The second edit."));
  await writeFile(join(context.workspace, "source/SKILL.md"), skillMarkdown("First.", "Revision 2."));
  const revise = await reviseFrom(context, 1, "source");
  assert.equal(revise, null);
  const after = await installedState(context);
  assert.equal(after, "installed@4");
  const first = (await Effect.runPromise(context.library.get(context.skillId, 2))).instructions;
  const second = (await Effect.runPromise(context.library.get(context.skillId, 3))).instructions;
  assert.deepEqual([first, second], ["The first edit.", "The second edit."]);
  return { revise, after, first, second };
});

await scenario(
  "D3 An install of a saved revision over an unsaved edit still refuses, and the user's replace installs",
  async (context) => {
    await mkdir(join(context.workspace, "other"), { recursive: true });
    await writeFile(join(context.workspace, "other/SKILL.md"), skillMarkdown("First.", "Revision 2."));
    await Effect.runPromise(context.library.revise(AGENT_ID, context.skillId, 1, "other"));
    await writeCopies(context, "SKILL.md", skillMarkdown("First.", "An edit that is not saved."));
    const retry = await failure(context.tools.install({ agentId: AGENT_ID, skillId: context.skillId, revision: 2 }));
    assert.equal(retry, REFUSED);
    const replace = await failure(
      context.service.install({ agentId: AGENT_ID, skillId: context.skillId, replaceModified: true }),
    );
    assert.equal(replace, null);
    const after = await installedState(context);
    assert.equal(after, "installed@2");
    return { retry, replace, after };
  },
);

await scenario("E A folder that a save leaves out still refuses", async (context) => {
  const folder = join(context.workspace, ".agents/skills", context.slug, "node_modules");
  await mkdir(folder, { recursive: true });
  await writeFile(join(folder, "tool.js"), "export {};\n");
  await writeFile(join(context.workspace, "source/SKILL.md"), skillMarkdown("First.", "Revision 2."));
  const revise = await reviseFrom(context, 1, "source");
  assert.ok(revise?.includes(REFUSED), "The extra folder stops the install.");
  const revisions = (await Effect.runPromise(context.library.revisions(context.skillId))).join(",");
  assert.equal(revisions, "1,2");
  return { revise, revisions };
});

await scenario("F A quoted frontmatter with another unsaved edit keeps the edit", async (context) => {
  await writeCopies(context, "SKILL.md", skillMarkdown("Use when: the user asks.", "An edit that is not saved."));
  await writeFile(join(context.workspace, "source/SKILL.md"), skillMarkdown("Use when: the user asks.", "Revision 1."));
  const revise = await reviseFrom(context, 1, "source");
  assert.equal(revise, null);
  const after = await installedState(context);
  assert.equal(after, "installed@3");
  const kept = (await Effect.runPromise(context.library.get(context.skillId, 2))).instructions;
  assert.equal(kept, "An edit that is not saved.");
  return { revise, after, kept };
});

await scenario("G Copies at the new revision and at another saved revision install", async (context) => {
  await mkdir(join(context.workspace, "other"), { recursive: true });
  await writeFile(join(context.workspace, "other/SKILL.md"), skillMarkdown("First.", "Revision 2."));
  await Effect.runPromise(context.library.revise(AGENT_ID, context.skillId, 1, "other"));
  const skillFile = (folder: string) => join(context.workspace, folder, context.slug, "SKILL.md");
  await writeFile(skillFile(".claude/skills"), skillMarkdown("First.", "Revision 2."));
  await writeFile(skillFile(".agents/skills"), skillMarkdown("First.", "Revision 3."));
  await writeFile(join(context.workspace, "source/SKILL.md"), skillMarkdown("First.", "Revision 3."));
  const revise = await reviseFrom(context, 2, "source");
  assert.equal(revise, null);
  const after = await installedState(context);
  assert.equal(after, "installed@3");
  return { revise, after };
});

async function writePythonCaches(directory: string, bytecode: string): Promise<void> {
  await mkdir(join(directory, "__pycache__"), { recursive: true });
  await writeFile(join(directory, "__pycache__/helper.cpython-312.pyc"), bytecode);
  await mkdir(join(directory, ".pytest_cache/v/cache"), { recursive: true });
  await writeFile(join(directory, ".pytest_cache/v/cache/lastfailed"), "{}\n");
}

await scenario("H Python cache folders are not a local change, and a save leaves them out", async (context) => {
  for (const folder of [".agents/skills", ".claude/skills"])
    await writePythonCaches(join(context.workspace, folder, context.slug), "bytecode");
  const before = await installedState(context);
  assert.equal(before, "installed@1");
  await writePythonCaches(join(context.workspace, "source"), "bytecode");
  await writeFile(join(context.workspace, "source/SKILL.md"), skillMarkdown("First.", "Revision 2."));
  const revise = await reviseFrom(context, 1, "source");
  assert.equal(revise, null);
  const after = await installedState(context);
  assert.equal(after, "installed@2");
  const files = (await Effect.runPromise(context.library.get(context.skillId))).files.join(",");
  assert.equal(files, "SKILL.md");
  return { before, revise, after, files };
});

await scenario("I Python cache files that an older save kept do not block the next revision", async (context) => {
  const encoder = new TextEncoder();
  const older = zipSync({
    "SKILL.md": encoder.encode(skillMarkdown("First.", "Revision 2.")),
    "__pycache__/helper.cpython-312.pyc": encoder.encode("bytecode"),
  });
  await Effect.runPromise(context.library.reviseFromBundle(context.skillId, 1, older));
  const install = await failure(context.tools.install({ agentId: AGENT_ID, skillId: context.skillId, revision: 2 }));
  assert.equal(install, null);
  await writeCopies(context, "__pycache__/helper.cpython-312.pyc", "bytecode that Python wrote again");
  const before = await installedState(context);
  assert.equal(before, "installed@2");
  await writeFile(join(context.workspace, "source/SKILL.md"), skillMarkdown("First.", "Revision 3."));
  const revise = await reviseFrom(context, 2, "source");
  assert.equal(revise, null);
  const after = await installedState(context);
  assert.equal(after, "installed@3");
  return { install, before, revise, after };
});

await scenario("J An edit next to Python cache folders is kept", async (context) => {
  for (const folder of [".agents/skills", ".claude/skills"])
    await writePythonCaches(join(context.workspace, folder, context.slug), "bytecode");
  await writeCopies(context, "notes.md", "An edit that is not saved.\n");
  await writeFile(join(context.workspace, "source/SKILL.md"), skillMarkdown("First.", "Revision 2."));
  const revise = await reviseFrom(context, 1, "source");
  assert.equal(revise, null);
  const after = await installedState(context);
  assert.equal(after, "installed@3");
  const kept = (await Effect.runPromise(context.library.get(context.skillId, 2))).files.join(",");
  assert.equal(kept, "SKILL.md,notes.md");
  return { revise, after, kept };
});

await scenario("K An empty runtime folder in an installed copy is not a local change", async (context) => {
  for (const folder of [".agents/skills", ".claude/skills"])
    await mkdir(join(context.workspace, folder, context.slug, ".claude/.cc-writes"), { recursive: true });
  const before = await installedState(context);
  assert.equal(before, "installed@1");
  await writeFile(join(context.workspace, "source/SKILL.md"), skillMarkdown("First.", "Revision 2."));
  const revise = await reviseFrom(context, 1, "source");
  assert.equal(revise, null);
  const after = await installedState(context);
  assert.equal(after, "installed@2");
  return { before, revise, after };
});

await scenario("L A file inside a runtime folder is kept", async (context) => {
  const folder = join(context.workspace, ".agents/skills", context.slug, ".claude/.cc-writes");
  await mkdir(folder, { recursive: true });
  await writeFile(join(folder, "notes.md"), "An edit that is not saved.\n");
  const before = await installedState(context);
  assert.equal(before, "modified@1");
  await writeFile(join(context.workspace, "source/SKILL.md"), skillMarkdown("First.", "Revision 2."));
  const revise = await reviseFrom(context, 1, "source");
  assert.equal(revise, null);
  const after = await installedState(context);
  assert.equal(after, "installed@3");
  const kept = (await Effect.runPromise(context.library.get(context.skillId, 2))).files.join(",");
  assert.equal(kept, ".claude/.cc-writes/notes.md,SKILL.md");
  return { before, revise, after, kept };
});

async function replaceWithOwnCopy(context: Context, text: string): Promise<string> {
  await Effect.runPromise(context.service.uninstall({ agentId: AGENT_ID, skillId: context.skillId }));
  const ownFile = join(context.workspace, ".claude/skills", context.slug, "SKILL.md");
  await mkdir(dirname(ownFile), { recursive: true });
  await writeFile(ownFile, text);
  return ownFile;
}

await scenario("M An own copy with the same files as the skill installs over it", async (context) => {
  const installedText = await readFile(join(context.workspace, ".claude/skills", context.slug, "SKILL.md"), "utf8");
  await replaceWithOwnCopy(context, installedText);
  const install = await failure(
    context.service.install({ agentId: AGENT_ID, skillId: context.skillId, replaceModified: false }),
  );
  assert.equal(install, null);
  const after = await installedState(context);
  assert.equal(after, "installed@1");
  return { install, after };
});

await scenario("N An own skill with the same name and other files stays and names the skill", async (context) => {
  const ownText = skillMarkdown("First.", "The agent's own skill.");
  const ownFile = await replaceWithOwnCopy(context, ownText);
  const install = await failure(
    context.service.install({ agentId: AGENT_ID, skillId: context.skillId, replaceModified: false }),
  );
  assert.equal(install, sourceText("error.skill.ownSkillExists", { slug: context.slug }));
  const kept = await readFile(ownFile, "utf8");
  assert.equal(kept, ownText);
  return { install, kept: kept === ownText ? "unchanged" : "changed" };
});

await mkdir(".openbot-build", { recursive: true });
await writeFile(".openbot-build/skill-install-local-changes-e2e.json", `${JSON.stringify(report, null, 2)}\n`);
if (report.some((entry) => !entry.passed)) process.exitCode = 1;
