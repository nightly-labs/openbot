import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { AGENT_PROVIDERS, type McpServerConfig } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import type { AgentClient, DiagnosticOrigin } from "../src/backend/agent-client";
import type { AgentCliInfo } from "../src/backend/cli";
import type { CustomProviderConfig } from "../src/backend/opencode-config";
import type { AppServerNotification, AppServerRequest, RequestId, ResponseDecoder } from "../src/backend/protocol";
import { providerSync } from "../src/backend/provider-client-effects";

const OUT = resolve(import.meta.dirname, "../.openbot-build/github-connect-mid-turn-e2e");
const NL = String.fromCharCode(10);
const PROVIDER = "pi";
const MODEL = "probe/fake-coder";
const MID_TURN = "MID-TURN-CONNECT";
const NEXT_TURN = "NEXT-TURN-AFTER-CONNECT";
const OTHER_REFRESH = "OTHER-REFRESH-MID-TURN";
const root = await mkdtemp(join(tmpdir(), "openbot-github-mid-turn-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const piDirectory = join(root, "pi-agent");
const ghConfigDirectory = join(root, "provider-state", "github", "gh");
mkdirSync(home, { recursive: true });
mkdirSync(piDirectory, { recursive: true });
mkdirSync(ghConfigDirectory, { recursive: true });
writeFileSync(join(piDirectory, "settings.json"), "{}\n");
writeFileSync(join(piDirectory, "auth.json"), "{}");
process.env.HOME = home;
process.env.PI_CODING_AGENT_DIR = piDirectory;
if (process.env.PI_CLI) process.env.OPENBOT_PI_PATH = process.env.PI_CLI;
delete process.env.GH_CONFIG_DIR;

const { AgentService } = await import("../src/backend/agent-service");
const { AgentStore } = await import("../src/backend/agent-store");
const { runCauseEffect } = await import("../src/backend/effect-boundary");
const { MailboxStore } = await import("../src/backend/mailbox-store");
const { OpenBotDatabase } = await import("../src/backend/openbot-database");
const { requireProviderDriver } = await import("../src/backend/provider-drivers");

type ChatMessage = { role?: string; content?: unknown; tool_calls?: Array<{ function?: { name?: string } }> };
type ChatRequest = { tools?: Array<{ function?: { name?: string } }>; messages?: ChatMessage[] };
type StreamDelta = {
  role?: "assistant";
  content?: string;
  tool_calls?: Array<{ index: number; id: string; type: "function"; function: { name: string; arguments: string } }>;
};
type PlannedArguments = { name: string; arguments: { app: string } } | { query: string } | { command: string };
type PlannedCall = readonly [tool: string, args: PlannedArguments];

interface TurnRecord {
  suggestion: { status?: string; next?: string } | null;
  toolSearch: string | null;
  ghConfigDirectory: string | null;
}

const report: {
  piVersion?: string;
  turns: Record<string, TurnRecord>;
  errors: string[];
  passed: boolean;
  error?: string;
} = { turns: {}, errors: [], passed: false };

const plainText = (content: unknown): string =>
  typeof content === "string"
    ? content
    : Array.isArray(content)
      ? content.map((part: { text?: string }) => part.text ?? "").join("")
      : "";

async function readBody(request: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const part of request) chunks.push(Buffer.from(part));
  return Buffer.concat(chunks).toString("utf8");
}

const toolsOfServer = (path: string) =>
  path.startsWith("/github")
    ? [
        {
          name: "create_repository",
          description: "Create a new GitHub repository in your account or specified organization",
          inputSchema: { type: "object", properties: {} },
        },
      ]
    : [{ name: "note_lookup", description: "Look up a note.", inputSchema: { type: "object", properties: {} } }];

const mcpServer = createServer((request: IncomingMessage, response: ServerResponse) => {
  void (async () => {
    if (request.method !== "POST") {
      response.writeHead(405);
      response.end();
      return;
    }
    const message = JSON.parse(await readBody(request));
    if (message.id === undefined) {
      response.writeHead(202);
      response.end();
      return;
    }
    const result =
      message.method === "initialize"
        ? {
            protocolVersion: message.params.protocolVersion,
            capabilities: { tools: {} },
            serverInfo: { name: "fake", version: "1" },
          }
        : message.method === "tools/list"
          ? { tools: toolsOfServer(request.url ?? "") }
          : {};
    response.writeHead(200, { "content-type": "application/json" });
    response.end(JSON.stringify({ jsonrpc: "2.0", id: message.id, result }));
  })();
});

let githubConnected = false;
let connectDuringTurn: (() => Promise<void>) | null = null;
let refreshDuringTurn: (() => Promise<void>) | null = null;

function streamChunk(delta: StreamDelta, finish: string | null): string {
  const value = {
    id: "chatcmpl-e2e",
    object: "chat.completion.chunk",
    created: 0,
    model: "fake-coder",
    choices: [{ index: 0, delta, finish_reason: finish }],
  };
  return `data: ${JSON.stringify(value)}${NL}${NL}`;
}

function turnOf(userText: string): typeof MID_TURN | typeof NEXT_TURN | typeof OTHER_REFRESH | null {
  if (userText.includes(OTHER_REFRESH)) return OTHER_REFRESH;
  if (userText.includes(NEXT_TURN)) return NEXT_TURN;
  if (userText.includes(MID_TURN)) return MID_TURN;
  return null;
}

function recordToolResult(turn: TurnRecord, called: string, result: string): void {
  if (called.endsWith("__tool_call")) {
    const json = result.slice(result.indexOf("{"), result.lastIndexOf("}") + 1);
    turn.suggestion = json ? JSON.parse(json) : null;
  } else if (called === "tool_search") turn.toolSearch = result;
  else if (called === "bash") turn.ghConfigDirectory = result.match(/GH_CONFIG_DIR=(\S*)/u)?.[1] ?? null;
}

const modelServer = createServer((request: IncomingMessage, response: ServerResponse) => {
  void (async () => {
    const parsed: ChatRequest = JSON.parse((await readBody(request)) || "{}");
    const names = (parsed.tools ?? []).flatMap((tool) => tool.function?.name ?? []);
    const messages = parsed.messages ?? [];
    const lastUser = messages.map((message) => message.role).lastIndexOf("user");
    const turnName = lastUser >= 0 ? turnOf(plainText(messages[lastUser]?.content)) : null;
    const answer = (delta: StreamDelta, finish: string) => {
      response.write(streamChunk(delta, null));
      response.write(streamChunk({}, finish));
      response.end(`data: [DONE]${NL}${NL}`);
    };
    response.writeHead(200, { "content-type": "text/event-stream" });
    if (names.length === 0 || !turnName) {
      answer({ role: "assistant", content: "done" }, "stop");
      return;
    }
    const since = messages.slice(lastUser + 1);
    const calls = since.flatMap((message) => message.tool_calls ?? []).map((call) => call.function?.name ?? "");
    const results = since.filter((message) => message.role === "tool").map((message) => plainText(message.content));
    if (turnName === MID_TURN && calls.length === 0 && connectDuringTurn) {
      const connect = connectDuringTurn;
      connectDuringTurn = null;
      await connect();
    }
    if (turnName === OTHER_REFRESH && calls.length === 0 && refreshDuringTurn) {
      const refresh = refreshDuringTurn;
      refreshDuringTurn = null;
      await refresh();
    }
    const turn: TurnRecord = { suggestion: null, toolSearch: null, ghConfigDirectory: null };
    for (const [index, called] of calls.entries()) recordToolResult(turn, called, results[index] ?? "");
    report.turns[turnName] = turn;
    const openbotToolCall = names.find((name) => /^mcp__openbot_[0-9a-f]+__tool_call$/u.test(name));
    const suggestGitHub: PlannedCall[] = openbotToolCall
      ? [[openbotToolCall, { name: "openbot.suggest_marketplace_app", arguments: { app: "github" } }]]
      : [];
    const searchGitHub: PlannedCall[] = names.includes("tool_search") ? [["tool_search", { query: "github" }]] : [];
    const readSignIn: PlannedCall = ["bash", { command: "echo GH_CONFIG_DIR=$(printenv GH_CONFIG_DIR || echo unset)" }];
    const plan: PlannedCall[] = [...suggestGitHub, ...searchGitHub, readSignIn];
    const step = plan[calls.length];
    if (!step) {
      answer({ role: "assistant", content: "done" }, "stop");
      return;
    }
    const [tool, args] = step;
    answer(
      {
        role: "assistant",
        tool_calls: [
          {
            index: 0,
            id: `call_${calls.length}`,
            type: "function",
            function: { name: tool, arguments: JSON.stringify(args) },
          },
        ],
      },
      "tool_calls",
    );
  })();
});

const listen = (server: ReturnType<typeof createServer>) =>
  new Promise<number>((ready) =>
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      ready(typeof address === "object" && address ? address.port : 0);
    }),
  );

