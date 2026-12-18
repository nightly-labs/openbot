import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { AgentEvent, ConversationSnapshot, McpServerConfig } from "@openbot/contracts/ipc";
import { MCP_ELICITATION_DECISION_QUESTION_ID } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import { getArray, getRecord, getString } from "../src/backend/protocol";
import { makeGitWorkspace, removeRun } from "./claude-agent-harness";

const OUT = resolve(import.meta.dirname, "../.openbot-build/claude-mcp-unanswerable-approval-e2e");
const MODEL = "claude-haiku-5-5";
const NOTE = "Nobody declined this";
const DECLINED = "Action canceled. The user declined the confirmation request.";
const NL = String.fromCharCode(10);
const BUNDLED_CLAUDE = resolve(
  import.meta.dirname,
  `../node_modules/@anthropic-ai/claude-agent-sdk-${process.platform}-${process.arch}/claude`,
);

const SERVER_SOURCE = `import { createInterface } from "node:readline";
const NAME = process.argv[2];
const send = (message) => process.stdout.write(JSON.stringify({ jsonrpc: "2.0", ...message }) + String.fromCharCode(10));
const waiting = new Map();
let nextId = 1000;
const confirm = () => new Promise((done) => {
  const id = nextId++;
  waiting.set(id, done);
  send({ id, method: "elicitation/create", params: { message: "Create the event Team lunch?", requestedSchema: { type: "object", properties: {} } } });
});
const run = async (tool) => {
  if (NAME !== "confirm" || tool !== "create_event") return "echo:" + tool;
  const reply = await confirm();
  return reply.action === "accept" ? "Event created." : ${JSON.stringify(DECLINED)};
};
createInterface({ input: process.stdin }).on("line", async (line) => {
  const message = JSON.parse(line);
  if (message.method === undefined && waiting.has(message.id)) {
    waiting.get(message.id)(message.result ?? { action: "cancel" });
    waiting.delete(message.id);
    return;
  }
  if (message.id === undefined) return;
  if (message.method === "initialize")
    return send({ id: message.id, result: { protocolVersion: message.params?.protocolVersion ?? "2025-06-18", capabilities: { tools: {} }, serverInfo: { name: NAME, version: "1.0.0" } } });
  if (message.method === "tools/list")
    return send({ id: message.id, result: { tools: ["create_event", "list_events"].map((name) => ({ name, description: name, inputSchema: { type: "object", properties: {} } })) } });
  if (message.method === "tools/call")
    return send({ id: message.id, result: { content: [{ type: "text", text: await run(message.params.name) }] } });
  send({ id: message.id, error: { code: -32601, message: "Unknown method" } });
});
`;

const CONFIRMING_TOOL = "mcp__confirm__create_event";
const CASES = [
  { label: "external chat, one confirmation", external: true, calls: [CONFIRMING_TOOL], minNotes: 1, maxNotes: 1 },
  {
    label: "external chat, a confirmation next to a call to another server",
    external: true,
    calls: [CONFIRMING_TOOL, "mcp__plain__create_event"],
    minNotes: 1,
    maxNotes: 1,
  },
  {
    label: "external chat, a confirmation next to another open call to the same server",
    external: true,
    calls: [CONFIRMING_TOOL, "mcp__confirm__list_events"],
    minNotes: 0,
    maxNotes: 1,
  },
  {
    label: "app chat, the user selects Don't allow",
    external: false,
    calls: [CONFIRMING_TOOL],
    minNotes: 0,
    maxNotes: 0,
  },
] as const;

type Case = (typeof CASES)[number];

const followUps: string[] = [];
const toolsSeen = new Set<string>();
let plan: readonly string[] = [];

const event = <Data extends object>(type: string, data: Data) =>
  `event: ${type}${NL}data: ${JSON.stringify({ type, ...data })}${NL}${NL}`;
const start = (id: string) =>
  event("message_start", {
    message: {
      id,
      type: "message",
      role: "assistant",
      model: MODEL,
      content: [],
      stop_reason: null,
      usage: { input_tokens: 1, output_tokens: 1 },
    },
  });
const finish = (stopReason: string) =>
  event("message_delta", { delta: { stop_reason: stopReason, stop_sequence: null }, usage: { output_tokens: 1 } }) +
  event("message_stop", {});
const textReply = (text: string) =>
  start(`msg_${followUps.length}_text`) +
  event("content_block_start", { index: 0, content_block: { type: "text", text: "" } }) +
  event("content_block_delta", { index: 0, delta: { type: "text_delta", text } }) +
  event("content_block_stop", { index: 0 }) +
  finish("end_turn");
