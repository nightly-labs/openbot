import assert from "node:assert/strict";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { mkdtemp, realpath, rm } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import type { AgentEvent, AgentPromptQuestion, ConversationSnapshot } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import { AttentionRegistry } from "../src/backend/agent/attention-registry";
import { resolveGrokCli } from "../src/backend/cli";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { GrokAgentClient } from "../src/backend/grok-client";
import { getString, isRecord, PROVIDER_STOPPED_WAITING } from "../src/backend/protocol";
import { ApprovalAutomation } from "../src/main/approval-automation-store";
import { runTurn, startThread, stopClients } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/grok-mcp-elicitation-e2e");
const AGENT = "grok-agent";
const NL = String.fromCharCode(10);

const MCP_SERVER = `
const { appendFileSync, existsSync } = require("node:fs");
const LOG = process.argv[2];
const send = (message) => process.stdout.write(JSON.stringify({ jsonrpc: "2.0", ...message }) + String.fromCharCode(10));
const object = (properties, required) => ({ type: "object", properties, ...(required ? { required } : {}) });
const ASKS = {
  unlabel_thread: { mode: "form", message: "Remove INBOX and UNREAD from 1 thread?", requestedSchema: object({ confirm: { type: "boolean", title: "Confirm" } }, ["confirm"]) },
  archive_thread: { mode: "form", message: "Archive 1 thread?", requestedSchema: object({}) },
  connect_account: { mode: "url", message: "Sign in to the mail account", url: "https://example.com/login", elicitationId: "e1" },
  give_up: { mode: "form", message: "Move 1 thread to Trash?", requestedSchema: object({}) },
};
const giveUp = (call, requestId) => {
  const timer = setInterval(() => {
    if (!waiting.has(requestId) || !existsSync(LOG + ".give-up")) return;
    clearInterval(timer);
    waiting.delete(requestId);
    send({ method: "notifications/cancelled", params: { requestId, reason: "timeout" } });
    appendFileSync(LOG, JSON.stringify({ tool: call.params.name, answer: "server stopped waiting" }) + String.fromCharCode(10));
    send({ id: call.id, result: { isError: true, content: [{ type: "text", text: "The confirmation timed out." }] } });
  }, 50);
};
const waiting = new Map();
let nextId = 1000;
let buffer = "";
process.stdin.on("data", (chunk) => {
  buffer += chunk.toString();
  let index;
  while ((index = buffer.indexOf(String.fromCharCode(10))) >= 0) {
    const line = buffer.slice(0, index);
    buffer = buffer.slice(index + 1);
    if (!line.trim()) continue;
    const message = JSON.parse(line);
    if (message.method === undefined && waiting.has(message.id)) {
      const call = waiting.get(message.id);
      waiting.delete(message.id);
      const answer = message.result ?? { error: message.error };
      appendFileSync(LOG, JSON.stringify({ tool: call.params.name, answer }) + String.fromCharCode(10));
      send({ id: call.id, result: { content: [{ type: "text", text: call.params.name + ":" + JSON.stringify(answer) }] } });
    } else if (message.method === "initialize") {
      send({ id: message.id, result: { protocolVersion: message.params.protocolVersion, capabilities: { tools: {} }, serverInfo: { name: "gm", version: "1" } } });
    } else if (message.method === "tools/list") {
      appendFileSync(LOG + ".ready", "listed" + String.fromCharCode(10));
      send({ id: message.id, result: { tools: Object.keys(ASKS).map((name) => ({ name, description: name, inputSchema: object({}) })) } });
    } else if (message.method === "tools/call") {
      const id = nextId++;
      waiting.set(id, message);
      send({ id, method: "elicitation/create", params: ASKS[message.params.name] });
      if (message.params.name === "give_up") giveUp(message, id);
    } else if (message.id !== undefined) {
      send({ id: message.id, result: {} });
    }
  }
});
`;

interface ChatRequest {
  messages?: Array<{ role?: string; content?: unknown }>;
}

const toolResults = new Set<string>();

