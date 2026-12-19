import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { AgentPromptResolution, AgentSummary, ConversationMessage } from "@openbot/contracts/ipc";
import { isDynamicRecord } from "@openbot/contracts/runtime-values";
import { type UiBlockSpec, uiBlockFallbackQuestions } from "@openbot/contracts/ui-blocks";
import { Effect } from "effect";
import { HistoryTools } from "../src/backend/agent/history-tools";
import { fullCardQuestions, promptResolution, questionPromptText } from "../src/backend/agent/prompts";
import { AgentStore } from "../src/backend/agent-store";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { OpenBotDatabase } from "../src/backend/openbot-database";

const OUT = resolve(import.meta.dirname, "../.openbot-build/history-question-status-e2e");
const AGENT_ID = "asker";
const THREAD_ID = `openbot-thread-${AGENT_ID}`;

const QUESTIONS: { key: string; resolution: AgentPromptResolution | null; expected: string }[] = [
  { key: "waiting", resolution: null, expected: "unresolved" },
  { key: "expired", resolution: { status: "expired" }, expected: "expired" },
  { key: "cancelled", resolution: { status: "cancelled" }, expected: "cancelled" },
  {
    key: "answered",
    resolution: { status: "answered", responses: { color: { status: "answered", answers: ["Red"] } } },
    expected: "answered",
  },
];

const agent: AgentSummary = {
  id: AGENT_ID,
  provider: "codex",
  name: "Asker",
  title: "Asker agent",
  description: "",
  notifications: true,
  model: "gpt-6.2-sol",
  reasoningEffort: "medium",
  threadId: THREAD_ID,
  workspacePath: "/tmp/openbot-asker",
  preview: "",
  updatedAt: "2026-12-08T04:00:00.000Z",
  avatarSeed: AGENT_ID,
  avatarHue: null,
  avatarUrl: null,
};

function questionMessage(key: string, index: number, resolution: AgentPromptResolution | null): ConversationMessage {
  const turnId = `turn-${key}`;
  return {
    id: `question-prompt:${turnId}:request-${key}`,
    turnId,
    author: "assistant",
    source: "assistant",
    text: `Question: Which ${key} color do you like?`,
    createdAt: new Date(Date.parse("2026-12-08T04:00:00.000Z") + index * 60_000).toISOString(),
    status: "completed",
    itemType: "question_prompt",
    questionPrompt: {
      requestId: `request-${key}`,
      questions: [
        {
          id: "color",
          header: "Color",
          question: `Which ${key} color do you like?`,
          isSecret: false,
          options: [
            { label: "Red", description: "" },
            { label: "Blue", description: "" },
          ],
        },
      ],
      resolution,
    },
  };
}

const LONG_CARD: UiBlockSpec = {
  type: "confirm",
  title: "Send these 4 letters?",
  fields: [
    { label: "To", value: `ann@example.com ${"and the team list ".repeat(220)}` },
    { label: "Note", value: `Read before sending. ${"Check each name. ".repeat(220)}` },
  ],
  preview: [1, 2, 3, 4]
    .map((n) => `Draft ${n}: ${`This is line ${n} of the letter. `.repeat(50)}End of draft ${n}.`)
    .join("\n\n"),
  actions: [
    { id: "send", label: "Send", style: "primary" },
    { id: "cancel", label: "Cancel" },
  ],
};

function longCardMessage(): ConversationMessage {
  const turnId = "turn-long-card";
  const questions = uiBlockFallbackQuestions(LONG_CARD);
  const resolution = promptResolution(questions, { action: ["Send"] });
  return {
    id: `question-prompt:${turnId}:request-long-card`,
    turnId,
    author: "assistant",
    source: "assistant",
    text: questionPromptText(fullCardQuestions(questions, LONG_CARD), resolution),
    createdAt: "2026-12-08T05:00:00.000Z",
    status: "completed",
    itemType: "question_prompt",
    questionPrompt: { requestId: "request-long-card", questions, resolution },
  };
}

const report: {
  longCard?: { pages: number; characters: number; complete: boolean };
  read: Record<string, string | null>;
  search: Record<string, string | null>;
  plainMessage: string | null;
  failures: string[];
  passed: boolean;
  error?: string;
} = { read: {}, search: {}, plainMessage: null, failures: [], passed: false };

