import assert from "node:assert/strict";
import { chmod, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { EXPECTED_SCHEMA_FINGERPRINT } from "@muse-code/sdk";
import type { McpServerConfig } from "@openbot/contracts/ipc";
import type { AgentClient } from "../src/backend/agent-client";
import { runCauseEffect } from "../src/backend/effect-boundary";
import type { McpServerDrop } from "../src/backend/mcp-provider-shapes";
import { MuseAgentClient } from "../src/backend/muse-client";
import { readJsonl, startThread, stopClients } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/muse-mcp-name-clash-e2e");
const HOST_SERVERS = ["github", "context7"];

const museFixture = `#!${process.execPath}
const fs = require("node:fs");
const readline = require("node:readline");
const hostServers = new Set(JSON.parse(process.env.FIXTURE_HOST_SERVERS));
const send = (entry) => process.stdout.write(JSON.stringify({ jsonrpc: "2.0", ...entry }) + "\\n");
readline.createInterface({ input: process.stdin }).on("line", (line) => {
  const message = JSON.parse(line);
  const p = message.params || {};
  const result = (value) => send({ id: message.id, result: value });
  if (message.method === "initialize") {
    return result({ experimentalApi: false, grantedCapabilities: ["sessionMcp"],
      museHome: process.env.HOME, platformFamily: "unix", platformOs: process.platform,
      schema: { version: 1, fingerprint: process.env.FIXTURE_FINGERPRINT },
      serverInfo: { name: "name-clash-fixture", version: "1" },
      sessionDurability: "durable", userAgent: "local-e2e" });
  }
  if (message.method === "initialized") return;
  if (message.method === "session/start" || message.method === "session/resume") {
    const servers = Object.keys((p.config || {}).mcpServers || {});
    const clash = servers.some((name) => hostServers.has(name));
    fs.appendFileSync(process.env.FIXTURE_LOG, JSON.stringify({ method: message.method, servers, clash }) + "\\n");
    if (clash) {
      return send({ id: message.id, error: { code: -32030,
        message: "command " + p.commandId + " rejected: session MCP server name conflicts with a host or plugin server",
        data: { kind: "commandRejected", commandId: p.commandId, reason: "session_mcp_name_conflict" } } });
    }
    return result({ session: { sessionId: p.sessionId } });
  }
  send({ id: message.id, error: { code: -32601, message: "unexpected " + message.method } });
});
`;

interface Report {
  passed: boolean;
  sessions: { method: string; servers: string[]; clash: boolean }[];
  drops: McpServerDrop[][];
}

function httpServer(name: string): McpServerConfig {
  return {
    id: name,
    name,
    transport: "http",
    enabled: true,
    command: "",
    args: [],
    env: [],
    envPassthrough: [],
    workingDirectory: "",
    url: "http://127.0.0.1:9/mcp",
    headers: [],
  };
}

const report: Report = { passed: false, sessions: [], drops: [] };
const root = await mkdtemp(join(tmpdir(), "openbot-muse-mcp-name-clash-e2e-"));
const clients: AgentClient[] = [];

try {
  const executable = join(root, "muse-fixture.cjs");
  const workspace = join(root, "workspace");
  const home = join(root, "home");
  const sessionLog = join(root, "sessions.jsonl");
  await mkdir(workspace);
  await mkdir(home);
  await writeFile(executable, museFixture);
  await chmod(executable, 0o700);
  const servers = [httpServer("github"), httpServer("context7"), httpServer("openbot_github")];
  const client = new MuseAgentClient(
    { executable, version: "fixture" },
    {
      apiKey: () => null,
      requestTimeoutMs: 30_000,
      env: {
        ...process.env,
        HOME: home,
        TMPDIR: root,
        FIXTURE_LOG: sessionLog,
        FIXTURE_FINGERPRINT: EXPECTED_SCHEMA_FINGERPRINT,
        FIXTURE_HOST_SERVERS: JSON.stringify(HOST_SERVERS),
      },
      mcpServers: () => servers,
      reportMcpDrops: (_provider, drops) => {
        report.drops.push([...drops]);
      },
    },
  );
  clients.push(client);
  client.start();
  const params = { cwd: workspace, runtimeWorkspaceRoots: [workspace], developerInstructions: "Test agent." };
  await startThread(client, params);
  await runCauseEffect(client.stop());

  report.sessions = await readJsonl<{ method: string; servers: string[]; clash: boolean }>(sessionLog);
  assert.equal(report.sessions.length, 1, "The session starts.");
  for (const session of report.sessions) {
    assert.equal(session.clash, false, "No session server has the name of a Muse host server.");
    assert.deepEqual(
      [...session.servers].sort(),
      ["openbot_context7", "openbot_openbot_github"],
      "Each OpenBot server goes to Muse with the openbot_ prefix.",
    );
  }
  for (const drops of report.drops) {
    assert.deepEqual(
      drops.map((drop) => [drop.name, drop.reason]),
      [["github", "name_conflict"]],
      "A server whose prefixed name is another OpenBot server is left out under its saved name.",
    );
  }
  assert.ok(report.drops.length > 0, "The left-out server is reported.");
  report.passed = true;
} finally {
  await stopClients(clients);
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
}

process.stdout.write(`${JSON.stringify({ passed: report.passed, out: join(OUT, "report.json") })}\n`);