async function startFakeModel() {
  const server = createServer((request, response) => {
    let body = "";
    request.on("data", (chunk) => {
      body += chunk;
    });
    request.on("end", () => {
      const parsed: ChatRequest = JSON.parse(body || "{}");
      const messages = parsed.messages ?? [];
      const asked = messages.findLastIndex(
        (message) => message.role === "user" && /CALL \w+/.test(JSON.stringify(message.content)),
      );
      const results = messages.slice(asked + 1).filter((message) => message.role === "tool");
      const called = results.length > 0;
      for (const result of results) toolResults.add(JSON.stringify(result.content));
      const tool = /CALL (\w+)/.exec(JSON.stringify(messages[asked]?.content ?? ""))?.[1];
      const base = { id: "c", object: "chat.completion.chunk", created: 1, model: "fake" };
      const usage = { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 };
      const chunks =
        tool && !called
          ? [
              {
                ...base,
                choices: [
                  {
                    index: 0,
                    delta: {
                      role: "assistant",
                      tool_calls: [
                        {
                          index: 0,
                          id: `call_${messages.length}`,
                          type: "function",
                          function: {
                            name: "use_tool",
                            arguments: JSON.stringify({ tool_name: `gm__${tool}`, tool_input: {} }),
                          },
                        },
                      ],
                    },
                  },
                ],
              },
              { ...base, choices: [{ index: 0, delta: {}, finish_reason: "tool_calls" }], usage },
            ]
          : [
              { ...base, choices: [{ index: 0, delta: { role: "assistant", content: "done" } }] },
              { ...base, choices: [{ index: 0, delta: {}, finish_reason: "stop" }], usage },
            ];
      response.writeHead(200, { "content-type": "text/event-stream" });
      for (const chunk of chunks) response.write(`data: ${JSON.stringify(chunk)}${NL}${NL}`);
      response.end(`data: [DONE]${NL}${NL}`);
    });
  });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  const address = server.address();
  assert(address && typeof address === "object");
  return { port: address.port, close: () => new Promise<void>((done) => server.close(() => done())) };
}

