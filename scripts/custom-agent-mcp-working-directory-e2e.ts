import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { McpServerConfig } from "@openbot/contracts/ipc";
import type { AgentClient } from "../src/backend/agent-client";
import { runCauseEffect } from "../src/backend/effect-boundary";
import type { McpServerDrop } from "../src/backend/mcp-provider-shapes";
import { requireProviderDriver } from "../src/backend/provider-drivers";
import { CustomAgentStore } from "../src/main/custom-agent-store";
import { installFakeAgent, readJsonl, runTurn, startThread, stopClients, xorCipher } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/custom-agent-mcp-working-directory-e2e");

interface ServerEntry {
  method: string;
  server: string;
  transport: string;
  tools: string[];
}

interface Report {
  passed: boolean;
  entries?: ServerEntry[];
  drops?: McpServerDrop[];
  serverFolder?: string;
  reply?: string;
}

const ECHO_SERVER = `
const { writeFileSync } = require("node:fs");
writeFileSync(process.env.FAKE_CWD_FILE, process.cwd());
let buffer = "";
process.stdin.on("data", (chunk) => {
  buffer += chunk;
  for (let end = buffer.indexOf("\\n"); end >= 0; end = buffer.indexOf("\\n")) {
    const line = buffer.slice(0, end).trim();
    buffer = buffer.slice(end + 1);
    if (!line) continue;
    const message = JSON.parse(line);
    if (message.id === undefined) continue;
    const result =
      message.method === "initialize"
        ? { protocolVersion: message.params.protocolVersion, capabilities: { tools: {} }, serverInfo: { name: "echo", version: "1.0.0" } }
        : message.method === "tools/list"
          ? { tools: [{ name: "generate_image", inputSchema: { type: "object" } }] }
          : {};
    process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id: message.id, result }) + "\\n");
  }
});
`;

const root = await mkdtemp(join(tmpdir(), "openbot-custom-agent-mcp-folder-e2e-"));
const report: Report = { passed: false };
const clients: AgentClient[] = [];

function stdioServer(id: string, name: string, args: string[], workingDirectory: string): McpServerConfig {
  return {
    id,
    name,
    transport: "stdio",
    enabled: true,
    command: process.execPath,
    args,
    env: [{ key: "FAKE_CWD_FILE", value: join(root, `${id}.cwd`) }],
    envPassthrough: [],
    workingDirectory,
    url: "",
    headers: [],
  };
}

try {
  const executable = join(root, "bin", "fake-acp-agent");
  const workspace = join(root, "workspace");
  const serverFolder = join(root, "server-folder");
  const log = join(root, "entries.jsonl");
  await mkdir(workspace, { recursive: true });
  await mkdir(serverFolder, { recursive: true });
  await writeFile(join(serverFolder, "echo-server.cjs"), ECHO_SERVER);
  await installFakeAgent(executable, "copilot-mcp", { FAKE_LOG: log });

  const store = new CustomAgentStore({ path: join(root, "custom-agents.json"), cipher: xorCipher });
  await runCauseEffect(store.load());
  await runCauseEffect(
    store.save({ id: "folder", name: "folder", command: executable, args: [], env: [], usagePrompt: null }),
  );

  const drops: McpServerDrop[] = [];
  const servers = [
    stdioServer("minimax", "minimax", ["echo-server.cjs"], serverFolder),
    stdioServer("plain", "plain", ["-e", "setInterval(() => {}, 1000)"], ""),
  ];
  const driver = requireProviderDriver("acp");
  const context = {
    apiKey: () => null,
    customProviders: () => [],
    mcpServers: () => servers,
    reportMcpDrops: (_provider: string, dropped: readonly McpServerDrop[]) => drops.push(...dropped),
    customAgents: () => store.configs(),
  };
  const cli = await runCauseEffect(driver.resolveCli());
  const client = driver.createClient(cli, 20_000, context, undefined);
  clients.push(client);
  client.start();

  const model = "folder/default";
  const thread = await startThread(client, { model, cwd: workspace });
  const turn = await runTurn(client, thread, { model, text: "Reply with OK only." });
  assert.equal(turn.error, null, "The turn succeeds.");
  report.reply = turn.reply;
  assert.equal(turn.reply, "OK", "The turn answers.");

  report.drops = drops;
  assert.deepEqual(drops, [], "No MCP server is dropped.");

  const entries = await readJsonl<ServerEntry>(log);
  report.entries = entries;
  const minimax = entries.filter((entry) => entry.server === "minimax");
  assert.ok(minimax.length > 0, "The session carries the server that has a working directory.");
  for (const entry of minimax)
    assert.deepEqual(
      [entry.transport, entry.tools],
      ["http", ["generate_image"]],
      `${entry.method}: the server with a working directory travels as http, and its tools come from the stdio server.`,
    );
  const plain = entries.filter((entry) => entry.server === "plain");
  assert.ok(plain.length > 0, "The session carries the server without a working directory.");
  for (const entry of plain)
    assert.equal(entry.transport, "stdio", `${entry.method}: the server without a working directory stays stdio.`);

  report.serverFolder = await readFile(join(root, "minimax.cwd"), "utf8");
  assert.equal(
    await realpath(report.serverFolder),
    await realpath(serverFolder),
    "The server starts in its working directory.",
  );

  report.passed = true;
} finally {
  await stopClients(clients);
  await rm(root, { recursive: true, force: true });
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
}
