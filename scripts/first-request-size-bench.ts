import assert from "node:assert/strict";
import { mkdir, mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { type AgentSummary, DEFAULT_AGENT_DEFAULTS } from "@openbot/contracts/ipc";
import { codexPromptSettings } from "../src/backend/agent/codex-prompt-settings";
import { developerInstructions } from "../src/backend/agent/developer-instructions";
import { CODEX_FEATURES_CONFIG } from "../src/backend/agent/thread-lifecycle";
import { visibleDynamicTools } from "../src/backend/agent/tool-catalog";
import { CodexAppServerClient } from "../src/backend/app-server-client";
import { OPENBOT_BROWSER_NAMESPACE } from "../src/backend/browser-tools";
import { resolveClaudeCli, resolveCodexCli } from "../src/backend/cli";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { decodeRecordResponse, getRecord, getString } from "../src/backend/protocol";
import { makeGitWorkspace, observedQuery, removeRun, startClaudeAgent } from "./claude-agent-harness";

const argument = (name: string) => process.argv.find((arg) => arg.startsWith(`--${name}=`))?.slice(`--${name}=`.length);
const LABEL = argument("label") ?? "current";
const CLAUDE_MODEL = argument("claude-model") ?? "claude-sonnet-5-5";
const CODEX_MODEL = argument("codex-model") ?? "gpt-5.5";
const OUT = resolve(import.meta.dirname, "../.openbot-build/first-request-size");
const NL = String.fromCharCode(10);
const PROMPT = "Reply with the single word OK. Do not use any tool.";
const OPENBOT_MARKER = "persistent local OpenBot teammate";
const DEADLINE_MS = 90_000;

type Encode = (text: string) => number[];
const tokenizerPath = process.env.OPENBOT_O200K_TOKENIZER;
const encode: Encode | null = tokenizerPath ? (await import(tokenizerPath)).encode : null;

interface Count {
  bytes: number;
  tokens: number | null;
}

const text = (value: unknown) => (typeof value === "string" ? value : JSON.stringify(value));
function count(...values: unknown[]): Count {
  const parts = values.filter((value) => value !== undefined && !(Array.isArray(value) && value.length === 0));
  const written = parts.map(text).join("");
  return { bytes: Buffer.byteLength(written), tokens: encode ? encode(written).length : null };
}

const agent: AgentSummary = {
  id: "agent-1",
  name: "Tester",
  title: "",
  description: "",
  notifications: false,
  provider: "codex",
  model: "gpt-5.5",
  reasoningEffort: "medium",
  threadId: null,
  workspacePath: "/workspace",
  preview: "",
  updatedAt: null,
  avatarSeed: "agent-1",
  avatarHue: null,
  avatarUrl: null,
};

function instructions(provider: "claude" | "codex", workspacePath: string): string {
  return developerInstructions(
    { ...agent, provider, workspacePath },
    "/shared",
    [],
    "/automation",
    DEFAULT_AGENT_DEFAULTS,
    {
      computerUseInOwnChat: false,
      agentCursorDrawn: true,
      sideThread: false,
      passwordVault: false,
      storedMemoryCount: 0,
      memoriesInTurns: true,
      teammatesInTurns: true,
      savedLoginsInTurns: true,
      sectionTeammates: null,
      homeSkills: [],
    },
  );
}

async function readBody(request: IncomingMessage): Promise<string> {
  let body = "";
  for await (const chunk of request) body += chunk;
  return body;
}

function sse<Event extends { type: string }>(response: ServerResponse, events: readonly Event[]) {
  response.writeHead(200, { "content-type": "text/event-stream" });
  for (const event of events) response.write(`event: ${event.type}${NL}data: ${JSON.stringify(event)}${NL}${NL}`);
  response.end();
}

const anthropicMessage = {
  id: "msg_bench",
  type: "message",
  role: "assistant",
  model: CLAUDE_MODEL,
  content: [{ type: "text", text: "OK" }],
  stop_reason: "end_turn",
  stop_sequence: null,
  usage: { input_tokens: 1, output_tokens: 1 },
};

function answerAnthropic(body: string, response: ServerResponse) {
  const parsed: { stream?: boolean } = JSON.parse(body || "{}");
  if (!parsed.stream) {
    response.writeHead(200, { "content-type": "application/json" });
    response.end(JSON.stringify(anthropicMessage));
    return;
  }
  sse(response, [
    { type: "message_start", message: { ...anthropicMessage, content: [], stop_reason: null } },
    { type: "content_block_start", index: 0, content_block: { type: "text", text: "" } },
    { type: "content_block_delta", index: 0, delta: { type: "text_delta", text: "OK" } },
    { type: "content_block_stop", index: 0 },
    { type: "message_delta", delta: { stop_reason: "end_turn", stop_sequence: null }, usage: { output_tokens: 1 } },
    { type: "message_stop" },
  ]);
}

function answerResponses(response: ServerResponse) {
  const item = {
    type: "message",
    role: "assistant",
    id: "m",
    content: [{ type: "output_text", text: "OK" }],
  };
  sse(response, [
    { type: "response.created", response: { id: "r", status: "in_progress" } },
    { type: "response.output_item.done", output_index: 0, item },
    {
      type: "response.completed",
      response: {
        id: "r",
        status: "completed",
        output: [item],
        usage: { input_tokens: 1, output_tokens: 1, total_tokens: 2 },
      },
    },
  ]);
}

async function startFakeModel(kind: "anthropic" | "responses") {
  const bodies: Array<{ path: string; body: string }> = [];
  const server = createServer(async (request, response) => {
    const body = await readBody(request);
    const path = request.url ?? "";
    if (request.method !== "POST") {
      response.writeHead(200, { "content-type": "application/json" });
      response.end(JSON.stringify({ data: [], models: [] }));
      return;
    }
    bodies.push({ path, body });
    if (kind === "anthropic" && path.includes("/messages") && !path.includes("count_tokens"))
      return answerAnthropic(body, response);
    if (kind === "responses" && path.endsWith("/responses")) return answerResponses(response);
    response.writeHead(200, { "content-type": "application/json" });
    response.end(JSON.stringify({ input_tokens: 1 }));
  });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  const address = server.address();
  assert(address && typeof address === "object");
  return {
    bodies,
    port: address.port,
    close: () =>
      new Promise<void>((done) => {
        server.closeAllConnections();
        server.close(() => done());
      }),
  };
}

function deadline(what: string): Promise<never> {
  return new Promise((_, reject) => {
    setTimeout(() => reject(new Error(`No answer for ${what} in ${DEADLINE_MS} ms.`)), DEADLINE_MS).unref();
  });
}

interface AnthropicTool {
  name?: string;
  defer_loading?: boolean;
}

interface AnthropicBody {
  system?: Array<{ text?: string }> | string;
  tools?: AnthropicTool[];
  messages?: unknown[];
}

function anthropicBody(body: string): AnthropicBody {
  const parsed: AnthropicBody = JSON.parse(body);
  return parsed;
}

const OPENBOT_MCP_PREFIXES = ["mcp__openbot__", `mcp__${OPENBOT_BROWSER_NAMESPACE}__`];

async function claudeFirstRequest(root: string) {
  const model = await startFakeModel("anthropic");
  const workspace = join(root, "claude-workspace");
  await mkdir(workspace, { recursive: true });
  await makeGitWorkspace(workspace);
  const saved = { ...process.env };
  Object.assign(process.env, {
    CLAUDE_CONFIG_DIR: join(root, "claude-config"),
    ANTHROPIC_BASE_URL: `http://127.0.0.1:${model.port}`,
    ANTHROPIC_API_KEY: "bench",
    CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1",
    DISABLE_AUTOUPDATER: "1",
  });
  for (const name of ["ANTHROPIC_AUTH_TOKEN", "CLAUDE_CODE_OAUTH_TOKEN", "CLAUDE_CODE_USE_BEDROCK"])
    delete process.env[name];
  const own = instructions("claude", workspace);
  const cli = await runCauseEffect(resolveClaudeCli());
  const claude = startClaudeAgent(
    cli,
    observedQuery(() => undefined),
    { userSetup: false, requestTimeoutMs: DEADLINE_MS },
  );
  try {
    const threadId = await claude.startThread({ cwd: workspace, model: CLAUDE_MODEL, developerInstructions: own });
    await Promise.race([claude.runTurn(threadId, CLAUDE_MODEL, PROMPT), deadline("the Claude turn")]);
  } finally {
    await claude.stop();
    process.env = saved;
    await model.close();
  }
  const main = model.bodies
    .filter((entry) => entry.path.includes("/messages") && !entry.path.includes("count_tokens"))
    .map((entry) => ({ ...entry, parsed: anthropicBody(entry.body) }))
    .filter((entry) => (entry.parsed.tools ?? []).some((tool) => tool.name?.startsWith("mcp__openbot__")))[0];
  assert(main, "Claude sent no request with OpenBot tools.");
  await writeFile(join(OUT, `${LABEL}.claude-body.json`), main.body);
  const system = typeof main.parsed.system === "string" ? [{ text: main.parsed.system }] : (main.parsed.system ?? []);
  const systemText = system.map((block) => block.text ?? "").join(NL);
  const messagesText = JSON.stringify(main.parsed.messages ?? []);
  const inSystem = systemText.includes(own.trim().slice(0, 200));
  const inMessages = messagesText.includes(JSON.stringify(own.trim().slice(0, 200)).slice(1, -1));
  assert(inSystem || inMessages, "The Claude request does not carry the OpenBot instructions.");
  const tools = main.parsed.tools ?? [];
  const isOpenBot = (tool: AnthropicTool) => OPENBOT_MCP_PREFIXES.some((prefix) => tool.name?.startsWith(prefix));
  const openbotTools = tools.filter(isOpenBot);
  const otherMcp = tools.filter((tool) => !isOpenBot(tool) && tool.name?.startsWith("mcp__"));
  const builtinTools = tools.filter((tool) => !tool.name?.startsWith("mcp__"));
  const providerSystem = inSystem ? systemText.replace(own.trim(), "") : systemText;
  return {
    cliVersion: cli.version,
    model: CLAUDE_MODEL,
    requests: model.bodies.length,
    instructionsPlace: inSystem ? "system" : "messages",
    toolNames: {
      builtin: builtinTools.map((tool) => tool.name),
      openbot: openbotTools.map((tool) => tool.name),
      deferred: tools.filter((tool) => tool.defer_loading).map((tool) => tool.name),
    },
    parts: {
      total: count(main.body),
      providerPrompt: count(providerSystem),
      providerTools: count(builtinTools),
      openbotInstructions: count(own),
      openbotTools: count(openbotTools),
      otherMcpTools: count(otherMcp),
      userTurn: count(inMessages ? messagesText.replace(own.trim(), "") : messagesText),
    },
  };
}

interface ResponsesTool {
  name?: string;
  type?: string;
}

interface ResponsesBody {
  instructions?: string;
  tools?: ResponsesTool[];
  input?: Array<{ role?: string; content?: Array<{ text?: string }> }>;
}

function responsesBody(body: string): ResponsesBody {
  const parsed: ResponsesBody = JSON.parse(body);
  return parsed;
}

async function codexFirstRequest(root: string) {
  const cli = await runCauseEffect(resolveCodexCli());
  const model = await startFakeModel("responses");
  const home = join(root, "codex-home");
  const workspace = join(root, "codex-workspace");
  await mkdir(home, { recursive: true });
  await mkdir(workspace, { recursive: true });
  await makeGitWorkspace(workspace);
  await writeFile(
    join(home, "config.toml"),
    [
      `model = "${CODEX_MODEL}"`,
      'model_provider = "fake"',
      "[model_providers.fake]",
      'name = "fake"',
      `base_url = "http://127.0.0.1:${model.port}/v1"`,
      'env_key = "FAKE_KEY"',
      'wire_api = "responses"',
      "",
    ].join(NL),
  );
  const own = instructions("codex", workspace);
  const client = new CodexAppServerClient(cli.executable, 60_000, {
    CODEX_HOME: home,
    HOME: join(root, "codex-user"),
    FAKE_KEY: "bench",
  });
  const turnDone = new Promise<void>((done) => {
    client.on("notification", (notification) => {
      if (notification.method === "turn/completed") done();
    });
  });
  client.on("request", (request) => client.respond(request.id, { decision: "accept" }));
  client.start();
  const request = (method: string, params: unknown) =>
    runCauseEffect(client.request(method, params, decodeRecordResponse));
  try {
    await request("initialize", {
      clientInfo: { name: "openbot", title: "OpenBot", version: "0.0.0" },
      capabilities: { experimentalApi: true },
    });
    client.notify("initialized");
    const started = await request("thread/start", {
      cwd: workspace,
      approvalPolicy: "on-request",
      sandbox: "danger-full-access",
      model: CODEX_MODEL,
      config: {
        tools: { update_plan: { enabled: true }, experimental_request_user_input: { enabled: false } },
        ...CODEX_FEATURES_CONFIG,
        ...codexPromptSettings({ config: {} }),
        "features.code_mode.direct_only_tool_namespaces": [
          ...visibleDynamicTools("codex").map((namespace) => namespace.name),
          "image_gen",
        ],
      },
      developerInstructions: own,
      serviceName: "openbot",
      dynamicTools: visibleDynamicTools("codex"),
    });
    const threadId = getString(getRecord(started, "thread"), "id");
    assert(threadId, "thread/start returned no thread id.");
    await request("turn/start", { threadId, input: [{ type: "text", text: PROMPT }] });
    await Promise.race([turnDone, deadline("the Codex turn")]);
  } finally {
    await runCauseEffect(client.stop());
    await model.close();
  }
  const main = model.bodies
    .filter((entry) => entry.path.endsWith("/responses"))
    .map((entry) => ({ ...entry, parsed: responsesBody(entry.body) }))
    .sort((a, b) => b.body.length - a.body.length)[0];
  assert(main, "Codex sent no model request.");
  await writeFile(join(OUT, `${LABEL}.codex-body.json`), main.body);
  const openbotNames = new Set(visibleDynamicTools("codex").map((namespace) => namespace.name));
  const tools = main.parsed.tools ?? [];
  const isOpenBot = (tool: ResponsesTool) => openbotNames.has(tool.name ?? "");
  const openbotTools = tools.filter(isOpenBot);
  assert(openbotTools.length > 0, "Codex sent no OpenBot tools.");
  const otherMcp = tools.filter((tool) => !isOpenBot(tool) && tool.name?.startsWith("mcp__"));
  const builtinTools = tools.filter((tool) => !isOpenBot(tool) && !tool.name?.startsWith("mcp__"));
  const developer = (main.parsed.input ?? [])
    .filter((item) => item.role === "developer")
    .flatMap((item) => (item.content ?? []).map((part) => part.text ?? ""));
  const ownParts = developer.filter((part) => part.includes(OPENBOT_MARKER));
  assert(ownParts.length > 0, "Codex sent no OpenBot instructions.");
  const providerDeveloper = developer.filter((part) => !part.includes(OPENBOT_MARKER));
  const user = (main.parsed.input ?? []).filter((item) => item.role === "user");
  return {
    cliVersion: cli.version,
    model: CODEX_MODEL,
    requests: model.bodies.length,
    toolNames: {
      builtin: builtinTools.map((tool) => tool.name ?? tool.type),
      openbot: openbotTools.map((tool) => tool.name),
    },
    parts: {
      total: count(main.body),
      providerPrompt: count(main.parsed.instructions ?? "", ...providerDeveloper),
      providerTools: count(builtinTools),
      openbotInstructions: count(ownParts.join(NL)),
      openbotTools: count(openbotTools),
      otherMcpTools: count(otherMcp),
      userTurn: count(user),
    },
  };
}

await mkdir(OUT, { recursive: true });
const root = await realpath(await mkdtemp(join(tmpdir(), "openbot-first-request-")));
const report: {
  label: string;
  platform: NodeJS.Platform;
  encoding: "o200k_base" | null;
  tokenNote: string;
  claude?: Awaited<ReturnType<typeof claudeFirstRequest>>;
  codex?: Awaited<ReturnType<typeof codexFirstRequest>>;
  passed: boolean;
  error?: string;
} = {
  label: LABEL,
  platform: process.platform,
  encoding: encode ? "o200k_base" : null,
  tokenNote: "Tokens use o200k_base for both providers. Claude tokens are an estimate: its tokenizer is not local.",
  passed: false,
};
try {
  report.claude = await claudeFirstRequest(root);
  report.codex = await codexFirstRequest(root);
  report.passed = true;
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
  process.exitCode = 1;
} finally {
  await removeRun(root);
  await rm(root, { recursive: true, force: true });
  const file = join(OUT, `${LABEL}.json`);
  await writeFile(file, `${JSON.stringify(report, null, 2)}${NL}`);
  for (const provider of ["claude", "codex"] as const) {
    const parts = report[provider]?.parts;
    if (!parts) continue;
    process.stdout.write(`${provider}${NL}`);
    for (const [name, value] of Object.entries(parts))
      process.stdout.write(`  ${name.padEnd(20)} ${String(value.bytes).padStart(7)} B ${value.tokens ?? "-"} tok${NL}`);
  }
  process.stdout.write(`${report.passed ? "passed" : `failed: ${report.error}`}: ${file}${NL}`);
}
process.exit(process.exitCode ?? 0);
