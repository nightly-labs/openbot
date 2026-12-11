import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { chmod, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import {
  AGENT_PROVIDERS,
  COMPUTER_USE_MCP_SERVER_ID,
  COMPUTER_USE_MCP_SERVER_NAME,
  DEFAULT_AGENT_DEFAULTS,
  type McpServerConfig,
} from "@openbot/contracts/ipc";
import { Effect } from "effect";
import { developerInstructions } from "../src/backend/agent/developer-instructions";
import { GROK_DEFERRED_MCP_NOTE } from "../src/backend/agent/tool-catalog";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import type { AgentClient, DiagnosticOrigin } from "../src/backend/agent-client";
import type { AgentCliInfo } from "../src/backend/cli";
import {
  type AppServerNotification,
  type AppServerRequest,
  getString,
  isRecord,
  type RequestId,
  type ResponseDecoder,
} from "../src/backend/protocol";
import { providerSync } from "../src/backend/provider-client-effects";
import { completeLines } from "./complete-lines";

const OUT = resolve(import.meta.dirname, "../.openbot-build/grok-mcp-search-hint-e2e");
const PROVIDER = "grok";
const MODEL = "grok-4.7";
const GROK_RULE =
  "When a tool of one of these servers is not in your tool list, find it with search_tool and run it with use_tool as <server>__<tool>; never say that a tool is missing before you search.";

const root = await mkdtemp(join(tmpdir(), "openbot-grok-mcp-search-hint-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const executable = join(root, "bin", "grok");
const logPath = join(root, "agent.jsonl");

process.env.HOME = home;
process.env.OPENBOT_GROK_PATH = executable;
mkdirSync(home, { recursive: true });
mkdirSync(join(root, "bin"), { recursive: true });
const fakeAgentPath = resolve(import.meta.dirname, "provider-fakes/agents/instructions.ts");
writeFileSync(
  executable,
  `#!/bin/sh\nif [ "$1" = "--version" ]; then echo "grok 1.0.92"; exit 0; fi\nexport FAKE_LOG=${JSON.stringify(logPath)}\nexport FAKE_MODEL=${JSON.stringify(MODEL)}\nexec ${JSON.stringify(process.execPath)} ${JSON.stringify(fakeAgentPath)} "$@"\n`,
);
await chmod(executable, 0o755);

const { AgentService } = await import("../src/backend/agent-service");
const { AgentStore } = await import("../src/backend/agent-store");
const { runCauseEffect } = await import("../src/backend/effect-boundary");
const { MailboxStore } = await import("../src/backend/mailbox-store");
const { OpenBotDatabase } = await import("../src/backend/openbot-database");
const { requireProviderDriver } = await import("../src/backend/provider-drivers");

interface ClientEvents {
  notification: [notification: AppServerNotification];
  request: [request: AppServerRequest];
  exit: [error: Error];
  diagnostic: [message: string, origin?: DiagnosticOrigin];
}

interface PromptLog {
  sessionId: string;
  instructions: boolean;
  instructionsText: string | null;
  text: string;
}

class GrokStandIn extends EventEmitter<ClientEvents> implements AgentClient {
  readonly provider = PROVIDER;
  readonly turnContext = true;
  readonly #real: AgentClient;
  readonly responses = new Map<RequestId, unknown>();

  constructor(cli: AgentCliInfo, mcpServers: () => readonly McpServerConfig[]) {
    super();
    this.#real = requireProviderDriver(PROVIDER).createClient(cli, 10_000, {
      apiKey: () => null,
      customProviders: () => [],
      mcpServers,
    });
    this.#real.on("notification", (notification) => this.emit("notification", notification));
    this.#real.on("request", (request) => this.emit("request", request));
    this.#real.on("diagnostic", (message) => this.emit("diagnostic", message));
  }

  readonly sessionMcpServerName = (config: McpServerConfig, cwd: string): string =>
    this.#real.sessionMcpServerName?.(config, cwd) ?? config.name;

  get contextCompaction(): NonNullable<AgentClient["contextCompaction"]> {
    return this.#real.contextCompaction ?? "unsupported";
  }

  get provisionalAnswers(): boolean {
    return this.#real.provisionalAnswers ?? false;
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
        return providerSync(() => decoder({ account: { type: PROVIDER, email: null } }));
      case "account/rateLimits/read":
        return providerSync(() => decoder({ rateLimits: null, rateLimitsByLimitId: null }));
      case "model/list":
        return providerSync(() => decoder({ data: [{ model: MODEL, displayName: "Grok fake" }] }));
      default:
        return this.#real.request(method, params, decoder, timeoutMs);
    }
  }

  notify(method: string, params?: unknown): void {
    this.#real.notify(method, params);
  }

  respond(id: RequestId, result: unknown): void {
    this.responses.set(id, result);
    this.#real.respond(id, result);
  }

  respondError(id: RequestId, error: Parameters<AgentClient["respondError"]>[1]): void {
    this.responses.set(id, { error });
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

function httpServer(slug: string, name: string, enabled = true): McpServerConfig {
  return {
    id: "",
    name,
    transport: "http",
    enabled,
    command: "",
    args: [],
    env: [],
    envPassthrough: [],
    workingDirectory: "",
    url: `https://example.invalid/${slug}/mcp`,
    headers: [],
  };
}

function readPrompts(): PromptLog[] {
  if (!existsSync(logPath)) return [];
  return completeLines(readFileSync(logPath, "utf8"))
    .filter(Boolean)
    .flatMap((line): PromptLog[] => {
      const parsed = JSON.parse(line);
      if (!isRecord(parsed)) return [];
      return [
        {
          sessionId: getString(parsed, "sessionId") ?? "",
          instructions: parsed.instructions === true,
          instructionsText: getString(parsed, "instructionsText") ?? null,
          text: getString(parsed, "text") ?? "",
        },
      ];
    });
}

async function waitFor<T>(label: string, read: () => T | null | undefined | false, timeoutMs = 15_000): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = read();
    if (value) return value;
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${label}.`);
    await new Promise((done) => setTimeout(done, 25));
  }
}

const report: {
  passed: boolean;
  withoutApps?: { hasMcpRule: boolean; instructionsBytes: number };
  withApps?: { expectedLinePresent: boolean; instructionsBytes: number };
  toolSearch?: { withoutAppsNote: string | null; withAppsNote: string | null };
  manyAppsBudget?: { count: number; zeroAppsBytes: number; manyAppsBytes: number; addedBytes: number };
  error?: string;
} = { passed: false };

const database = new OpenBotDatabase(userData);
const store = new AgentStore(userData, home, database);
const mailbox = new MailboxStore(userData, store.sharedRoot, store.database);
let standIn: GrokStandIn | null = null;
const activeServers: McpServerConfig[] = [];
const agents = new AgentService({
  store,
  mailbox,
  browser,
  preferredProvider: PROVIDER,
  offProviders: AGENT_PROVIDERS.filter((provider) => provider !== PROVIDER),
  clientFactory: (_provider, cli) => {
    standIn = new GrokStandIn(cli, () => activeServers);
    return standIn;
  },
  cacheExpiryCompaction: () => false,
});

try {
  await runCauseEffect(agents.initialize());
  const idle = (agentId: string) =>
    !agents
      .listQueue(agentId)
      .deliveries.some((delivery) => ["queued", "starting", "running"].includes(delivery.status));
  const agent = await runCauseEffect(
    agents.createAgent({
      name: "Grok Tester",
      description: "Checks Grok MCP tool discovery hints.",
      avatarSeed: "grok-tester",
      avatarHue: null,
      initialMessage: "Check without apps.",
      provider: PROVIDER,
      model: MODEL,
    }),
  );

  await waitFor("first turn", () => readPrompts().length >= 1 && idle(agent.id));
  const firstPrompt = readPrompts().at(-1);
  assert.ok(firstPrompt?.instructionsText, "The first turn sent developer instructions.");
  assert.equal(
    firstPrompt.instructionsText.includes("Your MCP servers:"),
    false,
    "Grok with no MCP apps does not receive the MCP server list.",
  );
  report.withoutApps = {
    hasMcpRule: firstPrompt.instructionsText.includes("Your MCP servers:"),
    instructionsBytes: Buffer.byteLength(firstPrompt.instructionsText),
  };

  assert.ok(standIn, "Grok stand-in client started.");
  const client: GrokStandIn = standIn;
  const searchNote = async (requestId: number, threadId: string): Promise<string | null> => {
    const request: AppServerRequest = {
      id: requestId,
      method: "item/tool/call",
      params: {
        threadId,
        turnId: `turn-${requestId}`,
        callId: `call-${requestId}`,
        namespace: "openbot",
        tool: "tool_search",
        arguments: { query: "notion" },
      },
    };
    client.emit("request", request);
    const response = await waitFor(`tool_search response ${requestId}`, () => client.responses.get(requestId));
    const items = isRecord(response) && Array.isArray(response.contentItems) ? response.contentItems : [];
    const first = items[0];
    const raw = isRecord(first) ? (getString(first, "text") ?? "{}") : "{}";
    const payload = JSON.parse(raw);
    return isRecord(payload) ? (getString(payload, "mcpTools") ?? null) : null;
  };

  const withoutAppsNote = await searchNote(9001, firstPrompt.sessionId);
  assert.equal(withoutAppsNote, null, "tool_search omits the Grok MCP note when no MCP apps are connected.");

  const configured = [
    httpServer("notion", "Notion"),
    httpServer("my-app", "My App (Prod)"),
    httpServer("numeric", "123-crm"),
    httpServer("spaced", "My Server"),
    httpServer("underscored", "My_Server"),
    httpServer("reserved-like", "openbot browser"),
    httpServer("disabled-slack", "Slack", false),
  ];
  for (const config of configured) {
    const saved = await runCauseEffect(agents.saveMcpServer({ config }));
    activeServers.splice(0, activeServers.length, ...saved);
  }

  const withAppsAgent = await runCauseEffect(
    agents.createAgent({
      name: "Grok With Apps",
      description: "Checks Grok MCP tool discovery hints with apps.",
      avatarSeed: "grok-with-apps",
      avatarHue: null,
      initialMessage: "Check with apps.",
      provider: PROVIDER,
      model: MODEL,
    }),
  );
  await waitFor("second turn", () => readPrompts().length >= 2 && idle(withAppsAgent.id));
  const secondPrompt = readPrompts().at(-1);
  assert.ok(secondPrompt?.instructionsText, "The second turn sent developer instructions.");
  const expectedLine = `Your MCP servers: Notion, My_App_Prod, _123-crm, My_Server. ${GROK_RULE}`;
  assert.equal(
    secondPrompt.instructionsText.includes(expectedLine),
    true,
    "Grok receives the sessionMcpServerName list and the search_tool/use_tool rule.",
  );
  report.withApps = {
    expectedLinePresent: secondPrompt.instructionsText.includes(expectedLine),
    instructionsBytes: Buffer.byteLength(secondPrompt.instructionsText),
  };

  const withAppsNote = await searchNote(9002, secondPrompt.sessionId);
  assert.equal(withAppsNote, GROK_DEFERRED_MCP_NOTE, "tool_search gives Grok the deferred MCP note.");
  report.toolSearch = { withoutAppsNote, withAppsNote };

  const computerUseOnly = [
    {
      id: COMPUTER_USE_MCP_SERVER_ID,
      name: COMPUTER_USE_MCP_SERVER_NAME,
      transport: "stdio" as const,
      enabled: true,
      command: "/bin/sh",
      args: [],
      env: [],
      envPassthrough: [],
      workingDirectory: "",
      url: "",
      headers: [],
    },
  ];
  const { grokDeferredMcpServerNames } = await import("../src/backend/mcp-provider-shapes");
  assert.deepEqual(
    grokDeferredMcpServerNames(computerUseOnly),
    [],
    "computer_use alone is excluded from Grok deferredMcpServers.",
  );

  const manyNames = Array.from({ length: 25 }, (_, index) => `marketplace_app_${index + 1}`);
  const zeroAppsInstructions = developerInstructions(agent, "/shared", [], "/automation", DEFAULT_AGENT_DEFAULTS, {
    platform: "darwin",
    computerUseInOwnChat: false,
    agentCursorDrawn: true,
    sideThread: false,
    passwordVault: false,
    storedMemoryCount: 0,
    memoriesInTurns: true,
    teammatesInTurns: true,
    sectionTeammates: null,
    homeSkills: [],
    deferredMcpServers: [],
  });
  const manyAppsInstructions = developerInstructions(agent, "/shared", [], "/automation", DEFAULT_AGENT_DEFAULTS, {
    platform: "darwin",
    computerUseInOwnChat: false,
    agentCursorDrawn: true,
    sideThread: false,
    passwordVault: false,
    storedMemoryCount: 0,
    memoriesInTurns: true,
    teammatesInTurns: true,
    sectionTeammates: null,
    homeSkills: [],
    mcpApps: true,
    deferredMcpServers: manyNames,
  });
  const zeroAppsBytes = Buffer.byteLength(zeroAppsInstructions);
  const manyAppsBytes = Buffer.byteLength(manyAppsInstructions);
  report.manyAppsBudget = {
    count: manyNames.length,
    zeroAppsBytes,
    manyAppsBytes,
    addedBytes: manyAppsBytes - zeroAppsBytes,
  };
  assert.ok(manyAppsBytes - zeroAppsBytes < 2_000, "25 MCP app names add under 2 KB to Grok developer instructions.");

  report.passed = true;
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
  throw error;
} finally {
  await runCauseEffect(agents.stop()).catch(() => undefined);
  database.close();
  await rm(root, { recursive: true, force: true });
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
}
