import assert from "node:assert/strict";
import { chmod, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { Effect, Schema } from "effect";
import { ConversationRuntime } from "../src/backend/agent/conversation-runtime";
import { ProviderRuntime } from "../src/backend/agent/provider-runtime";
import { AgentStore } from "../src/backend/agent-store";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { OpenBotDatabase } from "../src/backend/openbot-database";
import { BUILT_IN_PROVIDER_DRIVERS, NO_PROVIDER_CREDENTIALS } from "../src/backend/provider-drivers";
import { completeLines } from "./complete-lines";

const OUT = resolve(import.meta.dirname, "../.openbot-build/antigravity-variable-key-e2e");
const FAKE_VERSION = "1.5.30";
const SAVED_KEY = "saved-key-31617";
const VARIABLE_KEY = "variable-key-31617";
const decodeRateLimits = Schema.decodeUnknownSync(Schema.Struct({ rateLimits: Schema.Unknown }));
const decodeAccount = Schema.decodeUnknownSync(
  Schema.Struct({ account: Schema.NullOr(Schema.Struct({ email: Schema.NullOr(Schema.String) })) }),
);

const FAKE_AGY = `#!/usr/bin/env node
const fs = require("node:fs");
const NL = String.fromCharCode(10);
const log = (entry) => fs.appendFileSync(process.env.FAKE_AGY_LOG, JSON.stringify({ pid: process.pid, ...entry }) + NL);
if (process.argv[2] === "--version") {
  process.stdout.write("${FAKE_VERSION}" + NL);
  process.exit(0);
}
if (process.argv[2] !== "acp") {
  log({ usage: process.argv.slice(2) });
  process.exit(1);
}
log({ start: true, key: process.env.GEMINI_API_KEY ?? null });
const write = (message) => process.stdout.write(JSON.stringify({ jsonrpc: "2.0", ...message }) + NL);
let buffer = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", (chunk) => {
  buffer += chunk;
  let index;
  while ((index = buffer.indexOf(NL)) >= 0) {
    const line = buffer.slice(0, index);
    buffer = buffer.slice(index + 1);
    if (!line.trim()) continue;
    const message = JSON.parse(line);
    if (message.id === undefined) continue;
    if (message.method === "authenticate") log({ authenticate: message.params.methodId });
    if (message.method === "initialize") {
      write({ id: message.id, result: { protocolVersion: 1, agentCapabilities: {}, authMethods: [
        { id: "oauth-personal", name: "Google" },
        { id: "gemini-api-key", name: "Gemini API key" },
      ] } });
    } else if (message.method === "session/new") {
      write({ id: message.id, result: {
        sessionId: "s-" + message.id,
        models: { availableModels: [{ modelId: "gemini-fake", name: "Gemini Fake" }], currentModelId: "gemini-fake" },
      } });
    } else write({ id: message.id, result: {} });
  }
});
setInterval(() => {}, 1000);
`;

interface LogEntry {
  pid: number;
  start?: boolean;
  key?: string | null;
  authenticate?: string;
  usage?: string[];
}

interface CaseResult {
  state: string | undefined;
  startKey: string | null | undefined;
  authenticate: string[];
  usageRuns: number;
  rateLimits?: unknown;
  email?: unknown;
}

const root = await mkdtemp(join(tmpdir(), "openbot-antigravity-variable-key-e2e-"));
const report: { passed: boolean; cases: Record<string, CaseResult> } = { passed: false, cases: {} };
const pids = new Set<number>();
process.env.GEMINI_HOME = join(root, "gemini");

async function readLog(path: string): Promise<LogEntry[]> {
  const text = await readFile(path, "utf8").catch(() => "");
  return completeLines(text)
    .filter(Boolean)
    .map((line) => JSON.parse(line));
}

function runtime(name: string, savedKey: string | null, variables: Record<string, string>, executable: string) {
  const store = new AgentStore(
    join(root, name, "profile"),
    join(root, name, "home"),
    new OpenBotDatabase(join(root, name, "profile")),
  );
  return new ProviderRuntime({
    offProviders: BUILT_IN_PROVIDER_DRIVERS.map((driver) => driver.id).filter((id) => id !== "antigravity"),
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
      sharedRoot: () => join(root, name, "shared"),
      onProviderResumed: () => undefined,
      onProviderActivated: () => Effect.void,
      captureConfigRevision: () => 0,
    },
    emit: () => undefined,
    emitError: () => undefined,
    requestTimeoutMs: 5_000,
    preferredProvider: "antigravity",
    clientFactory: null,
    bundledExecutables: { antigravity: executable },
    credentials: {
      ...NO_PROVIDER_CREDENTIALS,
      apiKey: (provider) => (provider === "antigravity" ? savedKey : null),
      providerEnvironment: (provider) => (provider === "antigravity" ? variables : {}),
      providerTempDirectory: join(root, name, "temp"),
    },
    redactMcp: (text) => text,
  });
}

