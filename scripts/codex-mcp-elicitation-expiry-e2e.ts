import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { AgentEvent, ConversationSnapshot } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import { AttentionRegistry } from "../src/backend/agent/attention-registry";
import { CodexAppServerClient } from "../src/backend/app-server-client";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { PROVIDER_STOPPED_WAITING } from "../src/backend/protocol";
import { runTurn, startThread } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/codex-mcp-elicitation-expiry-e2e");
const AGENT = "codex-agent";
const ANSWER_LIMIT_MS = 400;
const REPLY_DEADLINE_MS = 15_000;
const NO_REPLY_WINDOW_MS = ANSWER_LIMIT_MS * 3;

const FAKE_CODEX = `#!/usr/bin/env node
const write = (message) => process.stdout.write(JSON.stringify(message) + "\\n");
const step = (ms) => new Promise((done) => setTimeout(done, ms));
const replies = new Map();
const replied = new Map();
let turns = 0;
const form = (properties) => ({ type: "object", properties, required: Object.keys(properties) });
const ASKS = {
  RESOLVED: form({ confirm: { type: "boolean", title: "Confirm" } }),
  LIMIT: form({ confirm: { type: "boolean", title: "Confirm" } }),
  ANSWER: form({ confirm: { type: "boolean", title: "Confirm" } }),
  SECRET: form({ password: { type: "string", title: "Password", format: "password" } }),
};
async function runTurn(threadId, turnId, kind) {
  const id = "ask-" + kind;
  replies.set(id, []);
  const firstReply = new Promise((done) => replied.set(id, done));
  write({ id, method: "mcpServer/elicitation/request", params: { threadId, turnId, serverName: "mail", mode: "form",
    message: "Change the labels of 1 thread?", requestedSchema: ASKS[kind] } });
  if (kind === "RESOLVED") {
    await step(100);
    write({ method: "serverRequest/resolved", params: { threadId, requestId: id } });
  }
  if (kind === "LIMIT" || kind === "ANSWER") await Promise.race([firstReply, step(${REPLY_DEADLINE_MS})]);
  await step(${NO_REPLY_WINDOW_MS});
  write({ method: "item/completed", params: { threadId, turnId,
    item: { type: "agentMessage", id: "reply-" + turnId, text: JSON.stringify(replies.get(id)) } } });
  write({ method: "turn/completed", params: { threadId, turn: { id: turnId, status: "completed" } } });
}
const answer = (message) => {
  const params = message.params || {};
  switch (message.method) {
    case "initialize": return write({ id: message.id, result: {} });
    case "thread/start": return write({ id: message.id, result: { thread: { id: "thread-" + process.pid, turns: [] } } });
    case "turn/start": {
      const turnId = "turn-" + ++turns;
      const text = (params.input || []).map((item) => item.text || "").join(" ");
      const kind = Object.keys(ASKS).find((name) => text.includes(name));
      write({ id: message.id, result: { turn: { id: turnId, status: "inProgress", items: [] } } });
      write({ method: "turn/started", params: { threadId: params.threadId, turn: { id: turnId } } });
      void runTurn(params.threadId, turnId, kind);
      return;
    }
    default:
      return write({ id: message.id, result: {} });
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
      else if (message.method === undefined && replies.has(message.id)) {
        replies.get(message.id).push(message.result ?? message.error);
        replied.get(message.id)?.();
      }
    }
    newline = buffer.indexOf("\\n");
  }
});
setInterval(() => {}, 1000);
`;

interface CaseReport {
  kind: string;
  cards: number;
  closedCards: number;
  status: string | null;
  replies: unknown;
  runningTurns: string[];
  lateAnswer?: string;
}

const report: { passed: boolean; cases: CaseReport[]; errors: string[]; error?: string } = {
  passed: false,
  cases: [],
  errors: [],
};
const root = await mkdtemp(join(tmpdir(), "openbot-codex-mcp-elicitation-expiry-"));
const fakeCodex = join(root, "codex");
writeFileSync(fakeCodex, FAKE_CODEX, { mode: 0o755 });
const client = new CodexAppServerClient(fakeCodex, 10_000);
const threads = new Map<string, string>();
const snapshots = new Map<string, ConversationSnapshot>();
const prompts: string[] = [];
const closedPrompts: string[] = [];
const runningTurns: string[] = [];
let answerFirstCard = false;

