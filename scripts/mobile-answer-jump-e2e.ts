import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import type { AgentEvent, ConversationMessage, ConversationPage } from "@openbot/contracts/ipc";
import { createOpenBotLogger } from "@openbot/logging";
import { projectChatMessages } from "../apps/mobile/src/features/chat/model/chat-messages";
import { chatTurnSummaries } from "../apps/mobile/src/features/chat/model/turn-thinking";
import { MobileConversationStore } from "../apps/mobile/src/features/workspace/model/conversation-store";
import type { TurnStepLines } from "../apps/mobile/src/features/workspace/model/turn-step-lines";

type Delta = Extract<AgentEvent, { type: "conversation-delta" }>;

const ROOT = resolve(import.meta.dirname, "..");
const OUT = join(ROOT, ".openbot-build", "mobile-answer-jump-e2e");
const AGENT = "agent-1";
const THREAD = "thread-1";
const TURN = "turn-1";
const OPENER = `${TURN}:assistant:0`;
const ANSWER = `${TURN}:assistant:1`;
const STARTED_AT = "2026-12-06T10:00:00.000Z";
const OPENER_AT = "2026-12-06T10:00:01.000Z";
const ANSWER_AT = "2026-12-06T10:00:09.000Z";
const OPENER_TEXT = "I will read the launch notes first.";
const ANSWER_TEXT = "The launch is on Friday.";
const STEP_LINES: TurnStepLines = { [TURN]: [{ id: `${TURN}:0`, text: "Read notes.md", after: null }] };

interface Layout {
  rows: string[];
  stepsLabelRow: string | null;
  steps: number | null;
}

const checks: { name: string; passed: boolean; detail?: unknown }[] = [];
function check(name: string, passed: boolean, detail?: unknown) {
  checks.push({ name, passed, ...(detail === undefined ? {} : { detail }) });
}

function createFrames() {
  let pending: (() => void) | null = null;
  return {
    schedule(flush: () => void) {
      pending = flush;
      return () => {
        if (pending === flush) pending = null;
      };
    },
    run() {
      const flush = pending;
      pending = null;
      flush?.();
    },
  };
}

const userMessage: ConversationMessage = {
  id: "user-1",
  turnId: TURN,
  author: "user",
  source: "user",
  text: "When is the launch?",
  createdAt: STARTED_AT,
  status: "completed",
};

function page(revision: number, activeTurnId: string | null, messages: ConversationMessage[]): ConversationPage {
  return {
    agentId: AGENT,
    threadId: THREAD,
    activeTurnId,
    revision,
    messages,
    references: {},
    pageInfo: { hasOlder: false, olderCursor: null },
  };
}

function delta(revision: number, messageId: string, text: string, createdAt: string): Delta {
  return {
    type: "conversation-delta",
    agentId: AGENT,
    threadId: THREAD,
    turnId: TURN,
    messageId,
    delta: text,
    createdAt,
    revision,
  };
}

function finishedReply(id: string, text: string, createdAt: string, itemType: string): ConversationMessage {
  return { id, turnId: TURN, author: "assistant", source: "assistant", itemType, text, createdAt, status: "completed" };
}

function layout(store: MobileConversationStore, natural: boolean): Layout {
  const conversation = store.get(AGENT);
  const messages = [...(conversation?.messages ?? [])];
  const progressUpdates = natural ? { provider: () => undefined } : undefined;
  const rows = projectChatMessages(messages, null, null, progressUpdates).map((row) => row.id);
  const summaries = chatTurnSummaries(messages, conversation?.activeTurnId ?? null, STEP_LINES);
  const label = [...summaries].find(([, summary]) => summary.turnId === TURN);
  return { rows, stepsLabelRow: label?.[0] ?? null, steps: label?.[1].steps ?? null };
}

function streamedTurn(natural: boolean) {
  const frames = createFrames();
  const store = new MobileConversationStore(frames.schedule);
  store.applyPage(page(1, TURN, [userMessage]));
  const unsubscribe = store.subscribe(AGENT, () => {});
  store.enqueue(delta(2, OPENER, "I will read ", OPENER_AT));
  store.enqueue(delta(3, OPENER, "the launch notes first.", OPENER_AT));
  frames.run();
  const opener = layout(store, natural);
  store.enqueue(delta(4, ANSWER, "The launch ", ANSWER_AT));
  store.enqueue(delta(5, ANSWER, "is on Friday.", ANSWER_AT));
  frames.run();
  const live = layout(store, natural);
  store.applyPage(
    page(6, null, [
      userMessage,
      finishedReply(OPENER, OPENER_TEXT, OPENER_AT, "commentary"),
      finishedReply(ANSWER, ANSWER_TEXT, ANSWER_AT, "final_answer"),
    ]),
  );
  const final = layout(store, natural);
  unsubscribe();
  return { opener, live, final };
}

function sameRows(left: readonly string[], right: readonly string[]) {
  return left.length === right.length && left.every((id, index) => id === right[index]);
}

function verify(mode: string, frames: ReturnType<typeof streamedTurn>) {
  const { opener, live, final } = frames;
  check(`${mode}: the opener streams as a chat bubble`, opener.rows.includes(OPENER), opener);
  check(`${mode}: the rows do not change when the turn ends`, sameRows(live.rows, final.rows), { live, final });
  check(`${mode}: the opener stays a chat bubble after the turn ends`, final.rows.includes(OPENER), final);
  check(
    `${mode}: the steps label stays on the same row when the turn ends`,
    live.stepsLabelRow !== null && live.stepsLabelRow === final.stepsLabelRow,
    { live: live.stepsLabelRow, final: final.stepsLabelRow },
  );
  check(`${mode}: the steps count does not change when the turn ends`, live.steps === final.steps, {
    live: live.steps,
    final: final.steps,
  });
}

async function run() {
  await mkdir(OUT, { recursive: true });
  const plain = streamedTurn(false);
  verify("steps", plain);
  const natural = streamedTurn(true);
  verify("natural", natural);
  const passed = checks.every((item) => item.passed);
  const report = { status: passed ? "passed" : "failed", plain, natural, checks };
  const reportPath = join(OUT, "report.json");
  await writeFile(reportPath, `${JSON.stringify(report, null, 2)}\n`);
  const logger = createOpenBotLogger("mobile-answer-jump-e2e");
  for (const item of checks) {
    if (item.passed) logger.info(`ok ${item.name}`);
    else logger.error(`FAIL ${item.name} ${JSON.stringify(item.detail)}`);
  }
  logger.info(`Report: ${reportPath}`);
  return passed ? 0 : 1;
}

process.exit(await run());