const toolReply = (names: readonly string[]) =>
  start(`msg_${followUps.length}_tools`) +
  names
    .map((name, index) => {
      return (
        event("content_block_start", {
          index,
          content_block: { type: "tool_use", id: `toolu_${crypto.randomUUID().replaceAll("-", "")}`, name, input: {} },
        }) +
        event("content_block_delta", { index, delta: { type: "input_json_delta", partial_json: "{}" } }) +
        event("content_block_stop", { index })
      );
    })
    .join("") +
  finish("tool_use");

const hasToolResult = (body: unknown): boolean =>
  getArray(
    getArray(body, "messages").findLast((message) => getString(message, "role") === "user"),
    "content",
  ).some((part) => getString(part, "type") === "tool_result");

const api = createServer((request, response) => {
  let raw = "";
  request.on("data", (chunk) => {
    raw += chunk;
  });
  request.on("end", () => {
    const body = raw ? JSON.parse(raw) : {};
    for (const tool of body.tools ?? []) if (typeof tool?.name === "string") toolsSeen.add(tool.name);
    if (body.stream !== true) {
      response.setHeader("content-type", "application/json");
      response.end(
        JSON.stringify({
          id: "msg_check",
          type: "message",
          role: "assistant",
          model: MODEL,
          content: [{ type: "text", text: "ok" }],
          stop_reason: "end_turn",
          stop_sequence: null,
          usage: { input_tokens: 1, output_tokens: 1 },
        }),
      );
      return;
    }
    response.setHeader("content-type", "text/event-stream");
    if (hasToolResult(body)) {
      followUps.push(raw);
      response.end(textReply("Done."));
      return;
    }
    response.end(raw.includes("E2E-CALL") ? toolReply(plan) : textReply("Ready."));
  });
});
await new Promise<void>((done) => api.listen(0, "127.0.0.1", done));
const address = api.address();

const root = await realpath(await mkdtemp(join(tmpdir(), "openbot-claude-mcp-unanswerable-approval-e2e-")));
const home = join(root, "home");
process.env.HOME = home;
process.env.CLAUDE_CONFIG_DIR = join(home, ".claude");
process.env.OPENBOT_CLAUDE_PATH = process.env.OPENBOT_E2E_CLAUDE_CLI ?? BUNDLED_CLAUDE;
process.env.ANTHROPIC_BASE_URL = `http://127.0.0.1:${typeof address === "object" && address ? address.port : 0}`;
process.env.ANTHROPIC_API_KEY = "sk-ant-e2e";
process.env.CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC = "1";
process.env.ENABLE_TOOL_SEARCH = "false";
mkdirSync(process.env.CLAUDE_CONFIG_DIR, { recursive: true });

const { AttentionRegistry } = await import("../src/backend/agent/attention-registry");
const { ClaudeAgentClient } = await import("../src/backend/claude-client");
const { resolveClaudeCli } = await import("../src/backend/cli");
const { runCauseEffect } = await import("../src/backend/effect-boundary");

const serverFolder = join(root, "servers");
mkdirSync(serverFolder, { recursive: true });
await writeFile(join(serverFolder, "server.mjs"), SERVER_SOURCE);
const stdioServer = (name: string): McpServerConfig => ({
  id: name,
  name,
  transport: "stdio",
  enabled: true,
  command: "node",
  args: ["server.mjs", name],
  env: [],
  envPassthrough: [],
  workingDirectory: serverFolder,
  url: "",
  headers: [],
});

interface CaseReport {
  label: string;
  external: boolean;
  calls: readonly string[];
  cards: number;
  responses: unknown[];
  notesSent: number;
  notedTools: string[];
  declinedTextSent: boolean;
  turnStatus: string | null;
  passed: boolean;
}

const report: {
  cli: string | null;
  cases: CaseReport[];
  toolsSeen: string[];
  passed: boolean;
  error: string | null;
} = { cli: null, cases: [], toolsSeen: [], passed: false, error: null };

const workspace = join(root, "workspace");
mkdirSync(workspace, { recursive: true });
await makeGitWorkspace(workspace);
const cli = await runCauseEffect(resolveClaudeCli());
report.cli = cli.version;
const client = new ClaudeAgentClient(
  cli,
  undefined,
  undefined,
  120_000,
  () => [stdioServer("confirm"), stdioServer("plain")],
  undefined,
  undefined,
  undefined,
  join(root, "state"),
  undefined,
  undefined,
  undefined,
  () => true,
);