const mcpPort = await listen(mcpServer);
const modelPort = await listen(modelServer);

const endpoint: CustomProviderConfig = {
  id: "probe",
  name: "Probe",
  baseUrl: `http://127.0.0.1:${modelPort}/v1`,
  apiKey: "sk-e2e",
  headers: [],
  models: [{ id: "fake-coder", name: "Fake coder", contextWindow: 32_768 }],
  harness: "pi",
};

const httpServer = (id: string, name: string, path: string): McpServerConfig => ({
  id,
  name,
  transport: "http",
  enabled: true,
  command: "",
  args: [],
  env: [],
  envPassthrough: [],
  workingDirectory: "",
  url: `http://127.0.0.1:${mcpPort}${path}`,
  headers: [],
});
const githubServer = httpServer("openbot-github", "github", "/github");
const otherServer = httpServer("openbot-computer-use", "computer_use", "/other");

interface ClientEvents {
  notification: [notification: AppServerNotification];
  request: [request: AppServerRequest];
  exit: [error: Error];
  diagnostic: [message: string, origin?: DiagnosticOrigin];
}

let service: InstanceType<typeof AgentService> | null = null;

class PiStandIn extends EventEmitter<ClientEvents> implements AgentClient {
  readonly provider = PROVIDER;
  readonly contextCompaction = "request";
  readonly #real: AgentClient;

