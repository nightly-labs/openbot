import assert from "node:assert/strict";
import { chmod, mkdir, mkdtemp, readFile, rm, stat, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { AgentSummary } from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { Effect, Result } from "effect";
import { CentralAuthManager } from "../src/main/central-auth-manager";
import { LocalSkillLibrary } from "../src/main/local-skill-library";
import { localSkillTools } from "../src/main/local-skill-tools";
import { SkillMarketplaceService } from "../src/main/skill-marketplace-service";

const AGENT_ID = "agent-24486";
const AGENTS_COPY = ".agents/skills";
const CLAUDE_COPY = ".claude/skills";
const ORIGINAL = skillMarkdown("Revision 1.");

interface Context {
  workspace: string;
  service: SkillMarketplaceService;
  skillId: string;
  slug: string;
}

function skillMarkdown(body: string): string {
  return `---\nname: Demo Skill\ndescription: First.\n---\n\n${body}\n`;
}

async function failure<A, E extends { cause: unknown }>(effect: Effect.Effect<A, E>): Promise<string | null> {
  const result = await Effect.runPromise(Effect.result(effect));
  if (Result.isSuccess(result)) return null;
  const cause = result.failure.cause;
  return cause instanceof Error ? cause.message : String(cause);
}

function copyPath(context: Context, copy: string, file = "SKILL.md"): string {
  return join(context.workspace, copy, context.slug, file);
}

async function readCopy(context: Context, copy: string, file = "SKILL.md"): Promise<string> {
  return readFile(copyPath(context, copy, file), "utf8");
}

async function setEnabled(context: Context, enabled: boolean): Promise<string | null> {
  return failure(context.service.setEnabled({ agentId: AGENT_ID, skillId: context.skillId, enabled }));
}

async function skillState(context: Context): Promise<string> {
  const [skill] = await Effect.runPromise(context.service.listInstalled(AGENT_ID));
  assert.ok(skill, "The agent has the skill.");
  return `${skill.enabled ? "on" : "off"}:${skill.state}`;
}

async function roundTrip(context: Context): Promise<Record<string, string | null>> {
  const disable = await setEnabled(context, false);
  assert.equal(disable, null);
  const off = await skillState(context);
  const enable = await setEnabled(context, true);
  assert.equal(enable, null);
  const on = await skillState(context);
  return { disable, off, enable, on };
}

const report: Array<{ name: string; passed: boolean; result?: Record<string, string | null>; error?: string }> = [];

async function scenario(name: string, run: (context: Context) => Promise<Record<string, string | null>>) {
  const root = await mkdtemp(join(tmpdir(), "openbot-skill-24486-"));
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
    await writeFile(join(workspace, "source/SKILL.md"), ORIGINAL);
    const created = await Effect.runPromise(
      localSkillTools(service).create({ agentId: AGENT_ID, sourcePath: "source" }),
    );
    const result = await run({ workspace, service, skillId: created.id, slug: created.slug });
    report.push({ name, passed: true, result });
  } catch (error) {
    report.push({ name, passed: false, error: error instanceof Error ? error.message : String(error) });
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}

await scenario("A A skill with no changes turns off and on", async (context) => {
  const result = await roundTrip(context);
  assert.equal(result.off, "off:installed");
  assert.equal(result.on, "on:installed");
  assert.equal(await readCopy(context, CLAUDE_COPY), ORIGINAL);
  return result;
});

await scenario("B The same change in both copies turns off and comes back", async (context) => {
  const edited = skillMarkdown("Edited in both copies.");
  for (const copy of [AGENTS_COPY, CLAUDE_COPY]) await writeFile(copyPath(context, copy), edited);
  const result = await roundTrip(context);
  assert.equal(result.off, "off:modified");
  assert.equal(result.on, "on:modified");
  for (const copy of [AGENTS_COPY, CLAUDE_COPY]) assert.equal(await readCopy(context, copy), edited);
  return result;
});

await scenario("C A change only in the Codex copy turns off and comes back", async (context) => {
  const edited = skillMarkdown("Edited by Codex.");
  await writeFile(copyPath(context, AGENTS_COPY), edited);
  const result = await roundTrip(context);
  assert.equal(result.on, "on:modified");
  for (const copy of [AGENTS_COPY, CLAUDE_COPY]) assert.equal(await readCopy(context, copy), edited);
  return result;
});

await scenario("D A change only in the Claude copy turns off and comes back", async (context) => {
  const edited = skillMarkdown("Edited by Claude.");
  await writeFile(copyPath(context, CLAUDE_COPY), edited);
  await writeFile(copyPath(context, CLAUDE_COPY, "run.sh"), "#!/bin/sh\necho run\n");
  await chmod(copyPath(context, CLAUDE_COPY, "run.sh"), 0o755);
  const result = await roundTrip(context);
  assert.equal(result.on, "on:modified");
  for (const copy of [AGENTS_COPY, CLAUDE_COPY]) {
    assert.equal(await readCopy(context, copy), edited);
    assert.ok((await stat(copyPath(context, copy, "run.sh"))).mode & 0o100, "The script stays executable.");
  }
  return { ...result, executable: "kept" };
});

await scenario("E Different changes in the two copies refuse and keep both", async (context) => {
  const codexEdit = skillMarkdown("Edited by Codex.");
  const claudeEdit = skillMarkdown("Edited by Claude.");
  await writeFile(copyPath(context, AGENTS_COPY), codexEdit);
  await writeFile(copyPath(context, CLAUDE_COPY), claudeEdit);
  const disable = await setEnabled(context, false);
  assert.equal(disable, sourceText("error.skill.disableDifferentChanges"));
  const state = await skillState(context);
  assert.equal(state, "on:modified");
  assert.equal(await readCopy(context, AGENTS_COPY), codexEdit);
  assert.equal(await readCopy(context, CLAUDE_COPY), claudeEdit);
  return { disable, state };
});

await scenario("F A changed copy with a symbolic link refuses and stays", async (context) => {
  await symlink("SKILL.md", copyPath(context, CLAUDE_COPY, "link.md"));
  const disable = await setEnabled(context, false);
  assert.equal(disable, sourceText("error.skill.symlinks"));
  const state = await skillState(context);
  assert.equal(state, "on:modified");
  assert.equal(await readCopy(context, CLAUDE_COPY, "link.md"), ORIGINAL);
  return { disable, state };
});

await scenario("G A copy with a missing file next to a changed copy refuses and keeps both", async (context) => {
  const edited = skillMarkdown("Edited by Claude.");
  await writeFile(copyPath(context, CLAUDE_COPY), edited);
  await rm(copyPath(context, AGENTS_COPY));
  const disable = await setEnabled(context, false);
  assert.equal(disable, sourceText("error.skill.disableNeedsRepair"));
  const state = await skillState(context);
  assert.equal(state, "on:modified");
  assert.equal(await readCopy(context, CLAUDE_COPY), edited);
  return { disable, state };
});

await scenario(
  "H The same change with an executable file in one copy turns off and keeps the mode",
  async (context) => {
    const edited = skillMarkdown("Edited in both copies.");
    for (const copy of [AGENTS_COPY, CLAUDE_COPY]) {
      await writeFile(copyPath(context, copy), edited);
      await writeFile(copyPath(context, copy, "run.sh"), "#!/bin/sh\necho run\n");
    }
    await chmod(copyPath(context, CLAUDE_COPY, "run.sh"), 0o755);
    const result = await roundTrip(context);
    assert.equal(result.on, "on:modified");
    for (const copy of [AGENTS_COPY, CLAUDE_COPY]) {
      assert.equal(await readCopy(context, copy), edited);
      assert.ok((await stat(copyPath(context, copy, "run.sh"))).mode & 0o100, "The script stays executable.");
    }
    return { ...result, executable: "kept" };
  },
);

await mkdir(".openbot-build", { recursive: true });
await writeFile(".openbot-build/skill-disable-local-changes-e2e.json", `${JSON.stringify(report, null, 2)}\n`);
if (report.some((entry) => !entry.passed)) process.exitCode = 1;
