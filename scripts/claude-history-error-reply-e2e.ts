import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { Effect } from "effect";
import { AgentStore } from "../src/backend/agent-store";
import { claudeHistoryReader } from "../src/backend/claude-history";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { OpenBotDatabase } from "../src/backend/openbot-database";
import { importProviderHistory } from "../src/backend/provider-history-import";

const OUT = resolve(import.meta.dirname, "../.openbot-build/claude-history-error-reply-e2e");
const SESSION = "22222222-3333-4444-8555-666666666666";
const PROJECT = "-tmp-error-reply-project";
const LIMIT_TEXT = "You've hit your weekly limit · resets 5pm";
const API_ERROR_TEXT = "API Error: Request rejected (429) · This request would exceed your account's rate limit.";
const OLD_LIMIT_TEXT = "Claude AI usage limit reached|1796403600";
const ONLY_ERROR_TEXT = "API Error: 529 Overloaded";

interface ChatRow {
  author: string;
  text: string;
  itemType?: string;
}

const report: { chat: ChatRow[]; checks: string[]; passed: boolean; error?: string } = {
  chat: [],
  checks: [],
  passed: false,
};

interface ErrorFields {
  error?: string;
  isApiErrorMessage?: boolean;
}

interface TranscriptRecord extends ErrorFields {
  type: "user" | "assistant";
  uuid: string;
  message: {
    role: "user" | "assistant";
    content: string | Array<{ type: "text"; text: string }>;
    id?: string;
    type?: "message";
    model?: string;
    stop_reason?: string;
  };
}

let parent: string | null = null;
let clock = Date.parse("2026-12-04T15:00:00.000Z");
const lines: string[] = [];

function push(record: TranscriptRecord): void {
  clock += 1000;
  lines.push(
    JSON.stringify({
      parentUuid: parent,
      isSidechain: false,
      sessionId: SESSION,
      cwd: "/tmp/error-reply-project",
      timestamp: new Date(clock).toISOString(),
      ...record,
    }),
  );
  parent = record.uuid;
}

function prompt(uuid: string, text: string): void {
  push({ type: "user", uuid, message: { role: "user", content: text } });
}

function answer(uuid: string, text: string, fields: ErrorFields = {}): void {
  push({
    type: "assistant",
    uuid,
    message: {
      id: `msg_${uuid}`,
      type: "message",
      role: "assistant",
      model: "claude-opus-5-5",
      content: [{ type: "text", text }],
      stop_reason: "end_turn",
    },
    ...fields,
  });
}

function errorLine(uuid: string, text: string, fields: ErrorFields): void {
  push({
    type: "assistant",
    uuid,
    message: {
      id: `msg_${uuid}`,
      type: "message",
      role: "assistant",
      model: "<synthetic>",
      content: [{ type: "text", text }],
      stop_reason: "stop_sequence",
    },
    ...fields,
  });
}

function check(condition: boolean, label: string): void {
  assert.ok(condition, label);
  report.checks.push(label);
}

async function run(): Promise<void> {
  const root = await mkdtemp(join(tmpdir(), "openbot-claude-history-error-reply-"));
  const projectDirectory = join(root, "claude", "projects", PROJECT);
  mkdirSync(projectDirectory, { recursive: true });
  const database = new OpenBotDatabase(join(root, "state"));
  try {
    const agentStore = new AgentStore(join(root, "state"), join(root, "home"), database);
    await runCauseEffect(agentStore.initialize());
    const agent = await runCauseEffect(agentStore.getOrCreate("error-agent", "Error agent", "Error agent"));
    const threadId = await runCauseEffect(agentStore.ensureThreadId(agent.id));

    prompt("u-limit", "Review the release notes.");
    errorLine("e-limit", LIMIT_TEXT, { isApiErrorMessage: true, error: "rate_limit" });
    prompt("u-limit-retry", "Review the release notes.");
    answer("a-limit-retry", "The release notes are ready.");
    prompt("u-after", "Check the build.");
    answer("a-after", "The build passes.");
    errorLine("e-after", API_ERROR_TEXT, { isApiErrorMessage: true, error: "rate_limit" });
    prompt("u-old", "Check the tests.");
    errorLine("e-old", OLD_LIMIT_TEXT, { isApiErrorMessage: true });
    prompt("u-only", "Check the docs.");
    errorLine("e-only", ONLY_ERROR_TEXT, { isApiErrorMessage: true, error: "unknown" });
    prompt("u-cut", "Write the summary.");
    answer("a-cut", "The summary is long and stops here", { error: "max_output_tokens" });
    writeFileSync(join(projectDirectory, `${SESSION}.jsonl`), `${lines.join("\n")}\n`);

    await Effect.runPromise(
      importProviderHistory({
        database,
        readHistory: claudeHistoryReader({
          configDirectory: join(root, "claude"),
          projectDirectoryName: PROJECT,
          indexDirectory: join(root, "index"),
        }),
        sessionId: "error-reply-session",
        provider: "claude",
        externalSessionId: SESSION,
        agentId: agent.id,
        publicThreadId: threadId,
        cwd: "/tmp/error-reply-project",
        findDelivery: () => null,
        findMessageDelivery: () => null,
        quietRoutineDelivery: () => false,
      }),
    );

    const messages = database.readConversation(agent.id, threadId).messages;
    report.chat = messages.map((message) => ({
      author: message.author,
      text: message.text,
      ...(message.itemType ? { itemType: message.itemType } : {}),
    }));
    const texts = messages.map((message) => message.text);
    const replies = messages.filter((message) => message.author !== "user");

    check(!texts.some((text) => text.includes(LIMIT_TEXT)), "the weekly limit line is not a reply");
    check(texts.includes("The release notes are ready."), "the answer after the limit is in the chat");
    check(!texts.some((text) => text.includes(API_ERROR_TEXT)), "an error after a real answer is not a reply");
    const buildAnswer = replies.find((message) => message.text === "The build passes.");
    check(
      buildAnswer !== undefined && buildAnswer.itemType !== "commentary",
      "the real answer before an error stays the answer",
    );
    check(!texts.some((text) => text.includes(OLD_LIMIT_TEXT)), "an error line with no error field is not a reply");
    check(!texts.some((text) => text.includes(ONLY_ERROR_TEXT)), "a turn with only an error line has no reply");
    check(
      !replies.some((message) => message.text.trim() === ""),
      "no empty reply is made for a turn with only an error line",
    );
    check(texts.includes("Check the docs."), "the prompt of a turn with only an error line stays");
    check(
      texts.includes("The summary is long and stops here"),
      "a reply cut at the output limit stays, as on the live path",
    );
    report.passed = true;
  } finally {
    database.close();
    await rm(root, { recursive: true, force: true });
  }
}

try {
  await run();
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
  process.exitCode = 1;
} finally {
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  for (const label of report.checks) process.stdout.write(`ok: ${label}\n`);
  process.stdout.write(report.passed ? "PASS\n" : `FAIL: ${report.error ?? "unknown"}\n`);
}