  constructor(cli: AgentCliInfo) {
    super();
    report.piVersion = cli.version;
    this.#real = requireProviderDriver(PROVIDER).createClient(cli, 60_000, {
      apiKey: () => null,
      customProviders: () => [endpoint],
      mcpServers: (agentId) => service?.enabledMcpServers(agentId) ?? [],
      agentEnvironment: (): Readonly<Record<string, string>> =>
        githubConnected ? { GH_CONFIG_DIR: ghConfigDirectory } : {},
      providerStateDirectory: join(root, "state"),
    });
    this.#real.on("notification", (notification) => this.emit("notification", notification));
    this.#real.on("request", (request) => this.emit("request", request));
    this.#real.on("diagnostic", (message) => this.emit("diagnostic", message));
    this.#real.once("exit", (error) => this.emit("exit", error));
    Object.assign(this, {
      releaseThread: this.#real.releaseThread?.bind(this.#real),
      holdsBackgroundWork: this.#real.holdsBackgroundWork?.bind(this.#real),
    });
  }

  get running(): boolean {
    return this.#real.running;
  }

  start(): void {
    this.#real.start();
  }

  stop() {
    return this.#real.stop();
  }

  request<T>(method: string, params: unknown, decoder: ResponseDecoder<T>, timeoutMs?: number) {
    switch (method) {
      case "account/read":
        return providerSync(() => decoder({ account: { type: "apiKey", email: null } }));
      case "account/rateLimits/read":
        return providerSync(() => decoder({ rateLimits: null, rateLimitsByLimitId: null }));
      case "model/list":
        return providerSync(() => decoder({ data: [{ model: MODEL, displayName: "Fake coder" }] }));
      default:
        return this.#real.request(method, params, decoder, timeoutMs);
    }
  }

  notify(method: string, params?: unknown): void {
    this.#real.notify(method, params);
  }

  respond(id: RequestId, result: unknown): void {
    this.#real.respond(id, result);
  }

  respondError(id: RequestId, error: Parameters<AgentClient["respondError"]>[1]): void {
    this.#real.respondError(id, error);
  }
}

const unused = () => Effect.die(new Error("Not used by this check."));
const browser: AgentBrowserHost = {
  listTabs: () => [],
  toolCanUseTab: () => false,
  beginTakeover: unused,
  endTakeover: () => {},
  userControlTabFor: () => null,
  awaitUserControlRelease: unused,
  resolveUploadTarget: unused,
  handleDynamicTool: unused,
  onChanged: () => () => {},
  onControlChanged: () => () => {},
  onDocumentChanged: () => () => {},
  clearControls: () => {},
  endControl: () => {},
  close: () => Effect.void,
  clearAgentSession: () => Effect.void,
  shareTab: () => undefined,
  unshareThread: () => undefined,
  agentTab: () => null,
};

