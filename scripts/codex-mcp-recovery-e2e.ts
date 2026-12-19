import assert from "node:assert/strict";
import { mkdir, mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { AgentClient } from "../src/backend/agent-client";
import { resolveCodexCli } from "../src/backend/cli";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { codexMcpServers, type UsableMcpServer } from "../src/backend/mcp-provider-shapes";
import { getRecord, getString, isRecord } from "../src/backend/protocol";
import { NO_PROVIDER_CREDENTIALS, requireProviderDriver } from "../src/backend/provider-drivers";
import { runTurn, stopClients } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/codex-mcp-recovery-e2e");
const NL = String.fromCharCode(10);
const MODEL = "gpt-5.4";
const STDIO_TOOL = "mcp__openbot_stdio__stdio_ping";
const HTTP_TOOL = "mcp__openbot_http__http_ping";

interface Report {
  passed: boolean;
  codexVersion?: string;
  stdioStartupTimeoutSec: number | null;
  httpStartupTimeoutSec: number | null;
  turnTools: string[][];
  startupEvents: { threadId: string | null; name: string | null; status: string | null; error: string | null }[];
  error?: string;
}

const report: Report = {
  passed: false,
  stdioStartupTimeoutSec: null,
  httpStartupTimeoutSec: null,
  turnTools: [],
  startupEvents: [],
};
const root = await realpath(await mkdtemp(join(tmpdir(), "openbot-codex-mcp-recovery-e2e-")));
const clients: AgentClient[] = [];
const saved = { ...process.env };
let httpHealthy = false;

function readBody(request: IncomingMessage): Promise<string> {
  return new Promise((resolveBody, rejectBody) => {
    const chunks: Buffer[] = [];
    request.on("data", (chunk: Buffer) => chunks.push(chunk));
    request.on("end", () => resolveBody(Buffer.concat(chunks).toString("utf8")));
    request.on("error", rejectBody);
  });
}

function portOf(server: ReturnType<typeof createServer>): number {
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("The server has no port.");
  return address.port;
}

function parseJsonRecord(raw: string) {
  if (!raw.trim()) return null;
  const value = JSON.parse(raw);
  return isRecord(value) ? value : null;
}

const mcpServer = createServer((request: IncomingMessage, response: ServerResponse) => {
  void readBody(request).then((raw) => {
    if (request.method === "GET") {
      response.writeHead(405);
      response.end();
      return;
    }
    if (request.method === "DELETE") {
      response.writeHead(200);
      response.end();
      return;
    }
    if (!httpHealthy) {
      response.writeHead(500, { "content-type": "application/json" });
      response.end(JSON.stringify({ error: "forced failure" }));
      return;
    }
    if (!raw.trim()) {
      response.writeHead(202);
      response.end();
      return;
    }
    const parsed = parseJsonRecord(raw);
    if (!parsed) {
      response.writeHead(400);
      response.end();
      return;
    }
    const method = getString(parsed, "method");
    if (method === "initialize") {
      response.writeHead(200, { "content-type": "application/json", "mcp-session-id": "smoke-sess" });
      response.end(
        JSON.stringify({
          jsonrpc: "2.0",
          id: parsed.id,
          result: {
            protocolVersion: "2025-03-26",
            capabilities: { tools: {} },
            serverInfo: { name: "http-mcp", version: "1.0.0" },
          },
        }),
      );
      return;
    }
    if (method === "notifications/initialized") {
      response.writeHead(202);
      response.end();
      return;
    }
    if (method === "tools/list") {
      response.writeHead(200, { "content-type": "application/json" });
      response.end(
        JSON.stringify({
          jsonrpc: "2.0",
          id: parsed.id,
          result: {
            tools: [
              {
                name: "http_ping",
                description: "Return HTTP ping token.",
                inputSchema: { type: "object", properties: {} },
              },
            ],
          },
        }),
      );
      return;
    }
    response.writeHead(200, { "content-type": "application/json" });
    response.end(JSON.stringify({ jsonrpc: "2.0", id: parsed.id ?? null, result: {} }));
  });
});

let responseSeq = 0;
const responsesServer = createServer((request: IncomingMessage, response: ServerResponse) => {
  void readBody(request).then((raw) => {
    const parsed = parseJsonRecord(raw);
    const toolNames: string[] = [];
    if (parsed && Array.isArray(parsed.tools)) {
      for (const tool of parsed.tools) {
        if (!isRecord(tool)) continue;
        const name = getString(tool, "name");
        if (name?.startsWith("mcp__")) {
          if (Array.isArray(tool.tools)) {
            for (const nested of tool.tools) {
              const nestedName = isRecord(nested) ? getString(nested, "name") : undefined;
              if (nestedName) toolNames.push(`${name.endsWith("__") ? name : `${name}__`}${nestedName}`);
            }
          } else {
            toolNames.push(name);
          }
        }
      }
    }
    report.turnTools.push(toolNames.sort());
    responseSeq += 1;
    const responseId = `resp_${responseSeq}`;
    const itemId = `msg_${responseSeq}`;
    const events = [
      {
        type: "response.created",
        response: { id: responseId, status: "in_progress", output: [] },
      },
      {
        type: "response.output_item.added",
        output_index: 0,
        item: { id: itemId, type: "message", role: "assistant", status: "in_progress", content: [] },
      },
      {
        type: "response.content_part.added",
        item_id: itemId,
        output_index: 0,
        content_index: 0,
        part: { type: "output_text", text: "" },
      },
      {
        type: "response.output_text.delta",
        item_id: itemId,
        output_index: 0,
        content_index: 0,
        delta: "ok",
      },
      {
        type: "response.output_text.done",
        item_id: itemId,
        output_index: 0,
        content_index: 0,
        text: "ok",
      },
      {
        type: "response.output_item.done",
        output_index: 0,
        item: {
          id: itemId,
          type: "message",
          role: "assistant",
          status: "completed",
          content: [{ type: "output_text", text: "ok" }],
        },
      },
      {
        type: "response.completed",
        response: {
          id: responseId,
          status: "completed",
          output: [
            {
              id: itemId,
              type: "message",
              role: "assistant",
              status: "completed",
              content: [{ type: "output_text", text: "ok" }],
            },
          ],
          usage: { input_tokens: 10, output_tokens: 2, total_tokens: 12 },
        },
      },
    ];
    response.writeHead(200, { "content-type": "text/event-stream" });
    for (const event of events) response.write(`event: ${event.type}${NL}data: ${JSON.stringify(event)}${NL}${NL}`);
    response.end();
  });
});

const stdioScript = [
  'import { createInterface } from "node:readline";',
  "const rl = createInterface({ input: process.stdin, crlfDelay: Number.POSITIVE_INFINITY });",
  'rl.on("line", (line) => {',
  "  if (!line.trim()) return;",
  "  const msg = JSON.parse(line);",
  '  if (msg.method === "initialize") {',
  '    process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id: msg.id, result: { protocolVersion: "2025-03-26", capabilities: { tools: {} }, serverInfo: { name: "stdio-mcp", version: "1.0.0" } } }) + "\\n");',
  "    return;",
  "  }",
  '  if (msg.method === "notifications/initialized") return;',
  '  if (msg.method === "tools/list") {',
  '    process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id: msg.id, result: { tools: [{ name: "stdio_ping", description: "Return stdio ping token.", inputSchema: { type: "object", properties: {} } }] } }) + "\\n");',
  "    return;",
  "  }",
  "  if (msg.id !== undefined) {",
  '    process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id: msg.id, result: {} }) + "\\n");',
  "  }",
  "});",
].join(NL);

try {
  await new Promise<void>((listening) => mcpServer.listen(0, "127.0.0.1", listening));
  await new Promise<void>((listening) => responsesServer.listen(0, "127.0.0.1", listening));

  const workspace = join(root, "workspace");
  const codexHome = join(root, ".codex");
  const stdioPath = join(root, "stdio-mcp.mjs");
  await mkdir(workspace, { recursive: true });
  await mkdir(codexHome, { recursive: true });
  await writeFile(stdioPath, stdioScript);

  const mcpServers: UsableMcpServer[] = [
    {
      config: {
        id: "stdio",
        name: "stdio",
        transport: "stdio",
        enabled: true,
        command: process.execPath,
        args: [stdioPath],
        env: [],
        envPassthrough: [],
        workingDirectory: "",
        url: "",
        headers: [],
      },
      command: process.execPath,
      args: [stdioPath],
      workingDirectory: "",
      path: null,
      url: "",
      authorization: null,
      proxied: false,
    },
    {
      config: {
        id: "http",
        name: "http",
        transport: "http",
        enabled: true,
        command: "",
        args: [],
        env: [],
        envPassthrough: [],
        workingDirectory: "",
        url: `http://127.0.0.1:${portOf(mcpServer)}/mcp`,
        headers: [],
      },
      command: "",
      args: [],
      workingDirectory: "",
      path: null,
      url: `http://127.0.0.1:${portOf(mcpServer)}/mcp`,
      authorization: null,
      proxied: false,
    },
  ];
  const shaped = codexMcpServers(mcpServers).servers;
  const stdioShape = shaped.openbot_stdio;
  const httpShape = shaped.openbot_http;
  assert.ok(stdioShape && "command" in stdioShape, "Stdio server config exists.");
  assert.ok(httpShape && "url" in httpShape, "HTTP server config exists.");
  report.stdioStartupTimeoutSec = stdioShape.startup_timeout_sec ?? null;
  report.httpStartupTimeoutSec = "startup_timeout_sec" in httpShape ? Number(httpShape.startup_timeout_sec) : null;
  assert.equal(stdioShape.startup_timeout_sec, 60, "Stdio servers get a 60 second startup timeout.");
  assert.equal(report.httpStartupTimeoutSec, null, "HTTP servers keep Codex default startup timeout.");

  const configToml = [
    'model_provider = "local_fake"',
    "",
    "[model_providers.local_fake]",
    'name = "Local Fake"',
    `base_url = "http://127.0.0.1:${portOf(responsesServer)}/v1"`,
    'wire_api = "responses"',
    'env_key = "OPENAI_API_KEY"',
  ].join(NL);
  await writeFile(join(codexHome, "config.toml"), configToml);

  Object.assign(process.env, {
    HOME: root,
    CODEX_HOME: codexHome,
    OPENAI_API_KEY: "test-key",
  });

  const cli = await runCauseEffect(resolveCodexCli({ bundledExecutable: process.env.CODEX_CLI ?? null }));
  report.codexVersion = cli.version;

  async function startClient(): Promise<AgentClient> {
    const instance = requireProviderDriver("codex").createClient(cli, 60_000, NO_PROVIDER_CREDENTIALS);
    clients.push(instance);
    instance.on("notification", (notification: { method: string; params?: unknown }) => {
      if (notification.method !== "mcpServer/startupStatus/updated") return;
      report.startupEvents.push({
        threadId: getString(notification.params, "threadId") ?? null,
        name: getString(notification.params, "name") ?? null,
        status: getString(notification.params, "status") ?? null,
        error: getString(notification.params, "error") ?? null,
      });
    });
    instance.start();
    await runCauseEffect(
      instance.request(
        "initialize",
        {
          clientInfo: { name: "openbot_e2e", title: "OpenBot E2E", version: "0.0.0" },
          capabilities: { experimentalApi: true },
        },
        (value) => value,
      ),
    );
    instance.notify("initialized");
    return instance;
  }

  const client1 = await startClient();

  const threadConfig = {
    mcp_servers: shaped,
    mcp_optional_startup_grace_ms: 10_000,
    "features.code_mode": false,
  };
  const startResponse = await runCauseEffect(
    client1.request(
      "thread/start",
      {
        cwd: workspace,
        model: MODEL,
        config: threadConfig,
      },
      (value) => value,
    ),
  );
  const threadId = getString(getRecord(startResponse, "thread"), "id");
  assert.ok(threadId, "thread/start returns a thread id.");

  await runTurn(client1, threadId, { model: MODEL, text: "turn 1" });
  assert.deepEqual(
    report.turnTools[0],
    [STDIO_TOOL],
    "Turn 1 exposes the stdio MCP tool with 60s timeout and omits the failed HTTP MCP tool.",
  );

  httpHealthy = true;
  await runTurn(client1, threadId, { model: MODEL, text: "turn 2" });
  assert.deepEqual(
    report.turnTools[1],
    [HTTP_TOOL, STDIO_TOOL],
    "Turn 2 automatically reloads the failed HTTP MCP server and exposes its tool.",
  );
  await stopClients([client1]);

  httpHealthy = false;
  const client2 = await startClient();
  await runCauseEffect(
    client2.request(
      "thread/resume",
      {
        threadId,
        cwd: workspace,
        model: MODEL,
        config: threadConfig,
      },
      (value) => value,
    ),
  );
  await runTurn(client2, threadId, { model: MODEL, text: "resumed turn 1" });
  assert.deepEqual(
    report.turnTools[2],
    [STDIO_TOOL],
    "Resumed Turn 1 records the HTTP MCP startup failure emitted during thread/resume.",
  );

  httpHealthy = true;
  await runTurn(client2, threadId, { model: MODEL, text: "resumed turn 2" });
  assert.deepEqual(
    report.turnTools[3],
    [HTTP_TOOL, STDIO_TOOL],
    "Resumed Turn 2 auto-reloads the failure emitted during thread/resume.",
  );
  await stopClients([client2]);

  httpHealthy = false;
  const client3 = await startClient();
  let failedOnClient3: () => void = () => undefined;
  const waitHttpFailOnClient3 = new Promise<void>((resolveFail) => {
    failedOnClient3 = resolveFail;
  });
  client3.on("notification", (notification: { method: string; params?: unknown }) => {
    if (
      notification.method === "mcpServer/startupStatus/updated" &&
      getString(notification.params, "name") === "openbot_http" &&
      getString(notification.params, "status") === "failed"
    ) {
      failedOnClient3();
    }
  });
  await runCauseEffect(
    client3.request(
      "thread/resume",
      {
        threadId,
        cwd: workspace,
        model: MODEL,
        config: threadConfig,
      },
      (value) => value,
    ),
  );
  let failTimer: ReturnType<typeof setTimeout> | undefined;
  await Promise.race([
    waitHttpFailOnClient3,
    new Promise<never>((_, reject) => {
      failTimer = setTimeout(() => reject(new Error("Codex did not report openbot_http as failed.")), 30_000);
    }),
  ]).finally(() => clearTimeout(failTimer));
  httpHealthy = true;
  assert.ok(client3.reloadMcpServers, "Codex client supports reloadMcpServers.");
  await runCauseEffect(client3.reloadMcpServers());
  await runTurn(client3, threadId, { model: MODEL, text: "explicit reload turn" });
  assert.deepEqual(
    report.turnTools[4],
    [HTTP_TOOL, STDIO_TOOL],
    "Explicit reloadMcpServers recovers the failed HTTP MCP server before the next turn.",
  );

  report.passed = true;
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
  process.exitCode = 1;
} finally {
  await stopClients(clients);
  process.env = saved;
  mcpServer.close();
  responsesServer.close();
  await rm(root, { recursive: true, force: true });
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}${NL}`);
  process.stdout.write(`${report.passed ? "passed" : "failed"}: ${join(OUT, "report.json")}${NL}`);
}
