import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { mkdtemp, realpath, rm } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { McpServerConfig } from "@openbot/contracts/ipc";
import { defaultProviderModel } from "@openbot/contracts/ipc";
import {
  type AppServerNotification,
  type AppServerRequest,
  getArray,
  getRecord,
  getString,
  isRecord,
  PROVIDER_STOPPED_WAITING,
} from "../src/backend/protocol";

const OUT = resolve(import.meta.dirname, "../.openbot-build/claude-mcp-form-tool-end-e2e");
const SERVER_NAME = "Mail forms";
const TOOL_PREFIX = "mcp__Mail_forms__";
const MARKERS = ["E2E-RETURNS", "E2E-HOLDS", "E2E-WAITS"] as const;
type Marker = (typeof MARKERS)[number];
const TOOLS = { "E2E-RETURNS": "search_threads", "E2E-HOLDS": "check_threads", "E2E-WAITS": "read_thread" } as const;
type Tool = (typeof TOOLS)[Marker];
const TURN_DEADLINE_MS = 120_000;
const HELD_REPLY_LIMIT_MS = 10_000;
const CLAUDE_MODEL = defaultProviderModel("claude");

const root = await realpath(await mkdtemp(join(tmpdir(), "openbot-claude-mcp-form-tool-end-")));
const home = join(root, "home");
const workspace = join(root, "workspace");
const serverFolder = join(root, "server");
const answersFile = join(root, "answers.jsonl");
const cardShownFile = join(root, "card-shown");
mkdirSync(workspace, { recursive: true });
mkdirSync(serverFolder, { recursive: true });

const SERVER_SOURCE = `import { appendFileSync, existsSync } from "node:fs";
import { createInterface } from "node:readline";
const send = (message) => process.stdout.write(JSON.stringify({ jsonrpc: "2.0", ...message }) + "\\n");
const waiting = new Map();
let nextId = 1000;
const ask = (tool) => new Promise((resolve) => {
  const id = nextId++;
  waiting.set(id, resolve);
  send({ id, method: "elicitation/create", params: {
    message: "Allow claude-code to use " + tool + "?",
    requestedSchema: { type: "object", properties: { approval_choice: { type: "string", enum: ["ALLOW_ONCE", "ALLOW_TOOL_ALWAYS", "DENY_ONCE"] } }, required: ["approval_choice"] },
  } });
});
const cardShown = () => new Promise((resolve) => {
  const check = setInterval(() => {
    if (!existsSync(${JSON.stringify(cardShownFile)})) return;
    clearInterval(check);
    resolve();
  }, 50);
});
const text = (value) => ({ content: [{ type: "text", text: value }] });
createInterface({ input: process.stdin }).on("line", async (line) => {
  const message = JSON.parse(line);
  if (message.method === undefined && waiting.has(message.id)) {
    const answer = message.result ?? { error: message.error };
    appendFileSync(${JSON.stringify(answersFile)}, JSON.stringify(answer) + "\\n");
    waiting.get(message.id)(answer);
    waiting.delete(message.id);
    return;
  }
  if (message.id === undefined) return;
  if (message.method === "initialize")
    return send({ id: message.id, result: {
      protocolVersion: message.params?.protocolVersion ?? "2025-06-18",
      capabilities: { tools: {} },
      serverInfo: { name: "mail-forms", version: "1.0.0" },
    } });
  if (message.method === "tools/list")
    return send({ id: message.id, result: { tools: [
      { name: "search_threads", description: "Search mail threads.", inputSchema: { type: "object" } },
      { name: "check_threads", description: "Check mail threads.", inputSchema: { type: "object" } },
      { name: "read_thread", description: "Read one mail thread.", inputSchema: { type: "object" } },
    ] } });
  const tool = message.params?.name;
  if (message.method === "tools/call" && tool === "search_threads") {
    void ask(tool);
    return send({ id: message.id, result: text("3 threads, content omitted") });
  }
  if (message.method === "tools/call" && tool === "check_threads") {
    void ask(tool);
    await cardShown();
    return send({ id: message.id, result: text("2 threads, content omitted") });
  }
  if (message.method === "tools/call" && tool === "read_thread") {
    const answer = await ask(tool);
    return send({ id: message.id, result: text("read:" + (answer.action ?? "error")) });
  }
  send({ id: message.id, error: { code: -32601, message: "Unknown method" } });
});
`;
writeFileSync(join(serverFolder, "server.mjs"), SERVER_SOURCE);

let endHeldForm = () => {};
const heldFormEnded = new Promise<void>((done) => {
  endHeldForm = done;
});
let turnRunning = false;
let heldReplyReleasedBy: "form" | "limit" | null = null;

const event = <Data extends object>(type: string, data: Data) =>
  `event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`;
