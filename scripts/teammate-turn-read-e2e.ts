import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { AGENT_PROVIDERS, type AgentEvent, defaultProviderModel } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";

const OUT = resolve(import.meta.dirname, "../.openbot-build/teammate-turn-read-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-teammate-turn-read-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const fakeCodex = join(root, "codex");
const planFile = join(root, "plan.json");
const helperGate = join(root, "helper-may-answer");
const PRIMARY = defaultProviderModel("codex");
const OWNER = "local";
const JOINED = "joined-member";
const MEMBERS = [OWNER, JOINED];
const HELPER_ANSWER = "I checked it and sent the result.";

process.env.HOME = home;
process.env.CODEX_HOME = join(home, ".codex");
process.env.OPENBOT_CODEX_PATH = fakeCodex;
mkdirSync(home, { recursive: true });

const { AgentService } = await import("../src/backend/agent-service");
const { AgentStore } = await import("../src/backend/agent-store");
const { runCauseEffect } = await import("../src/backend/effect-boundary");
const { MailboxStore } = await import("../src/backend/mailbox-store");
const { OpenBotDatabase } = await import("../src/backend/openbot-database");

const FAKE_CODEX = `#!/usr/bin/env node
const { existsSync, readFileSync } = require("node:fs");
if (process.argv.includes("--version")) {
  process.stdout.write("codex-cli 0.160.1\\n");
  process.exit(0);
}
const PRIMARY = ${JSON.stringify(PRIMARY)};
const PLAN = ${JSON.stringify(planFile)};
const GATE = ${JSON.stringify(helperGate)};
const HELPER_ANSWER = ${JSON.stringify(HELPER_ANSWER)};
const config = { config: { mcp_servers: {} }, layers: [{ name: { type: "user", file: "/fake/.codex/config.toml", profile: null }, version: "1", config: { mcp_servers: {} } }] };
let buffer = "";
let threads = 0;
let turns = 0;
const waiting = new Map();
process.stdout.on("error", (error) => {
  if (error.code === "EPIPE") process.exit(0);
  throw error;
});
const write = (message) => process.stdout.write(JSON.stringify(message) + "\\n");
const finish = (threadId, turnId, text) => {
  const item = { type: "agentMessage", id: "message-" + turnId, text, phase: "final_answer" };
  write({ method: "item/completed", params: { threadId, turnId, item } });
  write({ method: "turn/completed", params: { threadId, turn: { id: turnId, status: "completed" } } });
};
const callTool = (threadId, turnId, tool, args, text) => {
  const id = "tool-" + turnId;
  waiting.set(id, { threadId, turnId, text });
  write({
    id,
    method: "item/tool/call",
    params: { threadId, turnId, callId: "call-" + turnId, namespace: "openbot", tool: "tool_call", arguments: { name: "openbot." + tool, arguments: args } },
  });
};
const whenOpen = (run) => {
  if (existsSync(GATE)) return run();
  const timer = setInterval(() => {
    if (!existsSync(GATE)) return;
    clearInterval(timer);
    run();
  }, 20);
};
const answer = (message) => {
  const params = message.params || {};
  switch (message.method) {
    case "initialize": return write({ id: message.id, result: {} });
    case "account/read": return write({ id: message.id, result: { account: { type: "chatgpt", email: "codex@example.com" } } });
    case "account/rateLimits/read": return write({ id: message.id, result: { rateLimits: { limitId: "codex", primary: null, secondary: null }, rateLimitsByLimitId: null } });
    case "model/list": return write({ id: message.id, result: { data: [{ model: PRIMARY, displayName: "Primary" }] } });
    case "plugin/list": return write({ id: message.id, result: { marketplaces: [] } });
    case "config/read": return write({ id: message.id, result: config });
    case "config/batchWrite": return write({ id: message.id, result: {} });
    case "thread/start": return write({ id: message.id, result: { thread: { id: "thread-" + process.pid + "-" + (++threads), turns: [] } } });
    case "thread/resume": return write({ id: message.id, result: { thread: { id: params.threadId, turns: [] } } });
    case "thread/unsubscribe": return write({ id: message.id, result: { status: "Unsubscribed" } });
    case "thread/turns/list":
    case "thread/items/list": return write({ id: message.id, result: { data: [], nextCursor: null } });
    case "thread/read": return write({ id: message.id, result: { thread: { id: params.threadId, turns: [] } } });
    case "turn/start": {
      const turnId = "turn-" + process.pid + "-" + (++turns);
      const threadId = params.threadId;
      const text = (params.input || []).map((item) => item.text || "").join("\\n");
      write({ id: message.id, result: { turn: { id: turnId, status: "inProgress", items: [] } } });
      write({ method: "turn/started", params: { threadId, turn: { id: turnId } } });
      if (text.includes("STEP:delegate")) {
        const plan = JSON.parse(readFileSync(PLAN, "utf8"));
        return callTool(threadId, turnId, "send_message", { recipientAgentIds: [plan.helperId], text: "Please check the numbers." }, "I asked the helper.");
      }
      const request = text.match(/recipientAgentIds \\["([^"]+)"\\], replyToMessageId "([^"]+)"/);
      if (request)
        return whenOpen(() =>
          callTool(threadId, turnId, "send_message", { recipientAgentIds: [request[1]], replyToMessageId: request[2], expectsReply: false, text: "The numbers are right." }, HELPER_ANSWER),
        );
      return setTimeout(() => finish(threadId, turnId, "All good."), 20);
    }
    case "turn/interrupt": {
      write({ id: message.id, result: {} });
      return write({ method: "turn/completed", params: { threadId: params.threadId, turn: { id: params.turnId, status: "interrupted" } } });
    }
    default:
      return write({ id: message.id, error: { code: -32601, message: "Method not found: " + message.method } });
  }
};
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
      else if (!message.method && waiting.has(message.id)) {
        const turn = waiting.get(message.id);
        waiting.delete(message.id);
        if (message.error || message.result?.success === false) process.stderr.write("Tool call failed: " + JSON.stringify(message) + "\\n");
        finish(turn.threadId, turn.turnId, turn.text);
      }
    }
    newline = buffer.indexOf("\\n");
  }
});
`;

const report: {
  checks: { name: string; passed: boolean; detail?: unknown }[];
  passed: boolean;
  checkedAt?: string;
  error?: string;
} = { checks: [], passed: false };

const unused = () => Effect.die(new Error("Not used by this check."));
const browser: AgentBrowserHost = {
  listTabs: () => [],
  toolCanUseTab: () => false,
  beginTakeover: unused,
  endTakeover: () => {},
  resolveUploadTarget: unused,
  handleDynamicTool: unused,
  userControlTabFor: () => null,
  awaitUserControlRelease: unused,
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

async function waitFor<T>(label: string, read: () => T | null | undefined | false, timeoutMs = 20_000): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = read();
    if (value) return value;
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${label}.`);
    await new Promise((done) => setTimeout(done, 25));
  }
}

const ended = (status: string | undefined) =>
  status === "completed" || status === "failed" || status === "interrupted" || status === "cancelled";

async function check(name: string, run: () => Promise<unknown>) {
  const detail = await run();
  report.checks.push({ name, passed: true, detail });
}

await writeFile(fakeCodex, FAKE_CODEX, { mode: 0o755 });
const database = new OpenBotDatabase(userData);
const store = new AgentStore(userData, home, database);
const mailbox = new MailboxStore(userData, store.sharedRoot, store.database);
const agents = new AgentService({
  store,
  mailbox,
  browser,
  preferredProvider: "codex",
  offProviders: AGENT_PROVIDERS.filter((provider) => provider !== "codex"),
});
const events: { event: AgentEvent; memberId: string | undefined }[] = [];
agents.on("event", (event: AgentEvent, memberId?: string) => events.push({ event, memberId }));

type CompletedTurn = Extract<AgentEvent, { type: "turn-completed" }>;

const idle = (agentId: string) =>
  waitFor(`${agentId} to be idle`, () => agents.listQueue(agentId).deliveries.every((d) => ended(d.status)));

async function createAgent(name: string) {
  const agent = await runCauseEffect(
    agents.createAgent({
      name,
      description: "Checks the read state of teammate turns.",
      avatarSeed: name.toLowerCase(),
      avatarHue: null,
      initialMessage: "Hello.",
    }),
  );
  await waitFor(`${name}'s thread`, () => store.list().find((entry) => entry.id === agent.id)?.threadId);
  await idle(agent.id);
  return agent;
}

function latestStoredMessageId(agentId: string): string {
  const threadId = store.list().find((entry) => entry.id === agentId)?.threadId;
  const row = database.connection
    .prepare(
      `SELECT message_id FROM projection_thread_messages WHERE thread_id = ?
       ORDER BY group_start DESC, group_first DESC, group_id DESC, turn_rank DESC, created_at DESC, ordinal DESC, message_id DESC
       LIMIT 1`,
    )
    .get(threadId ?? "");
  assert.ok(row && typeof row.message_id === "string", `${agentId} has a stored message.`);
  return row.message_id;
}

async function markRead(agentId: string, memberIds: readonly string[]) {
  const through = latestStoredMessageId(agentId);
  for (const memberId of memberIds) {
    const state = await runCauseEffect(agents.markConversationRead(agentId, memberId, through));
    assert.equal(state.unreadCount, 0, `${memberId} read ${agentId}'s chat.`);
  }
}

const unreadCounts = (agentId: string) =>
  Object.fromEntries(
    MEMBERS.map((memberId) => [memberId, agents.listConversationReads(memberId)[agentId]?.unreadCount ?? null]),
  );

const completedTurns = (agentId: string, since: number): CompletedTurn[] =>
  events
    .slice(since)
    .map(({ event }) => event)
    .filter((event): event is CompletedTurn => event.type === "turn-completed" && event.agentId === agentId);

async function shownAnswers(agentId: string, turnId: string) {
  const snapshot = await runCauseEffect(agents.readConversation(agentId));
  return snapshot.messages
    .filter((message) => message.author === "assistant" && message.turnId === turnId)
    .map((message) => message.text);
}

const invalidatedMembers = (agentId: string, since: number) =>
  [
    ...new Set(
      events
        .slice(since)
        .filter(({ event }) => event.type === "conversation-invalidated" && event.agentId === agentId)
        .map(({ memberId }) => memberId),
    ),
  ].sort();

try {
  await runCauseEffect(agents.initialize());
  const coordinator = await createAgent("Coordinator");
  const helper = await createAgent("Helper");
  writeFileSync(planFile, JSON.stringify({ helperId: helper.id }));
  await markRead(coordinator.id, MEMBERS);
  await markRead(helper.id, MEMBERS);

  let helperTurn: CompletedTurn | undefined;
  let delegation = 0;

  await check("a teammate's request keeps the helper's read chat read for each member", async () => {
    delegation = events.length;
    await runCauseEffect(agents.sendMessage({ agentId: coordinator.id, text: "STEP:delegate Check the numbers." }));
    const asked = await waitFor("the coordinator's first turn", () => completedTurns(coordinator.id, delegation)[0]);
    assert.equal(asked.origin, "user");
    await markRead(coordinator.id, MEMBERS);
    writeFileSync(helperGate, "open");
    helperTurn = await waitFor("the helper's turn", () => completedTurns(helper.id, delegation)[0]);
    await idle(helper.id);
    assert.equal(helperTurn.status, "completed");
    assert.equal(helperTurn.origin, "agent");
    assert.notEqual(helperTurn.answersUser, true);
    const shown = await shownAnswers(helper.id, helperTurn.turnId);
    assert.deepEqual(shown, [HELPER_ANSWER], "The helper's answer shows in its chat.");
    const counts = unreadCounts(helper.id);
    assert.deepEqual(counts, { [OWNER]: 0, [JOINED]: 0 }, `The helper's chat stays read: ${JSON.stringify(counts)}`);
    const invalidated = invalidatedMembers(helper.id, delegation);
    assert.deepEqual(invalidated, [...MEMBERS].sort(), "Each member's clients load the new read state.");
    return { turnId: helperTurn.turnId, shown, counts, invalidated };
  });

  await check("the coordinator's answer to the person still counts as unread", async () => {
    const final = await waitFor("the coordinator's answer turn", () =>
      completedTurns(coordinator.id, delegation).find((turn) => turn.origin === "agent"),
    );
    await idle(coordinator.id);
    assert.equal(final.answersUser, true, "The turn answers the person.");
    const shown = await shownAnswers(coordinator.id, final.turnId);
    assert.deepEqual(shown, ["All good."]);
    const counts = unreadCounts(coordinator.id);
    assert.deepEqual(counts, { [OWNER]: 1, [JOINED]: 1 }, `The answer is unread: ${JSON.stringify(counts)}`);
    return { turnId: final.turnId, counts };
  });

  await check("a person's question still makes the helper's chat unread", async () => {
    const since = events.length;
    await runCauseEffect(agents.sendMessage({ agentId: helper.id, text: "What is your status?" }));
    const turn = await waitFor("the helper's answer to the person", () => completedTurns(helper.id, since)[0]);
    await idle(helper.id);
    assert.equal(turn.origin, "user");
    const counts = unreadCounts(helper.id);
    assert.deepEqual(counts, { [OWNER]: 1, [JOINED]: 1 }, JSON.stringify(counts));
    return counts;
  });

  await check("a member with unread messages keeps them and also sees the teammate's turn", async () => {
    await markRead(helper.id, [OWNER]);
    const since = events.length;
    await runCauseEffect(agents.sendMessage({ agentId: coordinator.id, text: "STEP:delegate Check again." }));
    const turn = await waitFor("the helper's second turn", () => completedTurns(helper.id, since)[0]);
    await idle(helper.id);
    await waitFor("the coordinator's second answer", () =>
      completedTurns(coordinator.id, since).find((entry) => entry.origin === "agent"),
    );
    await idle(coordinator.id);
    assert.equal(turn.origin, "agent");
    const counts = unreadCounts(helper.id);
    assert.deepEqual(
      counts,
      { [OWNER]: 0, [JOINED]: 2 },
      `Only the member who was up to date stays read: ${JSON.stringify(counts)}`,
    );
    return counts;
  });

  report.passed = true;
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
  process.exitCode = 1;
} finally {
  await runCauseEffect(agents.stop()).catch(() => {});
  report.checkedAt = new Date().toISOString();
  database.close();
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
  for (const entry of report.checks) process.stdout.write(`PASS ${entry.name}\n`);
  process.stdout.write(`${report.passed ? "PASS" : "FAIL"} ${join(OUT, "report.json")}\n`);
  if (report.error) process.stdout.write(`${report.error}\n`);
}
