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

const OUT = resolve(import.meta.dirname, "../.openbot-build/codex-refused-image-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-refused-image-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const logPath = join(root, "protocol.jsonl");
const controlPath = join(root, "control.json");
const fakeCodex = join(root, "codex");
const picturePath = join(root, "screenshot.png");
const REFUSED_IMAGE_TEXT = "Invalid image in your last message. Please remove it and try again.";
const OTHER_ERROR_TEXT = "The request has too many tokens for this model.";

process.env.HOME = home;
process.env.CODEX_HOME = join(home, ".codex");
process.env.OPENBOT_CODEX_PATH = fakeCodex;
process.env.OPENBOT_FAKE_CODEX_LOG = logPath;
process.env.OPENBOT_FAKE_CODEX_CONTROL = controlPath;
mkdirSync(home, { recursive: true });

const { AgentService } = await import("../src/backend/agent-service");
const { AgentStore } = await import("../src/backend/agent-store");
const { providerLabel } = await import("../src/backend/agent/thread-items");
const { runCauseEffect } = await import("../src/backend/effect-boundary");
const { MailboxStore } = await import("../src/backend/mailbox-store");
const { OpenBotDatabase } = await import("../src/backend/openbot-database");

const FAKE_CODEX = `#!/usr/bin/env node
const fs = require("node:fs");
if (process.argv.includes("--version")) {
  process.stdout.write("codex-cli 0.175.0\\n");
  process.exit(0);
}
const log = (entry) => fs.appendFileSync(process.env.OPENBOT_FAKE_CODEX_LOG, JSON.stringify(entry) + "\\n");
const control = () => JSON.parse(fs.readFileSync(process.env.OPENBOT_FAKE_CODEX_CONTROL, "utf8"));
const config = { config: { mcp_servers: {} }, layers: [{ name: { type: "user", file: "/fake/.codex/config.toml", profile: null }, version: "1", config: { mcp_servers: {} } }] };
const refusedImage = ${JSON.stringify(REFUSED_IMAGE_TEXT)};
const otherError = ${JSON.stringify(OTHER_ERROR_TEXT)};
let buffer = "";
let threads = 0;
let turns = 0;
process.stdout.on("error", (error) => {
  if (error.code === "EPIPE") process.exit(0);
  throw error;
});
const write = (message) => process.stdout.write(JSON.stringify(message) + "\\n");
const fail = (threadId, turnId, error) => {
  write({ method: "error", params: { threadId, turnId, error, willRetry: false } });
  write({ method: "turn/completed", params: { threadId, turn: { id: turnId, status: "failed", error } } });
};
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
    case "thread/start": return write({ id: message.id, result: { thread: { id: "thread-" + (++threads), turns: [] } } });
    case "thread/resume": return write({ id: message.id, result: { thread: { id: params.threadId, turns: [] } } });
    case "thread/unsubscribe": return write({ id: message.id, result: { status: "Unsubscribed" } });
    case "thread/turns/list":
    case "thread/items/list": return write({ id: message.id, result: { data: [], nextCursor: null } });
    case "thread/read": return write({ id: message.id, result: { thread: { id: params.threadId, turns: [] } } });
    case "thread/compact/start": {
      const turnId = "compact-turn-" + (++turns);
      write({ id: message.id, result: {} });
      write({ method: "turn/started", params: { threadId: params.threadId, turn: { id: turnId } } });
      setTimeout(() => write({ method: "turn/completed", params: { threadId: params.threadId, turn: { id: turnId, status: "completed" } } }), 50);
      return;
    }
    case "turn/start": {
      const turnId = "turn-" + (++turns);
      const { refusedThreads = [], refuseImages = false, other = false } = control();
      const withImage = (params.input || []).some((item) => item.type === "localImage");
      write({ id: message.id, result: { turn: { id: turnId, status: "inProgress", items: [] } } });
      write({ method: "turn/started", params: { threadId: params.threadId, turn: { id: turnId } } });
      setTimeout(() => {
        if (other) return fail(params.threadId, turnId, { message: otherError, codexErrorInfo: "badRequest", additionalDetails: null });
        if (refusedThreads.includes(params.threadId) || (refuseImages && withImage))
          return fail(params.threadId, turnId, { message: refusedImage, codexErrorInfo: "badRequest", additionalDetails: null });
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

interface TurnStart {
  threadId: string | null;
  carriesHandoff: boolean;
  carriesImage: boolean;
}

interface Step {
  text: string;
  status: string;
  error: string | null;
  turnStarts: TurnStart[];
  shownErrors: string[];
}

interface CaseReport {
  name: string;
  firstSession: string;
  steps: Step[];
  passed: boolean;
}

const events: { code: string; agentId?: string; message: string }[] = [];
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

function turnStart(value: unknown): TurnStart | null {
  if (!isRecord(value) || value.method !== "turn/start") return null;
  const params = isRecord(value.params) ? value.params : {};
  const input = JSON.stringify(params.input ?? "");
  return {
    threadId: getString(params, "threadId"),
    carriesHandoff: input.includes(HANDOFF_START),
    carriesImage: input.includes('"localImage"'),
  };
}

function turnStarts(): TurnStart[] {
  try {
    return completeLines(readFileSync(logPath, "utf8"))
      .filter(Boolean)
      .flatMap((line) => turnStart(JSON.parse(line)) ?? []);
  } catch {
    return [];
  }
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
await writeFile(picturePath, Buffer.from("89504e470d0a1a0a0000000d49484452", "hex"));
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

async function send(agentId: string, text: string, sourcePaths: string[] = []): Promise<Step> {
  const before = turnStarts().length;
  const eventsBefore = events.length;
  const attachments = await runCauseEffect(mailbox.prepareAttachments(sourcePaths));
  const receipt = await runCauseEffect(
    agents.sendMessage({ agentId, text, attachmentDraftIds: attachments.map((attachment) => attachment.id) }),
  );
  const deliveryId = receipt.deliveries[0]?.id;
  assert.ok(deliveryId, `${text}: no delivery`);
  const status = await waitFor(`${text}: the message to end`, () => {
    const current = mailbox.getDelivery(deliveryId)?.delivery.status;
    return current === "completed" || current === "failed" || current === "interrupted" ? current : null;
  });
  return {
    text,
    status,
    error: mailbox.getDelivery(deliveryId)?.delivery.error ?? null,
    turnStarts: turnStarts().slice(before),
    shownErrors: events
      .slice(eventsBefore)
      .filter((event) => event.agentId === agentId)
      .map((event) => event.message),
  };
}

const unreadableText = sourceText("error.provider.imageUnreadable", { provider: providerLabel("codex") });

try {
  await runCauseEffect(agents.initialize());

  const cases = ["an old picture blocks the chat", "the sent picture is refused", "another error"] as const;
  for (const [index, name] of cases.entries()) {
    await writeFile(controlPath, JSON.stringify({}));
    const agent = await runCauseEffect(
      agents.createAgent({
        name: `Refused image ${index + 1}`,
        description: "Checks a Codex chat with a picture that the model refuses.",
        avatarSeed: `refused-image-${index}`,
        avatarHue: null,
        initialMessage: "First message.",
      }),
    );
    const firstSession = await waitFor("the first turn to end", () => {
      const session = store.activeProviderSession(agent.id)?.externalSessionId;
      const started = turnStarts().some((start) => start.threadId === session);
      const busy = agents
        .listQueue(agent.id)
        .deliveries.some((delivery) => ["queued", "starting", "running"].includes(delivery.status));
      return session && started && !busy ? session : null;
    });
    const result: CaseReport = { name, firstSession, steps: [], passed: false };
    report.cases.push(result);

    if (name === "an old picture blocks the chat") {
      await writeFile(controlPath, JSON.stringify({ refusedThreads: [firstSession] }));
      const step = await send(agent.id, "Only text now.");
      result.steps.push(step);
      assert.equal(step.status, "completed", `${name}: ${step.error ?? step.status}`);
      assert.equal(step.turnStarts.length, 2, `${name}: the message did not run exactly twice`);
      assert.equal(step.turnStarts[0]?.threadId, firstSession, `${name}: the first try used another session`);
      assert.notEqual(step.turnStarts[1]?.threadId, firstSession, `${name}: the retry kept the refusing session`);
      assert.ok(step.turnStarts[1]?.carriesHandoff, `${name}: the new session had no chat history`);
      assert.ok(!JSON.stringify(step).includes(REFUSED_IMAGE_TEXT), `${name}: the Codex text reached the user`);
    } else if (name === "the sent picture is refused") {
      await writeFile(controlPath, JSON.stringify({ refuseImages: true }));
      const refused = await send(agent.id, "Look at this picture.", [picturePath]);
      result.steps.push(refused);
      assert.equal(refused.status, "failed", `${name}: the message with the picture did not fail`);
      assert.equal(refused.turnStarts.length, 1, `${name}: OpenBot sent the refused picture again`);
      assert.ok(refused.turnStarts[0]?.carriesImage, `${name}: the first try had no picture`);
      assert.equal(refused.error, unreadableText, `${name}: the failure text`);
      assert.ok(!JSON.stringify(refused).includes(REFUSED_IMAGE_TEXT), `${name}: the Codex text reached the user`);
      const next = await send(agent.id, "Only text now.");
      result.steps.push(next);
      assert.equal(next.status, "completed", `${name}: the next message failed: ${next.error ?? next.status}`);
      assert.equal(next.turnStarts.length, 1, `${name}: the next message did not run once`);
      assert.notEqual(next.turnStarts[0]?.threadId, firstSession, `${name}: the next message used the old session`);
      assert.ok(next.turnStarts[0]?.carriesHandoff, `${name}: the new session had no chat history`);
      assert.ok(!next.turnStarts[0]?.carriesImage, `${name}: the new session got the refused picture`);
    } else {
      await writeFile(controlPath, JSON.stringify({ other: true }));
      const step = await send(agent.id, "Only text now.");
      result.steps.push(step);
      assert.equal(step.status, "failed", `${name}: the message did not fail`);
      assert.equal(step.turnStarts.length, 1, `${name}: OpenBot sent the message again`);
      assert.ok(!JSON.stringify(step).includes(unreadableText), `${name}: the unreadable-image text showed`);
    }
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
