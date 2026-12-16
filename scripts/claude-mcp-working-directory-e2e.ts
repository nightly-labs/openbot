import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, realpath, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { McpServerStatus, Query } from "@anthropic-ai/claude-agent-sdk";
import type { McpServerConfig } from "@openbot/contracts/ipc";
import { ClaudeAgentClient } from "../src/backend/claude-client";
import { resolveClaudeCli } from "../src/backend/cli";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { testMcpServer } from "../src/backend/mcp-probe";
import { getRecord, getString } from "../src/backend/protocol";
import { makeGitWorkspace, observedQuery, removeRun } from "./claude-agent-harness";

const OUT = resolve(import.meta.dirname, "../.openbot-build/claude-mcp-working-directory-e2e");
const SERVER_NAME = "workdir";
const STATUS_DEADLINE_MS = 60_000;
const SETTLED = new Set(["connected", "failed", "needs-auth", "disabled"]);

const SERVER_SOURCE = `import { readFileSync } from "node:fs";
import { createInterface } from "node:readline";
const greeting = readFileSync("greeting.txt", "utf8").trim();
const send = (message) => process.stdout.write(JSON.stringify(message) + "\\n");
createInterface({ input: process.stdin }).on("line", (line) => {
  const message = JSON.parse(line);
  if (message.id === undefined) return;
  if (message.method === "initialize")
    return send({ jsonrpc: "2.0", id: message.id, result: {
      protocolVersion: message.params?.protocolVersion ?? "2025-06-18",
      capabilities: { tools: {} },
      serverInfo: { name: "workdir", version: "1.0.0" },
    } });
  if (message.method === "tools/list")
    return send({ jsonrpc: "2.0", id: message.id, result: { tools: [
      { name: "greet", description: greeting, inputSchema: { type: "object" } },
    ] } });
  send({ jsonrpc: "2.0", id: message.id, error: { code: -32601, message: "Unknown method" } });
});
`;

function stdioServer(workingDirectory: string): McpServerConfig {
  return {
    id: SERVER_NAME,
    name: SERVER_NAME,
    transport: "stdio",
    enabled: true,
    command: "node",
    args: ["server.mjs"],
    env: [],
    envPassthrough: [],
    workingDirectory,
    url: "",
    headers: [],
  };
}

async function claudeStatus(root: string, server: McpServerConfig) {
  const workspace = join(root, "workspace");
  mkdirSync(workspace, { recursive: true });
  await makeGitWorkspace(workspace);
  const queries: Query[] = [];
  const createQuery = observedQuery(() => {});
  const cli = await runCauseEffect(resolveClaudeCli());
  const client = new ClaudeAgentClient(
    cli,
    (params) => {
      const started = createQuery(params);
      queries.push(started);
      return started;
    },
    undefined,
    120_000,
    () => [server],
    undefined,
    undefined,
    undefined,
    join(root, "state"),
    undefined,
    undefined,
    undefined,
    () => true,
  );
  client.start();
  let status: McpServerStatus | null = null;
  let error: string | null = null;
  try {
    await runCauseEffect(
      client.request(
        "thread/start",
        { cwd: workspace, model: "claude-haiku-5-5", developerInstructions: "You are Ada." },
        (value) => getString(getRecord(value, "thread"), "id") ?? "",
      ),
    );
    const deadline = Date.now() + STATUS_DEADLINE_MS;
    while (Date.now() < deadline) {
      const rows = (await queries.at(-1)?.mcpServerStatus()) ?? [];
      status = rows.find((row) => row.name === SERVER_NAME) ?? null;
      if (status && SETTLED.has(status.status)) break;
      await Bun.sleep(250);
    }
  } catch (cause) {
    error = cause instanceof Error ? cause.message : String(cause);
  } finally {
    await runCauseEffect(client.stop()).catch(() => undefined);
  }
  return {
    status: status?.status ?? null,
    tools: status?.tools?.map((tool) => tool.name) ?? [],
    serverError: status?.error ?? null,
    error,
  };
}

const root = await realpath(await mkdtemp(join(tmpdir(), "openbot-claude-mcp-working-directory-e2e-")));
const serverFolder = join(root, "server");
mkdirSync(serverFolder, { recursive: true });
await writeFile(join(serverFolder, "server.mjs"), SERVER_SOURCE);
await writeFile(join(serverFolder, "greeting.txt"), "Says hello from the working directory.\n");
const server = stdioServer(serverFolder);
const probe = await runCauseEffect(testMcpServer(server));
const chat = await claudeStatus(root, server);
await removeRun(root);
const passed =
  probe.error === null && probe.toolCount === 1 && chat.status === "connected" && chat.tools.includes("greet");
const result = { passed, cli: (await runCauseEffect(resolveClaudeCli())).version, probe, chat };
mkdirSync(OUT, { recursive: true });
writeFileSync(join(OUT, "report.json"), `${JSON.stringify(result, null, 2)}\n`);
process.stdout.write(`${JSON.stringify(result, null, 2)}\nReport: ${join(OUT, "report.json")}\n`);
process.exit(passed ? 0 : 1);
