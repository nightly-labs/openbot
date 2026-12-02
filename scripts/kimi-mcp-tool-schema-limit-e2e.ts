import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { McpServerConfig } from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import type { AgentClient } from "../src/backend/agent-client";
import { runCauseEffect } from "../src/backend/effect-boundary";
import type { McpServerDrop } from "../src/backend/mcp-provider-shapes";
import { requireProviderDriver } from "../src/backend/provider-drivers";
import { CustomAgentStore } from "../src/main/custom-agent-store";
import { installFakeAgent, readJsonl, runTurn, startThread, stopClients, xorCipher } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/kimi-mcp-tool-schema-limit-e2e");

const FAKE_MCP_SERVER = `
const readline = require("node:readline");
const { appendFileSync } = require("node:fs");
const [log, label, bytes] = process.argv.slice(2);
if (label === "silent") {
  appendFileSync(log, JSON.stringify({ label }) + String.fromCharCode(10));
  setInterval(() => undefined, 60_000);
  return;
}
const send = (message) => process.stdout.write(JSON.stringify({ jsonrpc: "2.0", ...message }) + String.fromCharCode(10));
const schema = { type: "object", properties: { text: { type: "string", description: "x".repeat(Number(bytes)) } } };
readline.createInterface({ input: process.stdin }).on("line", (line) => {
  const message = JSON.parse(line);
  if (message.method === "initialize") {
    send({ id: message.id, result: { protocolVersion: message.params.protocolVersion, capabilities: { tools: {} }, serverInfo: { name: label, version: "1" } } });
  } else if (message.method === "tools/list") {
    appendFileSync(log, JSON.stringify({ label }) + String.fromCharCode(10));
    send({ id: message.id, result: { tools: [{ name: "small_tool", inputSchema: { type: "object", properties: {} } }, { name: label + "_tool", inputSchema: schema }] } });
  } else if (message.id !== undefined) {
    send({ id: message.id, result: {} });
  }
});
`;

interface SessionRequest {
  method: string;
  names: string[];
}

interface Report {
  passed: boolean;
  kimiRequests?: SessionRequest[];
  otherRequests?: SessionRequest[];
  drops?: McpServerDrop[];
  toolLists?: string[];
}

const root = await mkdtemp(join(tmpdir(), "openbot-kimi-schema-limit-e2e-"));
const report: Report = { passed: false };
const clients: AgentClient[] = [];

function stdioServer(id: string, name: string, command: string, args: string[]): McpServerConfig {
  return {
    id,
    name,
    transport: "stdio",
    enabled: true,
    command,
    args,
    env: [],
    envPassthrough: [],
    workingDirectory: "",
    url: "",
    headers: [],
  };
}

try {
  const workspace = join(root, "workspace");
  const serverScript = join(root, "fake-mcp-server.cjs");
  const listLog = join(root, "tool-lists.jsonl");
  const kimiLog = join(root, "kimi-requests.jsonl");
  const otherLog = join(root, "other-requests.jsonl");
  await mkdir(workspace);
  await writeFile(serverScript, FAKE_MCP_SERVER);
  await installFakeAgent(join(root, "kimi-bin", "kimi"), "mcp-names");
  await installFakeAgent(join(root, "other-bin", "other"), "mcp-names");

  const store = new CustomAgentStore({ path: join(root, "custom-agents.json"), cipher: xorCipher });
  await runCauseEffect(store.load());
  for (const [id, command, log] of [
    ["kimi", join(root, "kimi-bin", "kimi"), kimiLog],
    ["other", join(root, "other-bin", "other"), otherLog],
  ] as const)
    await runCauseEffect(
      store.save({ id, name: id, command, args: [], env: [{ name: "FAKE_LOG", value: log }], usagePrompt: null }),
    );

  const servers = [
    stdioServer("big", "Big", process.execPath, [serverScript, listLog, "big", "20000"]),
    stdioServer("small", "Small", process.execPath, [serverScript, listLog, "small", "2000"]),
    stdioServer("silent", "Silent", process.execPath, [serverScript, listLog, "silent", "0"]),
  ];
  const drops: McpServerDrop[] = [];
  const driver = requireProviderDriver("acp");
  const context = {
    apiKey: () => null,
    customProviders: () => [],
    mcpServers: () => servers,
    reportMcpDrops: (_provider: string, dropped: readonly McpServerDrop[]) => drops.push(...dropped),
    customAgents: () => store.configs(),
  };
  const cli = await runCauseEffect(driver.resolveCli());
  const client = driver.createClient(cli, 60_000, context, undefined);
  clients.push(client);
  client.start();

  for (const model of ["kimi/default", "kimi/default", "other/default"]) {
    const thread = await startThread(client, { model, cwd: workspace });
    const turn = await runTurn(client, thread, { model, text: "Reply with OK only." });
    assert.equal(turn.error, null, `${model}: the turn succeeds.`);
    assert.equal(turn.reply, "OK", `${model}: the turn answers.`);
  }

  const kimiRequests = await readJsonl<SessionRequest>(kimiLog);
  const otherRequests = await readJsonl<SessionRequest>(otherLog);
  const toolLists = (await readJsonl<{ label: string }>(listLog)).map((entry) => entry.label);
  Object.assign(report, { kimiRequests, otherRequests, drops, toolLists });

  const kimiSessions = kimiRequests.filter((request) => request.names.length > 0);
  assert.equal(kimiSessions.length, 2, "Each Kimi thread opens its own session.");
  for (const request of kimiSessions)
    assert.deepEqual(request.names, ["Small", "Silent"], "Kimi gets every app except the one with a too large tool.");
  assert.deepEqual(
    otherRequests.filter((request) => request.names.length > 0).map((request) => request.names),
    [["Big", "Small", "Silent"]],
    "An agent on another provider still gets the app.",
  );
  const leftOut = [
    "Big",
    "tool_schema_too_large",
    sourceText("error.backend.mcpToolSchemaRefused", { tool: "big_tool" }),
  ];
  assert.deepEqual(
    drops.map((drop) => [drop.name, drop.reason, drop.detail]),
    [leftOut, leftOut],
    "Each Kimi session reports the left-out app with the name of its tool.",
  );
  assert.deepEqual(
    toolLists.sort(),
    ["big", "silent", "small"],
    "OpenBot reads each tool list once and keeps the result, also when the app does not answer.",
  );

  report.passed = true;
} finally {
  await stopClients(clients);
  await rm(root, { recursive: true, force: true });
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
}
