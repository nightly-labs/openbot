import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import type { AgentClient } from "../src/backend/agent-client";
import { resolvePiCli } from "../src/backend/cli";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { confineSpawnTarget, piStatePaths, WORKSPACE_ONLY_HINT } from "../src/backend/process-confinement";
import { getArray, getString } from "../src/backend/protocol";
import { requireProviderDriver } from "../src/backend/provider-drivers";
import { runTurn, startThread, stopClients } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/pi-workspace-only-smoke");
const SANDBOX_FAILURE = /Credential store read failed|EPERM|Operation not permitted|\.lock/u;

interface TurnCase {
  authJson: string | null;
  models?: string[];
  status?: string | null;
  errors: string[];
  agentFolderAfter?: string[];
}

interface Probe {
  command: string;
  expected: "allowed" | "denied";
  status: number | null;
}

interface ExtensionCase {
  confined: boolean;
  write: "atLoad" | "later";
  startError: string | null;
  stateWritten: boolean;
}

interface Report {
  passed: boolean;
  piVersion?: string;
  turns: TurnCase[];
  extensionCases: ExtensionCase[];
  probes?: Probe[];
  failure?: string;
}

await mkdir(OUT, { recursive: true });
const root = await mkdtemp(join(OUT, "run-"));
const agentDirectory = join(root, "pi-agent");
const workspace = join(root, "workspace");
const confinement = { writableRoots: [workspace] };
const report: Report = { passed: false, turns: [], extensionCases: [] };
const clients: AgentClient[] = [];

async function startDeepSeekClient(confined: boolean): Promise<AgentClient> {
  const cli = await runCauseEffect(resolvePiCli({ bundledExecutable: process.env.PI_CLI }));
  report.piVersion = cli.version;
  const client = requireProviderDriver("deepseek").createClient(
    cli,
    60_000,
    { apiKey: () => "sk-openbot-smoke-not-valid", customProviders: () => [], mcpServers: () => [] },
    confined ? confinement : undefined,
  );
  clients.push(client);
  client.start();
  return client;
}

async function listedModels(client: AgentClient): Promise<string[]> {
  const listed = await runCauseEffect(client.request("model/list", {}, (value) => value));
  return getArray(listed, "data").flatMap((model) => getString(model, "model") ?? []);
}

function stateStoreExtension(statePath: string, write: ExtensionCase["write"]): string {
  const store = `writeFileSync(${JSON.stringify(statePath)}, "state")`;
  return `import { writeFileSync } from "node:fs";
export default function () {
  ${write === "atLoad" ? `${store};` : `setTimeout(() => ${store}, 0);`}
}
`;
}

async function runStateStoreExtension(confined: boolean, write: ExtensionCase["write"]): Promise<void> {
  const statePath = join(root, "extension-state", "store.db");
  const result: ExtensionCase = { confined, write, startError: null, stateWritten: false };
  report.extensionCases.push(result);
  await rm(agentDirectory, { recursive: true, force: true });
  await rm(dirname(statePath), { recursive: true, force: true });
  await mkdir(join(agentDirectory, "extensions"), { recursive: true });
  await mkdir(dirname(statePath), { recursive: true });
  await writeFile(join(agentDirectory, "settings.json"), "{}\n");
  await writeFile(join(agentDirectory, "extensions", "state-store.ts"), stateStoreExtension(statePath, write));
  const client = await startDeepSeekClient(confined);
  try {
    const [model] = await listedModels(client);
    assert.ok(model, "The deepseek row lists no models.");
    await startThread(client, { cwd: workspace, model });
  } catch (error) {
    result.startError = error instanceof Error ? error.message : String(error);
  }
  await stopClients([client]);
  result.stateWritten = existsSync(statePath);

  if (confined) {
    assert.ok(result.startError?.includes(WORKSPACE_ONLY_HINT), "A denied extension write must name Workspace only.");
    assert.equal(result.stateWritten, false);
  } else {
    assert.equal(result.startError, null);
    assert.equal(result.stateWritten, true);
  }
}