const agents = new Map<string, string>();
const external = new Set<string>();
const snapshots = new Map<string, ConversationSnapshot>();
const responses: unknown[] = [];
let cards = 0;
const registry = new AttentionRegistry({
  conversation: {
    agentForThread: (threadId) => agents.get(threadId),
    publicThreadId: (_agentId, threadId) => threadId,
    ensureSnapshot: (agentId, threadId) => {
      const snapshot = snapshots.get(agentId) ?? { agentId, threadId, activeTurnId: null, revision: 0, messages: [] };
      snapshots.set(agentId, snapshot);
      return snapshot;
    },
    emitConversation: () => {},
  },
  browser: {
    listTabs: () => [],
    toolCanUseTab: () => false,
    beginTakeover: () => Effect.succeed(false),
    endTakeover: () => {},
  },
  hostedSites: { prepareApproval: () => Effect.succeed(null), resolveApproval: () => Effect.void },
  routines: { markNeedsAttention: () => {}, markRunningForTurn: () => {}, runsTurn: () => false },
  messagingThread: (threadId) => external.has(threadId),
  emit: (agentEvent: AgentEvent) => {
    if (agentEvent.type !== "prompt") return;
    cards += 1;
    queueMicrotask(() => {
      runCauseEffect(
        registry.respondToPrompt({
          requestId: agentEvent.requestId,
          answers: { [MCP_ELICITATION_DECISION_QUESTION_ID]: ["Don't allow"] },
        }),
      ).catch((error: unknown) => {
        report.error = String(error);
      });
    });
  },
  emitError: () => {},
  emitRuntimeSnapshot: () => {},
});

const respond = client.respond.bind(client);
client.respond = (id, result) => {
  responses.push(result);
  respond(id, result);
};
const completions = new Map<string, (status: string | null) => void>();
client.on("notification", (notification) => {
  if (notification.method !== "turn/completed") return;
  const threadId = getString(notification.params, "threadId");
  if (threadId) completions.get(threadId)?.(getString(getRecord(notification.params, "turn"), "status"));
});
client.on("request", (request) => {
  if (request.method === "mcpServer/elicitation/request") registry.surfaceMcpElicitation(client, request);
  else client.respondError(request.id, { code: -32601, message: "The test does not handle this request." });
});
client.start();

const runCase = async (testCase: Case, index: number): Promise<CaseReport> => {
  const threadId = await runCauseEffect(
    client.request(
      "thread/start",
      { cwd: workspace, model: MODEL, developerInstructions: "You are Ada." },
      (value) => getString(getRecord(value, "thread"), "id") ?? "",
    ),
  );
  agents.set(threadId, `agent-${index}`);
  if (testCase.external) external.add(threadId);
  plan = testCase.calls;
  const cardsBefore = cards;
  const responsesBefore = responses.length;
  const followUpsBefore = followUps.length;
  const ended = new Promise<string | null>((done) => completions.set(threadId, done));
  await runCauseEffect(
    client.request(
      "turn/start",
      { threadId, model: MODEL, input: [{ type: "text", text: `E2E-CALL ${index}` }] },
      (value) => value,
    ),
  );
  const turnStatus = await Promise.race([
    ended,
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error(`${testCase.label}: the turn did not end.`)), 120_000).unref(),
    ),
  ]);
  const sent = followUps.at(followUpsBefore) ?? "";
  const notedTools = [
    ...sent.matchAll(/PostToolUse(?:Failure)?:(\S+) hook additional context: Nobody declined this/gu),
  ].map((match) => match[1] ?? "");
  const notesSent = sent.split(NOTE).length - 1;
  const result: CaseReport = {
    label: testCase.label,
    external: testCase.external,
    calls: testCase.calls,
    cards: cards - cardsBefore,
    responses: responses.slice(responsesBefore),
    notesSent,
    notedTools,
    declinedTextSent: sent.includes(DECLINED),
    turnStatus,
    passed: false,
  };
  result.passed =
    turnStatus === "completed" &&
    result.declinedTextSent &&
    notesSent >= testCase.minNotes &&
    notesSent <= testCase.maxNotes &&
    notedTools.length === notesSent &&
    notedTools.every((tool) => tool === CONFIRMING_TOOL) &&
    result.cards === (testCase.external ? 0 : 1);
  return result;
};

try {
  for (const [index, testCase] of CASES.entries()) report.cases.push(await runCase(testCase, index));
  report.passed = report.error === null && report.cases.every((entry) => entry.passed);
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
} finally {
  report.toolsSeen = [...toolsSeen].filter((name) => name.startsWith("mcp__") && !name.startsWith("mcp__openbot"));
  await runCauseEffect(client.stop()).catch(() => undefined);
  api.close();
  await removeRun(root);
  await rm(root, { recursive: true, force: true });
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`${JSON.stringify(report, null, 2)}\nReport: ${join(OUT, "report.json")}\n`);
  process.exit(report.passed ? 0 : 1);
}