const registry = new AttentionRegistry({
  conversation: {
    agentForThread: (threadId) => threads.get(threadId),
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
  routines: {
    markNeedsAttention: () => {},
    markRunningForTurn: (turnId) => runningTurns.push(String(turnId)),
    runsTurn: () => false,
  },
  workspaceSandboxed: () => false,
  lateAnswerTarget: () => ({}),
  sendLateAnswer: () => {},
  userAnswerLimitMs: ANSWER_LIMIT_MS,
  emit: (event: AgentEvent) => {
    if (event.type === "agent-input-resolved" && event.kind === "prompt") closedPrompts.push(String(event.requestId));
    if (event.type !== "prompt") return;
    prompts.push(String(event.requestId));
    if (!answerFirstCard) return;
    queueMicrotask(() => {
      const answers = { [event.questions[0]?.id ?? "confirm"]: ["true"] };
      runCauseEffect(registry.respondToPrompt({ requestId: event.requestId, answers })).catch((error: unknown) =>
        report.errors.push(`answer: ${String(error)}`),
      );
    });
  },
  emitError: (code) => {
    report.errors.push(code);
  },
  emitRuntimeSnapshot: () => {},
});

client.on("request", (request) => {
  if (request.method !== "mcpServer/elicitation/request") {
    client.respondError(request.id, { code: -32601, message: `The test does not answer ${request.method}.` });
    return;
  }
  request.signal?.addEventListener(
    "abort",
    () => registry.cancelRequest(client, request.id, request.signal?.reason === PROVIDER_STOPPED_WAITING),
    { once: true },
  );
  registry.surfaceMcpElicitation(client, request);
});

const lastStatus = (): string | null => {
  const messages = snapshots.get(AGENT)?.messages ?? [];
  const card = [...messages].reverse().find((message) => message.questionPrompt);
  return card?.questionPrompt?.resolution?.status ?? null;
};

try {
  client.start();
  await runCauseEffect(client.request("initialize", { clientInfo: { name: "e2e", version: "1" } }, (value) => value));
  const thread = await startThread(client, { cwd: root });
  threads.set(thread, AGENT);

  const run = async (kind: string): Promise<CaseReport> => {
    const promptsBefore = prompts.length;
    const closedBefore = closedPrompts.length;
    const runningBefore = runningTurns.length;
    const turn = await runTurn(client, thread, { text: kind, timeoutMs: 20_000 });
    const result: CaseReport = {
      kind,
      cards: prompts.length - promptsBefore,
      closedCards: closedPrompts.length - closedBefore,
      status: lastStatus(),
      replies: JSON.parse(turn.reply || "null"),
      runningTurns: runningTurns.slice(runningBefore),
    };
    report.cases.push(result);
    return result;
  };

  const resolved = await run("RESOLVED");
  assert.equal(resolved.cards, 1, "The resolved request did not show one card.");
  assert.equal(resolved.closedCards, 1, "The card stayed open after Codex resolved the request.");
  assert.equal(resolved.status, "expired");
  assert.deepEqual(resolved.replies, [], "OpenBot answered a request that Codex had already resolved.");
  assert.equal(resolved.runningTurns.length, 1, "The routine did not leave needs-attention.");

  const limit = await run("LIMIT");
  assert.equal(limit.cards, 1, "The unanswered request did not show one card.");
  assert.equal(limit.closedCards, 1, "The unanswered card did not close at the limit.");
  assert.equal(limit.status, "expired");
  assert.deepEqual(limit.replies, [{ action: "cancel", content: null, _meta: null }]);
  assert.equal(limit.runningTurns.length, 1, "The routine did not leave needs-attention at the limit.");
  const late = await runCauseEffect(
    registry.respondToPrompt({ requestId: prompts.at(-1) ?? "", answers: { confirm: ["true"] } }),
  ).then(
    () => "accepted",
    (error: unknown) => `refused: ${error instanceof Error ? error.message : String(error)}`,
  );
  limit.lateAnswer = late;
  assert.match(late, /^refused: /, "A late answer after the limit was accepted.");

  answerFirstCard = true;
  const answered = await run("ANSWER");
  answerFirstCard = false;
  assert.equal(answered.closedCards, 1);
  assert.equal(answered.status, "answered");
  assert.deepEqual(answered.replies, [{ action: "accept", content: { confirm: true }, _meta: null }]);

  const secret = await run("SECRET");
  assert.equal(secret.cards, 1);
  assert.equal(secret.closedCards, 0, "A card with a secret field closed at the limit.");
  assert.deepEqual(secret.replies, [], "A card with a secret field was answered at the limit.");
  registry.clearPrompts(client);

  assert.deepEqual(report.errors, []);
  report.passed = true;
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
} finally {
  await runCauseEffect(client.stop()).catch(() => {});
  await rm(root, { recursive: true, force: true });
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
}

process.stdout.write(`${report.passed ? "Passed" : `Failed: ${report.error}`}\nReport: ${join(OUT, "report.json")}\n`);
process.exit(report.passed ? 0 : 1);