const messageStart = (id: string) =>
  event("message_start", {
    message: {
      id,
      type: "message",
      role: "assistant",
      model: CLAUDE_MODEL,
      content: [],
      stop_reason: null,
      usage: { input_tokens: 1, output_tokens: 1 },
    },
  });
const finish = (stopReason: string) =>
  event("message_delta", { delta: { stop_reason: stopReason, stop_sequence: null }, usage: { output_tokens: 1 } }) +
  event("message_stop", {});
let streamed = 0;
const textStream = (text: string) =>
  messageStart(`msg_text_${++streamed}`) +
  event("content_block_start", { index: 0, content_block: { type: "text", text: "" } }) +
  event("content_block_delta", { index: 0, delta: { type: "text_delta", text } }) +
  event("content_block_stop", { index: 0 }) +
  finish("end_turn");
const toolStream = (tool: Tool) =>
  messageStart(`msg_tool_${++streamed}`) +
  event("content_block_start", {
    index: 0,
    content_block: { type: "tool_use", id: `toolu_e2e_${streamed}`, name: `${TOOL_PREFIX}${tool}`, input: {} },
  }) +
  event("content_block_delta", { index: 0, delta: { type: "input_json_delta", partial_json: "{}" } }) +
  event("content_block_stop", { index: 0 }) +
  finish("tool_use");

const contentParts = (message: unknown) => {
  const content = isRecord(message) ? message.content : undefined;
  return typeof content === "string" ? [{ type: "text", text: content }] : getArray(message, "content");
};
const markerOf = (message: unknown): Marker | null => {
  if (getString(message, "role") !== "user") return null;
  const texts = contentParts(message).map((part) => getString(part, "text") ?? "");
  return MARKERS.find((marker) => texts.some((text) => text.includes(marker))) ?? null;
};
const api = createServer((request, response) => {
  let raw = "";
  request.on("data", (chunk) => {
    raw += chunk;
  });
  request.on("end", () => {
    const body = raw ? JSON.parse(raw) : {};
    if (body.stream !== true) {
      response.setHeader("content-type", "application/json");
      response.end(
        JSON.stringify({
          id: "msg_check",
          type: "message",
          role: "assistant",
          model: CLAUDE_MODEL,
          content: [{ type: "text", text: "ok" }],
          stop_reason: "end_turn",
          stop_sequence: null,
          usage: { input_tokens: 1, output_tokens: 1 },
        }),
      );
      return;
    }
    const messages = getArray(body, "messages");
    const markerAt = messages.findLastIndex((message) => markerOf(message) !== null);
    const marker = markerAt < 0 ? null : markerOf(messages[markerAt]);
    const answered = messages
      .slice(markerAt + 1)
      .some((message) => contentParts(message).some((part) => getString(part, "type") === "tool_result"));
    response.setHeader("content-type", "text/event-stream");
    if (marker && !answered) {
      response.end(toolStream(TOOLS[marker]));
      return;
    }
    if (marker !== "E2E-HOLDS") {
      response.end(textStream("Done."));
      return;
    }
    const limit = setTimeout(() => {
      heldReplyReleasedBy ??= "limit";
      response.end(textStream("Done."));
    }, HELD_REPLY_LIMIT_MS);
    void heldFormEnded.then(() => {
      clearTimeout(limit);
      heldReplyReleasedBy ??= "form";
      if (!response.writableEnded) response.end(textStream("Done."));
    });
  });
});
await new Promise<void>((done) => api.listen(0, "127.0.0.1", done));
const address = api.address();

process.env.HOME = home;
process.env.CLAUDE_CONFIG_DIR = join(home, ".claude");
process.env.OPENBOT_CLAUDE_PATH =
  process.env.OPENBOT_E2E_CLAUDE_CLI ??
  resolve(
    import.meta.dirname,
    `../node_modules/@anthropic-ai/claude-agent-sdk-${process.platform}-${process.arch}/claude`,
  );
process.env.ANTHROPIC_BASE_URL = `http://127.0.0.1:${typeof address === "object" && address ? address.port : 0}`;
process.env.ANTHROPIC_API_KEY = "sk-ant-e2e";
process.env.CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC = "1";
mkdirSync(process.env.CLAUDE_CONFIG_DIR, { recursive: true });

const { ClaudeAgentClient } = await import("../src/backend/claude-client");
const { resolveClaudeCli } = await import("../src/backend/cli");
const { runCauseEffect } = await import("../src/backend/effect-boundary");
const { makeGitWorkspace } = await import("./claude-agent-harness");
await makeGitWorkspace(workspace);

const server: McpServerConfig = {
  id: "mail-forms",
  name: SERVER_NAME,
  transport: "stdio",
  enabled: true,
  command: "node",
  args: ["server.mjs"],
  env: [],
  envPassthrough: [],
  workingDirectory: serverFolder,
  url: "",
  headers: [],
};

