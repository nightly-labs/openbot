import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { AGENT_PROVIDERS, type ConversationMessage } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";

const OUT = resolve(import.meta.dirname, "../.openbot-build/codex-retried-answer-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-codex-retried-answer-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const fakeCodex = join(root, "codex");
const fakeState = join(root, "codex-state.json");

process.env.HOME = home;
process.env.CODEX_HOME = join(home, ".codex");
process.env.OPENBOT_CODEX_PATH = fakeCodex;
mkdirSync(home, { recursive: true });

const { AgentService } = await import("../src/backend/agent-service");
const { AgentStore } = await import("../src/backend/agent-store");
const { runCauseEffect } = await import("../src/backend/effect-boundary");
const { MailboxStore } = await import("../src/backend/mailbox-store");
const { OpenBotDatabase } = await import("../src/backend/openbot-database");
const { isAnswer } = await import("../src/backend/messaging/messaging-threads");

const FAKE_CODEX = `#!/usr/bin/env node
const { existsSync, readFileSync, writeFileSync } = require("node:fs");
if (process.argv.includes("--version")) {
  process.stdout.write("codex-cli 0.172.0\\n");
  process.exit(0);
}
const STATE = ${JSON.stringify(fakeState)};
const state = existsSync(STATE) ? JSON.parse(readFileSync(STATE, "utf8")) : { counter: 0, threads: {} };
const save = () => writeFileSync(STATE, JSON.stringify(state));
const next = (prefix) => { state.counter += 1; save(); return prefix + "-" + state.counter; };
const config = { config: { mcp_servers: {} }, layers: [] };
let buffer = "";
process.stdout.on("error", (error) => {
  if (error.code === "EPIPE") process.exit(0);
  throw error;
});
const write = (message) => process.stdout.write(JSON.stringify(message) + "\\n");
const turnsOf = (threadId) => (state.threads[threadId] ??= []);
const answer = (message) => {
  const params = message.params || {};
  const reply = (result) => write({ id: message.id, result });
  switch (message.method) {
    case "initialize": return reply({});
    case "account/read": return reply({ account: { type: "chatgpt", email: "codex@example.com" } });
    case "account/rateLimits/read": return reply({ rateLimits: { limitId: "codex", primary: null, secondary: null }, rateLimitsByLimitId: null });
    case "model/list": return reply({ data: [{ model: "gpt-6.2-sol", displayName: "Sol" }] });
    case "plugin/list": return reply({ marketplaces: [] });
    case "config/read": return reply(config);
    case "config/batchWrite": return reply({});
    case "thread/start": { const id = next("thread"); turnsOf(id); save(); return reply({ thread: { id, turns: [] } }); }
    case "thread/resume": return reply({ thread: { id: params.threadId, turns: [] } });
    case "thread/unsubscribe": return reply({ status: "Unsubscribed" });
    case "thread/archive": return reply({});
    case "thread/read": return reply({ thread: { id: params.threadId, turns: [] } });
    case "thread/turns/list": {
      const turns = turnsOf(params.threadId).map((turn) => ({ id: turn.id, status: turn.status, items: [] }));
      return reply({ data: params.sortDirection === "desc" ? turns.toReversed() : turns, nextCursor: null });
    }
    case "thread/items/list": {
      const turn = turnsOf(params.threadId).find((candidate) => candidate.id === params.turnId);
      return reply({ data: (turn?.items ?? []).map((item) => ({ turnId: params.turnId, item })), nextCursor: null });
    }
    case "turn/start": {
      const turnId = next("turn");
      const text = (params.input || []).map((item) => item.text || "").join("\\n");
      const current = text.split("--- current message ---").at(-1);
      const caseId = (/CASE-([A-Z]+)/.exec(current) || [])[1] || "NONE";
      const turn = { id: turnId, status: "inProgress", items: [{ type: "userMessage", id: "user-" + turnId, content: [{ type: "text", text: current }] }] };
      turnsOf(params.threadId).push(turn);
      save();
      reply({ turn: { id: turnId, status: "inProgress", items: [] } });
      write({ method: "turn/started", params: { threadId: params.threadId, turn: { id: turnId } } });
      const item = (value) => {
        turn.items.push(value);
        save();
        write({ method: "item/started", params: { threadId: params.threadId, turnId, item: value.type === "commandExecution" ? { ...value, status: "inProgress" } : value } });
        write({ method: "item/completed", params: { threadId: params.threadId, turnId, item: value } });
      };
      const command = (n) => item({ type: "commandExecution", id: "cmd-" + turnId + "-" + n, command: "check " + n, cwd: params.cwd, status: "completed", exitCode: 0, aggregatedOutput: "ok " + n });
      const reportItem = (n, text) => item({ type: "agentMessage", id: "msg_" + (Number(turnId.split("-")[1]) * 16 + n).toString(16).padStart(32, "0"), phase: "final_answer", text });
      const retry = () => write({ method: "error", params: { threadId: params.threadId, turnId, willRetry: true, error: { message: "Reconnecting... 1/5", codexErrorInfo: { responseStreamDisconnected: { httpStatusCode: null } }, additionalDetails: null } } });
      const finish = () => {
        turn.status = "completed";
        save();
        const last = turn.items.filter((value) => value.type === "agentMessage").at(-1);
        write({ method: "turn/completed", params: { threadId: params.threadId, turn: { id: turnId, status: "completed", items: last ? [last] : [] } } });
      };
      setTimeout(() => {
        if (caseId === "TWICE" || caseId === "CHAT") {
          command(1);
          reportItem(1, "Report A: the first full report.");
          retry();
          if (caseId === "TWICE") {
            reportItem(2, "Report B: the second full report.");
            retry();
          }
          reportItem(3, "Report C: the last full report.");
          return finish();
        }
        const cut = (n) => {
          const id = "msg_" + (Number(turnId.split("-")[1]) * 16 + n).toString(16).padStart(32, "0");
          write({ method: "item/started", params: { threadId: params.threadId, turnId, item: { type: "agentMessage", id, phase: "final_answer", text: "" } } });
          write({ method: "item/agentMessage/delta", params: { threadId: params.threadId, turnId, itemId: id, delta: "Report part " + n + ": the table starts and then the stream dro" } });
          retry();
        };
        if (caseId === "STEERCUT") {
          cut(1);
          item({ type: "userMessage", id: "steer-" + turnId, content: [{ type: "text", text: "Also check the docs." }] });
          reportItem(2, "Answer two to the steered message.");
          cut(3);
          reportItem(4, "Answer four after the second retry.");
          return finish();
        }
        if (caseId === "MIDCUT" || caseId === "CUTONLY") {
          command(1);
          for (let n = 1; n <= (caseId === "MIDCUT" ? 3 : 1); n += 1) cut(n);
          if (caseId === "MIDCUT") reportItem(9, "Report C: the last full report.");
          else command(2);
          return finish();
        }
        if (caseId === "NOREPLACE") {
          command(1);
          reportItem(1, "Report A: the only report.");
          retry();
          command(2);
          return finish();
        }
        if (caseId === "STEER") {
          reportItem(1, "Answer one to the first message.");
          item({ type: "userMessage", id: "steer-" + turnId, content: [{ type: "text", text: "Also check the docs." }] });
          command(1);
          retry();
          reportItem(2, "Answer two to the steered message.");
          return finish();
        }
        const stopHook = (status, entries) => {
          const run = { id: "stop:0:/home/user/.codex/hooks.json", eventName: "stop", handlerType: "command", executionMode: "sync", scope: "turn", sourcePath: "/home/user/.codex/hooks.json", source: "user", displayOrder: 0, status: "running", statusMessage: null, startedAt: 1, completedAt: null, durationMs: null, entries: [] };
          write({ method: "hook/started", params: { threadId: params.threadId, turnId, run } });
          write({ method: "hook/completed", params: { threadId: params.threadId, turnId, run: { ...run, status, completedAt: 1, durationMs: 20, entries } } });
          if (status === "blocked") item({ type: "hookPrompt", id: "msg_hook-" + turnId + "-" + state.counter, fragments: entries.map((entry) => ({ text: entry.text, hookRunId: run.id })), startedAtMs: 1, completedAtMs: 1 });
        };
        const blockedByHook = () => stopHook("blocked", [{ kind: "feedback", text: "Write the answer again as one bullet list." }]);
        if (caseId === "HOOK" || caseId === "HOOKTWICE") {
          reportItem(1, "Report A: the first full report.");
          blockedByHook();
          if (caseId === "HOOKTWICE") {
            reportItem(2, "Report B: the second full report.");
            blockedByHook();
          }
          reportItem(3, "Report C: the last full report.");
          stopHook("completed", []);
          return finish();
        }
        if (caseId === "HOOKNOREDO") {
          reportItem(1, "Report A: the only report.");
          blockedByHook();
          return finish();
        }
        if (caseId === "HOOKALLOWED") {
          reportItem(1, "Answer one before an allowed Stop hook.");
          stopHook("completed", []);
          command(1);
          reportItem(2, "Answer two after an allowed Stop hook.");
          return finish();
        }
        if (caseId === "NORETRY") {
          reportItem(1, "Answer one without a retry.");
          command(1);
          reportItem(2, "Answer two without a retry.");
          return finish();
        }
        reportItem(1, "Done.");
        finish();
      }, 20);
      return;
    }
    case "turn/interrupt":
      reply({});
      return write({ method: "turn/completed", params: { threadId: params.threadId, turn: { id: params.turnId, status: "interrupted", items: [] } } });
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

const unused = () => Effect.die(new Error("Not used by this check."));
const browser: AgentBrowserHost = {
  listTabs: () => [],
  toolCanUseTab: () => false,
  prepareSecret: unused,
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

interface Shown {
  itemType: string | undefined;
  text: string;
}

const report: {
  cases: Record<string, { answers: Shown[]; runs?: string[] }>;
  afterRestart?: Shown[];
  checks: { name: string; passed: boolean }[];
  passed: boolean;
  error?: string;
} = { cases: {}, checks: [], passed: false };

function pass(name: string, condition: boolean, detail?: unknown) {
  report.checks.push({ name, passed: condition });
  assert.ok(condition, detail === undefined ? name : `${name}: ${JSON.stringify(detail)}`);
}

async function waitFor<T>(label: string, read: () => T | null | undefined | false, timeoutMs = 30_000): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = read();
    if (value) return value;
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${label}.`);
    await new Promise((done) => setTimeout(done, 25));
  }
}

