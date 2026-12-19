import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { AGENT_PROVIDERS, type AgentEvent, type ConversationMessage } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import { completeLines } from "./complete-lines";
import { installFakeAgent } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/antigravity-reply-before-step-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-antigravity-reply-before-step-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const executable = join(root, "bin", "antigravity");
const logPath = join(root, "agent.jsonl");
const PROVIDER = "antigravity";
const MODEL = "gemini-fake";
const REPLY = "The report is ready: 3 files changed.";
const NOTE = "I check the last file now.";
const LATER_REPLY = "All 4 files are correct.";

process.env.HOME = home;
process.env.GEMINI_HOME = join(home, ".gemini");
process.env.OPENBOT_ANTIGRAVITY_PATH = executable;
mkdirSync(home, { recursive: true });
await installFakeAgent(executable, "antigravity-reply-before-step", { FAKE_LOG: logPath });

const { AgentService } = await import("../src/backend/agent-service");
const { AgentStore } = await import("../src/backend/agent-store");
const { runCauseEffect } = await import("../src/backend/effect-boundary");
const { MailboxStore } = await import("../src/backend/mailbox-store");
const { OpenBotDatabase } = await import("../src/backend/openbot-database");
const { projectChatMessages } = await import("../apps/mobile/src/features/chat/model/chat-messages");

const unused = () => Effect.die(new Error("Not used by this check."));
const browser: AgentBrowserHost = {
  listTabs: () => [],
  toolCanUseTab: () => false,
  beginTakeover: unused,
  endTakeover: () => {},
  userControlTabFor: () => null,
  awaitUserControlRelease: unused,
  resolveUploadTarget: unused,
  handleDynamicTool: unused,
  onChanged: () => () => {},
  onControlChanged: () => () => {},
  onDocumentChanged: () => () => {},
  clearControls: () => {},
  endControl: () => {},
  close: () => Effect.void,
  clearAgentSession: () => Effect.void,
  shareTab: () => undefined,
  unshareThread: () => undefined,
  agentTab: () => null,
};

