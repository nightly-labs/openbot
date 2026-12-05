import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, realpath } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { Query } from "@anthropic-ai/claude-agent-sdk";
import type { McpServerConfig } from "@openbot/contracts/ipc";
import { ClaudeAgentClient } from "../src/backend/claude-client";
import { resolveClaudeCli } from "../src/backend/cli";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { getRecord, getString, isRecord } from "../src/backend/protocol";
import { makeGitWorkspace, observedQuery, removeRun } from "./claude-agent-harness";

const OUT = resolve(import.meta.dirname, "../.openbot-build/claude-mcp-empty-tools-e2e");
const SERVER_NAME = "tasks";
const RATE_LIMIT = -32010;
const RATE_LIMIT_MS = 3_000;
const EMPTY_SERVER_START_LIMIT_MS = 20_000;

type ServerMode = { kind: "rate-limited" } | { kind: "no-tools" };

interface ServerLog {
  initializes: number;
  toolLists: Array<{ at: number; listed: boolean }>;
}

function startMcpServer(mode: ServerMode) {
  const log: ServerLog = { initializes: 0, toolLists: [] };
  let limitedUntil: number | null = null;
  const answer = (message: unknown) => {
    const id = isRecord(message) ? message.id : undefined;
    const method = getString(message, "method");
    if (method === "initialize") {
      log.initializes += 1;
      return {
        jsonrpc: "2.0",
        id,
        result: {
          protocolVersion: getString(getRecord(message, "params"), "protocolVersion") ?? "2025-06-18",
          capabilities: { tools: {} },
          serverInfo: { name: SERVER_NAME, version: "1.0.0" },
        },
      };
    }
    if (method === "tools/list") {
      const at = Date.now();
      limitedUntil ??= at + RATE_LIMIT_MS;
      const limited = mode.kind === "rate-limited" && at < limitedUntil;
      log.toolLists.push({ at, listed: !limited });
      if (limited) return { jsonrpc: "2.0", id, error: { code: RATE_LIMIT, message: "Rate limit exceeded" } };
      const tools =
        mode.kind === "no-tools"
          ? []
          : [{ name: "list_tasks", description: "Lists the tasks of today.", inputSchema: { type: "object" } }];
      return { jsonrpc: "2.0", id, result: { tools } };
    }
    return { jsonrpc: "2.0", id, error: { code: -32601, message: "Unknown method" } };
  };
  const server = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    async fetch(request) {
      if (request.method === "DELETE") return new Response(null, { status: 200 });
      if (request.method !== "POST") return new Response(null, { status: 405 });
      const body = await request.json();
      const messages: unknown[] = Array.isArray(body) ? body : [body];
      const replies = messages.filter((message) => isRecord(message) && message.id !== undefined).map(answer);
      if (replies.length === 0) return new Response(null, { status: 202 });
      return Response.json(Array.isArray(body) ? replies : replies[0]);
    },
  });
  return { log, url: `http://127.0.0.1:${server.port}/mcp`, stop: () => server.stop(true) };
}

function httpServer(url: string): McpServerConfig {
  return {
    id: SERVER_NAME,
    name: SERVER_NAME,
    transport: "http",
    enabled: true,
    command: "",
    args: [],
    env: [],
    envPassthrough: [],
    workingDirectory: "",
    url,
    headers: [],
  };
}

async function unattendedStart(root: string, label: string, mode: ServerMode) {
  const workspace = join(root, label);
  mkdirSync(workspace, { recursive: true });
  await makeGitWorkspace(workspace);
  const mcp = startMcpServer(mode);
  const queries: Query[] = [];
  const createQuery = observedQuery(() => {});
  const client = new ClaudeAgentClient(
    await runCauseEffect(resolveClaudeCli()),
    (params) => {
      const started = createQuery(params);
      queries.push(started);
      return started;
    },
    undefined,
    120_000,
    () => [httpServer(mcp.url)],
    undefined,
    undefined,
    undefined,
    join(root, `${label}-state`),
    undefined,
    undefined,
    undefined,
    () => true,
  );
  client.start();
  const startedAt = Date.now();
  let readyAt: number | null = null;
  let error: string | null = null;
  let status: string | null = null;
  let tools: string[] = [];
  try {
    await runCauseEffect(
      client.request(
        "thread/start",
        {
          cwd: workspace,
          model: "claude-haiku-5-5",
          developerInstructions: "You are Ada.",
          persistSession: false,
        },
        (value) => getString(getRecord(value, "thread"), "id") ?? "",
      ),
    );
    readyAt = Date.now();
    const row = ((await queries.at(-1)?.mcpServerStatus()) ?? []).find((entry) => entry.name === SERVER_NAME);
    status = row?.status ?? null;
    tools = row?.tools?.map((tool) => tool.name) ?? [];
  } catch (cause) {
    error = cause instanceof Error ? cause.message : String(cause);
  } finally {
    await runCauseEffect(client.stop()).catch(() => undefined);
    mcp.stop();
  }
  const ready = readyAt ?? Number.POSITIVE_INFINITY;
  return {
    startMs: readyAt === null ? null : readyAt - startedAt,
    listedBeforeRun: mcp.log.toolLists.some((list) => list.listed && list.at <= ready),
    status,
    tools,
    initializes: mcp.log.initializes,
    toolLists: mcp.log.toolLists.map((list) => ({ afterStartMs: list.at - startedAt, listed: list.listed })),
    error,
  };
}

const root = await realpath(await mkdtemp(join(tmpdir(), "openbot-claude-mcp-empty-tools-e2e-")));
const rateLimited = await unattendedStart(root, "rate-limited", { kind: "rate-limited" });
const noTools = await unattendedStart(root, "no-tools", { kind: "no-tools" });
await removeRun(root);
const checks = {
  rateLimitedServerListsItsToolsBeforeTheRun:
    rateLimited.error === null && rateLimited.listedBeforeRun && rateLimited.tools.includes("list_tasks"),
  noToolsServerStartsWithoutLongWait:
    noTools.error === null && noTools.startMs !== null && noTools.startMs < EMPTY_SERVER_START_LIMIT_MS,
  noToolsServerReconnectsAtMostTwice: noTools.initializes <= 3,
};
const passed = Object.values(checks).every(Boolean);
const result = {
  passed,
  cli: (await runCauseEffect(resolveClaudeCli())).version,
  checks,
  rateLimited,
  noTools,
};
mkdirSync(OUT, { recursive: true });
writeFileSync(join(OUT, "report.json"), `${JSON.stringify(result, null, 2)}\n`);
process.stdout.write(`${JSON.stringify(result, null, 2)}\nReport: ${join(OUT, "report.json")}\n`);
process.exit(passed ? 0 : 1);
