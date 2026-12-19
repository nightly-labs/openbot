import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { AGENT_PROVIDERS } from "@openbot/contracts/ipc";
import { teeLogLines } from "@openbot/logging";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";
import { getString, isRecord } from "../src/backend/protocol";
import { completeLines } from "./complete-lines";

const OUT = resolve(import.meta.dirname, "../.openbot-build/codex-warning-banner-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-warning-banner-"));
const userData = join(root, "user-data");
const home = join(root, "home");
const logPath = join(root, "protocol.jsonl");
const controlPath = join(root, "control.json");
const fakeCodex = join(root, "codex");
const TECHNICAL =
  "Failed to save the conversation transcript; Codex will continue to retry. Error: The process cannot access the file 'C:\\Users\\user\\.codex\\sessions\\2026\\11\\11\\rollout.jsonl' because it is being used by another process. (os error 32)";
const READABLE =
  "Model metadata for `gpt-5.5` not found. Defaulting to fallback metadata; this can degrade performance.";
const CYBER_WARNING =
  "Your account was flagged for potentially high-risk cyber activity and this request was routed to gpt-5.2 as a fallback. To regain access to gpt-5.5, apply for trusted access: https://chatgpt.com/cyber or learn more: https://developers.openai.com/codex/concepts/cyber-safety";
const REROUTED_MODEL = "gpt-5.2";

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
const { sourceText } = await import("@openbot/i18n/source");

