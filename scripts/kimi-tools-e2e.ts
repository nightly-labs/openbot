import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { COMPUTER_USE_MCP_SERVER_ID, type McpServerConfig } from "@openbot/contracts/ipc";
import { AcpAgentClient } from "../src/backend/acp-client";
import {
  type AcpFlavor,
  customAgentFlavor,
  DEFAULT_ACP_FLAVOR,
  KIMI_ACP_FLAVOR,
  KIMI_CLI_ACP_FLAVOR,
} from "../src/backend/acp-flavor";
import type { AgentClient } from "../src/backend/agent-client";
import { runCauseEffect } from "../src/backend/effect-boundary";
import type { McpServerDrop } from "../src/backend/mcp-provider-shapes";
import { installFakeAgent, readJsonl, runTurn, startThread, stopClients } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/kimi-tools-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-kimi-tools-"));
const log = join(root, "apps.jsonl");
const fixture = join(root, "app.cjs");
const clients: AgentClient[] = [];
const report: { passed: boolean; sessions: Record<string, string[][]>; drops: Record<string, McpServerDrop[]> } = {
  passed: false,
  sessions: {},
  drops: {},
};

const app = `const fs = require("node:fs");
const id = process.env.APP_NAME;
const log = event => fs.appendFileSync(process.env.APP_LOG, JSON.stringify({id, event}) + "\\n");
log("start");
require("node:readline").createInterface({input:process.stdin}).on("line", line => {
  const request = JSON.parse(line);
  const reply = result => process.stdout.write(JSON.stringify({jsonrpc:"2.0",id:request.id,result}) + "\\n");
  if (request.method === "initialize") return reply({
    protocolVersion:request.params.protocolVersion,capabilities:{tools:{}},serverInfo:{name:id,version:"1"}
  });
  if (request.method === "tools/call") log("called");
  if (request.method !== "tools/list") return;
  log("listed");
  if (id === "broken") process.exit(1);
  if (id === "slow") return;
  if (!request.params?.cursor) return reply({tools:[{name:"OK_1-x",inputSchema:{type:"object"}}],nextCursor:"two"});
  const size = Number(process.env.BYTES);
  const inputSchema = {type:"object",description:""};
  const left = size - Buffer.byteLength(JSON.stringify(inputSchema));
  if (left > 0) inputSchema.description = "字".repeat(Math.floor(left/3)) + "x".repeat(left%3);
  reply({tools:[{name:process.env.TOOL,inputSchema}]});
});`;

function server(id: string, tool: string, bytes = 0): McpServerConfig {
  return {
    id,
    name: id,
    transport: "stdio",
    enabled: true,
    command: process.execPath,
    args: [fixture],
    env: [
      { key: "APP_LOG", value: log },
      { key: "APP_NAME", value: id },
      { key: "TOOL", value: tool },
      { key: "BYTES", value: String(bytes) },
    ],
    envPassthrough: [],
    workingDirectory: "",
    url: "",
    headers: [],
  };
}

const apps = [
  server("notes", "notes.search"),
  server("digits", "1tool"),
  server("large", "read_store", 15_001),
  server("valid", "List_all-2", 15_000),
  server("broken", "missing"),
  { ...server("directory", "ignored"), workingDirectory: root },
  { ...server(COMPUTER_USE_MCP_SERVER_ID, "own"), name: "computer_use" },
];

async function open(name: string, flavor: AcpFlavor, confined = false) {
  const executable = join(root, name, "bin", "agent");
  const requests = join(root, name, "requests.jsonl");
  const drops: McpServerDrop[] = [];
  await installFakeAgent(executable, "mcp-names", { FAKE_LOG: requests });
  const client = new AcpAgentClient({ executable, version: "2.5.3", source: "managed" }, 20_000, {
    provider: "kimi",
    flavor,
    allowNoModels: true,
    argv: ["acp"],
    env: {},
    signInMessage: "Sign in to the test agent.",
    ...(confined ? { confine: (target) => target } : {}),
    mcpServers: () => apps,
    reportMcpDrops: (_provider, omitted) => drops.push(...omitted),
  });
  clients.push(client);
  report.drops[name] = drops;
  client.start();
  return {
    client,
    drops,
    async sessions() {
      const entries = await readJsonl<{ method: string; names: string[] }>(requests);
      report.sessions[name] = entries.map((entry) => entry.names);
      return entries;
    },
  };
}

