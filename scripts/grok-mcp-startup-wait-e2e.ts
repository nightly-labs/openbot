import assert from "node:assert/strict";
import { mkdir, mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { McpServerConfig } from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import type { AgentClient } from "../src/backend/agent-client";
import { type AgentCliInfo, resolveGrokCli } from "../src/backend/cli";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { type AppServerNotification, getRecord, getString, isRecord } from "../src/backend/protocol";
import { requireProviderDriver } from "../src/backend/provider-drivers";
import { runTurn, startThread, stopClients } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/grok-mcp-startup-wait-e2e");
const NL = String.fromCharCode(10);
const CONNECTING_NOTE = "MCP servers currently connecting";
const STARTUP_WAIT_MS = 10_000;

interface CaseReport {
  name: string;
  mcpDelayMs: number;
  mcpReadyAfterMs: number | null;
  firstModelRequestAfterMs: number | null;
  turnMs: number;
  status: string | null;
  connectingNoteSent: boolean;
  steerRefusal?: string | null;
}

interface Report {
  passed: boolean;
  grokVersion?: string;
  cases: CaseReport[];
  error?: string;
}

const report: Report = { passed: false, cases: [] };
const root = await realpath(await mkdtemp(join(tmpdir(), "openbot-grok-mcp-startup-wait-e2e-")));
const clients: AgentClient[] = [];
const servers: Server[] = [];
const saved = { ...process.env };
const modelRequests: Array<{ at: number; body: string }> = [];
let mcpDelayMs = 0;
let mcpReadyAt: number | null = null;

function readBody(request: IncomingMessage): Promise<string> {
  return new Promise((done) => {
    const chunks: Buffer[] = [];
    request.on("data", (chunk: Buffer) => chunks.push(chunk));
    request.on("end", () => done(Buffer.concat(chunks).toString("utf8")));
  });
}

function parseJson(text: string) {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

function sse(data: unknown): string {
  return `data: ${JSON.stringify(data)}${NL}${NL}`;
}

const model = createServer(async (request: IncomingMessage, response: ServerResponse) => {
  const body = await readBody(request);
  if (!request.url?.includes("/chat/completions")) {
    response.writeHead(404, { "content-type": "application/json" });
    response.end("{}");
    return;
  }
  modelRequests.push({ at: Date.now(), body });
  const base = { id: "e2e", object: "chat.completion.chunk", created: 1, model: "fake" };
  response.writeHead(200, { "content-type": "text/event-stream" });
  response.end(
    sse({ ...base, choices: [{ index: 0, delta: { role: "assistant", content: "ok" }, finish_reason: null }] }) +
      sse({
        ...base,
        choices: [{ index: 0, delta: {}, finish_reason: "stop" }],
        usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 },
      }) +
      `data: [DONE]${NL}${NL}`,
  );
});

const mcp = createServer(async (request: IncomingMessage, response: ServerResponse) => {
  const body = await readBody(request);
  if (request.method === "POST" && request.url?.startsWith("/broken")) {
    response.writeHead(500);
    response.end();
    return;
  }
  if (request.method !== "POST" || !request.url?.startsWith("/mcp")) {
    response.writeHead(405);
    response.end();
    return;
  }
  const message = parseJson(body);
  if (message === null) {
    response.writeHead(400);
    response.end();
    return;
  }
  const id = isRecord(message) ? message.id : undefined;
  const method = getString(message, "method");
  if (id === undefined) {
    response.writeHead(202);
    response.end();
    return;
  }
  if (method === "initialize") await new Promise((settle) => setTimeout(settle, mcpDelayMs));
  const result =
    method === "initialize"
      ? {
          protocolVersion: getString(getRecord(message, "params"), "protocolVersion") ?? "2025-06-18",
          capabilities: { tools: {} },
          serverInfo: { name: "notion", version: "1" },
        }
      : method === "tools/list"
        ? { tools: [{ name: "search", description: "Search pages", inputSchema: { type: "object", properties: {} } }] }
        : {};
  if (method === "tools/list") mcpReadyAt = Date.now();
  if (response.destroyed) return;
  response.writeHead(200, { "content-type": "application/json" });
  response.end(JSON.stringify({ jsonrpc: "2.0", id, result }));
});

async function listen(server: Server): Promise<number> {
  servers.push(server);
  await new Promise<void>((listening) => server.listen(0, "127.0.0.1", listening));
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("The test server has no port.");
  return address.port;
}

function stopWhenStarted(client: AgentClient, thread: string): Promise<void> {
  return new Promise((done, fail) => {
    const listener = (notification: AppServerNotification) => {
      if (notification.method !== "turn/started" || getString(notification.params, "threadId") !== thread) return;
      client.off("notification", listener);
      runCauseEffect(client.request("turn/interrupt", { threadId: thread }, (value) => value)).then(() => done(), fail);
    };
    client.on("notification", listener);
  });
}

function steerWhenStarted(client: AgentClient, thread: string): Promise<string | null> {
  return new Promise((done) => {
    const listener = (notification: AppServerNotification) => {
      if (notification.method !== "turn/started" || getString(notification.params, "threadId") !== thread) return;
      client.off("notification", listener);
      const input = [{ type: "text", text: "Also check the wiki.", text_elements: [] }];
      const expectedTurnId = getString(getRecord(notification.params, "turn"), "id");
      runCauseEffect(
        client.request(
          "turn/steer",
          { threadId: thread, expectedTurnId, clientUserMessageId: "steer-1", input },
          (value) => value,
        ),
      ).then(
        () => done(null),
        (error: unknown) => done(error instanceof Error ? error.message : String(error)),
      );
    };
    client.on("notification", listener);
  });
}

async function runCase(
  name: string,
  delayMs: number,
  cli: AgentCliInfo,
  servers: McpServerConfig[],
  workspace: string,
  action: "none" | "stop" | "steer" = "none",
): Promise<CaseReport> {
  mcpDelayMs = delayMs;
  mcpReadyAt = null;
  modelRequests.length = 0;
  const client = requireProviderDriver("grok").createClient(cli, 60_000, {
    apiKey: () => null,
    customProviders: () => [],
    mcpServers: () => servers,
  });
  clients.push(client);
  client.start();
  const thread = await startThread(client, { cwd: workspace });
  const startedAt = Date.now();
  const stopped = action === "stop" ? stopWhenStarted(client, thread) : Promise.resolve();
  const steered = action === "steer" ? steerWhenStarted(client, thread) : Promise.resolve(undefined);
  const turn = await runTurn(client, thread, { text: "Does Notion work?", timeoutMs: 60_000 });
  await stopped;
  const steerRefusal = await steered;
  const turnMs = Date.now() - startedAt;
  const first = modelRequests[0];
  const result: CaseReport = {
    name,
    mcpDelayMs: delayMs,
    mcpReadyAfterMs: mcpReadyAt === null ? null : mcpReadyAt - startedAt,
    firstModelRequestAfterMs: first ? first.at - startedAt : null,
    turnMs,
    status: turn.status,
    connectingNoteSent: modelRequests.some((request) => request.body.includes(CONNECTING_NOTE)),
    ...(steerRefusal === undefined ? {} : { steerRefusal }),
  };
  report.cases.push(result);
  await stopClients([client]);
  return result;
}

try {
  const modelPort = await listen(model);
  const mcpPort = await listen(mcp);
  const grokHome = join(root, ".grok");
  const workspace = join(root, "workspace");
  await mkdir(grokHome, { recursive: true });
  await mkdir(workspace, { recursive: true });
  await writeFile(
    join(grokHome, "config.toml"),
    [
      "[models]",
      'default = "fake"',
      "[model.fake]",
      'model = "fake"',
      `base_url = "http://127.0.0.1:${modelPort}/v1"`,
      'api_key = "dummy"',
      'api_backend = "chat_completions"',
      "",
    ].join(NL),
  );
  await writeFile(join(grokHome, "auth.json"), "{}");
  const cli = await runCauseEffect(resolveGrokCli({ bundledExecutable: process.env.GROK_CLI ?? null }));
  report.grokVersion = cli.version;
  Object.assign(process.env, { HOME: root, GROK_HOME: grokHome, XAI_API_KEY: "xai-e2e" });
  const server: McpServerConfig = {
    id: "notion",
    name: "notion",
    transport: "http",
    enabled: true,
    command: "",
    args: [],
    env: [],
    envPassthrough: [],
    workingDirectory: "",
    url: `http://127.0.0.1:${mcpPort}/mcp`,
    headers: [],
  };

  const broken: McpServerConfig = {
    ...server,
    id: "broken",
    name: "broken",
    url: `http://127.0.0.1:${mcpPort}/broken`,
  };
  const slow = await runCase("server ready after 3 s, another fails at once", 3_000, cli, [server, broken], workspace);
  assert.equal(slow.status, "completed");
  assert.ok(slow.mcpReadyAfterMs !== null, "Grok lists the tools of the slow server.");
  assert.ok(
    slow.firstModelRequestAfterMs !== null && slow.firstModelRequestAfterMs >= slow.mcpReadyAfterMs,
    "The first model request goes out after the server is ready.",
  );
  assert.equal(slow.connectingNoteSent, false, "The model gets no 'still connecting' note.");

  const stalled = await runCase("server not ready in 10 s", 30_000, cli, [server], workspace);
  assert.equal(stalled.status, "completed");
  assert.ok(
    stalled.firstModelRequestAfterMs !== null &&
      stalled.firstModelRequestAfterMs >= STARTUP_WAIT_MS - 1_000 &&
      stalled.firstModelRequestAfterMs < STARTUP_WAIT_MS + 5_000,
    "A server that does not connect holds the first message for about 10 s only.",
  );
  assert.equal(stalled.connectingNoteSent, true, "Grok still tells the model about a server that is not ready.");

  const interrupted = await runCase("Stop while the server connects", 30_000, cli, [server], workspace, "stop");
  assert.equal(interrupted.status, "interrupted");
  assert.ok(interrupted.turnMs < STARTUP_WAIT_MS, "Stop ends the wait at once.");
  assert.equal(interrupted.firstModelRequestAfterMs, null, "A stopped message is not sent to the model.");

  const steered = await runCase("Steer while the server connects", 3_000, cli, [server], workspace, "steer");
  assert.equal(steered.status, "completed");
  assert.equal(
    steered.steerRefusal,
    sourceText("error.backend.steerTurnChanged"),
    "A steer waits in the queue until the first prompt is sent.",
  );
  assert.equal(steered.connectingNoteSent, false, "The first prompt still waits for the server.");
  report.passed = true;
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
  process.exitCode = 1;
} finally {
  await stopClients(clients);
  process.env = saved;
  for (const server of servers) {
    server.closeAllConnections();
    server.close();
  }
  await rm(root, { recursive: true, force: true });
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}${NL}`);
  process.stdout.write(`${JSON.stringify(report, null, 2)}${NL}`);
}
