import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { McpServerConfig } from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { Effect } from "effect";
import { ConversationRuntime } from "../src/backend/agent/conversation-runtime";
import { ProviderRuntime } from "../src/backend/agent/provider-runtime";
import { AgentStore } from "../src/backend/agent-store";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { OpenBotDatabase } from "../src/backend/openbot-database";
import { BUILT_IN_PROVIDER_DRIVERS, NO_PROVIDER_CREDENTIALS } from "../src/backend/provider-drivers";
import { installFakeAgent, readJsonl } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/devin-mcp-stderr-e2e");
const WAIT_MS = 30_000;

const TOOL_CALL_LINES = [
  "WARN toolbox::tools::mcp: MCP operation failed on cached service for 'engram', retrying with fresh connection: Mcp error: -32602: invalid params",
  "ERROR toolbox::tools::mcp::call_tool: MCP tool 'read_note' on server 'engram' returned an error: missing required argument 'id'",
  "ERROR toolbox::tools::mcp::call_tool: MCP tool 'query' returned an error: query allowance exceeded server=notion",
  "ERROR toolbox::tools::mcp::call_tool: MCP tool 'run_job' on server 'notion' returned an error: the job server was not started",
];
const START_LINES = [
  "ERROR toolbox::tools::mcp: Failed to list MCP tools for 'files': connection closed: initialize response",
  "ERROR toolbox::tools::mcp: Error connecting to MCP server 'drive': Connection closed",
];
const STARTED_SERVERS = ["engram", "notion"];
const FAILED_SERVERS = ["drive", "files"];

interface Report {
  passed: boolean;
  stderrWritten?: number | undefined;
  errors: { code: string; text: string }[];
  failure?: string;
}

function stdioServer(name: string): McpServerConfig {
  return {
    id: name,
    name,
    transport: "stdio",
    enabled: true,
    command: "node",
    args: [],
    env: [],
    envPassthrough: [],
    workingDirectory: "",
    url: "",
    headers: [],
  };
}

const root = await mkdtemp(join(tmpdir(), "openbot-devin-mcp-stderr-e2e-"));
const report: Report = { passed: false, errors: [] };

async function waitFor(label: string, check: () => boolean): Promise<void> {
  const deadline = Date.now() + WAIT_MS;
  while (!check()) {
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${label}.`);
    await new Promise((resume) => setTimeout(resume, 50));
  }
}

const log = join(root, "fake.jsonl");
const executable = join(root, "devin", "bin", "devin");
await installFakeAgent(executable, "devin-mcp-stderr", {
  FAKE_LOG: log,
  FAKE_STDERR_LINES: JSON.stringify([...TOOL_CALL_LINES, ...START_LINES]),
});
const store = new AgentStore(join(root, "profile"), join(root, "home"), new OpenBotDatabase(join(root, "profile")));
const providers = new ProviderRuntime({
  offProviders: BUILT_IN_PROVIDER_DRIVERS.map((driver) => driver.id).filter((id) => id !== "devin"),
  conversation: new ConversationRuntime(
    store,
    () => undefined,
    () => store.list(),
  ),
  hooks: {
    bindClient: () => undefined,
    onProvidersReady: () => Effect.void,
    onProviderLost: () => undefined,
    onClientStopped: () => Effect.void,
    isStopping: () => false,
    isProviderBusy: () => false,
    isAgentBusy: () => false,
    isProviderAssigned: () => true,
    onAgentClientLost: () => Effect.void,
    sharedRoot: () => join(root, "shared"),
    onProviderResumed: () => undefined,
    onProviderActivated: () => Effect.void,
    captureConfigRevision: () => 0,
  },
  emit: () => undefined,
  emitError: (code, error) =>
    report.errors.push({ code, text: error instanceof Error ? error.message : String(error) }),
  requestTimeoutMs: 10_000,
  preferredProvider: "devin",
  clientFactory: null,
  bundledExecutables: { devin: executable },
  saveInstalledCliChoice: () => Effect.void,
  credentials: {
    ...NO_PROVIDER_CREDENTIALS,
    providerTempDirectory: join(root, "temp"),
    mcpServers: () => [...STARTED_SERVERS, ...FAILED_SERVERS].map(stdioServer),
  },
  redactMcp: (text) => text,
});

const startErrors = () => report.errors.filter((error) => error.code === "mcp_server_not_started");

try {
  await runCauseEffect(providers.ensureProvider("devin").pipe(Effect.ignore));
  await waitFor(
    "the start failures of the drive and files servers",
    () => startErrors().length >= FAILED_SERVERS.length,
  );
  report.stderrWritten = (await readJsonl<{ event: string; count: number }>(log)).find(
    (entry) => entry.event === "stderr-written",
  )?.count;
  assert.equal(
    report.stderrWritten,
    TOOL_CALL_LINES.length + START_LINES.length,
    "The fake Devin wrote every stderr line.",
  );
  assert.deepEqual(
    startErrors()
      .map((error) => error.text)
      .sort(),
    FAILED_SERVERS.map((name) => sourceText("error.backend.mcpServerFailedInProvider", { provider: "Devin", name })),
    "Only the servers that did not start get the start failure message.",
  );
  assert.ok(
    report.errors.every((error) => STARTED_SERVERS.every((name) => !error.text.includes(` ${name}.`))),
    "A failed MCP tool call shows no error.",
  );
  report.passed = true;
} catch (error) {
  report.failure = error instanceof Error ? (error.stack ?? error.message) : String(error);
  process.exitCode = 1;
} finally {
  for (const client of await runCauseEffect(providers.dispose())) await runCauseEffect(client.stop());
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
}

process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
