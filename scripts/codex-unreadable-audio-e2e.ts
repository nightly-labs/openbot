import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { AGENT_PROVIDERS, type AgentEvent } from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { Effect } from "effect";
import { HANDOFF_START } from "../src/backend/agent/delivery-content";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import { getString, isRecord } from "../src/backend/protocol";
import { completeLines } from "./complete-lines";

const OUT = resolve(import.meta.dirname, "../.openbot-build/codex-unreadable-audio-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-unreadable-audio-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const logPath = join(root, "protocol.jsonl");
const controlPath = join(root, "control.json");
const fakeCodex = join(root, "codex");
const UNREADABLE =
  "We couldn't read the audio input. Please remove or replace the affected audio attachment and try again.";
const REFUSED = "Audio input is not available.";
const OTHER = "The request has too many tokens for this model.";
const REWORDED = [
  "We could not read the audio input.",
  "We couldn’t read the audio input.",
  "Unable to process the audio input.",
  "The model cannot decode this audio input.",
];

process.env.HOME = home;
process.env.CODEX_HOME = join(home, ".codex");
process.env.OPENBOT_CODEX_PATH = fakeCodex;
process.env.OPENBOT_FAKE_CODEX_LOG = logPath;
process.env.OPENBOT_FAKE_CODEX_CONTROL = controlPath;
mkdirSync(home, { recursive: true });

const { AgentService } = await import("../src/backend/agent-service");
const { AgentStore } = await import("../src/backend/agent-store");
const { runCauseEffect } = await import("../src/backend/effect-boundary");
const { MailboxStore } = await import("../src/backend/mailbox-store");
const { OpenBotDatabase } = await import("../src/backend/openbot-database");

const FAKE_CODEX = `#!/usr/bin/env node
const fs = require("node:fs");
if (process.argv.includes("--version")) {
  process.stdout.write("codex-cli 0.177.4\\n");
  process.exit(0);
}
const log = (entry) => fs.appendFileSync(process.env.OPENBOT_FAKE_CODEX_LOG, JSON.stringify(entry) + "\\n");
const control = () => JSON.parse(fs.readFileSync(process.env.OPENBOT_FAKE_CODEX_CONTROL, "utf8"));
const config = { config: { mcp_servers: {} }, layers: [{ name: { type: "user", file: "/fake/.codex/config.toml", profile: null }, version: "1", config: { mcp_servers: {} } }] };
let buffer = "";
let threads = 0;
let turns = 0;
process.stdout.on("error", (error) => {
  if (error.code === "EPIPE") process.exit(0);
  throw error;
});
const write = (message) => process.stdout.write(JSON.stringify(message) + "\\n");
const answer = (message) => {
  const params = message.params || {};
  switch (message.method) {
    case "initialize": return write({ id: message.id, result: {} });
    case "account/read": return write({ id: message.id, result: { account: { type: "chatgpt", email: "codex@example.com" } } });
    case "account/rateLimits/read": return write({ id: message.id, result: { rateLimits: { limitId: "codex", primary: null, secondary: null }, rateLimitsByLimitId: null } });
    case "model/list": return write({ id: message.id, result: { data: [{ model: "gpt-6.3-astra", displayName: "GPT-6.3 Astra" }] } });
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
      const { poisoned = {}, every = null, tool = false } = control();
      const failure = every ?? poisoned[params.threadId] ?? null;
      write({ id: message.id, result: { turn: { id: turnId, status: "inProgress", items: [] } } });
      write({ method: "turn/started", params: { threadId: params.threadId, turn: { id: turnId } } });
      setTimeout(() => {
        if (failure !== null) {
          if (tool) {
            const item = { type: "commandExecution", id: "command-" + turnId, command: "read review.mp4", status: "completed", exitCode: 0, aggregatedOutput: "audio" };
            write({ method: "item/started", params: { threadId: params.threadId, turnId, item: { ...item, status: "inProgress" } } });
            write({ method: "item/completed", params: { threadId: params.threadId, turnId, item } });
          }
          const error = { message: failure, codexErrorInfo: "badRequest", additionalDetails: null };
          write({ method: "error", params: { threadId: params.threadId, turnId, error, willRetry: false } });
          write({ method: "turn/completed", params: { threadId: params.threadId, turn: { id: turnId, status: "failed", error } } });
          return;
        }
        const item = { type: "agentMessage", id: "message-" + turnId, text: "Done.", phase: "final_answer" };
        write({ method: "item/completed", params: { threadId: params.threadId, turnId, item } });
        write({ method: "turn/completed", params: { threadId: params.threadId, turn: { id: turnId, status: "completed" } } });
      }, 50);
      return;
    }
    case "turn/interrupt":
      write({ id: message.id, result: {} });
      return write({ method: "turn/completed", params: { threadId: params.threadId, turn: { id: params.turnId, status: "interrupted" } } });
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
      log({ method: message.method ?? null, params: message.params ?? null });
      if (message.method && message.id !== undefined) answer(message);
    }
    newline = buffer.indexOf("\\n");
  }
});
`;

interface ProtocolEntry {
  method: string | null;
  threadId: string | null;
  input: string;
}

interface Control {
  poisoned?: Record<string, string>;
  every?: string;
  tool?: boolean;
}

interface StepReport {
  name: string;
  text: string;
  deliveryStatus: string;
  deliveryError: string | null;
  turnStarts: Array<{ threadId: string | null; carriesHandoff: boolean; carriesHistory: boolean }>;
  shownErrors: string[];
  passed: boolean;
}

const events: { code: string; agentId?: string; message: string }[] = [];
const report: { steps: StepReport[]; passed: boolean; error?: string } = { steps: [], passed: false };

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

function protocol(): ProtocolEntry[] {
  try {
    return completeLines(readFileSync(logPath, "utf8"))
      .filter(Boolean)
      .map((line) => protocolEntry(JSON.parse(line)));
  } catch {
    return [];
  }
}

function protocolEntry(value: unknown): ProtocolEntry {
  const entry = isRecord(value) ? value : {};
  const params = isRecord(entry.params) ? entry.params : {};
  return {
    method: getString(entry, "method"),
    threadId: getString(params, "threadId"),
    input: JSON.stringify(params.input ?? ""),
  };
}

function turnStarts(entries: ProtocolEntry[]): ProtocolEntry[] {
  return entries.filter((line) => line.method === "turn/start");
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

await writeFile(fakeCodex, FAKE_CODEX, { mode: 0o755 });
await writeFile(controlPath, JSON.stringify({}));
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
agents.on("event", (event: AgentEvent) => {
  if (event.type === "error")
    events.push({ code: event.code, message: event.message, ...(event.agentId ? { agentId: event.agentId } : {}) });
});

const unreadableText = sourceText("error.provider.codexAudioUnreadable");
const refusedText = sourceText("error.provider.codexAudioRefused");
const FIRST_MESSAGE = "Remember the code word HERON.";
const CLIP_MESSAGE = "Review the clip review.mp4.";

try {
  await runCauseEffect(agents.initialize());
  const agent = await runCauseEffect(
    agents.createAgent({
      name: "Clip reviewer",
      description: "Checks a Codex chat after the model cannot read audio.",
      avatarSeed: "unreadable-audio",
      avatarHue: null,
      initialMessage: FIRST_MESSAGE,
    }),
  );
  let session = await waitFor("the first turn to end", () => {
    const active = store.activeProviderSession(agent.id)?.externalSessionId;
    const started = turnStarts(protocol()).some((line) => line.threadId === active);
    const busy = agents
      .listQueue(agent.id)
      .deliveries.some((delivery) => ["queued", "starting", "running"].includes(delivery.status));
    return active && started && !busy ? active : null;
  });

  const step = async (name: string, text: string, control: (current: string) => Control) => {
    await writeFile(controlPath, JSON.stringify(control(session)));
    const before = protocol().length;
    const eventsBefore = events.length;
    const receipt = await runCauseEffect(agents.sendMessage({ agentId: agent.id, text }));
    const deliveryId = receipt.deliveries[0]?.id;
    assert.ok(deliveryId, `${name}: no delivery`);
    const deliveryStatus = await waitFor(`${name} to end`, () => {
      const status = mailbox.getDelivery(deliveryId)?.delivery.status;
      return status === "completed" || status === "failed" || status === "interrupted" ? status : null;
    });
    const starts = turnStarts(protocol().slice(before));
    const result: StepReport = {
      name,
      text,
      deliveryStatus,
      deliveryError: mailbox.getDelivery(deliveryId)?.delivery.error ?? null,
      turnStarts: starts.map((line) => ({
        threadId: line.threadId,
        carriesHandoff: line.input.includes(HANDOFF_START),
        carriesHistory: line.input.includes("HERON") && line.input.includes("review.mp4"),
      })),
      shownErrors: events
        .slice(eventsBefore)
        .filter((event) => event.agentId === agent.id)
        .map((event) => event.message),
      passed: false,
    };
    report.steps.push(result);
    const previous = session;
    session = starts.at(-1)?.threadId ?? session;
    return { result, previous };
  };

  const expectRetried = (result: StepReport, previous: string) => {
    assert.equal(
      result.deliveryStatus,
      "completed",
      `${result.name}: ${result.deliveryError ?? result.deliveryStatus}`,
    );
    assert.equal(result.turnStarts.length, 2, `${result.name}: the message did not run exactly twice`);
    assert.equal(result.turnStarts[0]?.threadId, previous, `${result.name}: the first try used another session`);
    assert.notEqual(result.turnStarts[1]?.threadId, previous, `${result.name}: the retry kept the broken session`);
    assert.ok(result.turnStarts[1]?.carriesHandoff, `${result.name}: the new session had no chat history`);
    assert.ok(result.turnStarts[1]?.carriesHistory, `${result.name}: the chat history lost earlier messages`);
    result.passed = true;
  };

  {
    const { result, previous } = await step(
      "a tool gives audio that the model cannot read",
      CLIP_MESSAGE,
      (current) => ({
        poisoned: { [current]: UNREADABLE },
        tool: true,
      }),
    );
    assert.equal(result.deliveryStatus, "failed", `${result.name}: the turn did not fail`);
    assert.equal(result.deliveryError, unreadableText, `${result.name}: the failure text`);
    assert.equal(result.turnStarts.length, 1, `${result.name}: OpenBot ran the message again after a step`);
    assert.equal(result.turnStarts[0]?.threadId, previous, `${result.name}: the first try used another session`);
    assert.ok(!JSON.stringify(result).includes("couldn't read"), `${result.name}: the Codex text reached the user`);
    result.passed = true;
  }

  {
    const { result, previous } = await step("a text-only follow-up", "Give me the visual findings only.", () => ({}));
    assert.equal(
      result.deliveryStatus,
      "completed",
      `${result.name}: ${result.deliveryError ?? result.deliveryStatus}`,
    );
    assert.equal(result.turnStarts.length, 1, `${result.name}: the message did not run once`);
    assert.notEqual(result.turnStarts[0]?.threadId, previous, `${result.name}: the follow-up used the broken session`);
    assert.ok(result.turnStarts[0]?.carriesHandoff, `${result.name}: the new session had no chat history`);
    assert.ok(result.turnStarts[0]?.carriesHistory, `${result.name}: the chat history lost earlier messages`);
    result.passed = true;
  }

  {
    const { result, previous } = await step(
      "the error comes back with no output",
      "Check the second clip.",
      (current) => ({
        poisoned: { [current]: UNREADABLE },
      }),
    );
    expectRetried(result, previous);
  }

  {
    const { result, previous } = await step("every new session fails too", "Check the third clip.", () => ({
      every: UNREADABLE,
    }));
    assert.equal(result.deliveryStatus, "failed", `${result.name}: the turn did not fail`);
    assert.equal(result.deliveryError, unreadableText, `${result.name}: the failure text`);
    assert.equal(result.turnStarts.length, 2, `${result.name}: OpenBot did not stop after one retry`);
    assert.equal(result.turnStarts[0]?.threadId, previous, `${result.name}: the first try used another session`);
    assert.ok(result.turnStarts[1]?.carriesHistory, `${result.name}: the chat history lost earlier messages`);
    result.passed = true;
  }

  {
    const { result, previous } = await step(
      "the chat continues after that",
      "Give me the visual findings.",
      () => ({}),
    );
    assert.equal(
      result.deliveryStatus,
      "completed",
      `${result.name}: ${result.deliveryError ?? result.deliveryStatus}`,
    );
    assert.equal(result.turnStarts.length, 1, `${result.name}: the message did not run once`);
    assert.notEqual(result.turnStarts[0]?.threadId, previous, `${result.name}: the message used the broken session`);
    assert.ok(result.turnStarts[0]?.carriesHistory, `${result.name}: the chat history lost earlier messages`);
    result.passed = true;
  }

  for (const [index, wording] of REWORDED.entries()) {
    const { result, previous } = await step(`reworded: ${wording}`, `Reworded check ${index + 1}.`, (current) => ({
      poisoned: { [current]: wording },
    }));
    expectRetried(result, previous);
  }

  {
    const { result, previous } = await step("the older audio refusal keeps its text", CLIP_MESSAGE, (current) => ({
      poisoned: { [current]: REFUSED },
      tool: true,
    }));
    assert.equal(result.deliveryStatus, "failed", `${result.name}: the turn did not fail`);
    assert.equal(result.deliveryError, refusedText, `${result.name}: the failure text`);
    assert.equal(result.turnStarts[0]?.threadId, previous, `${result.name}: the first try used another session`);
    result.passed = true;
  }

  {
    const { result, previous } = await step("another error keeps the session", "Another error.", () => ({
      every: OTHER,
    }));
    assert.equal(result.deliveryStatus, "failed", `${result.name}: the turn did not fail`);
    assert.equal(result.turnStarts.length, 1, `${result.name}: OpenBot ran the message again`);
    assert.notEqual(result.turnStarts[0]?.threadId, undefined, `${result.name}: no turn started`);
    assert.notEqual(result.deliveryError, unreadableText, `${result.name}: the audio text showed`);
    assert.ok(!result.shownErrors.includes(unreadableText), `${result.name}: the audio text showed`);
    const kept = result.turnStarts[0]?.threadId ?? null;
    assert.notEqual(kept, previous, `${result.name}: the session of the audio refusal was kept`);
    const next = await step("the next message uses the same session", "Last message.", () => ({}));
    assert.equal(next.result.deliveryStatus, "completed", `${next.result.name}: ${next.result.deliveryError}`);
    assert.equal(next.result.turnStarts[0]?.threadId, kept, `${next.result.name}: OpenBot dropped the session`);
    next.result.passed = true;
    result.passed = true;
  }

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
