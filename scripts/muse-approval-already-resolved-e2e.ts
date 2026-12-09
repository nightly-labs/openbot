import assert from "node:assert/strict";
import { chmod, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { EXPECTED_SCHEMA_FINGERPRINT } from "@muse-code/sdk";
import type { AgentClient } from "../src/backend/agent-client";
import { MuseAgentClient } from "../src/backend/muse-client";
import { runTurn, startThread, stopClients } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/muse-approval-already-resolved-e2e");

const fixture = `#!${process.execPath}
const fs = require("node:fs");
const path = require("node:path");
const readline = require("node:readline");
const send = (entry) => process.stdout.write(JSON.stringify({ jsonrpc: "2.0", ...entry }) + "\\n");
const items = new Map();
const turns = new Map();
const approval = (sessionId) => ({
  sessionId,
  approvalId: "approval-1",
  currentRequirementId: { approvalId: "approval-1", sourceIndex: 0 },
  availableChoices: [
    { choiceId: "allow-once", decision: "approved", scope: "once" },
    { choiceId: "deny", decision: "denied", scope: "once" },
  ],
  subject: { kind: "command", command: "echo hi" },
});
let decisions = 0;
readline.createInterface({ input: process.stdin }).on("line", (line) => {
  const message = JSON.parse(line);
  const p = message.params || {};
  const result = (value) => send({ id: message.id, result: value });
  if (message.method === "initialize") {
    return result({ experimentalApi: false, grantedCapabilities: ["sessionMcp"],
      museHome: process.env.HOME, platformFamily: "unix", platformOs: process.platform,
      schema: { version: 1, fingerprint: process.env.FIXTURE_FINGERPRINT },
      serverInfo: { name: "approval-already-resolved-fixture", version: "1" },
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
  if (message.method === "approval/decide") {
    decisions += 1;
    if (decisions === 1) {
      result({ approvalId: p.approvalId, commandId: p.commandId, status: "accepted", terminal: true });
      send({ method: "approval/resolved", params: { sessionId: p.sessionId, approvalId: p.approvalId } });
      send({ method: "approval/updated", params: approval(p.sessionId) });
      return;
    }
    send({ id: message.id, error: { code: -32051,
      message: "approval " + p.approvalId + " is already resolved",
      data: { kind: "approvalAlreadyResolved", approvalId: p.approvalId,
        resolution: { decision: "approved", resolvedBy: "user" }, retryable: false } } });
    const turnId = turns.get(p.sessionId);
    const reply = { itemId: turnId + "-reply", turnId,
      kind: "agentMessage", revision: 1, status: "completed", text: "OK" };
    items.set(p.sessionId, [reply]);
    send({ method: "item/completed", params: { sessionId: p.sessionId, item: reply } });
    send({ method: "turn/completed", params: { sessionId: p.sessionId, turnId, terminal: "completed" } });
    return;
  }
  if (message.method !== "turn/start") {
    return send({ id: message.id, error: { code: -32601, message: "unexpected " + message.method } });
  }
  const turnId = p.commandId;
  const sessionId = p.sessionId;
  turns.set(sessionId, turnId);
  result({ commandId: turnId, status: "accepted", turnId });
  send({ method: "approval/requested", params: approval(sessionId) });
});
`;

interface Report {
  passed: boolean;
  status: string | null;
  reply: string;
  error: string | null;
  clientExits: number;
}

const root = await mkdtemp(join(tmpdir(), "openbot-muse-approval-already-resolved-e2e-"));
const report: Report = { passed: false, status: null, reply: "", error: null, clientExits: 0 };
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
  client.on("request", (request) => client.respond(request.id, { decision: "approved" }));

  const threads = await startThread(client, {
    cwd: workspace,
    runtimeWorkspaceRoots: [workspace],
    developerInstructions: "Be brief.",
  });
  const result = await runTurn(client, threads, { text: "run the command", timeoutMs: 15_000 });
  report.status = result.status;
  report.reply = result.reply;
  report.error = result.error;
  assert.equal(result.status, "completed", "The turn completes after the duplicate approval.");
  assert.ok(result.reply.includes("OK"), "The reply stays in the chat.");
  assert.equal(report.clientExits, 0, "The Muse client never exits.");
  report.passed = true;
} finally {
  await stopClients(clients);
  await rm(root, { recursive: true, force: true });
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
}
