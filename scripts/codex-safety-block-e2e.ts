import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { agentProviderName } from "@openbot/contracts/agent-providers";
import { AGENT_PROVIDERS } from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import { getString, isRecord } from "../src/backend/protocol";

const OUT = resolve(import.meta.dirname, "../.openbot-build/codex-safety-block-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-codex-safety-block-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const logPath = join(root, "protocol.jsonl");
const fakeCodex = join(root, "codex");
const POLICY = "Invalid prompt: your prompt was flagged as potentially violating our usage policy.";
const REPLAY = "Request blocked.";
const CYBER = "This request was flagged for possible cybersecurity risk.";
const CHATGPT = agentProviderName("codex");
const dropped = (reason: string) => sourceText("error.provider.codexSafetyBlocked", { provider: CHATGPT, reason });
const kept = (reason: string) => sourceText("error.provider.codexSafetyBlockedKept", { provider: CHATGPT, reason });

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
  process.stdout.write("codex-cli 0.167.2\\n");
  process.exit(0);
}
const log = (entry) => fs.appendFileSync(process.env.OPENBOT_FAKE_CODEX_LOG, JSON.stringify(entry) + "\\n");
const config = { config: { mcp_servers: {} }, layers: [{ name: { type: "user", file: "/fake/.codex/config.toml", profile: null }, version: "1", config: { mcp_servers: {} } }] };
const refusals = [
  { marker: "E2E-POLICY", message: ${JSON.stringify(POLICY)}, codexErrorInfo: "other" },
  { marker: "E2E-REPLAY", message: ${JSON.stringify(REPLAY)}, codexErrorInfo: "other" },
  { marker: "E2E-CYBER", message: ${JSON.stringify(CYBER)}, codexErrorInfo: "cyberPolicy" },
];
const history = new Map();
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
    case "model/list": return write({ id: message.id, result: { data: [{ model: "gpt-5.5", displayName: "GPT-5.5" }] } });
    case "plugin/list": return write({ id: message.id, result: { marketplaces: [] } });
    case "config/read": return write({ id: message.id, result: config });
    case "config/batchWrite": return write({ id: message.id, result: {} });
    case "thread/start":
    case "thread/resume": {
      const threadId = message.method === "thread/start" ? "thread-" + (++threads) : params.threadId;
      if (!history.has(threadId)) history.set(threadId, []);
      return write({ id: message.id, result: { thread: { id: threadId, turns: [] } } });
    }
    case "thread/revert": {
      const kept = history.get(params.threadId) || [];
      const index = kept.findIndex((turn) => turn.id === params.beforeTurnId);
      if (index >= 0) kept.splice(index);
      return write({ id: message.id, result: {} });
    }
    case "thread/unsubscribe": return write({ id: message.id, result: { status: "Unsubscribed" } });
    case "thread/turns/list":
    case "thread/items/list": return write({ id: message.id, result: { data: [], nextCursor: null } });
    case "thread/read": return write({ id: message.id, result: { thread: { id: params.threadId, turns: [] } } });
    case "turn/start": {
      const turnId = "turn-" + (++turns);
      const threadId = params.threadId;
      const thread = history.get(threadId) || [];
      thread.push({ id: turnId, input: JSON.stringify(params.input ?? null) });
      history.set(threadId, thread);
      write({ id: message.id, result: { turn: { id: turnId, status: "inProgress", items: [] } } });
      write({ method: "turn/started", params: { threadId, turn: { id: turnId } } });
      const refusal = refusals.find((entry) => thread.some((turn) => turn.input.includes(entry.marker)));
      if (refusal) {
        const error = { message: refusal.message, codexErrorInfo: refusal.codexErrorInfo, additionalDetails: null };
        write({ method: "error", params: { error, willRetry: false, threadId, turnId } });
        return write({ method: "turn/completed", params: { threadId, turn: { id: turnId, status: "failed", error } } });
      }
      const item = { type: "agentMessage", id: "message-" + turnId, text: "Done.", phase: "final_answer" };
      write({ method: "item/agentMessage/delta", params: { threadId, turnId, itemId: item.id, delta: "Done." } });
      write({ method: "item/completed", params: { threadId, turnId, item } });
      return write({ method: "turn/completed", params: { threadId, turn: { id: turnId, status: "completed" } } });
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
      log({ method: message.method ?? null, id: message.id ?? null, params: message.params ?? null });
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

function reverts(): number {
  return readFileSync(logPath, "utf8")
    .split("\n")
    .filter(Boolean)
    .map((line): unknown => JSON.parse(line))
    .filter((entry) => isRecord(entry) && getString(entry, "method") === "thread/revert").length;
}

async function waitFor<T>(label: string, read: () => T | null | undefined | false, timeoutMs = 20_000): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = read();
    if (value) return value;
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${label}.`);
    await new Promise((done) => setTimeout(done, 25));
  }
}

interface Step {
  text: string;
  status: string | null;
  errors: string[];
  reverts: number;
}

const report: { steps: Record<string, Step>; passed: boolean; failures: string[]; error?: string } = {
  steps: {},
  passed: false,
  failures: [],
};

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
const errors: { agentId: string | null; message: string }[] = [];
agents.on("event", (event) => {
  if (event.type === "error") errors.push({ agentId: event.agentId ?? null, message: event.message });
});
const idle = (agentId: string) =>
  !agents.listQueue(agentId).deliveries.some((delivery) => ["queued", "starting", "running"].includes(delivery.status));
const send = async (label: string, agentId: string, text: string): Promise<Step> => {
  const errorsBefore = errors.length;
  const revertsBefore = reverts();
  await runCauseEffect(agents.sendMessage({ agentId, text }));
  const delivery = await waitFor(`"${text}" to settle`, () => {
    const found = agents.listQueue(agentId).deliveries.find((item) => item.text === text);
    return found && ["completed", "failed", "interrupted", "cancelled"].includes(found.status) && idle(agentId)
      ? found
      : null;
  });
  const step: Step = {
    text,
    status: delivery.status,
    errors: errors
      .slice(errorsBefore)
      .filter((error) => error.agentId === agentId)
      .map((error) => error.message),
    reverts: reverts() - revertsBefore,
  };
  report.steps[label] = step;
  return step;
};
const expect = (label: string, step: Step, status: string, shown: string[] | null, revertCount: number) => {
  if (step.status !== status) report.failures.push(`${label}: the message ended as ${step.status}, not ${status}.`);
  if (shown !== null && JSON.stringify(step.errors) !== JSON.stringify(shown))
    report.failures.push(`${label}: the chat showed ${JSON.stringify(step.errors)}, not ${JSON.stringify(shown)}.`);
  if (step.reverts !== revertCount)
    report.failures.push(`${label}: OpenBot reverted ${step.reverts} turns, not ${revertCount}.`);
};

try {
  await runCauseEffect(agents.initialize());
  const createAgent = async (name: string) => {
    const agent = await runCauseEffect(
      agents.createAgent({
        name,
        description: "Checks a message that ChatGPT's safety check refuses.",
        avatarSeed: name.toLowerCase(),
        avatarHue: null,
        initialMessage: "E2E-first message.",
      }),
    );
    await waitFor(`the first turn of ${name}`, () => {
      const deliveries = agents.listQueue(agent.id).deliveries;
      return deliveries.length > 0 && idle(agent.id);
    });
    return agent;
  };

  const policy = await createAgent("Policy");
  expect(
    "usage policy refusal",
    await send("usage policy refusal", policy.id, "E2E-POLICY pdf"),
    "failed",
    [dropped(POLICY)],
    1,
  );
  expect(
    "after the usage policy refusal",
    await send("after the usage policy refusal", policy.id, "E2E-next"),
    "completed",
    [],
    0,
  );

  const cyber = await createAgent("Cyber");
  expect("cyber refusal", await send("cyber refusal", cyber.id, "E2E-CYBER scan"), "failed", [dropped(CYBER)], 1);
  expect("after the cyber refusal", await send("after the cyber refusal", cyber.id, "E2E-next"), "completed", [], 0);

  const replay = await createAgent("Replay");
  const blocked = await send("request blocked", replay.id, "E2E-REPLAY text");
  expect("request blocked", blocked, "failed", null, 0);
  if (blocked.errors.includes(dropped(REPLAY)) || blocked.errors.includes(kept(REPLAY)))
    report.failures.push("request blocked: the chat showed the safety-block text.");

  report.passed = report.failures.length === 0;
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
} finally {
  await runCauseEffect(agents.stop()).catch(() => {});
  database.close();
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  if (!report.passed) process.exitCode = 1;
}