async function runPi(turn: TurnCase): Promise<void> {
  report.turns.push(turn);
  await rm(agentDirectory, { recursive: true, force: true });
  await mkdir(agentDirectory, { recursive: true });
  await writeFile(join(agentDirectory, "settings.json"), "{}\n");
  if (turn.authJson !== null) await writeFile(join(agentDirectory, "auth.json"), turn.authJson);
  const client = await startDeepSeekClient(true);
  client.on("notification", (notification) => {
    if (notification.method === "error") turn.errors.push(JSON.stringify(notification.params));
  });
  client.on("diagnostic", (text: string) => turn.errors.push(text));
  turn.models = await listedModels(client);
  const model = turn.models[0];
  assert.ok(model, "The deepseek row lists no models.");
  const thread = await startThread(client, { cwd: workspace, model });
  const result = await runTurn(client, thread, { text: "Say OK.", timeoutMs: 120_000 });
  turn.status = result.status;
  await stopClients([client]);
  turn.agentFolderAfter = (await readdir(agentDirectory)).sort();

  assert.ok(result.error, "A key that is not valid must stop the turn.");
  for (const error of turn.errors) assert.doesNotMatch(error, SANDBOX_FAILURE);
  assert.ok(
    turn.errors.some((error) => error.includes("DeepSeek refused")),
    "The turn must reach DeepSeek.",
  );
  assert.equal(await readFile(join(agentDirectory, "auth.json"), "utf8"), turn.authJson ?? "{}");
  assert.equal(await readFile(join(agentDirectory, "settings.json"), "utf8"), "{}\n");
  assert.ok(!turn.agentFolderAfter.some((name) => name.endsWith(".lock")), "Pi must remove its locks.");
}

try {
  if (process.platform !== "darwin") throw new Error("Workspace only runs only on macOS.");
  await mkdir(workspace, { recursive: true });
  process.env.PI_CODING_AGENT_DIR = agentDirectory;
  await runPi({ authJson: "{}", errors: [] });
  await runPi({ authJson: null, errors: [] });
  await runStateStoreExtension(true, "atLoad");
  await runStateStoreExtension(true, "later");
  await runStateStoreExtension(false, "atLoad");

  const state = piStatePaths({ PI_CODING_AGENT_DIR: agentDirectory });
  const lock = join(agentDirectory, "auth.json.lock");
  const checks: [string[], Probe["expected"]][] = [
    [["/bin/mkdir", lock], "allowed"],
    [[process.execPath, "-e", "require('fs').utimesSync(process.argv[1], new Date(), new Date())", lock], "allowed"],
    [["/bin/mkdir", join(lock, "inside")], "denied"],
    [["/usr/bin/touch", join(lock, "file")], "denied"],
    [["/bin/rmdir", lock], "allowed"],
    [["/bin/ln", "-s", root, lock], "denied"],
    [["/usr/bin/touch", lock], "denied"],
    [["/bin/sh", "-c", `printf x > ${JSON.stringify(join(agentDirectory, "auth.json"))}`], "denied"],
    [["/bin/sh", "-c", `printf x > ${JSON.stringify(join(agentDirectory, "settings.json"))}`], "denied"],
    [["/bin/mkdir", join(agentDirectory, "models.json.lock")], "denied"],
    [["/bin/mkdir", join(agentDirectory, "settings.json.lock")], "allowed"],
    [["/bin/mkdir", join(agentDirectory, "trust.json.lock")], "allowed"],
    [["/bin/mkdir", join(agentDirectory, "models-store.json.lock")], "allowed"],
    [["/bin/sh", "-c", `printf x > ${JSON.stringify(join(agentDirectory, "models-store.json"))}`], "denied"],
  ];
  report.probes = checks.map(([[command = "", ...args], expected]) => {
    const target = confineSpawnTarget({ command, args, windowsVerbatimArguments: false }, confinement, state);
    const { status } = spawnSync(target.command, target.args, { stdio: "ignore" });
    return { command: [command, ...args].join(" "), expected, status };
  });
  for (const probe of report.probes)
    assert.equal(probe.status === 0, probe.expected === "allowed", `${probe.expected}: ${probe.command}`);
  assert.equal(await readFile(join(agentDirectory, "auth.json"), "utf8"), "{}");
  assert.ok(!existsSync(join(agentDirectory, "models.json.lock")));

  report.passed = true;
} catch (error) {
  report.failure = error instanceof Error ? (error.stack ?? error.message) : String(error);
  process.exitCode = 1;
} finally {
  await stopClients(clients);
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
}
