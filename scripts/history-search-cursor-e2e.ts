import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { AgentSummary, ConversationMessage } from "@openbot/contracts/ipc";
import { isDynamicRecord } from "@openbot/contracts/runtime-values";
import { Effect } from "effect";
import { z } from "zod";
import { HistoryTools, isHistoryBrowse } from "../src/backend/agent/history-tools";
import { AgentStore } from "../src/backend/agent-store";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { OpenBotDatabase } from "../src/backend/openbot-database";

const OUT = resolve(import.meta.dirname, "../.openbot-build/history-search-cursor-e2e");
const AGENT_ID = "reviewer";
const THREAD_ID = `openbot-thread-${AGENT_ID}`;
const MESSAGE_COUNT = 300;
const MATCH_EVERY = 7;

const agent: AgentSummary = {
  id: AGENT_ID,
  provider: "codex",
  name: "Reviewer",
  title: "Reviewer agent",
  description: "",
  notifications: true,
  model: "gpt-6.2-sol",
  reasoningEffort: "medium",
  threadId: THREAD_ID,
  workspacePath: "/tmp/openbot-reviewer",
  preview: "",
  updatedAt: "2026-12-09T04:00:00.000Z",
  avatarSeed: AGENT_ID,
  avatarHue: null,
  avatarUrl: null,
};

function seededMessage(index: number): ConversationMessage {
  const author = index % 2 === 0 ? "user" : "assistant";
  return {
    id: `message-${String(index).padStart(4, "0")}`,
    turnId: `turn-${Math.floor(index / 2)}`,
    author,
    ...(author === "assistant" ? { source: "assistant" as const } : {}),
    text: index % MATCH_EVERY === 0 ? `Daily review note ${index}` : `Other note ${index}`,
    status: "completed",
    createdAt: new Date(Date.parse("2026-12-01T00:00:00.000Z") + index * 60_000).toISOString(),
  };
}

interface Page {
  messageIds: string[];
  nextCursor: string | null;
}

interface SearchArgs {
  query?: string;
  cursor?: string;
  limit?: number;
}

interface Refusal {
  path: string;
  message: string;
}

const report: {
  firstPage: Page | null;
  cursorOnly: Page | null;
  cursorWithOtherCase: Page | null;
  cursorWithOtherOrder: Page | null;
  fullScanWithCursorOnly: { pages: number; found: number; expected: number } | null;
  cursorOnlyIsSearch: boolean | null;
  otherWords: Refusal | null;
  readCursorInSearch: Refusal | null;
  searchCursorInRead: Refusal | null;
  damagedCursor: Refusal | null;
  failures: string[];
  passed: boolean;
  error?: string;
} = {
  firstPage: null,
  cursorOnly: null,
  cursorWithOtherCase: null,
  cursorWithOtherOrder: null,
  fullScanWithCursorOnly: null,
  cursorOnlyIsSearch: null,
  otherWords: null,
  readCursorInSearch: null,
  searchCursorInRead: null,
  damagedCursor: null,
  failures: [],
  passed: false,
};

function answerOf(result: { contentItems: readonly { type: string; text?: string }[] }): Page {
  const text = result.contentItems
    .flatMap((item) => (item.type === "inputText" && item.text ? [item.text] : []))
    .join("");
  const page = JSON.parse(text);
  if (!isDynamicRecord(page) || !Array.isArray(page.messages)) throw new Error("The history answer has no messages.");
  return {
    messageIds: page.messages.filter(isDynamicRecord).map((entry) => String(entry.messageId)),
    nextCursor: typeof page.nextCursor === "string" ? page.nextCursor : null,
  };
}

function zodErrorOf(error: unknown): z.ZodError | null {
  let current: unknown = error;
  for (let depth = 0; depth < 5 && current; depth += 1) {
    if (current instanceof z.ZodError) return current;
    current = isDynamicRecord(current) ? current.cause : null;
  }
  return null;
}

async function refusal(effect: Effect.Effect<unknown, { readonly cause: unknown }>): Promise<Refusal | null> {
  try {
    await runCauseEffect(effect);
    return null;
  } catch (error) {
    const issue = zodErrorOf(error)?.issues[0];
    return issue ? { path: issue.path.join("."), message: issue.message } : { path: "", message: String(error) };
  }
}

