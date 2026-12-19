import assert from "node:assert/strict";
import { mkdir, mkdtemp, readdir, readFile, rename, rm, writeFile } from "node:fs/promises";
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
  editBeforeBackup: (target: string, edit: () => Promise<void>) => void;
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
    let pendingEdit: { target: string; edit: () => Promise<void> } | undefined;
    const editBeforeBackup: Context["editBeforeBackup"] = (target, edit) => {
      pendingEdit = { target, edit };
    };
    const service = new SkillMarketplaceService(
      auth,
      agents,
      () => Effect.void,
      library,
      undefined,
      async (from, to) => {
        if (pendingEdit?.target === from) {
          await pendingEdit.edit();
          pendingEdit = undefined;
        }
        await rename(from, to);
      },
    );
    const tools = localSkillTools(service);
    await writeFile(join(workspace, "source/SKILL.md"), skillMarkdown("First.", "Revision 1."));
    const created = await Effect.runPromise(tools.create({ agentId: AGENT_ID, sourcePath: "source" }));
    const result = await run({
      workspace,
      library,
      service,
      tools,
      skillId: created.id,
      slug: created.slug,
      editBeforeBackup,
    });
    assert.equal(pendingEdit, undefined, "The update reached the edited folder.");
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

await scenario("D An edit that no revision has still refuses, and the user's replace installs", async (context) => {
  await writeCopies(context, "SKILL.md", skillMarkdown("First.", "An edit that is not saved."));
  await writeFile(join(context.workspace, "source/SKILL.md"), skillMarkdown("First.", "Revision 2."));
  const revise = await reviseFrom(context, 1, "source");
  assert.ok(revise?.includes(REFUSED), "The edit stops the install.");
  const retry = await failure(context.tools.install({ agentId: AGENT_ID, skillId: context.skillId, revision: 2 }));
  assert.equal(retry, REFUSED);
  const replace = await failure(
    context.service.install({ agentId: AGENT_ID, skillId: context.skillId, replaceModified: true }),
  );
  assert.equal(replace, null);
  const after = await installedState(context);
  assert.equal(after, "installed@2");
  return { revise, retry, replace, after };
});

await scenario("E A folder that a save leaves out still refuses", async (context) => {
  const folder = join(context.workspace, ".agents/skills", context.slug, "node_modules");
  await mkdir(folder, { recursive: true });
  await writeFile(join(folder, "tool.js"), "export {};\n");
  await writeFile(join(context.workspace, "source/SKILL.md"), skillMarkdown("First.", "Revision 2."));
  const revise = await reviseFrom(context, 1, "source");
  assert.ok(revise?.includes(REFUSED), "The extra folder stops the install.");
  return { revise };
});