async function runCase(
  name: string,
  savedKey: string | null,
  variables: Record<string, string>,
  executable: string,
  readUsage: boolean,
): Promise<CaseResult> {
  const log = join(root, `${name}.jsonl`);
  process.env.FAKE_AGY_LOG = log;
  const providers = runtime(name, savedKey, variables, executable);
  try {
    await runCauseEffect(providers.ensureProvider("antigravity"));
    const result: CaseResult = {
      state: providers.status().providers?.find((row) => row.id === "antigravity")?.state,
      startKey: undefined,
      authenticate: [],
      usageRuns: 0,
    };
    if (readUsage) {
      const client = providers.clientFor("antigravity");
      assert.ok(client, `${name}: the started provider has a client`);
      result.rateLimits = (
        await Effect.runPromise(client.request("account/rateLimits/read", {}, decodeRateLimits))
      ).rateLimits;
      result.email =
        (await Effect.runPromise(client.request("account/read", {}, decodeAccount))).account?.email ?? null;
    }
    const entries = await readLog(log);
    for (const entry of entries) pids.add(entry.pid);
    result.startKey = entries.find((entry) => entry.start)?.key;
    result.authenticate = entries.flatMap((entry) => (entry.authenticate ? [entry.authenticate] : []));
    result.usageRuns = entries.filter((entry) => entry.usage).length;
    report.cases[name] = result;
    return result;
  } finally {
    for (const client of await runCauseEffect(providers.dispose())) await runCauseEffect(client.stop());
  }
}

try {
  const executable = join(root, "agy", FAKE_VERSION, "bin", "antigravity");
  await mkdir(join(root, "agy", FAKE_VERSION, "bin"), { recursive: true });
  await writeFile(executable, FAKE_AGY);
  await chmod(executable, 0o755);

  const variable = await runCase("variable", SAVED_KEY, { GEMINI_API_KEY: VARIABLE_KEY }, executable, true);
  assert.equal(variable.state, "available");
  assert.equal(variable.startKey, VARIABLE_KEY, "the process gets the key of the variable");
  assert.deepEqual(variable.authenticate, ["gemini-api-key"], "the variable key starts the API key sign-in");
  assert.equal(variable.rateLimits, null, "a key shows no Google plan usage");
  assert.equal(variable.usageRuns, 0, "a key reads no Google plan usage");
  assert.equal(variable.email, null, "a key shows no Google account");

  const saved = await runCase("saved", SAVED_KEY, {}, executable, false);
  assert.equal(saved.startKey, SAVED_KEY);
  assert.deepEqual(saved.authenticate, ["gemini-api-key"], "a saved key still starts the API key sign-in");

  const gateway = await runCase(
    "gateway",
    SAVED_KEY,
    { GEMINI_API_KEY: VARIABLE_KEY, AGY_LLM_GATEWAY_URL: "http://127.0.0.1:9" },
    executable,
    false,
  );
  assert.deepEqual(gateway.authenticate, [], "a gateway keeps its own sign-in");

  const padded = await runCase("padded", null, { GEMINI_API_KEY: ` ${VARIABLE_KEY} ` }, executable, false);
  assert.equal(padded.startKey, VARIABLE_KEY, "the process gets the key without the spaces around it");
  assert.deepEqual(padded.authenticate, ["gemini-api-key"]);

  const empty = await runCase("empty", SAVED_KEY, { GEMINI_API_KEY: " " }, executable, false);
  assert.deepEqual(empty.authenticate, [], "an empty variable is no key");

  const none = await runCase("none", null, {}, executable, false);
  assert.equal(none.startKey, null);
  assert.deepEqual(none.authenticate, [], "with no key, Gemini keeps the Google sign-in");

  report.passed = true;
} finally {
  for (const pid of pids) {
    try {
      process.kill(pid);
    } catch {}
  }
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
}
process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