const root = await mkdtemp(join(tmpdir(), "openbot-history-search-cursor-"));
const userData = join(root, "user-data");
const home = join(root, "home");
mkdirSync(userData, { recursive: true });
mkdirSync(home, { recursive: true });
const database = new OpenBotDatabase(userData);
try {
  await runCauseEffect(database.initialize());
  database.replaceAgents("history-search-cursor", [agent], "agents.imported");
  database.persistConversation(
    {
      agentId: AGENT_ID,
      threadId: THREAD_ID,
      activeTurnId: null,
      revision: 0,
      messages: Array.from({ length: MESSAGE_COUNT }, (_, index) => seededMessage(index)),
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
  const search = async (args: SearchArgs) =>
    answerOf(await runCauseEffect(history.call(AGENT_ID, THREAD_ID, "history_search", args)));

  const first = await search({ query: "review", limit: 10 });
  report.firstPage = first;
  const cursor = first.nextCursor;
  if (!cursor) throw new Error("The first search page has no nextCursor.");

  const withQuery = await search({ query: "review", limit: 10, cursor });
  report.cursorOnlyIsSearch = !isHistoryBrowse("history_search", { cursor, limit: 10 });
  if (!report.cursorOnlyIsSearch) report.failures.push("A search cursor with no query is sent to the chat list.");
  report.cursorOnly = await search({ cursor, limit: 10 });
  if (JSON.stringify(report.cursorOnly.messageIds) !== JSON.stringify(withQuery.messageIds))
    report.failures.push("A search cursor with no query does not give the same page as with the query.");
  report.cursorWithOtherCase = await search({ query: "Review", limit: 10, cursor });
  if (JSON.stringify(report.cursorWithOtherCase.messageIds) !== JSON.stringify(withQuery.messageIds))
    report.failures.push("A search cursor with the same words in other case is refused or gives another page.");
  const ordered = await search({ query: "daily review", limit: 3 });
  if (!ordered.nextCursor) throw new Error("The two-word search has no nextCursor.");
  const sameWords = await search({ query: "daily review", limit: 3, cursor: ordered.nextCursor });
  report.cursorWithOtherOrder = await search({ query: "Review daily", limit: 3, cursor: ordered.nextCursor });
  if (JSON.stringify(report.cursorWithOtherOrder.messageIds) !== JSON.stringify(sameWords.messageIds))
    report.failures.push("A search cursor with the same words in another order is refused or gives another page.");

  const expected = Math.ceil(MESSAGE_COUNT / MATCH_EVERY);
  const found = new Set(first.messageIds);
  let next: string | null = cursor;
  let pages = 1;
  while (next && pages < 20) {
    const page = await search({ cursor: next, limit: 10 });
    for (const id of page.messageIds) found.add(id);
    next = page.nextCursor;
    pages += 1;
  }
  report.fullScanWithCursorOnly = { pages, found: found.size, expected };
  if (found.size !== expected) report.failures.push(`The full scan found ${found.size} matches, not ${expected}.`);

  report.otherWords = await refusal(history.call(AGENT_ID, THREAD_ID, "history_search", { query: "note", cursor }));
  if (report.otherWords?.path !== "query")
    report.failures.push("A search cursor with other words does not give a query argument error.");

  const read = answerOf(await runCauseEffect(history.call(AGENT_ID, THREAD_ID, "history_read", { limit: 5 })));
  if (!read.nextCursor) throw new Error("history_read gave no nextCursor.");
  report.readCursorInSearch = await refusal(
    history.call(AGENT_ID, THREAD_ID, "history_search", { cursor: read.nextCursor }),
  );
  if (report.readCursorInSearch?.path !== "cursor")
    report.failures.push("A history_read cursor in history_search does not give a cursor argument error.");
  report.searchCursorInRead = await refusal(history.call(AGENT_ID, THREAD_ID, "history_read", { before: cursor }));
  if (report.searchCursorInRead?.path !== "before")
    report.failures.push("A history_search cursor in history_read does not give a before argument error.");

  const damaged = cursor.slice(0, -6);
  if (isHistoryBrowse("history_search", { cursor: damaged })) {
    report.damagedCursor = await refusal(history.threads(AGENT_ID, THREAD_ID, { cursor: damaged }));
  } else {
    report.damagedCursor = await refusal(history.call(AGENT_ID, THREAD_ID, "history_search", { cursor: damaged }));
  }
  if (report.damagedCursor?.path !== "cursor")
    report.failures.push("A damaged cursor does not give a cursor argument error.");

  report.passed = report.failures.length === 0;
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
} finally {
  database.close();
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
  process.stdout.write(
    `${JSON.stringify({ ...report, firstPage: undefined, cursorOnly: undefined, cursorWithOtherCase: undefined, cursorWithOtherOrder: undefined }, null, 2)}\n`,
  );
  if (!report.passed) process.exitCode = 1;
}