await scenario("F A quoted frontmatter with another unsaved edit still refuses", async (context) => {
  await writeCopies(context, "SKILL.md", skillMarkdown("Use when: the user asks.", "An edit that is not saved."));
  await writeFile(join(context.workspace, "source/SKILL.md"), skillMarkdown("Use when: the user asks.", "Revision 1."));
  const revise = await reviseFrom(context, 1, "source");
  assert.ok(revise?.includes(REFUSED), "The edit stops the install.");
  return { revise };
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

await scenario("J An edit next to Python cache folders still refuses", async (context) => {
  for (const folder of [".agents/skills", ".claude/skills"])
    await writePythonCaches(join(context.workspace, folder, context.slug), "bytecode");
  await writeCopies(context, "notes.md", "An edit that is not saved.\n");
  await writeFile(join(context.workspace, "source/SKILL.md"), skillMarkdown("First.", "Revision 2."));
  const revise = await reviseFrom(context, 1, "source");
  assert.ok(revise?.includes(REFUSED), "The edit stops the install.");
  return { revise };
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

await scenario("L A file inside a runtime folder still refuses", async (context) => {
  const folder = join(context.workspace, ".agents/skills", context.slug, ".claude/.cc-writes");
  await mkdir(folder, { recursive: true });
  await writeFile(join(folder, "notes.md"), "An edit that is not saved.\n");
  const before = await installedState(context);
  assert.equal(before, "modified@1");
  await writeFile(join(context.workspace, "source/SKILL.md"), skillMarkdown("First.", "Revision 2."));
  const revise = await reviseFrom(context, 1, "source");
  assert.ok(revise?.includes(REFUSED), "The file stops the install.");
  return { before, revise };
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

await scenario("Repair restores missing files without a replacement prompt", async (context) => {
  const { workspace, slug, skillId, service } = context;
  const path = join(workspace, ".claude/skills", slug, "SKILL.md");
  await rm(path);
  assert.equal(await installedState(context), "needs-repair@1");
  await Effect.runPromise(service.install({ agentId: AGENT_ID, skillId }));
  assert.equal(await readFile(path, "utf8"), skillMarkdown("First.", "Revision 1."));
  const after = await installedState(context);
  assert.equal(after, "installed@1");
  return { after };
});

for (const root of [".agents/skills", ".claude/skills", ".openbot/skills-disabled"]) {
  await scenario(`A save in ${root} during an update keeps the edit and the previous revision`, async (context) => {
    const { workspace, slug, skillId, service, library } = context;
    const input = { agentId: AGENT_ID, skillId };
    const disabled = root === ".openbot/skills-disabled";
    if (disabled) await Effect.runPromise(service.setEnabled({ ...input, enabled: false }));
    const lock = join(workspace, ".openbot/skills-lock.json");
    const before = await readFile(lock, "utf8");
    const edited = skillMarkdown("First.", "Saved during the update.");
    const next = skillMarkdown("First.", "Revision 2.");
    await writeFile(join(workspace, "source/SKILL.md"), next);
    await Effect.runPromise(library.revise(AGENT_ID, skillId, 1, "source"));
    const target = join(workspace, root, slug);
    context.editBeforeBackup(target, () => writeFile(join(target, "SKILL.md"), edited));
    const refusal = await failure(service.install(input));
    assert.equal(refusal, REFUSED);
    assert.equal(await readFile(lock, "utf8"), before);
    for (const folder of disabled ? [root] : [".agents/skills", ".claude/skills"]) {
      assert.deepEqual(await readdir(join(workspace, folder)), [slug]);
      assert.equal(
        await readFile(join(workspace, folder, slug, "SKILL.md"), "utf8"),
        folder === root ? edited : skillMarkdown("First.", "Revision 1."),
      );
    }
    assert.equal(await installedState(context), "modified@1");
    const updated = await Effect.runPromise(service.install({ ...input, replaceModified: true }));
    assert.equal(updated.enabled, !disabled);
    assert.equal(await readFile(join(workspace, root, slug, "SKILL.md"), "utf8"), next);
    return { refusal, afterConfirmation: await installedState(context) };
  });
}

await scenario("Rollback keeps edits made to both copies while the second one is staged", async (context) => {
  const { workspace, slug, skillId, service, library } = context;
  await writeFile(join(workspace, "source/SKILL.md"), skillMarkdown("First.", "Revision 2."));
  await Effect.runPromise(library.revise(AGENT_ID, skillId, 1, "source"));
  const edited = skillMarkdown("First.", "Saved to both copies.");
  context.editBeforeBackup(join(workspace, ".claude/skills", slug), () => writeCopies(context, "SKILL.md", edited));
  const refusal = await failure(service.install({ agentId: AGENT_ID, skillId }));
  assert.equal(refusal, REFUSED);
  for (const root of [".agents/skills", ".claude/skills"]) {
    assert.equal(await readFile(join(workspace, root, slug, "SKILL.md"), "utf8"), edited);
    assert.deepEqual(await readdir(join(workspace, root)), [slug]);
  }
  assert.equal(await installedState(context), "modified@1");
  return { refusal };
});

await scenario("A new file named constructor is a local edit", async (context) => {
  const { workspace, slug, skillId, service } = context;
  const target = join(workspace, ".claude/skills", slug);
  const added = join(target, "constructor");
  context.editBeforeBackup(target, () => writeFile(added, "Keep this file."));
  const refusal = await failure(service.install({ agentId: AGENT_ID, skillId }));
  assert.equal(refusal, REFUSED);
  assert.equal(await readFile(added, "utf8"), "Keep this file.");
  assert.equal(await installedState(context), "modified@1");
  return { refusal };
});

await scenario("An edit to a removed pack child rolls back the parent and both copies", async (context) => {
  const { workspace, slug, skillId, service, library } = context;
  const input = { agentId: AGENT_ID, skillId };
  const child = `${slug}-extra`;
  const parentText = skillMarkdown("First.", "Revision 2.");
  const childText = skillMarkdown("Extra.", "Child.");
  const bundle = zipSync({
    "SKILL.md": Buffer.from(parentText),
    [`skills/${child}/SKILL.md`]: Buffer.from(childText),
  });
  await Effect.runPromise(library.reviseFromBundle(skillId, 1, bundle));
  await Effect.runPromise(service.install(input));
  await Effect.runPromise(library.revise(AGENT_ID, skillId, 2, "source"));
  const edit = skillMarkdown("Extra.", "Edited child.");
  const target = join(workspace, ".claude/skills", child);
  context.editBeforeBackup(target, () => writeFile(join(target, "SKILL.md"), edit));
  const refusal = await failure(service.install(input));
  assert.equal(refusal, REFUSED);
  assert.equal(await installedState(context), "modified@2");
  for (const folder of [".agents/skills", ".claude/skills"]) {
    assert.equal(await readFile(join(workspace, folder, slug, "SKILL.md"), "utf8"), parentText);
    assert.equal(
      await readFile(join(workspace, folder, child, "SKILL.md"), "utf8"),
      folder === ".claude/skills" ? edit : childText,
    );
  }
  await Effect.runPromise(service.install({ ...input, replaceModified: true }));
  for (const folder of [".agents/skills", ".claude/skills"])
    assert.deepEqual(await readdir(join(workspace, folder)), [slug]);
  return { refusal, afterConfirmation: await installedState(context) };
});

await mkdir(".openbot-build", { recursive: true });
await writeFile(".openbot-build/skill-install-local-changes-e2e.json", `${JSON.stringify(report, null, 2)}\n`);
if (report.some((entry) => !entry.passed)) process.exitCode = 1;