const FAKE_CODEX = `#!/usr/bin/env node
const fs = require("node:fs");
if (process.argv.includes("--version")) {
  process.stdout.write("codex-cli 0.162.1\\n");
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
    case "model/list": return write({ id: message.id, result: { data: [{ model: "gpt-5.5", displayName: "GPT-5.5" }] } });
    case "plugin/list": return write({ id: message.id, result: { marketplaces: [] } });
    case "config/read": return write({ id: message.id, result: config });
    case "config/batchWrite": return write({ id: message.id, result: {} });
    case "thread/start":
    case "thread/resume": {
      const threadId = message.method === "thread/start" ? "thread-" + (++threads) : params.threadId;
      write({ id: message.id, result: { thread: { id: threadId, turns: [] } } });
      return;
    }
    case "thread/unsubscribe": return write({ id: message.id, result: { status: "Unsubscribed" } });
    case "thread/turns/list":
    case "thread/items/list": return write({ id: message.id, result: { data: [], nextCursor: null } });
    case "thread/read": return write({ id: message.id, result: { thread: { id: params.threadId, turns: [] } } });
    case "turn/start": {
      const { warning, reroute } = control();
      const turnId = "turn-" + (++turns);
      const threadId = params.threadId;
      write({ id: message.id, result: { turn: { id: turnId, status: "inProgress", items: [] } } });
      write({ method: "turn/started", params: { threadId, turn: { id: turnId } } });
      if (reroute) write({ method: "model/rerouted", params: { threadId, turnId, fromModel: params.model, toModel: reroute.toModel, reason: reroute.reason } });
      write({ method: "warning", params: { threadId, message: warning } });
      setTimeout(() => {
        const item = { type: "agentMessage", id: "message-" + turnId, text: "Done.", phase: "final_answer" };
        write({ method: "item/completed", params: { threadId, turnId, item } });
        write({ method: "turn/completed", params: { threadId, turn: { id: turnId, status: "completed" } } });
      }, 50);
      return;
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

interface CaseReport {
  name: string;
  warning: string;
  threadId: string;
  turnStarts: number;
  finalStatus: string;
  finalError: string | null;
  errorEvents: { code: string; message: string }[];
  noTextLogLines: number;
  passed: boolean;
}

interface RerouteReport {
  name: string;
  reasons: (string | null)[];
  selectedModel: string;
  turnStarts: number;
  finalStatuses: string[];
  errorEvents: { code: string; message: string; link: string | null }[];
  passed: boolean;
}

const report: { cases: CaseReport[]; reroutes: RerouteReport[]; passed: boolean; error?: string } = {
  cases: [],
  reroutes: [],
  passed: false,
};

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

function turnStarts(threadId: string): number {
  return completeLines(readFileSync(logPath, "utf8"))
    .filter(Boolean)
    .map((line): unknown => JSON.parse(line))
    .filter(
      (entry) =>
        isRecord(entry) &&
        getString(entry, "method") === "turn/start" &&
        isRecord(entry.params) &&
        getString(entry.params, "threadId") === threadId,
    ).length;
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
const errorEvents: { agentId: string | null; code: string; message: string; link: string | null }[] = [];
agents.on("event", (event) => {
  if (event.type === "error")
    errorEvents.push({
      agentId: event.agentId ?? null,
      code: event.code,
      message: event.message,
      link: event.link ?? null,
    });
});
const logLines: string[] = [];
const stopLog = teeLogLines(["turn-lifecycle"], (line) => logLines.push(line));

try {
  await runCauseEffect(agents.initialize());

  const cases = [
    { name: "Technical warning", warning: TECHNICAL, banner: false },
    { name: "Readable warning", warning: READABLE, banner: true },
  ] as const;

  for (const [index, entry] of cases.entries()) {
    await writeFile(controlPath, JSON.stringify(entry));
    const firstLogLine = logLines.length;
    const firstErrorEvent = errorEvents.length;
    const agent = await runCauseEffect(
      agents.createAgent({
        name: `Warning ${index + 1}`,
        description: "Checks the Codex warning banner.",
        avatarSeed: `warning-${index}`,
        avatarHue: null,
        initialMessage: "First message.",
      }),
    );
    const delivery = await waitFor("the first message to end", () =>
      agents.listQueue(agent.id).deliveries.find((item) => item.status === "completed" || item.status === "failed"),
    );
    const threadId = store.activeProviderSession(agent.id)?.externalSessionId ?? "missing";
    const result: CaseReport = {
      name: entry.name,
      warning: entry.warning,
      threadId,
      turnStarts: turnStarts(threadId),
      finalStatus: delivery.status,
      finalError: mailbox.getDelivery(delivery.id)?.delivery.error ?? null,
      errorEvents: errorEvents
        .slice(firstErrorEvent)
        .filter((event) => event.code === "agent_warning")
        .map(({ code, message }) => ({ code, message })),
      noTextLogLines: logLines
        .slice(firstLogLine)
        .filter(
          (line) => line.includes("A provider warning has no text to show.") && line.includes('"provider":"codex"'),
        ).length,
      passed: false,
    };
    report.cases.push(result);
    assert.equal(result.finalStatus, "completed", `${entry.name}: ${result.finalError ?? result.finalStatus}`);
    assert.equal(result.turnStarts, 1, `${entry.name}: OpenBot started the turn again`);
    if (entry.banner) {
      assert.ok(
        result.errorEvents.some((event) => event.code === "agent_warning" && event.message === READABLE),
        `${entry.name}: the readable warning did not reach the banner`,
      );
      assert.equal(result.noTextLogLines, 0, `${entry.name}: the readable warning was hidden`);
    } else {
      assert.deepEqual(result.errorEvents, [], `${entry.name}: the warning reached a banner or a toast`);
      assert.equal(result.noTextLogLines, 1, `${entry.name}: the warning was not logged one time`);
    }
    result.passed = true;
  }

  const cyber = {
    reason: "highRiskCyberActivity",
    key: "error.backend.providerModelReroutedCyber",
    link: "https://chatgpt.com/cyber",
  } as const;
  const other = { reason: "otherReason", key: "error.backend.providerModelRerouted", link: null } as const;
  const reroutes = [
    { name: "Cyber reroute", turns: [cyber, cyber], notices: [cyber] },
    { name: "Other reroute", turns: [other, other], notices: [other] },
    { name: "Reroute ends and comes back", turns: [cyber, null, cyber], notices: [cyber, cyber] },
  ] as const;

  const controlFor = (turn: typeof cyber | typeof other | null) =>
    JSON.stringify(
      turn
        ? { warning: CYBER_WARNING, reroute: { toModel: REROUTED_MODEL, reason: turn.reason } }
        : { warning: TECHNICAL },
    );

  for (const [index, entry] of reroutes.entries()) {
    const [firstTurn, ...nextTurns] = entry.turns;
    await writeFile(controlPath, controlFor(firstTurn));
    const firstErrorEvent = errorEvents.length;
    const agent = await runCauseEffect(
      agents.createAgent({
        name: `Reroute ${index + 1}`,
        description: "Checks the Codex reroute notice.",
        avatarSeed: `reroute-${index}`,
        avatarHue: null,
        initialMessage: "First message.",
      }),
    );
    const ended = (count: number) =>
      agents.listQueue(agent.id).deliveries.filter((item) => item.status === "completed" || item.status === "failed")
        .length >= count;
    await waitFor("the first message to end", () => ended(1));
    for (const [turn, next] of nextTurns.entries()) {
      await writeFile(controlPath, controlFor(next));
      await runCauseEffect(agents.sendMessage({ agentId: agent.id, text: `Message ${turn + 2}.` }));
      await waitFor(`message ${turn + 2} to end`, () => ended(turn + 2));
    }
    const threadId = store.activeProviderSession(agent.id)?.externalSessionId ?? "missing";
    const selectedModel = store.get(agent.id)?.model ?? "missing";
    const result: RerouteReport = {
      name: entry.name,
      reasons: entry.turns.map((turn) => turn?.reason ?? null),
      selectedModel,
      turnStarts: turnStarts(threadId),
      finalStatuses: agents.listQueue(agent.id).deliveries.map((item) => item.status),
      errorEvents: errorEvents
        .slice(firstErrorEvent)
        .filter((event) => event.agentId === agent.id)
        .map(({ code, message, link }) => ({ code, message, link })),
      passed: false,
    };
    report.reroutes.push(result);
    assert.equal(result.turnStarts, entry.turns.length, `${entry.name}: OpenBot started a wrong number of turns`);
    assert.deepEqual(
      result.finalStatuses,
      entry.turns.map(() => "completed"),
      `${entry.name}: a message did not complete`,
    );
    assert.deepEqual(
      result.errorEvents,
      entry.notices.map((notice) => ({
        code: "agent_warning",
        message: sourceText(notice.key, { fromModel: selectedModel, toModel: REROUTED_MODEL }),
        link: notice.link,
      })),
      `${entry.name}: the reroute notices are not the expected notices in place of the raw warning`,
    );
    assert.equal(store.get(agent.id)?.model, selectedModel, `${entry.name}: the selected model changed`);
    result.passed = true;
  }
  report.passed = true;
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
  process.exitCode = 1;
} finally {
  stopLog();
  await runCauseEffect(agents.stop()).catch(() => {});
  database.close();
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
}