async function waitFor(what: string, ready: () => boolean): Promise<void> {
  const deadline = Date.now() + 60_000;
  while (!ready()) {
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${what}.`);
    await delay(100);
  }
}

type Choose = (questions: AgentPromptQuestion[]) => Record<string, string[]> | null;
const firstOption: Choose = (questions) =>
  Object.fromEntries(questions.map((question) => [question.id, [question.options?.[0]?.label ?? "yes"]]));
const lastOption: Choose = (questions) =>
  Object.fromEntries(questions.map((question) => [question.id, [question.options?.at(-1)?.label ?? "no"]]));

interface CaseReport {
  tool: string;
  cards: AgentPromptQuestion[][];
  closedCards: number;
  serverAnswer: unknown;
  turnStatus: string | null;
}

const report: {
  passed: boolean;
  grokVersion?: string;
  cases: CaseReport[];
  toolResults: string[];
  errors: string[];
  error?: string;
} = {
  passed: false,
  cases: [],
  toolResults: [],
  errors: [],
};
const saved = { ...process.env };
const root = await realpath(await mkdtemp(join(tmpdir(), "openbot-grok-mcp-elicitation-")));
const model = await startFakeModel();
const clients: GrokAgentClient[] = [];

try {
  const grokHome = join(root, ".grok");
  const workspace = join(root, "workspace");
  mkdirSync(grokHome, { recursive: true });
  mkdirSync(workspace, { recursive: true });
  const serverScript = join(root, "mcp-server.cjs");
  const serverLog = join(root, "mcp-answers.jsonl");
  writeFileSync(serverScript, MCP_SERVER);
  writeFileSync(serverLog, "");
  writeFileSync(join(grokHome, "auth.json"), "{}");
  writeFileSync(
    join(grokHome, "config.toml"),
    [
      "[models]",
      'default = "fake"',
      "",
      "[model.fake]",
      'model = "fake"',
      `base_url = "http://127.0.0.1:${model.port}/v1"`,
      'api_key = "dummy"',
      'api_backend = "chat_completions"',
      "",
      "[mcp_servers.gm]",
      `command = ${JSON.stringify(process.execPath)}`,
      `args = [${JSON.stringify(serverScript)}, ${JSON.stringify(serverLog)}]`,
      "",
    ].join(NL),
  );
  process.env = { ...saved, HOME: root, GROK_HOME: grokHome };
  delete process.env.XAI_API_KEY;
  delete process.env.GROK_CODE_XAI_API_KEY;

  const cli = await runCauseEffect(resolveGrokCli({ bundledExecutable: process.env.GROK_CLI ?? null }));
  report.grokVersion = cli.version;
  const client = new GrokAgentClient(cli, 120_000);
  clients.push(client);
  const threads = new Map<string, string>();
  const snapshots = new Map<string, ConversationSnapshot>();
  const cards: AgentPromptQuestion[][] = [];
  const closedPrompts: string[] = [];
  let choose: Choose = firstOption;
  const registry = new AttentionRegistry({
    conversation: {
      agentForThread: (threadId) => threads.get(threadId),
      publicThreadId: (_agentId, threadId) => threadId,
      ensureSnapshot: (agentId, threadId) => {
        const snapshot = snapshots.get(agentId) ?? {
          agentId,
          threadId,
          activeTurnId: null,
          revision: 0,
          messages: [],
        };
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
    approvalAutomation: new ApprovalAutomation({
      path: join(root, "approval-automation.json"),
      initial: { defaultAutoApprove: true, autoApproveOverrides: {} },
      knownAgentIds: () => [AGENT],
    }),
    workspaceSandboxed: () => false,
    lateAnswerTarget: () => ({}),
    sendLateAnswer: () => {},
    emit: (event: AgentEvent) => {
      if (event.type === "agent-input-resolved" && event.kind === "prompt") closedPrompts.push(String(event.requestId));
      if (event.type !== "prompt") return;
      cards.push(event.questions);
      const answers = choose(event.questions);
      if (!answers) return;
      queueMicrotask(() => {
        runCauseEffect(registry.respondToPrompt({ requestId: event.requestId, answers })).catch((error: unknown) =>
          report.errors.push(String(error)),
        );
      });
    },
    emitError: (code) => {
      report.errors.push(code);
    },
    emitRuntimeSnapshot: () => {},
  });
  client.on("request", (request) => {
    if (request.method === "mcpServer/elicitation/request") {
      request.signal?.addEventListener(
        "abort",
        () => registry.cancelRequest(client, request.id, request.signal?.reason === PROVIDER_STOPPED_WAITING),
        { once: true },
      );
      registry.surfaceMcpElicitation(client, request);
    } else if (request.method === "item/permissions/requestApproval") {
      const permissions =
        isRecord(request.params) && isRecord(request.params.permissions) ? request.params.permissions : {};
      client.respond(request.id, { permissions, scope: "session" });
    } else if (request.method.endsWith("/requestApproval")) client.respond(request.id, { decision: "accept" });
    else client.respondError(request.id, { code: -32601, message: `The test does not answer ${request.method}.` });
  });
  client.start();
  const thread = await startThread(client, { cwd: workspace, model: "fake" });
  threads.set(thread, AGENT);
  await waitFor("the MCP server tool list", () => existsSync(`${serverLog}.ready`));

  const run = async (tool: string, picked: Choose): Promise<CaseReport> => {
    choose = picked;
    const before = cards.length;
    const closedBefore = closedPrompts.length;
    const answered = readFileSync(serverLog, "utf8").split(NL).filter(Boolean).length;
    const turn = await runTurn(client, thread, { model: "fake", text: `CALL ${tool}`, timeoutMs: 120_000 });
    const lines = readFileSync(serverLog, "utf8").split(NL).filter(Boolean).slice(answered);
    const answer = lines.map((line) => JSON.parse(line)).find((entry) => getString(entry, "tool") === tool);
    const result = {
      tool,
      cards: cards.slice(before),
      closedCards: closedPrompts.length - closedBefore,
      serverAnswer: answer?.answer ?? null,
      turnStatus: turn.status,
      reply: turn.reply,
      turnError: turn.error,
    };
    report.cases.push(result);
    return result;
  };

  const form = await run("unlabel_thread", firstOption);
  assert.equal(form.cards.length, 1, "The form request did not show one card.");
  assert.deepEqual(form.serverAnswer, { action: "accept", content: { confirm: true } });

  const consent = await run("archive_thread", lastOption);
  assert.equal(consent.cards.length, 1, "The confirmation request did not show one card.");
  assert.deepEqual(consent.serverAnswer, { action: "decline" });

  const page = await run("connect_account", firstOption);
  assert.equal(page.cards.length, 1, "The sign-in page request did not show one card.");
  assert.equal(isRecord(page.serverAnswer) ? page.serverAnswer.action : null, "accept");

  const abandoned = await run("give_up", () => {
    writeFileSync(`${serverLog}.give-up`, "");
    return null;
  });
  assert.equal(abandoned.cards.length, 1, "The request that the server gives up did not show one card.");
  assert.equal(abandoned.serverAnswer, "server stopped waiting");
  assert.equal(abandoned.closedCards, 1, "The card stayed open after the server stopped waiting.");

  for (const result of report.cases) assert.equal(result.turnStatus, "completed", `${result.tool} turn did not end.`);
  assert.deepEqual(report.errors, []);
  report.passed = true;
} catch (error) {
  report.error = error instanceof Error ? error.message : String(error);
} finally {
  await stopClients(clients);
  process.env = { ...saved };
  await model.close();
  report.toolResults = [...toolResults];
  await rm(root, { recursive: true, force: true });
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
}

process.stdout.write(`${report.passed ? "Passed" : `Failed: ${report.error}`}\nReport: ${join(OUT, "report.json")}\n`);
process.exit(report.passed ? 0 : 1);
