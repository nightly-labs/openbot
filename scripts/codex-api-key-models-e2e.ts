import { mkdirSync, writeFileSync } from "node:fs";
import { chmod, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { Effect } from "effect";

const OUT = resolve(import.meta.dirname, "../.openbot-build/codex-api-key-models-e2e");
const API_KEY = "sk-openbot-e2e-models-key-0123456789";
const API_MODELS = [
  "gpt-5.5",
  "gpt-6.2-mini",
  "o4-mini",
  "gpt-4.1",
  "gpt-4.1-2025-04-14",
  "gpt-3.5-turbo",
  "text-embedding-3-large",
  "gpt-4o-realtime-preview",
  "tts-1",
  "dall-e-3",
  "chatgpt-4o-latest",
  "gpt-5-chat-latest",
];
const WRONG_KEY = "sk-openbot-e2e-wrong-key-9876543210";
const root = await mkdtemp(join(tmpdir(), "openbot-codex-api-key-models-"));
const home = join(root, "home");
const codexHome = join(home, ".codex");
const authPath = join(codexHome, "auth.json");

const requests: { path: string; keyMatches: boolean }[] = [];
const server = createServer((request, response) => {
  requests.push({ path: request.url ?? "", keyMatches: request.headers.authorization === `Bearer ${API_KEY}` });
  if (request.url !== "/v1/models" || request.headers.authorization !== `Bearer ${API_KEY}`) {
    response.writeHead(401, { "content-type": "application/json" }).end("{}");
    return;
  }
  response
    .writeHead(200, { "content-type": "application/json" })
    .end(JSON.stringify({ object: "list", data: API_MODELS.map((id) => ({ id, object: "model" })) }));
});
await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
const address = server.address();
if (!address || typeof address === "string") throw new Error("The models server has no port.");
const baseUrl = `http://127.0.0.1:${address.port}/v1`;

process.env.HOME = home;
process.env.CODEX_HOME = codexHome;
process.env.OPENBOT_FAKE_OPENAI_BASE = baseUrl;
const executable = join(root, "codex", "bin", "codex.cjs");
process.env.OPENBOT_CODEX_PATH = executable;
mkdirSync(codexHome, { recursive: true });

const { ConversationRuntime } = await import("../src/backend/agent/conversation-runtime");
const { creationModel } = await import("../src/backend/agent/model-choice");
const { ProviderRuntime } = await import("../src/backend/agent/provider-runtime");
const { AgentStore } = await import("../src/backend/agent-store");
const { runCauseEffect } = await import("../src/backend/effect-boundary");
const { OpenBotDatabase } = await import("../src/backend/openbot-database");
const { BUILT_IN_PROVIDER_DRIVERS, NO_PROVIDER_CREDENTIALS } = await import("../src/backend/provider-drivers");
const { checkCodexApiKey, codexHomeUsesApiKey } = await import("../src/backend/agent/codex-api-models");

const FAKE_CODEX = `#!/usr/bin/env node
const fs = require("node:fs");
const path = require("node:path");
if (process.argv.includes("--version")) {
  process.stdout.write("codex-cli 99.0.0\\n");
  process.exit(0);
}
process.stdout.on("error", (error) => {
  if (error.code === "EPIPE") process.exit(0);
  throw error;
});
const write = (message) => process.stdout.write(JSON.stringify(message) + "\\n");
const saved = () => {
  try {
    return JSON.parse(fs.readFileSync(path.join(process.env.CODEX_HOME, "auth.json"), "utf8"));
  } catch {
    return null;
  }
};
const account = () => {
  const auth = saved();
  if (!auth) return null;
  return auth.OPENAI_API_KEY ? { type: "apiKey" } : { type: "chatgpt", email: "codex@example.com" };
};
const answer = (message) => {
  switch (message.method) {
    case "initialize": return write({ id: message.id, result: {} });
    case "account/read": return write({ id: message.id, result: { account: account(), requiresOpenaiAuth: true } });
    case "account/rateLimits/read": return write({ id: message.id, result: { rateLimits: { limitId: "codex", primary: null, secondary: null }, rateLimitsByLimitId: null } });
    case "model/list": return write({ id: message.id, result: { data: [{ model: "gpt-5.5", displayName: "GPT-5.5" }] } });
    case "plugin/list": return write({ id: message.id, result: { marketplaces: [] } });
    case "config/read": return write({ id: message.id, result: { config: { mcp_servers: {}, openai_base_url: process.env.OPENBOT_FAKE_OPENAI_BASE }, layers: [] } });
    case "config/batchWrite": return write({ id: message.id, result: {} });
    default: return write({ id: message.id, error: { code: -32601, message: "Method not found: " + message.method } });
  }
};
let buffer = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", (chunk) => {
  buffer += chunk;
  let newline = buffer.indexOf("\\n");
  while (newline >= 0) {
    const line = buffer.slice(0, newline);
    buffer = buffer.slice(newline + 1);
    if (line) {
      const message = JSON.parse(line);
      if (message.method && message.id !== undefined) answer(message);
    }
    newline = buffer.indexOf("\\n");
  }
});
setInterval(() => {}, 1000);
`;

interface ListedModel {
  id: string;
  efforts: string[];
  effortConfigurable: boolean;
}

interface Report {
  passed: boolean;
  apiKey?: {
    models: ListedModel[];
    requests: number;
    keySent: boolean;
    selectable: Record<string, boolean>;
    filteredOut: string[];
  };
  keyCheck?: { rightKey: boolean; wrongKey: boolean; homeUsesKey: boolean };
  chatgpt?: { models: string[]; requests: number; homeUsesKey: boolean };
  error?: string;
}

const report: Report = { passed: false };

await mkdir(join(root, "codex", "bin"), { recursive: true });
await writeFile(executable, FAKE_CODEX);
await chmod(executable, 0o755);

const store = new AgentStore(join(root, "profile"), home, new OpenBotDatabase(join(root, "profile")));
const providers = new ProviderRuntime({
  offProviders: BUILT_IN_PROVIDER_DRIVERS.map((driver) => driver.id).filter((id) => id !== "codex"),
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
  emitError: () => undefined,
  requestTimeoutMs: 5_000,
  preferredProvider: "codex",
  clientFactory: null,
  bundledExecutables: { codex: executable },
  credentials: NO_PROVIDER_CREDENTIALS,
  redactMcp: (text) => text,
});

const codexModels = () => providers.listModels().filter((model) => model.provider === "codex");
const selectable = (id: string) => {
  try {
    return creationModel({ provider: "codex", model: id }, providers.listModels())?.model.id === id;
  } catch {
    return false;
  }
};

try {
  writeFileSync(authPath, JSON.stringify({ auth_mode: "apikey", OPENAI_API_KEY: API_KEY }));
  await runCauseEffect(providers.start());
  const listed = codexModels();
  report.apiKey = {
    models: listed.map((model) => ({
      id: model.id,
      efforts: model.supportedReasoningEfforts,
      effortConfigurable: model.reasoningEffortConfigurable !== false,
    })),
    requests: requests.length,
    keySent: requests.length > 0 && requests.every((entry) => entry.keyMatches && entry.path === "/v1/models"),
    selectable: Object.fromEntries(["gpt-6.2-mini", "o4-mini", "gpt-4.1"].map((id) => [id, selectable(id)])),
    filteredOut: API_MODELS.filter((id) => !listed.some((model) => model.id === id)),
  };

  const client = providers.clientFor("codex");
  if (!client) throw new Error("Codex has no client.");
  const rightKey = await runCauseEffect(checkCodexApiKey(client, 5_000));
  const homeUsesKey = codexHomeUsesApiKey(codexHome);
  writeFileSync(authPath, JSON.stringify({ auth_mode: "apikey", OPENAI_API_KEY: WRONG_KEY }));
  const wrongKey = await runCauseEffect(checkCodexApiKey(client, 5_000));
  report.keyCheck = { rightKey, wrongKey, homeUsesKey };

  writeFileSync(authPath, JSON.stringify({ auth_mode: "chatgpt", tokens: { refresh_token: "rt-1" } }));
  const before = requests.length;
  await runCauseEffect(providers.refreshModels());
  report.chatgpt = {
    models: codexModels().map((model) => model.id),
    requests: requests.length - before,
    homeUsesKey: codexHomeUsesApiKey(codexHome),
  };

  const ids = report.apiKey.models.map((model) => model.id);
  const gpt41 = report.apiKey.models.find((model) => model.id === "gpt-4.1");
  const o4 = report.apiKey.models.find((model) => model.id === "o4-mini");
  report.passed =
    report.apiKey.keySent &&
    ids.filter((id) => id === "gpt-5.5").length === 1 &&
    ["gpt-6.2-mini", "o4-mini", "gpt-4.1"].every((id) => ids.includes(id)) &&
    Object.values(report.apiKey.selectable).every(Boolean) &&
    gpt41?.effortConfigurable === false &&
    o4?.effortConfigurable === true &&
    (o4?.efforts.length ?? 0) > 1 &&
    [
      "gpt-4.1-2025-04-14",
      "gpt-3.5-turbo",
      "text-embedding-3-large",
      "gpt-4o-realtime-preview",
      "tts-1",
      "dall-e-3",
      "chatgpt-4o-latest",
      "gpt-5-chat-latest",
    ].every((id) => report.apiKey?.filteredOut.includes(id)) &&
    report.keyCheck.rightKey &&
    !report.keyCheck.wrongKey &&
    report.keyCheck.homeUsesKey &&
    !report.chatgpt.homeUsesKey &&
    report.chatgpt.requests === 0 &&
    report.chatgpt.models.length === 1 &&
    report.chatgpt.models[0] === "gpt-5.5";
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
} finally {
  for (const client of await runCauseEffect(providers.dispose())) await runCauseEffect(client.stop());
  store.database.close();
  server.close();
  mkdirSync(OUT, { recursive: true });
  const text = `${JSON.stringify(report, null, 2)}\n`;
  const masked = text.replaceAll(API_KEY, "[key]").replaceAll(WRONG_KEY, "[key]");
  writeFileSync(join(OUT, "report.json"), masked);
  await rm(root, { recursive: true, force: true });
  process.stdout.write(masked);
  if (!report.passed) process.exitCode = 1;
}