try {
  await writeFile(fixture, app);
  const cli = await open("cli", KIMI_CLI_ACP_FLAVOR);
  const first = await startThread(cli.client, { cwd: root });
  assert.equal((await runTurn(cli.client, first)).reply, "OK");
  await startThread(cli.client, { cwd: root });
  const allowed = ["valid", "broken", "computer_use"];
  assert.deepEqual(
    (await cli.sessions()).slice(-2).map((entry) => entry.names),
    [allowed, allowed],
  );
  assert.deepEqual(
    cli.drops.slice(0, 4).map(({ name, reason }) => [name, reason]),
    [
      ["directory", "working_directory_unsupported"],
      ["notes", "unsupported_tool_name"],
      ["digits", "unsupported_tool_name"],
      ["large", "unsupported_schema"],
    ],
  );
  assert.equal(cli.drops.find((drop) => drop.name === "large")?.detail, "read_store");
  const entries = await readJsonl<{ id: string; event: string }>(log);
  assert.deepEqual(
    entries
      .filter((entry) => entry.event === "start")
      .map((entry) => entry.id)
      .sort(),
    ["broken", "digits", "large", "notes", "valid"],
  );
  assert.ok(entries.every((entry) => entry.event !== "called"));

  apps[0] = server("notes", "notes_search");
  await startThread(cli.client, { cwd: root });
  assert.deepEqual((await cli.sessions()).at(-1)?.names, ["notes", ...allowed], "An edit makes the app usable again.");
  await runCauseEffect(cli.client.stop());
  const restored = await open("restored", KIMI_CLI_ACP_FLAVOR);
  await runCauseEffect(restored.client.request("thread/resume", { threadId: first, cwd: root }, (value) => value));
  assert.deepEqual((await restored.sessions()).find((entry) => entry.method === "session/load")?.names, [
    "notes",
    ...allowed,
  ]);

  apps[0] = server("notes", "notes.search");
  for (const [name, flavor] of [
    ["code", KIMI_ACP_FLAVOR],
    ["custom", customAgentFlavor("kimi")],
  ] as const) {
    const code = await open(name, flavor);
    await startThread(code.client, { cwd: root });
    assert.deepEqual((await code.sessions()).at(-1)?.names, ["notes", "digits", ...allowed]);
  }
  const before = await readJsonl(log);
  for (const [name, flavor, confined] of [
    ["other", DEFAULT_ACP_FLAVOR, false],
    ["confined", KIMI_CLI_ACP_FLAVOR, true],
  ] as const) {
    const agent = await open(name, flavor, confined);
    await startThread(agent.client, { cwd: root });
    assert.deepEqual((await agent.sessions()).at(-1)?.names, ["notes", "digits", "large", ...allowed]);
  }
  assert.deepEqual(await readJsonl(log), before, "Other providers and confined agents start no local probe.");
  apps.splice(0, apps.length, server("slow", "unconfirmed"));
  const slow = await open("slow", KIMI_ACP_FLAVOR);
  await startThread(slow.client, { cwd: root });
  await startThread(slow.client, { cwd: root });
  assert.deepEqual(
    (await slow.sessions()).slice(-2).map((entry) => entry.names),
    [["slow"], ["slow"]],
  );
  assert.deepEqual(slow.drops, []);
  const attempts = await readJsonl<{ id: string; event: string }>(log);
  assert.equal(attempts.filter((entry) => entry.id === "slow" && entry.event === "start").length, 1);
  assert.ok(attempts.every((entry) => entry.event !== "called"));
  report.passed = true;
} finally {
  await stopClients(clients);
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { force: true, recursive: true });
}