function startService() {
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
  return { database, mailbox, agents };
}

await writeFile(fakeCodex, FAKE_CODEX, { mode: 0o755 });
let service = startService();

const answersOf = (messages: readonly ConversationMessage[]): Shown[] =>
  messages
    .filter((message) => message.author === "assistant" && /^(Report|Answer)/.test(message.text))
    .map((message) => ({ itemType: message.itemType, text: message.text }));

async function settled(deliveryId: string, label: string) {
  const status = await waitFor(label, () => {
    const value = service.mailbox.getDelivery(deliveryId)?.delivery.status;
    return value === "completed" || value === "failed" || value === "interrupted" ? value : null;
  });
  assert.equal(status, "completed", label);
}

async function createAgent(name: string) {
  const agent = await runCauseEffect(
    service.agents.createAgent({
      name,
      description: "Checks retried Codex answers.",
      avatarSeed: name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
      avatarHue: null,
      provider: "codex",
      model: "gpt-6.2-sol",
      initialMessage: "Hello.",
    }),
  );
  await waitFor(`${name} first turn`, () =>
    service.agents
      .listQueue(agent.id)
      .deliveries.every((delivery) => !["queued", "starting", "running"].includes(delivery.status)),
  );
  return agent.id;
}

async function routineCase(caseId: string) {
  const agentId = await createAgent(`Routine ${caseId}`);
  const routine = service.agents.createRoutine({
    agentId,
    name: `Check ${caseId}`,
    instruction: `CASE-${caseId}: run the check and report.`,
    active: false,
    timezone: "UTC",
    schedule: { kind: "daily", time: "09:00" },
  });
  const run = await runCauseEffect(service.agents.testRoutine({ agentId, routineId: routine.id }));
  assert.ok(run.deliveryId, `${caseId}: no delivery`);
  await settled(run.deliveryId, `${caseId} routine run`);
  const runs = await waitFor(`${caseId} run status`, () => {
    const statuses = service.agents.listRoutineRuns({ agentId, routineId: routine.id }).map((item) => item.status);
    return statuses.every((status) => status !== "running" && status !== "queued") ? statuses : null;
  });
  const answers = answersOf((await runCauseEffect(service.agents.readConversation(agentId))).messages);
  report.cases[caseId] = { answers, runs };
  return { answers, runs };
}

