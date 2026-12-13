import assert from "node:assert/strict";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { AGENT_PROVIDERS } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import { completeLines } from "./complete-lines";

const OUT = resolve(import.meta.dirname, "../.openbot-build/teammate-requests-compaction-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-teammate-requests-compaction-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const fakeCodex = join(root, "codex");
const fakeLog = join(root, "codex.jsonl");
const planFile = join(root, "plan.json");
const releaseFile = join(root, "release-helper");
const BLOCK_START = "<openbot_teammate_requests>";
const RESULT = "RESULT-42: the build passes.";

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
const { appendFileSync, existsSync, readFileSync } = require("node:fs");
if (process.argv.includes("--version")) {
  process.stdout.write("codex-cli 0.167.0\\n");
  process.exit(0);
}
const LOG = ${JSON.stringify(fakeLog)};
const PLAN = ${JSON.stringify(planFile)};
const RELEASE = ${JSON.stringify(releaseFile)};
const RESULT = ${JSON.stringify(RESULT)};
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
const log = (entry) => appendFileSync(LOG, JSON.stringify(entry) + "\\n");
const finish = (threadId, turnId, text = "Done.") => {
  setTimeout(() => {
    const item = { type: "agentMessage", id: "message-" + turnId, text, phase: "final_answer" };
    write({ method: "item/completed", params: { threadId, turnId, item } });
    write({ method: "turn/completed", params: { threadId, turn: { id: turnId, status: "completed" } } });
  }, 20);
};
const callTool = (threadId, turnId, calls, compactAfter = false) => {
  const call = calls.shift();
  if (!call && compactAfter) return compactSilently(threadId, turnId);
  if (!call) return finish(threadId, turnId, "I asked my teammates. I will tell you when they answer.");
  const id = "tool-" + turnId + "-" + calls.length;
  waiting.set(id, { threadId, turnId, calls, compactAfter });
  write({
    id,
    method: "item/tool/call",
    params: {
      threadId,
      turnId,
      callId: "call-" + id,
      namespace: "openbot",
      tool: "tool_call",
      arguments: { name: "openbot.send_message", arguments: call },
    },
  });
};
const releaseThenAnswer = (threadId, turnId) => {
  if (!existsSync(RELEASE)) return setTimeout(() => releaseThenAnswer(threadId, turnId), 25);
  finish(threadId, turnId, RESULT + " STEP:compact-silently");
};
const compactSilently = (threadId, turnId) => {
  const item = { type: "contextCompaction", id: "compact-" + turnId };
  write({ method: "item/started", params: { threadId, turnId, item } });
  setTimeout(() => {
    write({ method: "item/completed", params: { threadId, turnId, item } });
    log({ method: "compaction", threadId, turnId });
    finish(threadId, turnId, "I am still waiting for my teammates.");
  }, 20);
};
const answer = (message) => {
  const params = message.params || {};
  switch (message.method) {
    case "initialize": return write({ id: message.id, result: {} });
    case "account/read": return write({ id: message.id, result: { account: { type: "chatgpt", email: "codex@example.com" } } });
    case "account/rateLimits/read": return write({ id: message.id, result: { rateLimits: { limitId: "codex", primary: null, secondary: null }, rateLimitsByLimitId: null } });
    case "model/list": return write({ id: message.id, result: { data: [{ model: "gpt-6-luna", displayName: "GPT-6 Luna" }] } });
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
      const input = params.input || [];
      const text = input.map((item) => item.text || "").join("\\n");
      const last = input.length > 0 ? input[input.length - 1].text || "" : "";
      const step = [...last.matchAll(/STEP:([a-z-]+)/g)].at(-1)?.[1] ?? null;
      log({ method: "turn", threadId: params.threadId, turnId, step, text });
      write({ id: message.id, result: { turn: { id: turnId, status: "inProgress", items: [] } } });
      write({ method: "turn/started", params: { threadId: params.threadId, turn: { id: turnId } } });
      if (step === "delegate") return callTool(params.threadId, turnId, [...JSON.parse(readFileSync(PLAN, "utf8")).calls]);
      if (step === "delegate-then-compact")
        return callTool(params.threadId, turnId, [...JSON.parse(readFileSync(PLAN, "utf8")).sameTurnCalls], true);
      if (step === "answer-when-released") return releaseThenAnswer(params.threadId, turnId);
      if (step === "stall") return;
      if (step === "compact-silently") return compactSilently(params.threadId, turnId);
      return finish(params.threadId, turnId);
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
        log({ method: "tool", threadId: turn.threadId, result: message.result ?? null, error: message.error ?? null });
        callTool(turn.threadId, turn.turnId, turn.calls, turn.compactAfter);
      }
    }
    newline = buffer.indexOf("\\n");
  }
});
`;

interface LoggedEntry {
  method: "turn" | "tool" | "compaction";
  threadId: string;
  turnId?: string;
  step?: string | null;
  text?: string;
  error?: unknown;
}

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

async function waitFor<T>(label: string, read: () => T | null | undefined | false, timeoutMs = 30_000): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = read();
    if (value) return value;
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${label}.`);
    await new Promise((done) => setTimeout(done, 25));
  }
}