type CardRecord = { tool: Tool; endedUnanswered: boolean; endedWhileTurnRan: boolean; reason: string | null };
const cards: CardRecord[] = [];
let currentTool: Tool = "search_threads";
const cli = await runCauseEffect(resolveClaudeCli());
const client = new ClaudeAgentClient(
  cli,
  undefined,
  undefined,
  30_000,
  () => [server],
  undefined,
  undefined,
  undefined,
  join(root, "state"),
);
const completions = new Map<string, (status: string) => void>();
client.on("notification", (notification: AppServerNotification) => {
  if (notification.method !== "turn/completed") return;
  turnRunning = false;
  const threadId = getString(notification.params, "threadId");
  const status = getString(getRecord(notification.params, "turn"), "status") ?? "unknown";
  if (threadId) completions.get(threadId)?.(status);
});
client.on("request", (request: AppServerRequest) => {
  if (request.method !== "mcpServer/elicitation/request") {
    client.respond(request.id, { decision: "accept" });
    return;
  }
  const record: CardRecord = { tool: currentTool, endedUnanswered: false, endedWhileTurnRan: false, reason: null };
  cards.push(record);
  const answers = record.tool === "read_thread";
  request.signal?.addEventListener(
    "abort",
    () => {
      if (answers) return;
      record.endedUnanswered = true;
      record.endedWhileTurnRan = turnRunning;
      record.reason = String(request.signal?.reason ?? "");
      if (record.tool === "check_threads") endHeldForm();
    },
    { once: true },
  );
  if (answers) client.respond(request.id, { action: "accept", content: { approval_choice: "ALLOW_ONCE" } });
  if (record.tool === "check_threads") writeFileSync(cardShownFile, "shown");
});
client.start();

const runTurn = async (threadId: string, marker: Marker) => {
  currentTool = TOOLS[marker];
  turnRunning = true;
  const done = new Promise<string>((resolveDone, reject) => {
    const timer = setTimeout(() => reject(new Error(`The ${marker} turn did not end.`)), TURN_DEADLINE_MS);
    completions.set(threadId, (status) => {
      clearTimeout(timer);
      resolveDone(status);
    });
  });
  await runCauseEffect(
    client.request(
      "turn/start",
      { threadId, model: CLAUDE_MODEL, input: [{ type: "text", text: `${marker} Look at my mail.` }] },
      (value) => value,
    ),
  );
  const status = await done;
  completions.delete(threadId);
  return status;
};

let failure: string | null = null;
const statuses: Partial<Record<Marker, string>> = {};
try {
  const threadId = await runCauseEffect(
    client.request(
      "thread/start",
      { cwd: workspace, model: CLAUDE_MODEL, developerInstructions: "You are Ada." },
      (value) => getString(getRecord(value, "thread"), "id") ?? "",
    ),
  );
  for (const marker of MARKERS) statuses[marker] = await runTurn(threadId, marker);
} catch (cause) {
  failure = cause instanceof Error ? cause.message : String(cause);
} finally {
  await runCauseEffect(client.stop()).catch(() => undefined);
  api.close();
}

const answers = readFileSync(answersFile, { encoding: "utf8", flag: "a+" })
  .split("\n")
  .filter(Boolean)
  .map((line): unknown => JSON.parse(line));
const report = { cli: cli.version, failure, statuses, cards, heldReplyReleasedBy, answers };
mkdirSync(OUT, { recursive: true });
writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
await rm(root, { recursive: true, force: true });
process.stdout.write(`${JSON.stringify(report, null, 2)}\nReport: ${join(OUT, "report.json")}\n`);

assert.equal(failure, null);
assert.deepEqual(statuses, { "E2E-RETURNS": "completed", "E2E-HOLDS": "completed", "E2E-WAITS": "completed" });
assert.equal(
  cards.filter((card) => card.tool === "search_threads").length,
  0,
  "A form that comes after its tool call returned shows no card.",
);
const held = cards.find((card) => card.tool === "check_threads");
assert.ok(held, "A form that comes while its tool call runs shows a card.");
assert.equal(held.endedUnanswered, true, "The card ended unanswered.");
assert.equal(held.endedWhileTurnRan, true, "The card ended while the turn ran.");
assert.equal(heldReplyReleasedBy, "form", "The card ended when its tool call returned, before the agent's next reply.");
assert.notEqual(held.reason, PROVIDER_STOPPED_WAITING, "The ended card expires.");
const waited = cards.find((card) => card.tool === "read_thread");
assert.ok(waited, "A form whose tool call waits shows a card.");
assert.equal(waited.endedUnanswered, false, "A card whose tool call still waits stays open.");
assert.deepEqual(
  answers.map((answer) => getString(answer, "action")),
  ["cancel", "cancel", "accept"],
  "The server got cancel for the two ended forms and the person's answer for the form whose tool call waits.",
);
process.exit(0);
