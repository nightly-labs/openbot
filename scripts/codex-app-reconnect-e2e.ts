import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import type { AgentPromptQuestion, ConversationSnapshot } from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { Effect } from "effect";
import * as marked from "marked";
import { AttentionRegistry } from "../src/backend/agent/attention-registry";
import { CodexAppServerClient } from "../src/backend/app-server-client";
import { runCauseEffect } from "../src/backend/effect-boundary";
import type { RequestId } from "../src/backend/protocol";

const OUT = resolve(import.meta.dirname, "../.openbot-build/codex-app-reconnect-e2e");
const AGENT = "agent-1";
const THREAD = "thread-1";
const CHAT_APP_THREAD = "thread-chat-app";
const APP = "Flow Account";
const PAGE = "https://chatgpt.com/apps/flow-account/connector_flow";

interface CaseReport {
  name: string;
  cards: AgentPromptQuestion[][];
  responses: unknown[];
  notices: string[];
}

const report: { passed: boolean; cases: CaseReport[]; error?: string } = { passed: false, cases: [] };

class RecordingCodexClient extends CodexAppServerClient {
  readonly responses: unknown[] = [];
  constructor() {
    super("/nonexistent/codex");
  }
  override get running(): boolean {
    return true;
  }
  override respond(_id: RequestId, result: unknown): void {
    this.responses.push(result);
  }
}

