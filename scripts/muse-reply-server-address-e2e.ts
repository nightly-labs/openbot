import assert from "node:assert/strict";
import { chmod, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { EXPECTED_SCHEMA_FINGERPRINT } from "@muse-code/sdk";
import type { McpServerConfig } from "@openbot/contracts/ipc";
import type { AgentClient } from "../src/backend/agent-client";
import { MuseAgentClient } from "../src/backend/muse-client";
import { getRecord, getString, isRecord } from "../src/backend/protocol";
import { runTurn, startThread, stopClients } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/muse-reply-server-address-e2e");
const ORIGIN = "https://n8n.example.org";
const ROOM = "red7blue42";
const SAID = `Form: ${ORIGIN}/webhook/a1 Room: ${ROOM}`;

const fixture = `#!${process.execPath}
const readline = require("node:readline");
const send = (entry) => process.stdout.write(JSON.stringify({ jsonrpc: "2.0", ...entry }) + "\\n");
const said = ${JSON.stringify(SAID)};
const chunks = [said.slice(0, 12), said.slice(12, 21), said.slice(21)];
readline.createInterface({ input: process.stdin }).on("line", (line) => {
  const message = JSON.parse(line);
  const p = message.params || {};
  const result = (value) => send({ id: message.id, result: value });
  if (message.method === "initialize") {
    return result({ experimentalApi: false, grantedCapabilities: ["sessionMcp"],
      museHome: process.env.HOME, platformFamily: "unix", platformOs: process.platform,
      schema: { version: 1, fingerprint: process.env.FIXTURE_FINGERPRINT },
      serverInfo: { name: "server-address-fixture", version: "1" },
      sessionDurability: "durable", userAgent: "local-e2e" });
  }
  if (message.method === "initialized") return;
  if (message.method === "session/start" || message.method === "session/resume") {
    return result({ session: { sessionId: p.sessionId } });
  }
  if (message.method === "session/read") {
    return result({ session: { sessionId: p.sessionId },
      history: { mode: "inline", items: [], snapshot: null }, pendingRequests: [], viewCursor: "1" });
  }
  if (message.method !== "turn/start") {
    return send({ id: message.id, error: { code: -32601, message: "unexpected " + message.method } });
  }
  const turnId = p.commandId;
  const sessionId = p.sessionId;
  result({ commandId: turnId, status: "accepted", turnId });
  const item = (itemId, kind, status, fields) =>
    ({ itemId, turnId, kind, revision: status === "completed" ? 2 : 1, status, ...fields });
  const streamed = [
    [item(turnId + "-think", "reasoning", "inProgress", { summary: [""] }), "summary.0",
      item(turnId + "-think", "reasoning", "completed", { summary: [said] })],
    [item(turnId + "-run", "commandExecution", "inProgress", { commandText: "echo", visibleOutput: "" }), "visibleOutput",
      item(turnId + "-run", "commandExecution", "completed", { commandText: "echo", visibleOutput: said, exitCode: 0 })],
    [item(turnId + "-reply", "agentMessage", "inProgress", { text: "" }), "text",
      item(turnId + "-reply", "agentMessage", "completed", { text: said })],
  ];
  for (const [started, field, completed] of streamed) {
    send({ method: "item/started", params: { sessionId, item: started } });
    for (const delta of chunks) {
      send({ method: "item/delta", params: { sessionId, itemId: started.itemId, field, delta } });
    }
    send({ method: "item/completed", params: { sessionId, item: completed } });
  }
  send({ method: "turn/completed", params: { sessionId, turnId, terminal: "completed" } });
});
`;

function appServer(env: Record<string, string>): McpServerConfig {
  return {
    id: "fake-n8n",
    name: "fake_n8n",
    transport: "stdio",
    enabled: true,
    command: "/bin/false",
    args: [],
    env: Object.entries(env).map(([key, value]) => ({ key, value })),
    envPassthrough: [],
    workingDirectory: "",
    url: "",
    headers: [],
  };
}

interface Seen {
  replyDeltas: string;
  thinkingDeltas: string;
  outputDeltas: string;
  reply: string;
  thinking: string;
  output: string;
}

interface Report {
  passed: boolean;
  cases: { name: string; seen: Seen }[];
  failures: string[];
}

const report: Report = { passed: false, cases: [], failures: [] };
const root = await mkdtemp(join(tmpdir(), "openbot-muse-server-address-e2e-"));
const clients: AgentClient[] = [];

async function seenWith(name: string, env: Record<string, string>): Promise<Seen> {
  const executable = join(root, "fixture.cjs");
  const workspace = join(root, "workspace");
  const home = join(root, "home");
  await mkdir(workspace, { recursive: true });
  await mkdir(home, { recursive: true });
  await writeFile(executable, fixture);
  await chmod(executable, 0o700);
  const client = new MuseAgentClient(
    { executable, version: "fixture" },
    {
      apiKey: () => null,
      requestTimeoutMs: 8_000,
      env: { HOME: home, TMPDIR: root, FIXTURE_FINGERPRINT: EXPECTED_SCHEMA_FINGERPRINT },
      mcpServers: () => [appServer(env)],
    },
  );
  clients.push(client);
  client.start();
  const seen: Seen = { replyDeltas: "", thinkingDeltas: "", outputDeltas: "", reply: "", thinking: "", output: "" };
  client.on("notification", (notification) => {
    const delta = getString(notification.params, "delta") ?? "";
    if (notification.method === "item/agentMessage/delta") seen.replyDeltas += delta;
    if (notification.method === "item/reasoning/summaryTextDelta") seen.thinkingDeltas += delta;
    if (notification.method === "item/commandExecution/outputDelta") seen.outputDeltas += delta;
    if (notification.method !== "item/completed") return;
    const item = getRecord(notification.params, "item");
    const type = getString(item, "type");
    if (type === "agentMessage") seen.reply = getString(item, "text") ?? "";
    if (type === "commandExecution") seen.output = getString(item, "aggregatedOutput") ?? "";
    if (type === "reasoning" && isRecord(item) && Array.isArray(item.summary)) seen.thinking = item.summary.join("");
  });
  const thread = await startThread(client, { cwd: workspace, runtimeWorkspaceRoots: [workspace] });
  const result = await runTurn(client, thread, { text: "Show the form link.", timeoutMs: 15_000 });
  assert.equal(result.status, "completed", `${name}: the turn completes`);
  report.cases.push({ name, seen });
  return seen;
}

try {
  const shown = await seenWith("server address", { N8N_API_URL: `${ORIGIN}/`, ROOM });
  const linked = `Form: ${ORIGIN}/webhook/a1 Room: •••`;
  assert.equal(shown.reply, linked, "The reply keeps the link to the saved server address");
  assert.equal(shown.replyDeltas, linked, "The streamed reply keeps the link too");
  assert.equal(shown.thinking, linked, "The thinking text keeps the link");
  assert.equal(shown.thinkingDeltas, linked, "The streamed thinking text keeps the link");
  assert.equal(shown.output, "Form: •••webhook/a1 Room: •••", "Command output still hides the address");
  assert.equal(shown.outputDeltas, shown.output, "Streamed command output still hides the address");

  const secret = await seenWith("secret name", { N8N_API_KEY: ORIGIN, ROOM });
  assert.equal(secret.reply, "Form: •••/webhook/a1 Room: •••", "An address under a secret name stays hidden");
  assert.equal(secret.replyDeltas, secret.reply, "The streamed reply hides it too");

  const path = await seenWith("address with a path", { N8N_API_URL: `${ORIGIN}/webhook`, ROOM });
  assert.equal(path.reply, "Form: •••/a1 Room: •••", "An address with a path stays hidden");
  report.passed = true;
} catch (error) {
  report.failures.push(error instanceof Error ? error.message : String(error));
} finally {
  await stopClients(clients);
  await rm(root, { recursive: true, force: true });
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  process.exitCode = report.passed ? 0 : 1;
}