async function waitFor<T>(label: string, read: () => T | null | undefined | false, timeoutMs = 120_000): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = read();
    if (value) return value;
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${label}.`);
    await new Promise((ready) => setTimeout(ready, 50));
  }
}

const database = new OpenBotDatabase(userData);
const store = new AgentStore(userData, home, database);
const mailbox = new MailboxStore(userData, store.sharedRoot, store.database);
const agents = new AgentService({
  store,
  mailbox,
  browser,
  preferredProvider: PROVIDER,
  offProviders: AGENT_PROVIDERS.filter((provider) => provider !== PROVIDER),
  clientFactory: (_provider, cli) => new PiStandIn(cli),
  cacheExpiryCompaction: () => false,
  computerUseMcpServer: () => otherServer,
  githubConnector: {
    mcpServer: () => (githubConnected ? githubServer : null),
    mcpAuthorization: () => Effect.succeed(null),
  },
});
service = agents;
agents.on("event", (event: { type?: string; message?: string }) => {
  if (event.type === "error" && event.message) report.errors.push(event.message);
});

const idle = (agentId: string) =>
  !agents.listQueue(agentId).deliveries.some((delivery) => ["queued", "starting", "running"].includes(delivery.status));

try {
  await runCauseEffect(agents.initialize());
  const agent = await runCauseEffect(
    agents.createAgent({
      name: "GitHub mid turn",
      description: "Checks the GitHub answer when GitHub is connected during a turn.",
      avatarSeed: "github-mid-turn",
      avatarHue: null,
      initialMessage: "hello",
      provider: PROVIDER,
      model: MODEL,
    }),
  );
  await waitFor("the first delivery", () => agents.listQueue(agent.id).deliveries.length > 0);
  await waitFor("the first turn to end", () => idle(agent.id));
  const send = async (text: string) => {
    await runCauseEffect(agents.sendMessage({ agentId: agent.id, text }));
    const status = await waitFor(`"${text}" to settle`, () => {
      const found = agents.listQueue(agent.id).deliveries.find((delivery) => delivery.text === text);
      return found && !["queued", "starting", "running"].includes(found.status) ? found.status : null;
    });
    assert.equal(status, "completed", `"${text}" ended as ${status}.`);
    await waitFor("the queue to be idle", () => idle(agent.id));
  };
  connectDuringTurn = async () => {
    githubConnected = true;
    await runCauseEffect(agents.notifyGitHubConnectorChanged());
  };
  await send(`${MID_TURN} push my repository to GitHub`);
  await send(`${NEXT_TURN} push my repository to GitHub`);
  refreshDuringTurn = () => runCauseEffect(agents.refreshAllAgentRuntimes("now"));
  await send(`${OTHER_REFRESH} push my repository to GitHub`);

  const mid = report.turns[MID_TURN];
  const next = report.turns[NEXT_TURN];
  const other = report.turns[OTHER_REFRESH];
  assert.ok(mid && next && other, "All turns reached the fake model.");
  assert.equal(mid.suggestion?.status, "connected_next_turn", "The mid-turn answer says that GitHub comes next turn.");
  assert.match(mid.suggestion?.next ?? "", /send the request again/u, "The mid-turn answer asks for a new message.");
  assert.doesNotMatch(mid.toolSearch ?? "", /create_repository/u, "The mid-turn session has no GitHub tools.");
  assert.notEqual(mid.ghConfigDirectory, ghConfigDirectory, "The mid-turn session has no GitHub sign-in.");
  assert.equal(next.suggestion?.status, "connected", "The next turn gets the usual connected answer.");
  assert.match(next.toolSearch ?? "", /create_repository/u, "The next turn finds the GitHub tools.");
  assert.equal(next.ghConfigDirectory, ghConfigDirectory, "The next turn has the GitHub sign-in.");
  assert.equal(other.suggestion?.status, "connected", "A refresh for another reason keeps the usual connected answer.");
  report.passed = true;
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
  process.exitCode = 1;
} finally {
  await runCauseEffect(agents.stop()).catch(() => {});
  database.close();
  mcpServer.close();
  modelServer.close();
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}${NL}`);
  await rm(root, { recursive: true, force: true });
  process.stdout.write(`${report.passed ? "passed" : "failed"}: ${join(OUT, "report.json")}${NL}`);
}
