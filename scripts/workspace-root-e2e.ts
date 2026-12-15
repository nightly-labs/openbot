import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { mkdir, mkdtemp, rename, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, parse, resolve } from "node:path";
import { AgentStore } from "../src/backend/agent-store";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { OpenBotDatabase } from "../src/backend/openbot-database";
import { WorkspaceRootPreferenceStore } from "../src/main/workspace-root-preference-store";

const OUT = resolve(import.meta.dirname, "../.openbot-build/workspace-root-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-workspace-root-e2e-"));
const defaultRoot = join(root, "home", "OpenBot");
const customRoot = join(root, "custom");
const movedRoot = join(root, "moved");
const preferencePath = join(root, "user-data", "workspace-root.json");
const databases: OpenBotDatabase[] = [];
const report: { passed: boolean; steps: { name: string; passed: boolean; error?: string }[] } = {
  passed: false,
  steps: [],
};

async function step(name: string, check: () => unknown | Promise<unknown>): Promise<void> {
  process.stdout.write(`- ${name}\n`);
  try {
    await check();
    report.steps.push({ name, passed: true });
  } catch (error) {
    report.steps.push({ name, passed: false, error: error instanceof Error ? error.message : String(error) });
    throw error;
  }
}

function agentStore(openbotRoot: string): AgentStore {
  const database = new OpenBotDatabase(join(root, "user-data"));
  databases.push(database);
  return new AgentStore(join(root, "user-data"), join(root, "home"), database, undefined, openbotRoot);
}

async function preference() {
  const store = new WorkspaceRootPreferenceStore(preferencePath, defaultRoot);
  await runCauseEffect(store.load());
  store.activate(store.savedRoot, true);
  return store;
}

try {
  await mkdir(dirname(preferencePath), { recursive: true });
  const initial = await preference();

  await step("The default root survives a restart", () => {
    assert.equal(initial.preference.root, defaultRoot);
    assert.equal(initial.preference.activeRoot, defaultRoot);
  });

  await step("Saving a selection does not change the active root", async () => {
    const saved = await runCauseEffect(initial.set({ root: customRoot }));
    const reloaded = await preference();
    assert.equal(saved.activeRoot, defaultRoot);
    assert.equal(saved.root, customRoot);
    assert.equal(reloaded.preference.root, customRoot);
    assert.equal(reloaded.preference.activeRoot, customRoot);
  });

  const seed = agentStore(defaultRoot);
  let agentId = "";

  await step("An existing agent keeps its unmoved workspace", async () => {
    await runCauseEffect(seed.initialize());
    const agent = await runCauseEffect(
      seed.createAgent({ name: "Root writer", description: "", avatarSeed: "root-writer", avatarHue: null }),
    );
    agentId = agent.id;
    await mkdir(agent.workspacePath, { recursive: true });
    await writeFile(join(agent.workspacePath, "marker.txt"), "keep-me\n");
    seed.database.close();

    const configured = agentStore(customRoot);
    await runCauseEffect(configured.initialize());
    assert.equal(configured.get(agentId)?.workspacePath, agent.workspacePath);
    assert.equal(configured.sharedRoot, join(customRoot, "Shared"));
    const created = await runCauseEffect(
      configured.createAgent({ name: "New root", description: "", avatarSeed: "new-root", avatarHue: null }),
    );
    assert.equal(created.workspacePath, join(customRoot, "Agents", created.id));
    configured.database.close();
  });

  await step("A workspace moved before startup is linked to the new root", async () => {
    await mkdir(movedRoot, { recursive: true });
    await rename(join(defaultRoot, "Agents"), join(movedRoot, "Agents"));
    const moved = agentStore(movedRoot);
    await runCauseEffect(moved.initialize());
    const agent = moved.get(agentId);
    assert.ok(agent);
    assert.equal(agent.workspacePath, join(movedRoot, "Agents", agentId));
    assert.equal(readFileSync(join(agent.workspacePath, "marker.txt"), "utf8"), "keep-me\n");
    assert.equal(moved.sharedRoot, join(movedRoot, "Shared"));
    moved.database.close();
  });

  await step("Workspace path validation leaves the saved root unchanged", async () => {
    const file = join(root, "not-a-directory");
    await writeFile(file, "file\n");
    await assert.rejects(runCauseEffect(initial.set({ root: "relative/path" })));
    await assert.rejects(runCauseEffect(initial.set({ root: file })));
    await assert.rejects(runCauseEffect(initial.set({ root: parse(process.cwd()).root })));
    assert.equal(initial.preference.root, customRoot);
    const defaultAgain = await runCauseEffect(initial.set({ root: defaultRoot }));
    assert.equal(defaultAgain.root, defaultRoot);
  });

  report.passed = true;
} catch (error) {
  if (report.steps.every((entry) => entry.passed))
    report.steps.push({ name: "run", passed: false, error: error instanceof Error ? error.message : String(error) });
} finally {
  for (const database of databases) {
    try {
      database.close();
    } catch {}
  }
  await rm(root, { recursive: true, force: true }).catch(() => undefined);
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
}

if (!report.passed) process.exitCode = 1;