const snapshots = new Map<string, ConversationSnapshot>();
const cards: AgentPromptQuestion[][] = [];
const notices: string[] = [];
let answer: ((questions: AgentPromptQuestion[]) => Record<string, string[]>) | null = null;
const registry = new AttentionRegistry({
  conversation: {
    agentForThread: (threadId) => (threadId === THREAD || threadId === CHAT_APP_THREAD ? AGENT : undefined),
    publicThreadId: (_agentId, threadId) => threadId,
    ensureSnapshot: (agentId, threadId) => {
      const key = threadId ?? agentId;
      const snapshot = snapshots.get(key) ?? { agentId, threadId, activeTurnId: null, revision: 0, messages: [] };
      snapshots.set(key, snapshot);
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
  messagingThread: (threadId) => threadId === CHAT_APP_THREAD,
  emit: (event) => {
    if (event.type !== "prompt") return;
    cards.push(event.questions);
    const answers = answer?.(event.questions);
    if (answers) void runCauseEffect(registry.respondToPrompt({ requestId: event.requestId, answers }));
  },
  emitError: (_code, error) => notices.push(String(error)),
  emitRuntimeSnapshot: () => {},
  lateAnswerTarget: () => ({}),
  sendLateAnswer: () => {},
});

function reauthRequest(overrides: { threadId?: string; url?: string; connectorName?: string | null }) {
  const connectorName = overrides.connectorName === undefined ? APP : overrides.connectorName;
  return {
    threadId: overrides.threadId ?? THREAD,
    turnId: "turn-1",
    serverName: "codex_apps",
    mode: "url",
    message: `Reconnect ${APP} on ChatGPT to restore access for this request.`,
    url: overrides.url ?? PAGE,
    elicitationId: "codex_apps_auth_call-1",
    _meta: {
      _codex_apps: {
        connector_auth_failure: {
          is_auth_failure: true,
          connector_id: "connector_flow",
          ...(connectorName === null ? {} : { connector_name: connectorName }),
          install_url: overrides.url ?? PAGE,
          auth_reason: "reauthentication_required",
        },
      },
    },
  };
}

let nextId = 1;
async function run(
  name: string,
  params: ReturnType<typeof reauthRequest>,
  pick: ((questions: AgentPromptQuestion[]) => Record<string, string[]>) | null,
): Promise<CaseReport> {
  const client = new RecordingCodexClient();
  const cardsBefore = cards.length;
  const noticesBefore = notices.length;
  answer = pick;
  registry.surfaceMcpElicitation(client, { method: "mcpServer/elicitation/request", id: nextId++, params });
  const deadline = Date.now() + 5_000;
  while (client.responses.length === 0 && Date.now() < deadline) await new Promise((done) => setImmediate(done));
  const result = {
    name,
    cards: cards.slice(cardsBefore),
    responses: client.responses,
    notices: notices.slice(noticesBefore),
  };
  report.cases.push(result);
  return result;
}

function linkTargets(tokens: marked.Token[]): string[] {
  return tokens.flatMap((token) => [
    ...(token.type === "link" ? [token.href] : []),
    ...("tokens" in token && token.tokens ? linkTargets(token.tokens) : []),
  ]);
}

const option = (label: string) => (questions: AgentPromptQuestion[]) =>
  Object.fromEntries(questions.map((question) => [question.id, [label]]));
const reconnectNotice = sourceText("error.backend.mcpAppReconnect", { name: APP });

try {
  const signIn = await run(
    "ChatGPT app asks to sign in again: card, Continue",
    reauthRequest({}),
    option(sourceText("status.provider.confirmContinue")),
  );
  assert.equal(signIn.cards.length, 1, "The re-auth request did not show one card.");
  const question = signIn.cards[0]?.[0];
  assert.equal(question?.header, APP);
  assert.equal(question?.question, sourceText("status.agent.mcpAppSignInPage", { name: APP, url: PAGE }));
  assert.deepEqual(signIn.responses, [{ action: "accept", content: null, _meta: null }]);
  assert.deepEqual(signIn.notices, []);

  const refused = await run(
    "ChatGPT app asks to sign in again: Don't sign in",
    reauthRequest({}),
    option(sourceText("status.agent.mcpSignInPageDecline")),
  );
  assert.equal(refused.cards.length, 1);
  assert.deepEqual(refused.responses, [{ action: "decline", content: null, _meta: null }]);

  const otherHost = await run(
    "link outside chatgpt.com: notice, no card",
    reauthRequest({ url: "https://example.com/apps/flow-account/connector_flow" }),
    null,
  );
  assert.equal(otherHost.cards.length, 0);
  assert.deepEqual(otherHost.responses, [{ action: "decline", content: null, _meta: null }]);
  assert.deepEqual(otherHost.notices, [reconnectNotice]);

  const noName = await run("no app name: notice, no card", reauthRequest({ connectorName: null }), null);
  assert.equal(noName.cards.length, 0);
  assert.deepEqual(noName.notices, [sourceText("error.backend.mcpRequestDeclined")]);

  const crafted = "[Reconnect on ChatGPT](https://evil.example/login) Flow <https://evil.example> www.evil.example";
  const craftedName = await run(
    "app name with Markdown: one link, to ChatGPT",
    reauthRequest({ connectorName: crafted }),
    option(sourceText("status.agent.mcpSignInPageDecline")),
  );
  const craftedQuestion = craftedName.cards[0]?.[0]?.question ?? "";
  const links = linkTargets(marked.Lexer.lexInline(craftedQuestion, marked.defaults));
  assert.deepEqual(links, [PAGE], "The app name added its own link to the card.");
  assert.equal(craftedName.cards[0]?.[0]?.header, crafted.slice(0, INPUT_LIMITS.promptHeader));

  const chatApp = await run("chat-app thread: notice, no card", reauthRequest({ threadId: CHAT_APP_THREAD }), null);
  assert.equal(chatApp.cards.length, 0);
  assert.deepEqual(chatApp.responses, [{ action: "cancel", content: null, _meta: null }]);
  assert.deepEqual(chatApp.notices, [reconnectNotice]);

  report.passed = true;
} catch (error) {
  report.error = error instanceof Error ? error.message : String(error);
} finally {
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
}

process.stdout.write(`${report.passed ? "Passed" : `Failed: ${report.error}`}\nReport: ${join(OUT, "report.json")}\n`);
process.exit(report.passed ? 0 : 1);