function logged(): LoggedEntry[] {
  if (!existsSync(fakeLog)) return [];
  return completeLines(readFileSync(fakeLog, "utf8"))
    .filter(Boolean)
    .map((line): LoggedEntry => JSON.parse(line));
}

function blockOf(text: string): string | null {
  const start = text.indexOf(BLOCK_START);
  if (start < 0) return null;
  const end = text.indexOf("</openbot_teammate_requests>", start);
  return end < 0 ? text.slice(start) : text.slice(start, end);
}

async function check(name: string, run: () => Promise<unknown>) {
  const detail = await run();
  report.checks.push({ name, passed: true, detail });
}

await writeFile(fakeCodex, FAKE_CODEX, { mode: 0o755 });
const database = new OpenBotDatabase(userData);
const store = new AgentStore(userData, home, database);
const mailbox = new MailboxStore(userData, store.sharedRoot, store.database);
const service = new AgentService({
  store,
  mailbox,
  browser,
  preferredProvider: "codex",
  offProviders: AGENT_PROVIDERS.filter((provider) => provider !== "codex"),
});

const ended = (status: string | undefined) =>
  status === "completed" || status === "failed" || status === "interrupted" || status === "cancelled";

const idle = (agentId: string) =>
  waitFor(`agent ${agentId} to be idle`, () =>
    service.listQueue(agentId).deliveries.every((delivery) => ended(delivery.status)),
  );

async function newAgent(name: string) {
  const agent = await runCauseEffect(
    service.createAgent({
      name,
      description: `${name} helps with tests.`,
      avatarSeed: name.toLowerCase(),
      avatarHue: null,
      initialMessage: "Hello.",
    }),
  );
  await idle(agent.id);
  return agent;
}

async function send(agentId: string, text: string) {
  const receipt = await runCauseEffect(service.sendMessage({ agentId, text, attachmentDraftIds: [] }));
  const deliveryId = receipt.deliveries[0]?.id;
  assert.ok(deliveryId, "The message has a delivery.");
  await waitFor(`the message "${text}" to end`, () => ended(mailbox.getDelivery(deliveryId)?.delivery.status));
}

const turnsOf = (threadId: string) =>
  logged().filter((entry) => entry.method === "turn" && entry.threadId === threadId);

