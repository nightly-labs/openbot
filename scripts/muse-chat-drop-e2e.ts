import assert from "node:assert/strict";
import { chmod, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { EXPECTED_SCHEMA_FINGERPRINT } from "@muse-code/sdk";
import { sourceText } from "@openbot/i18n/source";
import type { AgentClient } from "../src/backend/agent-client";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { MuseAgentClient } from "../src/backend/muse-client";
import { getRecord, getString } from "../src/backend/protocol";
import { runTurn, startThread, stopClients } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/muse-chat-drop-e2e");

const fixture = `#!${process.execPath}
const fs = require("node:fs");
const path = require("node:path");
const readline = require("node:readline");
const send = (entry) => process.stdout.write(JSON.stringify({ jsonrpc: "2.0", ...entry }) + "\\n");
const items = new Map();
const decided = new Set();
const lateApprovalTurns = new Map();
const lateApproval = (sessionId, approvalId) => ({
  sessionId, approvalId,
  currentRequirementId: { approvalId, sourceIndex: 0 },
  availableChoices: [{ choiceId: "allow-once", decision: "approved", scope: "once", label: "Allow" },
    { choiceId: "deny", decision: "denied", scope: "once", label: "Deny" }],
  subject: { kind: "mcpTool" },
});
readline.createInterface({ input: process.stdin }).on("line", (line) => {
  const message = JSON.parse(line);
  const p = message.params || {};
  const result = (value) => send({ id: message.id, result: value });
  if (message.method === "initialize") {
    return result({ experimentalApi: false, grantedCapabilities: ["sessionMcp"],
      museHome: process.env.HOME, platformFamily: "unix", platformOs: process.platform,
      schema: { version: 1, fingerprint: process.env.FIXTURE_FINGERPRINT },
      serverInfo: { name: "chat-drop-fixture", version: "1" },
      sessionDurability: "durable", userAgent: "local-e2e" });
  }
  if (message.method === "initialized") return;
  if (message.method === "session/start" || message.method === "session/resume") {
    const file = path.join(process.env.HOME, p.sessionId + ".json");
    if (message.method === "session/start") fs.writeFileSync(file, "{}");
    else if (!fs.existsSync(file)) {
      return send({ id: message.id, error: { code: -32602, message: "saved session required" } });
    }
    return result({ session: { sessionId: p.sessionId } });
  }
  if (message.method === "session/read") {
    return result({ session: { sessionId: p.sessionId },
      history: { mode: "inline", items: items.get(p.sessionId) || [], snapshot: null },
      pendingRequests: [], viewCursor: "1" });
  }
  if (message.method === "session/compact") {
    result({ commandId: p.commandId, status: "accepted" });
    return send({ method: "item/completed",
      params: { sessionId: p.sessionId, item: { itemId: "compaction", kind: "compaction", status: 5 } } });
  }
  if (message.method === "approval/decide") {
    fs.appendFileSync(path.join(process.env.HOME, "decisions.jsonl"), JSON.stringify(p.approvalId) + "\\n");
    if (decided.has(p.approvalId)) {
      return send({ id: message.id, error: { code: -32054, message: "approval already resolved",
        data: { kind: "approvalAlreadyResolved" } } });
    }
    decided.add(p.approvalId);
    result({ approvalId: p.approvalId, commandId: p.commandId, status: "accepted", terminal: true });
    const { sessionId } = p;
    const turnId = lateApprovalTurns.get(sessionId);
    send({ method: "approval/resolved", params: { sessionId, approvalId: p.approvalId, decision: "approved",
      itemId: "tool", policyResult: "allow", resolvedBy: "user", stageEvidence: [] } });
    send({ method: "approval/updated", params: { ...lateApproval(sessionId, p.approvalId),
      change: { kind: "reviewCompleted" } } });
    return setTimeout(() => {
      const reply = { itemId: turnId + "-reply", turnId, kind: "agentMessage", revision: 1, status: "completed", text: "OK" };
      items.set(sessionId, [reply]);
      send({ method: "item/completed", params: { sessionId, item: reply } });
      send({ method: "turn/completed", params: { sessionId, turnId, terminal: "completed" } });
    }, 300);
  }
  if (message.method !== "turn/start") {
    return send({ id: message.id, error: { code: -32601, message: "unexpected " + message.method } });
  }
  const said = p.input.map((block) => block.text).join(" ");
  const turnId = p.commandId;
  const sessionId = p.sessionId;
  result({ commandId: turnId, status: "accepted", turnId });
  if (said.includes("late-approval")) {
    lateApprovalTurns.set(sessionId, turnId);
    return send({ method: "approval/requested", params: lateApproval(sessionId, "approval-" + turnId) });
  }
  if (said.includes("crash-now")) {
    const half = { itemId: turnId + "-half", turnId, kind: "agentMessage", revision: 1, status: "completed", text: "half" };
    items.set(sessionId, [half]);
    process.stderr.write("fixture: the chat process crashed\\n");
    const line = JSON.stringify({ jsonrpc: "2.0", method: "item/completed", params: { sessionId, item: half } });
    return process.stdout.write(line + "\\n", () => process.exit(3));
  }
  if (said.includes("bad-approval")) {
    return send({ method: "approval/requested", params: { sessionId, approvalId: 7 } });
  }
  if (said.includes("bad-terminal")) {
    items.set(sessionId, []);
    return send({ method: "turn/completed", params: { sessionId, turnId, terminal: 5 } });
  }
  if (said.includes("null-usage")) {
    send({ method: "session/tokenUsage", params: { sessionId, turnId,
      cumulative: { promptTokens: 10, totalTokens: 12, outputTokens: 2, cacheReadTokens: null } } });
  }
  const reply = { itemId: turnId + "-reply", turnId, kind: "agentMessage", revision: 1, status: "completed", text: "OK" };
  items.set(sessionId, [reply]);
  send({ method: "item/completed", params: { sessionId, item: reply } });
  send({ method: "turn/completed", params: { sessionId, turnId, terminal: "completed" } });
});
`;

interface Step {
  chat: string;
  text: string;
  status: string | null;
  reply: string;
}

interface Report {
  passed: boolean;
  steps: Step[];
  errors: { chat: string; message: string }[];
  archived: string[];
  clientExits: number;
  approvalRequests: number;
  approvalDecisions: string[];
  runningAfterDrop: boolean | null;
}

const root = await mkdtemp(join(tmpdir(), "openbot-muse-chat-drop-e2e-"));
const report: Report = {
  passed: false,
  steps: [],
  errors: [],
  archived: [],
  clientExits: 0,
  approvalRequests: 0,
  approvalDecisions: [],
  runningAfterDrop: null,
};
const clients: AgentClient[] = [];

try {
  const executable = join(root, "fixture.cjs");
  const workspace = join(root, "workspace");
  const home = join(root, "home");
  await mkdir(workspace);
  await mkdir(home);
  await writeFile(executable, fixture);
  await chmod(executable, 0o700);
  const client = new MuseAgentClient(
    { executable, version: "fixture" },
    {
      apiKey: () => null,
      requestTimeoutMs: 8_000,
      env: { HOME: home, TMPDIR: root, FIXTURE_FINGERPRINT: EXPECTED_SCHEMA_FINGERPRINT },
    },
  );
  clients.push(client);
  client.start();
  client.on("exit", () => {
    report.clientExits += 1;
  });
  client.on("request", (request) => {
    if (request.method !== "item/commandExecution/requestApproval") return;
    report.approvalRequests += 1;
    client.respond(request.id, { decision: "accept" });
  });
  const names = new Map<string, string>();
  client.on("notification", (notification) => {
    const chat = names.get(getString(notification.params, "threadId") ?? "") ?? "unknown";
    if (notification.method === "error")
      report.errors.push({ chat, message: getString(getRecord(notification.params, "error"), "message") ?? "" });
    if (notification.method === "thread/archived") report.archived.push(chat);
  });
  const params = { cwd: workspace, runtimeWorkspaceRoots: [workspace], developerInstructions: "Be brief." };
  const first = await startThread(client, params);
  const second = await startThread(client, params);
  names.set(first, "first");
  names.set(second, "second");
  const turn = async (thread: string, text: string) => {
    const result = await runTurn(client, thread, { text, timeoutMs: 15_000 });
    report.steps.push({ chat: names.get(thread) ?? "unknown", text, status: result.status, reply: result.reply });
    return result;
  };

  assert.equal((await turn(first, "one")).status, "completed", "The first chat answers.");
  const dropped = await turn(second, "crash-now");
  report.runningAfterDrop = client.running;
  assert.equal(dropped.status, "failed", "The dropped chat's turn fails.");
  assert.ok(dropped.reply.includes("half"), "The partial reply stays in the chat.");
  assert.deepEqual(
    report.errors.filter((entry) => entry.chat === "second").map((entry) => entry.message),
    [sourceText("error.provider.museChatStopped")],
    "The dropped chat says, in plain words, that Muse stopped and to send the message again.",
  );
  assert.deepEqual(report.archived, ["second"], "Only the dropped chat is unloaded.");
  assert.equal(report.runningAfterDrop, true, "The Muse client keeps running.");
  assert.equal((await turn(first, "two")).status, "completed", "The other chat keeps working.");

  await runCauseEffect(client.request("thread/resume", { threadId: second, ...params }, (value) => value));
  assert.equal((await turn(second, "three")).status, "completed", "The next message resumes the dropped chat.");

  assert.equal((await turn(first, "null-usage")).status, "completed", "An unreadable event does not stop the chat.");
  assert.equal((await turn(first, "bad-terminal")).status, "failed", "An unreadable turn end fails only that turn.");
  assert.equal((await turn(first, "four")).status, "completed", "The chat answers after an unreadable turn end.");

  const compacted = new Promise<string | null>((settle, fail) => {
    const timer = setTimeout(() => fail(new Error("The compaction did not end.")), 15_000);
    const ended = (notification: { method: string; params?: unknown }) => {
      if (notification.method !== "turn/completed" || getString(notification.params, "threadId") !== first) return;
      clearTimeout(timer);
      client.off("notification", ended);
      settle(getString(getRecord(notification.params, "turn"), "status"));
    };
    client.on("notification", ended);
  });
  await runCauseEffect(client.request("thread/compact/start", { threadId: first }, (value) => value));
  assert.equal(await compacted, "failed", "An unreadable compaction item ends the compaction.");
  assert.equal((await turn(first, "after-compaction")).status, "completed", "The chat answers after it.");

  const waiting = await turn(second, "bad-approval");
  assert.equal(waiting.status, "failed", "An approval that OpenBot cannot read ends that chat's turn.");
  assert.deepEqual(report.archived, ["second", "second"], "Only that chat is unloaded again.");
  assert.equal((await turn(first, "five")).status, "completed", "The other chat keeps working.");
  await runCauseEffect(client.request("thread/resume", { threadId: second, ...params }, (value) => value));
  assert.equal((await turn(second, "six")).status, "completed", "The chat resumes after the unreadable approval.");

  const archivedBefore = report.archived.length;
  assert.equal(
    (await turn(first, "late-approval")).status,
    "completed",
    "A review update that comes after the approval decision does not stop the chat.",
  );
  report.approvalDecisions = (await readFile(join(home, "decisions.jsonl"), "utf8")).trim().split("\n");
  assert.equal(report.approvalRequests, 1, "OpenBot asks once for one approval.");
  assert.equal(report.approvalDecisions.length, 1, "OpenBot decides the approval once.");
  assert.equal(report.archived.length, archivedBefore, "The chat stays loaded.");
  assert.equal(report.clientExits, 0, "The Muse client never exits.");
  report.passed = true;
} finally {
  await stopClients(clients);
  await rm(root, { recursive: true, force: true });
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
}
