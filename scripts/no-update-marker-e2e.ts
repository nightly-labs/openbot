import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { AGENT_PROVIDERS, type AgentEvent, defaultProviderModel } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";

const OUT = resolve(import.meta.dirname, "../.openbot-build/no-update-marker-e2e");
const MARKER = "[[no-update]]";
const root = await mkdtemp(join(tmpdir(), "openbot-no-update-marker-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const fakeCodex = join(root, "codex");
const PRIMARY = defaultProviderModel("codex");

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
if (process.argv.includes("--version")) {
  process.stdout.write("codex-cli 0.160.1\\n");
  process.exit(0);
}
const PRIMARY = ${JSON.stringify(PRIMARY)};
const MARKER = ${JSON.stringify(MARKER)};
const config = { config: { mcp_servers: {} }, layers: [{ name: { type: "user", file: "/fake/.codex/config.toml", profile: null }, version: "1", config: { mcp_servers: {} } }] };
let buffer = "";
let threads = 0;
let turns = 0;
process.stdout.on("error", (error) => {
  if (error.code === "EPIPE") process.exit(0);
  throw error;
});
const write = (message) => process.stdout.write(JSON.stringify(message) + "\\n");
const reply = (threadId, turnId, text) => {
  const item = { type: "agentMessage", id: "message-" + turnId, text: "", phase: "final_answer" };
  write({ method: "item/started", params: { threadId, turnId, item } });
  const middle = Math.ceil(text.length / 2);
  for (const delta of [text.slice(0, middle), text.slice(middle)])
    write({ method: "item/agentMessage/delta", params: { threadId, turnId, itemId: item.id, delta } });
  setTimeout(() => {
    write({ method: "item/completed", params: { threadId, turnId, item: { ...item, text } } });
    write({ method: "turn/completed", params: { threadId, turn: { id: turnId, status: "completed" } } });
  }, 150);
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
      const text = (params.input || []).map((item) => item.text || "").join("\\n");
      write({ id: message.id, result: { turn: { id: turnId, status: "inProgress", items: [] } } });
      write({ method: "turn/started", params: { threadId: params.threadId, turn: { id: turnId } } });
      return reply(params.threadId, turnId, text.includes("MARKER-ONLY") ? MARKER : text.includes("SILENT-ONLY") ? "[silent]" : "All good.");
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
const events: AgentEvent[] = [];
agents.on("event", (event) => events.push(event));

async function createAgent(name: string) {
  const agent = await runCauseEffect(
    agents.createAgent({
      name,
      description: "Checks the no-update marker.",
      avatarSeed: name.toLowerCase(),
      avatarHue: null,
      initialMessage: "Hello.",
    }),
  );
  await waitFor(`${name}'s thread`, () => store.list().find((entry) => entry.id === agent.id)?.threadId);
  await waitFor(`${name}'s first turn`, () =>
    agents.listQueue(agent.id).deliveries.every((delivery) => ended(delivery.status)),
  );
  return agent;
}

function storedAnswerRows(turnId: string): string[] {
  return database.connection
    .prepare(`SELECT message_json AS json FROM projection_thread_messages WHERE turn_id = ? AND author = 'assistant'`)
    .all(turnId)
    .map((row) => String(row.json));
}

async function sendInChat(agentId: string, text: string) {
  const since = events.length;
  await runCauseEffect(agents.sendMessage({ agentId, text }));
  const completed = await waitFor("the chat turn to end", () =>
    events
      .slice(since)
      .find((event) => event.type === "turn-completed" && event.agentId === agentId && event.status === "completed"),
  );
  assert.equal(completed.type, "turn-completed");
  await waitFor("the queue to be idle", () => agents.listQueue(agentId).deliveries.every((d) => ended(d.status)));
  const snapshot = await runCauseEffect(agents.readConversation(agentId));
  const shown = snapshot.messages
    .filter((message) => message.author === "assistant" && message.turnId === completed.turnId)
    .map((message) => message.text);
  return {
    turnId: completed.turnId,
    quiet: completed.quiet === true,
    shown,
    stored: storedAnswerRows(completed.turnId),
    errors: events.slice(since).filter((event) => event.type === "error"),
  };
}

const person = { id: "local", name: "Alex" };

async function askInChannel(leadId: string, text: string) {
  return inChannel(leadId, text.toLowerCase(), (channelId) =>
    runCauseEffect(
      agents.channels.command(
        {
          type: "send",
          operationId: randomUUID(),
          channelId,
          text,
          recipientAgentId: leadId,
          replyToMessageId: null,
          attachmentDraftIds: [],
        },
        person,
      ),
    ).then(() => undefined),
  );
}

async function testRoutineInChannel(leadId: string, instruction: string) {
  return inChannel(leadId, "routine test", async (channelId) => {
    const routine = agents.createChannelRoutine({
      channelId,
      name: "Morning check",
      instruction,
      active: false,
      timezone: "UTC",
      schedule: { kind: "daily", time: "09:00" },
    });
    await runCauseEffect(agents.testChannelRoutine({ channelId, routineId: routine.id }));
  });
}

async function inChannel(leadId: string, name: string, start: (channelId: string) => Promise<void>) {
  const channelId = randomUUID();
  await runCauseEffect(
    agents.channels.command(
      {
        type: "save",
        operationId: randomUUID(),
        channelId,
        draft: {
          name,
          title: "",
          instructions: "",
          members: [{ agentId: leadId }],
          leadAgentId: leadId,
        },
      },
      person,
    ),
  );
  const seen = new Set<string>();
  const stopWatching = setInterval(() => {
    for (const entry of agents.channels.store.messages(channelId))
      if (entry.author.kind === "agent") seen.add(entry.message.text);
  }, 5);
  try {
    await start(channelId);
    const task = await waitFor("the channel task to end", () =>
      agents.channels.store
        .tasks(channelId)
        .find((item) => item.state === "completed" || item.state === "failed" || item.state === "paused"),
    );
    await waitFor("the lead to be idle", () => agents.listQueue(leadId).deliveries.every((d) => ended(d.status)));
    for (const entry of agents.channels.store.messages(channelId))
      if (entry.author.kind === "agent") seen.add(entry.message.text);
    return {
      state: task.state,
      error: task.error,
      agentMessages: agents.channels.store
        .messages(channelId)
        .filter((entry) => entry.author.kind === "agent")
        .map((entry) => ({ itemType: entry.message.itemType ?? null, text: entry.message.text })),
      seen: [...seen],
    };
  } finally {
    clearInterval(stopWatching);
  }
}

try {
  await runCauseEffect(agents.initialize());
  const lead = await createAgent("Lead");

  await check("a chat turn that answers only the marker shows nothing and ends quietly", async () => {
    const outcome = await sendInChat(lead.id, "MARKER-ONLY ok, thanks");
    assert.deepEqual(outcome.shown, [], `The chat shows no answer: ${JSON.stringify(outcome)}`);
    assert.ok(
      !outcome.stored.some((text) => text.includes(MARKER)),
      `A reload shows no marker: ${JSON.stringify(outcome)}`,
    );
    assert.equal(outcome.quiet, true, "The turn ends quietly, with no notification or sound.");
    assert.deepEqual(outcome.errors, [], "No error shows for the quiet answer.");
    return outcome;
  });

  await check("a normal chat answer still shows", async () => {
    const outcome = await sendInChat(lead.id, "How are things?");
    assert.deepEqual(outcome.shown, ["All good."], JSON.stringify(outcome));
    assert.equal(outcome.quiet, false);
    return outcome;
  });

  await check("a channel turn that answers only the marker posts nothing and completes its task", async () => {
    const outcome = await askInChannel(lead.id, "MARKER-ONLY nothing to add");
    assert.equal(outcome.state, "completed", JSON.stringify(outcome));
    assert.equal(outcome.error, null);
    assert.ok(
      !outcome.seen.some((text) => text.trim() !== "" && MARKER.startsWith(text.trim())),
      `No part of the marker was posted, also not while it streamed: ${JSON.stringify(outcome)}`,
    );
    assert.deepEqual(
      outcome.agentMessages.filter((entry) => entry.itemType !== "commentary"),
      [],
      `The channel shows no agent message: ${JSON.stringify(outcome)}`,
    );
    return outcome;
  });

  await check("a normal channel answer still posts", async () => {
    const outcome = await askInChannel(lead.id, "Any news?");
    assert.equal(outcome.state, "completed", JSON.stringify(outcome));
    assert.ok(
      outcome.agentMessages.some((entry) => entry.text === "All good."),
      `The channel shows the answer: ${JSON.stringify(outcome)}`,
    );
    return outcome;
  });

  await check("a Hermes silent marker answer is not posted in a channel", async () => {
    const outcome = await askInChannel(lead.id, "SILENT-ONLY nothing to add");
    assert.equal(outcome.state, "completed", JSON.stringify(outcome));
    assert.ok(
      !outcome.seen.some((text) => text.trim() !== "" && "[silent]".startsWith(text.trim().toLowerCase())),
      `No part of the silent marker was posted: ${JSON.stringify(outcome)}`,
    );
    return outcome;
  });

  await check("a manual channel routine Test run still shows its marker answer", async () => {
    const outcome = await testRoutineInChannel(lead.id, "MARKER-ONLY report what changed");
    assert.ok(
      outcome.agentMessages.some((entry) => entry.text === MARKER),
      `The Test run shows the answer that a scheduled run hides: ${JSON.stringify(outcome)}`,
    );
    return outcome;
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