const finals = (answers: Shown[]) => answers.filter((answer) => answer.itemType === "final_answer").map((a) => a.text);
const replacedShown = (answers: Shown[]) => answers.filter((answer) => !answer.text.startsWith("Report C")).length;

try {
  await runCauseEffect(service.agents.initialize());

  const twice = await routineCase("TWICE");
  pass("A routine run with two retries shows one report", finals(twice.answers).length === 1, twice.answers);
  pass("The report is the last answer", finals(twice.answers)[0]?.startsWith("Report C") === true, twice.answers);
  pass("The replaced answers are not in the chat", replacedShown(twice.answers) === 0, twice.answers);
  pass("The routine has one successful run", twice.runs.length === 1 && twice.runs[0] === "succeeded", twice.runs);

  const kept = await routineCase("NOREPLACE");
  pass("An answer with no replacement stays the report", finals(kept.answers).length === 1, kept.answers);

  const steered = await routineCase("STEER");
  pass(
    "An answer before a steered message stays after a later retry",
    finals(steered.answers).length === 2,
    steered.answers,
  );

  const noRetry = await routineCase("NORETRY");
  pass("Two answers with no retry stay as they are", finals(noRetry.answers).length === 2, noRetry.answers);

  const chatAgent = await createAgent("Chat");
  const receipt = await runCauseEffect(
    service.agents.sendMessage({ agentId: chatAgent, text: "CASE-CHAT: check and report." }),
  );
  const chatDelivery = receipt.deliveries[0]?.id;
  assert.ok(chatDelivery);
  await settled(chatDelivery, "chat message");
  const chat = answersOf((await runCauseEffect(service.agents.readConversation(chatAgent))).messages);
  report.cases.CHAT = { answers: chat };
  pass("A chat turn with a retry shows one reply", finals(chat).length === 1 && replacedShown(chat) === 0, chat);

  const hookAgent = await createAgent("Hook chat");
  const hookReceipt = await runCauseEffect(
    service.agents.sendMessage({ agentId: hookAgent, text: "CASE-HOOK: check and report." }),
  );
  const hookDelivery = hookReceipt.deliveries[0]?.id;
  assert.ok(hookDelivery);
  await settled(hookDelivery, "chat message with a blocking Stop hook");
  const hookMessages = (await runCauseEffect(service.agents.readConversation(hookAgent))).messages;
  const hook = answersOf(hookMessages);
  report.cases.HOOK = { answers: hook };
  pass(
    "A chat turn with a blocking Stop hook shows one reply",
    finals(hook).length === 1 && replacedShown(hook) === 0,
    hook,
  );
  const chatAppAnswer = hookMessages.filter(isAnswer).at(-1)?.text;
  pass("A chat app gets the answer after the Stop hook", chatAppAnswer?.startsWith("Report C") === true, chatAppAnswer);

  const hookTwice = await routineCase("HOOKTWICE");
  pass(
    "A routine run with two Stop hook blocks shows one report",
    finals(hookTwice.answers).length === 1 && replacedShown(hookTwice.answers) === 0,
    hookTwice.answers,
  );

  const hookNoRedo = await routineCase("HOOKNOREDO");
  pass(
    "An answer blocked by a Stop hook with no new answer stays",
    finals(hookNoRedo.answers).length === 1,
    hookNoRedo.answers,
  );

  const hookAllowed = await routineCase("HOOKALLOWED");
  pass(
    "Two answers around an allowed Stop hook stay as they are",
    finals(hookAllowed.answers).length === 2,
    hookAllowed.answers,
  );

  const cutOnly = await routineCase("CUTONLY");
  pass("An answer cut by a retry with no replacement stays", finals(cutOnly.answers).length === 1, cutOnly.answers);

  const steerCut = await routineCase("STEERCUT");
  pass(
    "An answer cut before a steered message stays after a later retry",
    steerCut.answers.some((answer) => answer.text.startsWith("Report part 1")) &&
      !steerCut.answers.some((answer) => answer.text.startsWith("Report part 3")),
    steerCut.answers,
  );

  const cutAgent = await createAgent("Cut chat");
  const cutReceipt = await runCauseEffect(
    service.agents.sendMessage({ agentId: cutAgent, text: "CASE-MIDCUT: check and report." }),
  );
  const cutDelivery = cutReceipt.deliveries[0]?.id;
  assert.ok(cutDelivery);
  await settled(cutDelivery, "chat message with answers cut by retries");
  const cut = answersOf((await runCauseEffect(service.agents.readConversation(cutAgent))).messages);
  report.cases.MIDCUT = { answers: cut };
  pass(
    "Answers cut by retries are replaced by the full answer",
    finals(cut).length === 1 && replacedShown(cut) === 0,
    cut,
  );

  await runCauseEffect(service.agents.stop());
  service.database.close();
  service = startService();
  await runCauseEffect(service.agents.initialize());
  const restarted = await waitFor("the chat after the restart", async () => true).then(async () =>
    answersOf((await runCauseEffect(service.agents.readConversation(chatAgent))).messages),
  );
  report.afterRestart = restarted;
  pass(
    "The replaced chat answer does not come back after a restart",
    finals(restarted).length === 1 && replacedShown(restarted) === 0,
    restarted,
  );
  const cutRestarted = answersOf((await runCauseEffect(service.agents.readConversation(cutAgent))).messages);
  pass(
    "Answers cut by retries do not come back after a restart",
    finals(cutRestarted).length === 1 && replacedShown(cutRestarted) === 0,
    cutRestarted,
  );
  const hookRestarted = answersOf((await runCauseEffect(service.agents.readConversation(hookAgent))).messages);
  pass(
    "The answer blocked by a Stop hook does not come back after a restart",
    finals(hookRestarted).length === 1 && replacedShown(hookRestarted) === 0,
    hookRestarted,
  );
  report.passed = true;
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
  process.exitCode = 1;
} finally {
  await runCauseEffect(service.agents.stop()).catch(() => {});
  service.database.close();
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
  process.stdout.write(`${report.passed ? "PASS" : "FAIL"} ${join(OUT, "report.json")}\n`);
  if (report.error) process.stdout.write(`${report.error}\n`);
}
