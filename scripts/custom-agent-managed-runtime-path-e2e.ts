import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { Effect } from "effect";
import lockValue from "../native-runtime.lock.json";
import { resolveAgentCommand } from "../src/backend/acp-agent-command";
import type { AgentClient } from "../src/backend/agent-client";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { requireProviderDriver } from "../src/backend/provider-drivers";
import { createCustomAgentChanges, resolveCustomAgentCommand } from "../src/main/custom-agent-changes";
import { CustomAgentStore } from "../src/main/custom-agent-store";
import { ProviderRuntimeManager } from "../src/main/provider-runtime-manager";
import { parseAgentRuntimeLock } from "./agent-runtime-lock";
import { stopClients, xorCipher } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/custom-agent-managed-runtime-path-e2e");
const LICENSE = "fake OpenCode license\n";
const OLD_VERSION = "0.0.1";

const baseLock = parseAgentRuntimeLock(lockValue);
const pinnedVersion = baseLock.opencode.version;

const fakeAgent = `#!${process.execPath}
if (process.argv.includes("--version")) {
  process.stdout.write("${pinnedVersion}" + String.fromCharCode(10));
  process.exit(0);
}
const NL = String.fromCharCode(10);
let buffer = "";
const write = (message) => process.stdout.write(JSON.stringify({ jsonrpc: "2.0", ...message }) + NL);
process.stdin.setEncoding("utf8");
process.stdin.on("data", (chunk) => {
  buffer += chunk;
  let index;
  while ((index = buffer.indexOf(NL)) >= 0) {
    const line = buffer.slice(0, index);
    buffer = buffer.slice(index + 1);
    if (line.trim()) handle(JSON.parse(line));
  }
});
function handle(message) {
  if (message.id === undefined) return;
  if (message.method === "initialize") {
    write({ id: message.id, result: { protocolVersion: 1, agentInfo: { name: "fake", version: "1.0.0" }, agentCapabilities: {} } });
    return;
  }
  if (message.method === "session/new") {
    write({ id: message.id, result: { sessionId: "s-1", models: { availableModels: [{ modelId: "fast", name: "Fast" }], currentModelId: "fast" } } });
    return;
  }
  write({ id: message.id, result: {} });
}
setInterval(() => {}, 1000);
`;

const sha256 = (text: string) => createHash("sha256").update(text).digest("hex");

type OpencodeTarget = keyof typeof baseLock.opencode.artifacts;

function isOpencodeTarget(value: string): value is OpencodeTarget {
  return Object.hasOwn(baseLock.opencode.artifacts, value);
}

interface Report {
  passed: boolean;
  installedVersion?: string | null;
  plainLookupOfOldPath?: string | null;
  listedCommand?: string | null;
  checkAgentName?: string;
  models?: unknown;
  outsideRoot?: string | null;
  otherFile?: string | null;
  error?: string;
}

const report: Report = { passed: false };
const root = await mkdtemp(join(tmpdir(), "openbot-custom-agent-managed-path-e2e-"));
const managers: ProviderRuntimeManager[] = [];
const clients: AgentClient[] = [];

try {
  const runtimesRoot = join(root, "provider-runtimes");
  const probe = new ProviderRuntimeManager({ root: runtimesRoot, isProviderOn: () => false });
  const installed = probe.executablePath("opencode");
  assert.ok(installed, "this platform has a managed OpenCode");
  const installRoot = dirname(dirname(installed));
  const targetRoot = dirname(installRoot);
  const target = basename(targetRoot);
  assert.ok(isOpencodeTarget(target), "the store folder names an OpenCode target");
  const executable = basename(installed);

  await mkdir(join(installRoot, "bin"), { recursive: true });
  await writeFile(installed, fakeAgent, { mode: 0o755 });
  await writeFile(join(installRoot, "LICENSE"), LICENSE);
  const lock = structuredClone(baseLock);
  lock.opencode.artifacts[target].binarySha256 = sha256(fakeAgent);
  lock.opencode.licenseSha256 = sha256(LICENSE);

  const manager = new ProviderRuntimeManager({
    root: runtimesRoot,
    isProviderOn: (provider) => provider === "opencode",
    lock,
    fetchImpl: async () => {
      throw new TypeError("fetch failed");
    },
  });
  managers.push(manager);
  await runCauseEffect(manager.initialize());
  const status = manager.getStatus().providers.opencode;
  report.installedVersion = status.version;
  assert.equal(status.phase, "ready", "the managed OpenCode is ready");
  assert.equal(status.version, pinnedVersion, "the managed OpenCode runs the pinned version");

  const oldPath = join(targetRoot, OLD_VERSION, "bin", executable);
  report.plainLookupOfOldPath = await runCauseEffect(resolveAgentCommand(oldPath));
  assert.equal(report.plainLookupOfOldPath, null, "Precondition: the removed version folder is not on disk.");

  const resolveCommand = resolveCustomAgentCommand((command) => manager.installedExecutableFor(command));
  const store = new CustomAgentStore({
    path: join(root, "custom-agents.json"),
    cipher: xorCipher,
    resolve: (command) => resolveCommand(command).pipe(Effect.orElseSucceed(() => null)),
  });
  await runCauseEffect(store.load());
  await runCauseEffect(
    store.save({ id: "alpha", name: "Alpha", command: oldPath, args: ["acp"], env: [], usagePrompt: null }),
  );
  const listed = await runCauseEffect(store.list());
  report.listedCommand = listed[0]?.resolvedCommand ?? null;
  assert.equal(listed[0]?.command, oldPath, "the saved command does not change");
  assert.equal(report.listedCommand, installed, "the list finds the installed version");

  const unused = () => Effect.die(new Error("Check agent changes no agent."));
  const changes = createCustomAgentChanges({
    service: {
      saveCustomAgent: unused,
      removeCustomAgent: unused,
      reloadCustomAgents: unused,
      customAgentUsage: unused,
    },
    customAgents: store,
    resolve: resolveCommand,
  });
  const check = await runCauseEffect(changes.check({ command: oldPath, args: ["acp"], env: [] }));
  report.checkAgentName = check.agentName;
  assert.equal(check.agentName, "fake", "Check agent starts the installed version");

  const driver = requireProviderDriver("acp");
  const context = {
    apiKey: () => null,
    customProviders: () => [],
    mcpServers: () => [],
    customAgents: () => store.configs(),
    resolveCustomAgentCommand: resolveCommand,
  };
  const cli = await runCauseEffect(driver.resolveCli());
  const client = driver.createClient(cli, 20_000, context, undefined);
  clients.push(client);
  client.start();
  const models = await runCauseEffect(client.request("model/list", {}, (value) => value));
  report.models = models;
  assert.ok(JSON.stringify(models).includes('"alpha/fast"'), "the agent starts and lists its model");

  report.outsideRoot = await runCauseEffect(
    resolveCommand(join(targetRoot, OLD_VERSION, "..", "..", "..", "elsewhere", OLD_VERSION, "bin", executable)),
  );
  assert.equal(report.outsideRoot, null, "a path outside the managed folder stays missing");
  report.otherFile = await runCauseEffect(resolveCommand(join(targetRoot, OLD_VERSION, "bin", "other-program")));
  assert.equal(report.otherFile, null, "another file name in an old version folder stays missing");

  report.passed = true;
} catch (error) {
  report.error = error instanceof Error ? error.message : String(error);
} finally {
  await stopClients(clients);
  for (const manager of managers) await runCauseEffect(manager.stop()).catch(() => undefined);
  await rm(root, { recursive: true, force: true });
}

await mkdir(OUT, { recursive: true });
await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
process.exit(report.passed ? 0 : 1);
