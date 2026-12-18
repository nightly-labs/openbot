import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { AGENT_PROVIDERS } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import { getString, isRecord } from "../src/backend/protocol";
import { completeLines } from "./complete-lines";

const OUT = resolve(import.meta.dirname, "../.openbot-build/codex-stop-turn-commands-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-stop-turn-commands-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const logPath = join(root, "protocol.jsonl");
const fakeCodex = join(root, "codex");

process.env.HOME = home;
process.env.CODEX_HOME = join(home, ".codex");
process.env.OPENBOT_CODEX_PATH = fakeCodex;
process.env.OPENBOT_FAKE_CODEX_LOG = logPath;
mkdirSync(home, { recursive: true });

const { AgentService } = await import("../src/backend/agent-service");
const { AgentStore } = await import("../src/backend/agent-store");
const { runCauseEffect } = await import("../src/backend/effect-boundary");
const { MailboxStore } = await import("../src/backend/mailbox-store");
const { OpenBotDatabase } = await import("../src/backend/openbot-database");

const FAKE_CODEX = `#!/usr/bin/env node
const fs = require("node:fs");
if (process.argv.includes("--version")) {
  process.stdout.write("codex-cli 0.178.0\\n");
  process.exit(0);
}
const log = (entry) => fs.appendFileSync(process.env.OPENBOT_FAKE_CODEX_LOG, JSON.stringify(entry) + "\\n");
const config = { config: { mcp_servers: {} }, layers: [{ name: { type: "user", file: "/fake/.codex/config.toml", profile: null }, version: "1", config: { mcp_servers: {} } }] };
let buffer = "";
let threads = 0;
let turns = 0;
let commands = 0;
const terminals = new Map();
const held = new Map();
const calls = new Map();
process.stdout.on("error", (error) => { if (error.code === "EPIPE") process.exit(0); throw error; });
const line = (message) => JSON.stringify(message) + "\\n";
const write = (...messages) => process.stdout.write(messages.map(line).join(""));
const textOf = (input) => (input || []).filter((part) => part.type === "text").map((part) => part.text).join("\\n");
const startCommand = (threadId, turnId, label, withProcessId) => {
  const processId = String(9000 + (++commands));
  const id = "exec-" + label + "-" + commands;
  terminals.set(processId, { threadId, turnId, itemId: id, label });
  log({ launched: label, threadId });
  const item = { type: "commandExecution", id, command: label, status: "inProgress", ...(withProcessId ? { processId } : {}) };
  return { method: "item/started", params: { threadId, turnId, item } };
};
const endTurn = (threadId, turnId, status) => ({ method: "turn/completed", params: { threadId, turn: { id: turnId, status } } });
const answer = (message) => {
  const params = message.params || {};
  switch (message.method) {
    case "initialize": return write({ id: message.id, result: {} });
    case "account/read": return write({ id: message.id, result: { account: { type: "chatgpt", email: "codex@example.com" } } });
    case "account/rateLimits/read": return write({ id: message.id, result: { rateLimits: { limitId: "codex", primary: null, secondary: null }, rateLimitsByLimitId: null } });
    case "model/list": return write({ id: message.id, result: { data: [{ model: "gpt-5.5", displayName: "GPT-5.5" }] } });
    case "plugin/list": return write({ id: message.id, result: { marketplaces: [] } });
    case "config/read": return write({ id: message.id, result: config });
    case "config/batchWrite": return write({ id: message.id, result: {} });
    case "thread/start":
    case "thread/resume": {
      const threadId = message.method === "thread/start" ? "thread-" + process.pid + "-" + (++threads) : params.threadId;
      return write({ id: message.id, result: { thread: { id: threadId, turns: [] } } });
    }
    case "thread/backgroundTerminals/list": {
      const rows = [...terminals].filter(([, terminal]) => terminal.threadId === params.threadId).map(([processId, terminal]) => ({ itemId: terminal.itemId, processId, command: terminal.label, cwd: "/fake" }));
      const start = Number(params.cursor ?? 0);
      const nextCursor = start + 1 < rows.length ? String(start + 1) : null;
      write({ id: message.id, result: { data: rows.slice(start, start + 1), nextCursor } });
      const table = [...terminals.values()].map((terminal) => terminal.threadId + " " + terminal.label);
      return log({ answered: message.method, threadId: params.threadId, running: table });
    }
    case "thread/backgroundTerminals/terminate": {
      const terminal = terminals.get(params.processId);
      const terminated = terminal !== undefined && terminal.threadId === params.threadId;
      if (terminated) terminals.delete(params.processId);
      write({ id: message.id, result: { terminated } });
      if (terminated) write({ method: "item/completed", params: { threadId: terminal.threadId, turnId: terminal.turnId, item: { type: "commandExecution", id: terminal.itemId, command: terminal.label, status: "failed" } } });
      return log({ answered: message.method, threadId: params.threadId, command: terminal ? terminal.label : null });
    }
    case "thread/name/set": return write({ id: message.id, result: {} });
    case "thread/unsubscribe": return write({ id: message.id, result: { status: "Unsubscribed" } });
    case "thread/turns/list":
    case "thread/items/list": return write({ id: message.id, result: { data: [], nextCursor: null } });
    case "thread/read": return write({ id: message.id, result: { thread: { id: params.threadId, turns: [] } } });
    case "turn/start": {
      const turnId = "turn-" + process.pid + "-" + (++turns);
      const threadId = params.threadId;
      const text = textOf(params.input);
      log({ started: turnId, threadId });
      const user = { type: "userMessage", id: "user-" + turnId, content: params.input };
      const opening = [
        { id: message.id, result: { turn: { id: turnId, status: "inProgress", items: [] } } },
        { method: "turn/started", params: { threadId, turn: { id: turnId } } },
        { method: "item/started", params: { threadId, turnId, item: user } },
        { method: "item/completed", params: { threadId, turnId, item: user } },
      ];
      const call = text.match(/CALL:(send_message|interrupt_agent):([A-Za-z0-9_-]+)/);
      if (call) {
        const [, tool, agentId] = call;
        const args = tool === "send_message" ? { recipientAgentIds: [agentId], text: "Encode the clip." } : { agentId, reason: "Stop the encode." };
        const id = "tool-" + turnId;
        calls.set(id, { threadId, turnId, tool });
        return write(...opening, { id, method: "item/tool/call", params: { threadId, turnId, callId: "call-" + turnId, namespace: "openbot", tool: "tool_call", arguments: { name: "openbot." + tool, arguments: args } } });
      }
      if (!["Render the video.", "Mix the audio.", "Encode the clip."].some((work) => text.includes(work)) && !/Start the preview server[.]|Start a helper server[.]|Delegate the render[.]|Spawn a builder[.]/.test(text)) {
        const reply = { type: "agentMessage", id: "message-" + turnId, text: "Noted.", phase: "final_answer" };
        return write(...opening, { method: "item/completed", params: { threadId, turnId, item: reply } }, endTurn(threadId, turnId, "completed"));
      }
      if (text.includes("Start the preview server.")) {
        const reply = { type: "agentMessage", id: "message-" + turnId, text: "The preview server runs.", phase: "final_answer" };
        return write(...opening, startCommand(threadId, turnId, "preview-server", true), { method: "item/completed", params: { threadId, turnId, item: reply } }, endTurn(threadId, turnId, "completed"));
      }
      if (text.includes("Start a helper server.") || text.includes("Delegate the render.")) {
        const child = "child-of-" + threadId;
        const childTurn = "turn-" + process.pid + "-" + (++turns);
        const helper = text.includes("Start a helper server.");
        const collab = { type: "collabAgentToolCall", id: "collab-" + turnId, tool: helper ? "spawnAgent" : "sendInput", receiverThreadIds: [child], status: "inProgress" };
        const childWork = [{ method: "turn/started", params: { threadId: child, turn: { id: childTurn } } }];
        if (!helper) {
          const background = startCommand(child, childTurn, "helper-preview", true);
          background.params.item.source = "unifiedExecStartup";
          childWork.push(background, { method: "thread/tokenUsage/updated", params: { threadId: child, turnId: childTurn } });
        }
        childWork.push(startCommand(child, childTurn, helper ? "helper-server" : "helper-render", true));
        if (!helper) {
          held.set(turnId, { threadId, late: false });
          held.set(childTurn, { threadId: child, late: false });
          return write(...opening, { method: "item/started", params: { threadId, turnId, item: collab } }, ...childWork);
        }
        const reply = { type: "agentMessage", id: "message-" + turnId, text: "The helper server runs.", phase: "final_answer" };
        return write(...opening, { method: "item/started", params: { threadId, turnId, item: collab } }, ...childWork, endTurn(child, childTurn, "completed"), { method: "item/completed", params: { threadId, turnId, item: { ...collab, status: "completed" } } }, { method: "item/completed", params: { threadId, turnId, item: reply } }, endTurn(threadId, turnId, "completed"));
      }
      if (text.includes("Spawn a builder.")) {
        const child = "child-of-" + threadId;
        const childTurn = "turn-" + process.pid + "-" + (++turns);
        const collab = { type: "collabAgentToolCall", id: "collab-" + turnId, tool: "spawnAgent", receiverThreadIds: [child], prompt: "Build.", status: "inProgress" };
        const reply = { type: "agentMessage", id: "message-" + turnId, text: "The builder works.", phase: "final_answer" };
        held.set(childTurn, { threadId: child, late: false });
        return write(...opening, { method: "item/started", params: { threadId, turnId, item: collab } }, { method: "item/completed", params: { threadId, turnId, item: { ...collab, status: "completed" } } }, { method: "turn/started", params: { threadId: child, turn: { id: childTurn } } }, startCommand(child, childTurn, "helper-build", true), startCommand(threadId, turnId, "builder-server", true), { method: "item/completed", params: { threadId, turnId, item: reply } }, endTurn(threadId, turnId, "completed"));
      }
      const tag = text.includes("Render the video.") ? "render" : text.includes("Encode the clip.") ? "encode" : "mix";
      held.set(turnId, { threadId, late: text.includes("Mix the audio.") });
      return write(...opening, startCommand(threadId, turnId, tag + "-job", true), startCommand(threadId, turnId, tag + "-child", false));
    }
    case "turn/interrupt": {
      write({ id: message.id, result: {} });
      const turn = held.get(params.turnId);
      if (!turn) return;
      held.delete(params.turnId);
      if (!turn.late) return write(endTurn(params.threadId, params.turnId, "interrupted"));
      setTimeout(() => write(startCommand(params.threadId, params.turnId, "late-job", true)), 300);
      setTimeout(() => {
        const child = "late-child-of-" + params.threadId;
        const childTurn = "turn-" + process.pid + "-" + (++turns);
        held.set(childTurn, { threadId: child, late: false });
        const collab = { type: "collabAgentToolCall", id: "collab-" + params.turnId, tool: "spawnAgent", receiverThreadIds: [child], status: "inProgress" };
        write(
          { method: "item/started", params: { ...params, item: collab } },
          endTurn(params.threadId, params.turnId, "interrupted"),
          { method: "turn/started", params: { threadId: child, turn: { id: childTurn } } },
          startCommand(child, childTurn, "late-helper", true),
        );
      }, 600);
      return;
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
    const text = buffer.slice(0, newline);
    buffer = buffer.slice(newline + 1);
    if (text) {
      const message = JSON.parse(text);
      log({ method: message.method ?? null, id: message.id ?? null, params: message.params ?? null });
      if (message.method && message.id !== undefined) answer(message);
      else if (!message.method && calls.has(message.id)) {
        const call = calls.get(message.id);
        calls.delete(message.id);
        log({ tool: call.tool, threadId: call.threadId, result: JSON.stringify(message.result ?? message.error ?? null) });
        const reply = { type: "agentMessage", id: "message-" + call.turnId, text: "Done.", phase: "final_answer" };
        write({ method: "item/completed", params: { threadId: call.threadId, turnId: call.turnId, item: reply } }, endTurn(call.threadId, call.turnId, "completed"));
      }
    }
    newline = buffer.indexOf("\\n");
  }
});
`;

interface CaseReport {
  name: string;
  terminated: string[];
  stillRunning: string[];
  passed: boolean;
}

const report: { cases: CaseReport[]; passed: boolean; error?: string } = { cases: [], passed: false };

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

async function waitFor<T>(
  label: string,
  read: () => T | null | undefined | false | Promise<T | null | undefined | false>,
  timeoutMs = 20_000,
): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = await read();
    if (value) return value;
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${label}.`);
    await new Promise((done) => setTimeout(done, 25));
  }
}

interface ProtocolEntry {
  started: string | null;
  launched: string | null;
  answered: string | null;
  threadId: string | null;
  command: string | null;
  tool: string | null;
  result: string | null;
  running: string[];
}

function protocol(): ProtocolEntry[] {
  return completeLines(readFileSync(logPath, "utf8"))
    .filter(Boolean)
    .map((line): unknown => JSON.parse(line))
    .filter(isRecord)
    .map((entry) => ({
      started: getString(entry, "started"),
      launched: getString(entry, "launched"),
      answered: getString(entry, "answered"),
      threadId: getString(entry, "threadId"),
      command: getString(entry, "command"),
      tool: getString(entry, "tool"),
      result: getString(entry, "result"),
      running: Array.isArray(entry.running)
        ? entry.running.filter((command): command is string => typeof command === "string")
        : [],
    }));
}

function terminatedCommands(from: number): string[] {
  return protocol()
    .slice(from)
    .filter((entry) => entry.answered === "thread/backgroundTerminals/terminate")
    .flatMap((entry) => (entry.command ? [entry.command] : []))
    .sort();
}

function commandStarted(threadId: string, command: string): boolean {
  return protocol().some((entry) => entry.launched === command && entry.threadId === threadId);
}

function toolResult(from: number, tool: string): string | null {
  return (
    protocol()
      .slice(from)
      .find((entry) => entry.tool === tool)?.result ?? null
  );
}

function runningCommands(threadId: string): string[] {
  const table = protocol()
    .filter((entry) => entry.answered === "thread/backgroundTerminals/list")
    .at(-1)?.running;
  const prefix = `${threadId} `;
  return (table ?? []).filter((row) => row.startsWith(prefix)).map((row) => row.slice(prefix.length));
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
  busyMessageMode: () => "queue",
});

const activeTurn = async (agentId: string) => (await runCauseEffect(agents.readConversation(agentId))).activeTurnId;
const threadOf = (agentId: string) => store.activeProviderSession(agentId)?.externalSessionId;

async function serverTurnEnded(agentId: string, reply: string): Promise<boolean> {
  const conversation = await runCauseEffect(agents.readConversation(agentId));
  return conversation.activeTurnId === null && conversation.messages.some((message) => message.text === reply);
}

async function startAgent(name: string, firstMessage: string, welcome = false) {
  const agent = await runCauseEffect(
    agents.createAgent(
      {
        name,
        description: "Runs long commands.",
        avatarSeed: name.toLowerCase(),
        avatarHue: null,
        initialMessage: firstMessage,
      },
      undefined,
      undefined,
      undefined,
      welcome,
    ),
  );
  return agent.id;
}

async function startWork(agentId: string, text: string): Promise<string> {
  const before = await activeTurn(agentId);
  await runCauseEffect(agents.sendMessage({ agentId, text }));
  return waitFor(`${text} turn`, async () => {
    const turnId = await activeTurn(agentId);
    return turnId && turnId !== before ? turnId : null;
  });
}

async function checkCase(name: string, from: number, threadIds: string[], ended: string[], kept: string[]) {
  const result: CaseReport = { name, terminated: [], stillRunning: [], passed: false };
  report.cases.push(result);
  const matches = () => {
    result.terminated = terminatedCommands(from);
    result.stillRunning = threadIds.flatMap((threadId) => runningCommands(threadId)).sort();
    return (
      JSON.stringify(result.terminated) === JSON.stringify([...ended].sort()) &&
      JSON.stringify(result.stillRunning) === JSON.stringify([...kept].sort())
    );
  };
  await waitFor(`${name}: only the commands of the stopped turns end`, matches).catch((error: unknown) => {
    assert.deepEqual(result.terminated, [...ended].sort(), `${name}: wrong commands ended`);
    assert.deepEqual(result.stillRunning, [...kept].sort(), `${name}: wrong commands kept running`);
    throw error;
  });
  result.passed = true;
}

try {
  await runCauseEffect(agents.initialize());

  const editor = await startAgent("Editor", "Start the preview server.");
  await waitFor("editor: the server turn ends", () => serverTurnEnded(editor, "The preview server runs."));
  const editorTurn = await startWork(editor, "Render the video.");
  const editorThread = threadOf(editor);
  assert.ok(editorThread, "editor: no Codex thread");
  const stopFrom = protocol().length;
  await runCauseEffect(agents.interrupt(editor, editorTurn));
  await checkCase("stop", stopFrom, [editorThread], ["render-child", "render-job"], ["preview-server"]);

  const mixer = await startAgent("Mixer", "Start the preview server.");
  await waitFor("mixer: the server turn ends", () => serverTurnEnded(mixer, "The preview server runs."));
  await startWork(mixer, "Mix the audio.");
  await waitFor("editor: idle", async () => (await activeTurn(editor)) === null);
  await startWork(editor, "Render the video.");
  const mixerThread = threadOf(mixer);
  assert.ok(mixerThread, "mixer: no Codex thread");
  const allFrom = protocol().length;
  await runCauseEffect(agents.interruptAll());
  await checkCase(
    "stop all",
    allFrom,
    [editorThread, mixerThread, `late-child-of-${mixerThread}`],
    ["late-helper", "late-job", "mix-child", "mix-job", "render-child", "render-job"],
    ["preview-server", "preview-server"],
  );

  const lead = await startAgent("Lead", "Start a helper server.");
  await waitFor("lead: the helper turn ends", () => serverTurnEnded(lead, "The helper server runs."));
  const leadTurn = await startWork(lead, "Delegate the render.");
  const leadThread = threadOf(lead);
  assert.ok(leadThread, "lead: no Codex thread");
  const subagentFrom = protocol().length;
  await runCauseEffect(agents.interrupt(lead, leadTurn));
  await checkCase(
    "subagent",
    subagentFrom,
    [`child-of-${leadThread}`],
    ["helper-render"],
    ["helper-preview", "helper-server"],
  );

  const planner = await startAgent("Planner", "Delegate the render.", true);
  const welcomeTurn = await waitFor("planner: the welcome turn", () => activeTurn(planner));
  const plannerThread = threadOf(planner);
  assert.ok(plannerThread, "planner: no Codex thread");
  await waitFor("planner: the helper render runs", () => commandStarted(`child-of-${plannerThread}`, "helper-render"));
  const plannerTurn = await startWork(planner, "Render the video.");
  assert.notEqual(plannerTurn, welcomeTurn, "planner: the welcome turn was not skipped");
  const laterStopFrom = protocol().length;
  await runCauseEffect(agents.interrupt(planner, plannerTurn));
  await checkCase(
    "stop after an earlier subagent stop",
    laterStopFrom,
    [plannerThread, `child-of-${plannerThread}`],
    ["render-child", "render-job"],
    ["helper-preview", "helper-render"],
  );

  const builder = await startAgent("Builder", "Start the preview server.");
  await waitFor("builder: the server turn ends", () => serverTurnEnded(builder, "The preview server runs."));
  const builderThread = threadOf(builder);
  assert.ok(builderThread, "builder: no Codex thread");
  const spawnFrom = protocol().length;
  await runCauseEffect(agents.sendMessage({ agentId: builder, text: "Spawn a builder." }));
  const builderTurn = await waitFor(
    "builder: the spawn turn",
    () =>
      protocol()
        .slice(spawnFrom)
        .find((entry) => entry.started && entry.threadId === builderThread)?.started,
  );
  await waitFor("builder: only the subagent works", async () => {
    const conversation = await runCauseEffect(agents.readConversation(builder));
    return (
      conversation.messages.some((message) => message.id === `${builderTurn}:subagents`) &&
      conversation.messages.some((message) => message.text === "The builder works.")
    );
  });
  const onlySubagentFrom = protocol().length;
  await runCauseEffect(agents.interrupt(builder, builderTurn));
  await checkCase(
    "stop while only a subagent works",
    onlySubagentFrom,
    [builderThread, `child-of-${builderThread}`],
    ["helper-build"],
    ["builder-server", "preview-server"],
  );

  const encoder = await startAgent("Encoder", "Start the preview server.");
  await waitFor("encoder: the server turn ends", () => serverTurnEnded(encoder, "The preview server runs."));
  const encoderThread = threadOf(encoder);
  assert.ok(encoderThread, "encoder: no Codex thread");
  const director = await startAgent("Director", "Start the preview server.");
  await waitFor("director: the server turn ends", () => serverTurnEnded(director, "The preview server runs."));
  const outsider = await startAgent("Outsider", "Start the preview server.");
  await waitFor("outsider: the server turn ends", () => serverTurnEnded(outsider, "The preview server runs."));
  const askFrom = protocol().length;
  await runCauseEffect(agents.sendMessage({ agentId: director, text: `CALL:send_message:${encoder}` }));
  assert.ok(await waitFor("director: the send_message result", () => toolResult(askFrom, "send_message")));
  await waitFor("encoder: the encode job runs", () => commandStarted(encoderThread, "encode-child"));
  const encoderTurn = await waitFor("encoder: the encode turn", () => activeTurn(encoder));
  await waitFor("director: idle", async () => (await activeTurn(director)) === null);

  const refusedFrom = protocol().length;
  await runCauseEffect(agents.sendMessage({ agentId: outsider, text: `CALL:interrupt_agent:${encoder}` }));
  const refused = await waitFor("outsider: the interrupt_agent result", () =>
    toolResult(refusedFrom, "interrupt_agent"),
  );
  assert.ok(!refused.includes(encoderTurn), `outsider: the stop was not refused: ${refused}`);
  await waitFor("outsider: idle", async () => (await activeTurn(outsider)) === null);
  assert.equal(await activeTurn(encoder), encoderTurn, "outsider: the encode turn stopped");
  assert.deepEqual(terminatedCommands(refusedFrom), [], "outsider: a refused stop ended a command");

  const agentStopFrom = protocol().length;
  await runCauseEffect(agents.sendMessage({ agentId: director, text: `CALL:interrupt_agent:${encoder}` }));
  const stopped = await waitFor("director: the interrupt_agent result", () =>
    toolResult(agentStopFrom, "interrupt_agent"),
  );
  assert.ok(stopped.includes(encoderTurn), `director: the stop did not interrupt the encode turn: ${stopped}`);
  await checkCase("agent stop", agentStopFrom, [encoderThread], ["encode-child", "encode-job"], ["preview-server"]);
  report.passed = true;
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
  process.exitCode = 1;
} finally {
  await runCauseEffect(agents.stop()).catch(() => {});
  database.close();
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
}
