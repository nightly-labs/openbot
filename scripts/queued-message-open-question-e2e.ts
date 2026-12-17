import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import type { ConversationMessage, ConversationSnapshot } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import { AttentionRegistry } from "../src/backend/agent/attention-registry";
import { CodexAppServerClient } from "../src/backend/app-server-client";
import { runCauseEffect } from "../src/backend/effect-boundary";
import type { RequestId } from "../src/backend/protocol";
import { UnsentPromptDraftTracker } from "../src/renderer/src/features/conversation/unsent-prompt-drafts";

const OUT = resolve(import.meta.dirname, "../.openbot-build/queued-message-open-question-e2e");
const AGENT = "agent-1";
const THREAD = "thread-1";
const DETAILED_ANSWER = "Use PostgreSQL with connection pooling and retry transient errors.";

class RecordingClient extends CodexAppServerClient {
  readonly answers = new Map<RequestId, unknown>();

  override get running(): boolean {
    return true;
  }

  override respond(id: RequestId, result: unknown): void {
    this.answers.set(id, result);
  }
}

const lateAnswers: string[] = [];
const snapshot: ConversationSnapshot = {
  agentId: AGENT,
  threadId: THREAD,
  activeTurnId: null,
  revision: 0,
  messages: [],
};

const cardResolution = (
  turnId: string,
): NonNullable<ConversationMessage["questionPrompt"]>["resolution"] | "missing" => {
  const message = snapshot.messages.find((candidate) => candidate.turnId === turnId && candidate.questionPrompt);
  return message?.questionPrompt ? message.questionPrompt.resolution : "missing";
};

const client = new RecordingClient("/nonexistent/agent");
const registry = new AttentionRegistry({
  conversation: {
    agentForThread: (threadId) => (threadId === THREAD ? AGENT : undefined),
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
  emit: () => {},
  emitError: () => {},
  emitRuntimeSnapshot: () => {},
  lateAnswerTarget: () => ({}),
  sendLateAnswer: (_agentId, _target, text) => lateAnswers.push(text),
});

const requestId = "req-1";
registry.surfaceDynamicPrompt(client, {
  id: requestId,
  method: "item/tool/call",
  params: {
    threadId: THREAD,
    turnId: "turn-1",
    callId: "call-1",
    namespace: "openbot",
    tool: "ask_user",
    arguments: {
      questions: [{ id: "db", header: "Database", question: "Which database setup should we use?" }],
    },
  },
});

registry.clearForTurn(THREAD, "turn-1", true);
assert.equal(registry.pendingPrompts().length, 1, "Completed turn should detach open ask_user prompt.");
assert.equal(registry.pendingPrompts()[0]?.detached, true);
assert.equal(cardResolution("turn-1"), null);
assert.ok(client.answers.has(requestId), "Provider tool call should receive the detached waiting result.");

registry.clearForTurn(THREAD, "turn-2", true);
registry.clearForTurn(THREAD, "turn-2", false);
assert.equal(registry.pendingPrompts().length, 1, "Another turn ending must not close turn-1 ask_user card.");
assert.equal(cardResolution("turn-1"), null);

await runCauseEffect(
  registry.respondToPrompt({
    requestId,
    answers: { db: [DETAILED_ANSWER] },
  }),
);
assert.equal(registry.pendingPrompts().length, 0);
assert.deepEqual(cardResolution("turn-1"), {
  status: "answered",
  responses: { db: { status: "answered", answers: [DETAILED_ANSWER] } },
});
assert.equal(lateAnswers.length, 1);
assert.match(lateAnswers[0] ?? "", new RegExp(DETAILED_ANSWER));

const drafts = new UnsentPromptDraftTracker();
const chatA = JSON.stringify(["local:agent-1", null]);
const chatB = JSON.stringify(["local:agent-2", null]);
const prompt1 = JSON.stringify(["turn-1", requestId]);
const prompt2 = JSON.stringify(["turn-2", "req-2"]);

assert.equal(drafts.syncOpenPrompt(chatA, prompt1), undefined);
drafts.keepTyped(chatA, prompt1, { db: DETAILED_ANSWER });

assert.equal(drafts.syncOpenPrompt(chatB, null), undefined);
assert.deepEqual(drafts.typedOf(chatA, prompt1), { db: DETAILED_ANSWER });
assert.equal(drafts.syncOpenPrompt(chatA, prompt1), undefined);
assert.deepEqual(drafts.typedOf(chatA, prompt1), { db: DETAILED_ANSWER });

assert.deepEqual(drafts.syncOpenPrompt(chatA, prompt2), {
  text: DETAILED_ANSWER,
  holdNewPrompt: true,
});
assert.equal(drafts.typedOf(chatA, prompt1), undefined);

drafts.keepTyped(chatA, prompt2, { confirm: "Proceed anyway" });
const finishSuccess = drafts.beginSubmit(chatA, prompt2);
assert.equal(drafts.syncOpenPrompt(chatA, null), undefined);
assert.equal(finishSuccess(true, null), undefined);
assert.equal(drafts.typedOf(chatA, prompt2), undefined);

const prompt3 = JSON.stringify(["turn-3", "req-3"]);
assert.equal(drafts.syncOpenPrompt(chatA, prompt3), undefined);
drafts.keepTyped(chatA, prompt3, { q: "Unsent on failure" });
const finishFail = drafts.beginSubmit(chatA, prompt3);
assert.equal(drafts.syncOpenPrompt(chatA, null), undefined);
assert.equal(finishFail(false, null), "Unsent on failure");

const report = {
  passed: true,
  lateAnswersCount: lateAnswers.length,
  cardResolutionAfterAnswer: cardResolution("turn-1"),
};

await mkdir(OUT, { recursive: true });
await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
