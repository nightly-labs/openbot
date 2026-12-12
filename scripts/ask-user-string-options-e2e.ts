import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import type { Transport } from "@modelcontextprotocol/sdk/shared/transport.js";
import type { AgentEvent, AgentPromptQuestion, ConversationSnapshot } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import { AttentionRegistry } from "../src/backend/agent/attention-registry";
import { CodexAppServerClient } from "../src/backend/app-server-client";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { type DynamicToolNamespace, LocalMcpBridge } from "../src/backend/local-mcp-bridge";
import { PendingServerRequests } from "../src/backend/pending-server-requests";
import { type DynamicToolResult, isRecord, type RequestId } from "../src/backend/protocol";

const OUT = resolve(import.meta.dirname, "../.openbot-build/ask-user-string-options-e2e");
const THREAD = "thread-1";

interface ToolAnswer {
  isError: boolean;
  text: string;
}

interface Report {
  passed: boolean;
  shownOptions?: AgentPromptQuestion["options"];
  answerToAgent?: ToolAnswer;
  blankOptionAnswer?: ToolAnswer;
  cardsAfterBlankOption?: number;
}

const report: Report = { passed: false };

class BridgedAgentClient extends CodexAppServerClient {
  constructor(readonly requests: { resolve(id: RequestId, result: unknown): void }) {
    super("/nonexistent/agent");
  }
  override get running(): boolean {
    return true;
  }
  override respond(id: RequestId, result: unknown): void {
    this.requests.resolve(id, result);
  }
}

function isDynamicToolResult(value: unknown): value is DynamicToolResult {
  return isRecord(value) && typeof value.success === "boolean" && Array.isArray(value.contentItems);
}

const snapshot: ConversationSnapshot = {
  agentId: "agent-1",
  threadId: THREAD,
  activeTurnId: null,
  revision: 0,
  messages: [],
};
let promptShown: (questions: AgentPromptQuestion[]) => void = () => {};
const registry = new AttentionRegistry({
  conversation: {
    agentForThread: (threadId) => (threadId === THREAD ? "agent-1" : undefined),
    publicThreadId: (_agentId, threadId) => threadId,
    ensureSnapshot: () => snapshot,
    emitConversation: () => {
      snapshot.revision += 1;
    },
  },
  browser: {
    listTabs: () => [],
    toolCanUseTab: () => false,
    beginTakeover: () => Effect.succeed(false),
    endTakeover: () => {},
  },
  hostedSites: { prepareApproval: () => Effect.succeed(null), resolveApproval: () => Effect.void },
  routines: { markNeedsAttention: () => {}, markRunningForTurn: () => {}, runsTurn: () => false },
  emit: (event: AgentEvent) => {
    if (event.type === "prompt") promptShown(event.questions);
  },
  emitError: () => {},
  emitRuntimeSnapshot: () => {},
  lateAnswerTarget: () => ({}),
  sendLateAnswer: () => {},
});

let agent: BridgedAgentClient;
const requests = new PendingServerRequests((request) => registry.surfaceDynamicPrompt(agent, request));
agent = new BridgedAgentClient(requests);

const namespace: DynamicToolNamespace = {
  type: "namespace",
  name: "openbot",
  tools: [{ type: "function", name: "ask_user", inputSchema: { type: "object", properties: {} } }],
};

function asTransport(inner: {
  start(): Promise<void>;
  send: Transport["send"];
  close(): Promise<void>;
  onclose?: (() => void) | undefined;
  onerror?: ((error: Error) => void) | undefined;
  onmessage?: Transport["onmessage"] | undefined;
  setProtocolVersion?: ((version: string) => void) | undefined;
}): Transport {
  const transport: Transport = {
    start: () => {
      inner.onclose = () => transport.onclose?.();
      inner.onerror = (error) => transport.onerror?.(error);
      inner.onmessage = (message, extra) => transport.onmessage?.(message, extra);
      return inner.start();
    },
    send: (message, options) => inner.send(message, options),
    close: () => inner.close(),
    setProtocolVersion: (version) => inner.setProtocolVersion?.(version),
  };
  return transport;
}

function toolAnswer(result: Awaited<ReturnType<Client["callTool"]>>): ToolAnswer {
  const content = Array.isArray(result.content) ? result.content : [];
  const text = content.map((item) => (isRecord(item) && typeof item.text === "string" ? item.text : "")).join("\n");
  return { isError: result.isError === true, text };
}

let turn = "turn-1";
const bridge = new LocalMcpBridge();
const session = await runCauseEffect(
  bridge.createSession(
    THREAD,
    [namespace],
    () => turn,
    (call, signal, detachAfterMs) =>
      requests
        .call("item/tool/call", call, signal, detachAfterMs)
        .pipe(
          Effect.flatMap((result) =>
            isDynamicToolResult(result)
              ? Effect.succeed<DynamicToolResult>(result)
              : Effect.die(new Error("invalid dynamic tool result")),
          ),
        ),
  ),
);

try {
  const server = session.servers[0];
  assert.ok(server);
  const authorization = server.headers.find((header) => header.name === "Authorization");
  assert.ok(authorization);
  const client = new Client({ name: "e2e-antigravity-like", version: "1.0.0" });
  await client.connect(
    asTransport(
      new StreamableHTTPClientTransport(new URL(server.url), {
        requestInit: { headers: { Authorization: authorization.value } },
      }),
    ),
  );

  const shown = new Promise<AgentPromptQuestion[]>((resolveShown) => {
    promptShown = resolveShown;
  });
  const answered = client.callTool({
    name: "ask_user",
    arguments: {
      questions: [
        {
          id: "walk",
          question: "Walk now?",
          options: ["Go", { label: "Hold", description: "Wait a bit" }, "  Later  "],
        },
      ],
    },
  });
  const questions = await shown;
  report.shownOptions = questions[0]?.options ?? null;
  assert.deepEqual(
    report.shownOptions,
    [
      { label: "Go", description: "" },
      { label: "Hold", description: "Wait a bit" },
      { label: "Later", description: "" },
    ],
    "The card shows string options as labels, in order, next to object options.",
  );

  const prompt = registry.pendingPrompts()[0];
  assert.ok(prompt);
  await runCauseEffect(registry.respondToPrompt({ requestId: prompt.requestId, answers: { walk: ["Go"] } }));
  report.answerToAgent = toolAnswer(await answered);
  assert.equal(report.answerToAgent.isError, false);
  assert.match(report.answerToAgent.text, /Go/, "The agent gets the string label that the user picked.");

  turn = "turn-2";
  report.blankOptionAnswer = toolAnswer(
    await client.callTool({
      name: "ask_user",
      arguments: { questions: [{ id: "walk", question: "Walk now?", options: ["Go", "   "] }] },
    }),
  );
  report.cardsAfterBlankOption = registry.pendingPrompts().length;
  assert.equal(report.blankOptionAnswer.isError, true);
  assert.match(report.blankOptionAnswer.text, /options\[1\]\.label must have/, "A blank option gets an error.");
  assert.equal(report.cardsAfterBlankOption, 0, "A refused call shows no card.");

  await client.close().catch(() => undefined);
  report.passed = true;
} finally {
  session.close();
  await runCauseEffect(bridge.close()).catch(() => undefined);
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
}

process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
process.exit(report.passed ? 0 : 1);