async function waitFor<T>(label: string, read: () => T | null | undefined | false, timeoutMs = 30_000): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = read();
    if (value) return value;
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${label}.`);
    await new Promise((done) => setTimeout(done, 25));
  }
}

interface StoredMessage {
  author: string;
  itemType: string | null;
  text: string;
}

interface CaseResult {
  status: string;
  lastShownItemType: Record<string, string>;
  stored: StoredMessage[];
  reloaded: StoredMessage[];
  phoneReplies: string[];
  phoneSteps: string[];
}

const report: { cases: Record<string, CaseResult>; passed: boolean; failures: string[]; error?: string } = {
  cases: {},
  passed: false,
  failures: [],
};

const prompts = (): string[] =>
  existsSync(logPath)
    ? completeLines(readFileSync(logPath, "utf8"))
        .filter(Boolean)
        .flatMap((line) => {
          const entry = JSON.parse(line);
          return entry.event === "prompt" && typeof entry.text === "string" ? [entry.text] : [];
        })
    : [];

const database = new OpenBotDatabase(userData);
const store = new AgentStore(userData, home, database);
const mailbox = new MailboxStore(userData, store.sharedRoot, store.database);
const agents = new AgentService({
  store,
  mailbox,
  browser,
  preferredProvider: PROVIDER,
  offProviders: AGENT_PROVIDERS.filter((provider) => provider !== PROVIDER),
  cacheExpiryCompaction: () => false,
});

let watchedTurn: string | null = null;
const lastShown = new Map<string, string>();
agents.on("event", (event: AgentEvent) => {
  if (event.type === "turn-started" && watchedTurn === "next") watchedTurn = event.turnId;
  if (event.type !== "conversation") return;
  for (const message of event.snapshot.messages)
    if (message.author === "assistant" && message.turnId === watchedTurn)
      lastShown.set(message.text, message.itemType ?? "none");
});
const idle = (agentId: string) =>
  !agents.listQueue(agentId).deliveries.some((delivery) => ["queued", "starting", "running"].includes(delivery.status));
const stored = (messages: readonly ConversationMessage[]): StoredMessage[] =>
  messages.map((message) => ({ author: message.author, itemType: message.itemType ?? null, text: message.text }));

try {
  await runCauseEffect(agents.initialize());
  const agent = await runCauseEffect(
    agents.createAgent({
      name: "Reply before step",
      description: "Checks a Gemini reply that comes before its last tool step.",
      avatarSeed: "reply-before-step",
      avatarHue: null,
      initialMessage: "First message.",
      provider: PROVIDER,
      model: MODEL,
    }),
  );
  await waitFor("the first turn to end", () => prompts().length > 0 && idle(agent.id));
  const threadId = store.list().find((item) => item.id === agent.id)?.threadId;
  if (!threadId) throw new Error("The agent has no chat thread.");

  const runCase = async (text: string): Promise<{ turnId: string; result: CaseResult }> => {
    lastShown.clear();
    watchedTurn = "next";
    await runCauseEffect(agents.sendMessage({ agentId: agent.id, text }));
    const delivery = await waitFor(`the message "${text}" to settle`, () => {
      const found = agents.listQueue(agent.id).deliveries.find((item) => item.text === text);
      return found && ["completed", "failed", "interrupted", "cancelled"].includes(found.status) && idle(agent.id)
        ? found
        : null;
    });
    const turnId = String(watchedTurn);
    const page = database
      .readConversationPage(agent.id, threadId, { type: "latest" }, 200)
      .messages.filter((message) => message.turnId === turnId);
    const rows = projectChatMessages(page, null, null, { provider: () => PROVIDER });
    const result: CaseResult = {
      status: delivery.status,
      lastShownItemType: Object.fromEntries(lastShown),
      stored: stored(page.filter((message) => message.author === "assistant")),
      reloaded: [],
      phoneReplies: rows.flatMap((row) =>
        row.kind === "message" && row.author === "agent" && row.progress !== true ? [row.body] : [],
      ),
      phoneSteps: rows.flatMap((row) => (row.kind === "thinking" ? row.steps.map((item) => item.text) : [])),
    };
    report.cases[text] = result;
    return { turnId, result };
  };

  const replyThenStep = await runCase("REPLY-THEN-STEP");
  const noteThenReply = await runCase("NOTE-THEN-REPLY");

  await runCauseEffect(agents.stop());
  database.close();
  const reopened = new OpenBotDatabase(userData);
  try {
    await runCauseEffect(reopened.initialize());
    for (const { turnId, text } of [
      { turnId: replyThenStep.turnId, text: "REPLY-THEN-STEP" },
      { turnId: noteThenReply.turnId, text: "NOTE-THEN-REPLY" },
    ]) {
      const result = report.cases[text];
      if (result)
        result.reloaded = stored(
          reopened
            .readConversationPage(agent.id, threadId, { type: "latest" }, 200)
            .messages.filter((message) => message.turnId === turnId && message.author === "assistant"),
        );
    }
  } finally {
    reopened.close();
  }

  const fail = (message: string) => report.failures.push(message);
  const itemTypeOf = (messages: readonly StoredMessage[], text: string) =>
    messages.find((message) => message.text === text)?.itemType ?? "missing";

  const first = replyThenStep.result;
  if (first.status !== "completed") fail(`REPLY-THEN-STEP ended as ${first.status}.`);
  if (itemTypeOf(first.stored, REPLY) !== "final_answer")
    fail(`REPLY-THEN-STEP stored the reply as ${itemTypeOf(first.stored, REPLY)}, not final_answer.`);
  if (itemTypeOf(first.reloaded, REPLY) !== "final_answer")
    fail(`REPLY-THEN-STEP reloaded the reply as ${itemTypeOf(first.reloaded, REPLY)}, not final_answer.`);
  if (first.lastShownItemType[REPLY] !== "final_answer")
    fail(`REPLY-THEN-STEP last sent the reply to clients as ${first.lastShownItemType[REPLY] ?? "missing"}.`);
  if (!first.phoneReplies.includes(REPLY)) fail("REPLY-THEN-STEP: the phone chat shows no reply bubble.");
  if (first.stored.some((message) => message.text.includes("no answer")))
    fail("REPLY-THEN-STEP added a no-answer notice.");

  const second = noteThenReply.result;
  if (second.status !== "completed") fail(`NOTE-THEN-REPLY ended as ${second.status}.`);
  if (itemTypeOf(second.reloaded, LATER_REPLY) !== "final_answer")
    fail(`NOTE-THEN-REPLY reloaded the later reply as ${itemTypeOf(second.reloaded, LATER_REPLY)}.`);
  if (itemTypeOf(second.reloaded, NOTE) !== "commentary")
    fail(`NOTE-THEN-REPLY reloaded the note as ${itemTypeOf(second.reloaded, NOTE)}, not commentary.`);
  if (second.phoneReplies.join("\n") !== LATER_REPLY)
    fail(`NOTE-THEN-REPLY: the phone chat shows ${JSON.stringify(second.phoneReplies)} as replies.`);

  report.passed = report.failures.length === 0;
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
} finally {
  await runCauseEffect(agents.stop()).catch(() => {});
  try {
    database.close();
  } catch {}
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  if (!report.passed) process.exitCode = 1;
}