const root = await mkdtemp(join(tmpdir(), "openbot-history-question-status-"));
const userData = join(root, "user-data");
const home = join(root, "home");
mkdirSync(userData, { recursive: true });
mkdirSync(home, { recursive: true });
const database = new OpenBotDatabase(userData);
try {
  await runCauseEffect(database.initialize());
  database.replaceAgents("history-question-status", [agent], "agents.imported");
  const plain: ConversationMessage = {
    id: "plain-user-message",
    author: "user",
    text: "Ask me which color I like.",
    status: "completed",
    createdAt: "2026-12-08T03:59:00.000Z",
    turnId: "turn-plain",
  };
  const longCard = longCardMessage();
  database.persistConversation(
    {
      agentId: AGENT_ID,
      threadId: THREAD_ID,
      activeTurnId: null,
      revision: 0,
      messages: [
        plain,
        ...QUESTIONS.map((question, index) => questionMessage(question.key, index, question.resolution)),
        longCard,
      ],
    },
    "conversation.seeded",
  );
  const store = new AgentStore(userData, home, database);
  const history = new HistoryTools({
    store,
    redact: (text) => text,
    capturedSteps: () => Effect.succeed(null),
    pageText: () => Effect.succeed(null),
    recentThreads: () => [],
  });
  const entriesOf = async (
    tool: "history_read" | "history_search",
    args: { taskId?: string; query?: string; messageId?: string; offset?: number; limit: number },
  ) => {
    const result = await runCauseEffect(history.call(AGENT_ID, THREAD_ID, tool, args));
    const text = result.contentItems.flatMap((item) => (item.type === "inputText" ? [item.text] : [])).join("");
    const page = JSON.parse(text);
    return isDynamicRecord(page) && Array.isArray(page.messages) ? page.messages.filter(isDynamicRecord) : [];
  };
  const read = await entriesOf("history_read", { taskId: "main", limit: 20 });
  let longText = "";
  let pages = 0;
  for (let offset: number | null = 0; offset !== null; pages += 1) {
    const [entry] = await entriesOf("history_read", { taskId: "main", messageId: longCard.id, offset, limit: 1 });
    if (typeof entry?.text !== "string" || pages > 10) throw new Error("history_read did not return the long card.");
    longText += entry.text;
    offset = typeof entry.nextOffset === "number" ? entry.nextOffset : null;
  }
  const complete =
    longText === longCard.text && longText.includes("End of draft 4.") && longText.endsWith("Answer: Send");
  report.longCard = { pages, characters: longText.length, complete };
  if (!complete) report.failures.push("history_read: the pages of the long card do not give all of its text.");
  if (pages < 2) report.failures.push("history_read: the long card fits on one page, so paging is not checked.");
  const search = await entriesOf("history_search", { query: "color", limit: 10 });
  for (const question of QUESTIONS) {
    const text = `Question: Which ${question.key} color do you like?`;
    const readEntry = read.find((entry) => entry.text === text);
    const searchEntry = search.find((entry) => typeof entry.text === "string" && entry.text.includes(text));
    const readStatus = typeof readEntry?.questionStatus === "string" ? readEntry.questionStatus : null;
    const searchStatus = typeof searchEntry?.questionStatus === "string" ? searchEntry.questionStatus : null;
    report.read[question.key] = readStatus;
    report.search[question.key] = searchStatus;
    if (readStatus !== question.expected)
      report.failures.push(`history_read: the ${question.key} question has ${readStatus}, not ${question.expected}.`);
    if (searchStatus !== question.expected)
      report.failures.push(
        `history_search: the ${question.key} question has ${searchStatus}, not ${question.expected}.`,
      );
  }
  const plainEntry = read.find((entry) => entry.messageId === plain.id);
  report.plainMessage = plainEntry
    ? "questionStatus" in plainEntry
      ? String(plainEntry.questionStatus)
      : "absent"
    : null;
  if (!plainEntry || "questionStatus" in plainEntry)
    report.failures.push("history_read: a plain message has a questionStatus field, or it is missing.");
  report.passed = report.failures.length === 0;
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
} finally {
  database.close();
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  if (!report.passed) process.exitCode = 1;
}