try {
  await runCauseEffect(service.initialize());
  const lead = await newAgent("Lead");
  const helper = await newAgent("Helper");
  const slow = await newAgent("Slow");
  const coordinator = await newAgent("Coordinator");
  const late = await newAgent("Late");
  writeFileSync(
    planFile,
    JSON.stringify({
      calls: [
        { recipientAgentIds: [helper.id], text: "Check the build. STEP:answer-when-released", expectsReply: true },
        { recipientAgentIds: [slow.id], text: "Check the logs. STEP:stall", expectsReply: true },
      ],
      sameTurnCalls: [{ recipientAgentIds: [late.id], text: "Check the disk. STEP:stall", expectsReply: true }],
    }),
  );

  let leadThread = "";
  await check("the lead sends two requests and answers the user before the replies", async () => {
    await send(lead.id, "Ask the teammates. STEP:delegate");
    const delegate = await waitFor("the delegate turn", () =>
      logged().find((entry) => entry.method === "turn" && entry.step === "delegate"),
    );
    leadThread = delegate.threadId;
    const tools = logged().filter((entry) => entry.method === "tool" && entry.threadId === leadThread);
    assert.equal(tools.length, 2, "The lead did not send two requests.");
    assert.ok(
      tools.every((entry) => entry.error === null),
      "A request failed.",
    );
    await waitFor("the slow teammate to start", () =>
      logged().some((entry) => entry.method === "turn" && entry.step === "stall"),
    );
    await idle(lead.id);
    return { tools: tools.length };
  });

  await check("a compaction in the turn of the reply does not send the block in that turn", async () => {
    writeFileSync(releaseFile, "");
    const compaction = await waitFor("the compaction in the reply turn", () =>
      logged().find((entry) => entry.method === "compaction" && entry.threadId === leadThread),
    );
    await idle(lead.id);
    const replyText = turnsOf(leadThread).find((entry) => entry.turnId === compaction.turnId)?.text ?? "";
    assert.ok(replyText.includes(RESULT), "The reply did not start the compacted turn.");
    assert.equal(blockOf(replyText), null, "The block was sent before the compaction.");
    return { compactedTurn: compaction.turnId };
  });

  await check("the next turn after the compaction holds the answered result and the open request", async () => {
    const before = turnsOf(leadThread).length;
    await send(lead.id, "Any news? STEP:status");
    const turn = turnsOf(leadThread)
      .slice(before)
      .find((entry) => entry.step === "status");
    const block = turn?.text ? blockOf(turn.text) : null;
    assert.ok(block, "The turn after the compaction has no teammate requests block.");
    const lines = block.split("\n").filter((line) => line.startsWith("- To "));
    const helperLine = lines.find((line) => line.includes('"Helper"'));
    const slowLine = lines.find((line) => line.includes('"Slow"'));
    assert.ok(helperLine?.includes(`answered: "${RESULT}`), "The block does not hold the helper's result.");
    assert.ok(slowLine?.includes("no reply yet, still working"), "The block does not show the open request.");
    assert.equal(lines.length, 2, "The block holds other requests.");
    return { block };
  });

  await check("the block is sent once per compaction", async () => {
    const before = turnsOf(leadThread).length;
    await send(lead.id, "Thanks. STEP:plain");
    const turn = turnsOf(leadThread)
      .slice(before)
      .find((entry) => entry.step === "plain");
    assert.ok(turn?.text, "The next turn did not start.");
    assert.equal(blockOf(turn.text), null, "The block was sent again without a new compaction.");
    return { sent: false };
  });

  await check("a request sent in the turn that compacts is in the next block", async () => {
    await send(coordinator.id, "Ask Late and keep going. STEP:delegate-then-compact");
    const delegate = await waitFor("the same-turn delegate turn", () =>
      logged().find((entry) => entry.method === "turn" && entry.step === "delegate-then-compact"),
    );
    await waitFor("the same-turn compaction", () =>
      logged().some((entry) => entry.method === "compaction" && entry.threadId === delegate.threadId),
    );
    await idle(coordinator.id);
    const before = turnsOf(delegate.threadId).length;
    await send(coordinator.id, "Any news? STEP:status");
    const turn = turnsOf(delegate.threadId)
      .slice(before)
      .find((entry) => entry.step === "status");
    const block = turn?.text ? blockOf(turn.text) : null;
    assert.ok(block, "The turn after the compaction has no teammate requests block.");
    const lines = block.split("\n").filter((line) => line.startsWith("- To "));
    assert.equal(lines.length, 1, "The block does not hold one request.");
    assert.ok(
      lines[0]?.includes('"Late"') && lines[0].includes("no reply yet, still working"),
      "The block does not show the request sent in the compacted turn.",
    );
    return { block };
  });

  report.passed = true;
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
  process.exitCode = 1;
} finally {
  await runCauseEffect(service.stop()).catch(() => {});
  database.close();
  report.checkedAt = new Date().toISOString();
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
}
