import assert from "node:assert/strict";
import { type ChildProcess, execFile, spawn } from "node:child_process";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { createServer as createTcpServer } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import type { McpServerConfig } from "@openbot/contracts/ipc";
import type { AgentClient } from "../src/backend/agent-client";
import { resolveOpencodeCli } from "../src/backend/cli";
import { runCauseEffect } from "../src/backend/effect-boundary";
import type { CustomProviderConfig } from "../src/backend/opencode-config";
import { getArray, getRecord, getString, isRecord } from "../src/backend/protocol";
import { requireProviderDriver } from "../src/backend/provider-drivers";
import { runTurn, stopClients } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/opencode-mcp-call-stall-e2e");
const ENDPOINT = "spark";
const MODEL = "agent-model";
const SERVER = "stall_server";
const TOKEN = "e2e-token";
const IDLE_MS = 3_000;
const NO_ANSWER = `did not answer in ${IDLE_MS / 1000} seconds`;
const SLOW_ANSWER = "slow-answer-ok";
const OPEN_ANSWER = "open-answer-ok";
const TOOLS = ["silent_after_headers", "no_headers", "slow_progress", "partial_event", "answered_stream_open"] as const;
type Tool = (typeof TOOLS)[number];
const run = promisify(execFile);

interface CaseResult {
  tool: Tool;
  toolResult: string | null;
  turnError: string | null;
  status: string | null;
  seconds: number;
}

const report: { passed: boolean; openCodeVersion?: string; cases: CaseResult[]; error?: string } = {
  passed: false,
  cases: [],
};

async function readText(request: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of request) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  return Buffer.concat(chunks).toString("utf8");
}

function sse(response: ServerResponse, delta: unknown, finish: string): void {
  const chunk = (value: unknown, reason: string | null) =>
    `data: ${JSON.stringify({ id: "e2e", object: "chat.completion.chunk", created: 0, model: MODEL, choices: [{ index: 0, delta: value, finish_reason: reason }] })}\n\n`;
  response.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-cache" });
  response.write(chunk(delta, null));
  response.write(chunk({}, finish));
  response.end("data: [DONE]\n\n");
}

const toolResults: string[] = [];
let calls = 0;
const model = createServer((request, response) => {
  void (async () => {
    const parsed = JSON.parse((await readText(request)) || "null");
    const messages = getArray(parsed, "messages");
    const last = messages.at(-1);
    const tools = getArray(parsed, "tools").flatMap((tool) => getString(getRecord(tool, "function"), "name") ?? []);
    if (getString(last, "role") === "tool") {
      const content = isRecord(last) ? last.content : undefined;
      toolResults.push(typeof content === "string" ? content : JSON.stringify(content ?? ""));
      sse(response, { role: "assistant", content: "done" }, "stop");
      return;
    }
    if (!tools.includes("execute")) {
      sse(response, { role: "assistant", content: "Title" }, "stop");
      return;
    }
    const prompt = messages.findLast(
      (message) => getString(message, "role") === "user" && !JSON.stringify(message).includes("<system-update>"),
    );
    const asked = /CALL_TOOL:([a-z_]+)/u.exec(JSON.stringify(prompt ?? ""))?.[1];
    const code = asked
      ? `return JSON.stringify(await tools[${JSON.stringify(SERVER)}][${JSON.stringify(asked)}]({}))`
      : "return 1";
    calls += 1;
    sse(
      response,
      {
        role: "assistant",
        tool_calls: [
          {
            index: 0,
            id: `call_${calls}`,
            type: "function",
            function: { name: "execute", arguments: JSON.stringify({ code }) },
          },
        ],
      },
      "tool_calls",
    );
  })().catch((error: unknown) => {
    response.writeHead(500);
    response.end(String(error));
  });
});

const openStreams = new Set<ServerResponse>();
const upstream = createServer((request, response) => {
  void (async () => {
    if (request.headers.authorization !== `Bearer ${TOKEN}`) {
      response.writeHead(401).end();
      return;
    }
    if (request.method !== "POST") {
      response.writeHead(405).end();
      return;
    }
    const message = JSON.parse((await readText(request)) || "null");
    const id = message?.id;
    if (id === undefined) {
      response.writeHead(202).end();
      return;
    }
    const method = getString(message, "method");
    const json = (result: unknown) => {
      response.writeHead(200, { "content-type": "application/json" });
      response.end(JSON.stringify({ jsonrpc: "2.0", id, result }));
    };
    if (method === "initialize") {
      json({
        protocolVersion: getString(getRecord(message, "params"), "protocolVersion"),
        capabilities: { tools: {} },
        serverInfo: { name: SERVER, version: "1" },
      });
      return;
    }
    if (method === "tools/list") {
      json({
        tools: TOOLS.map((name) => ({
          name,
          description: `Test tool ${name}.`,
          inputSchema: { type: "object", properties: {} },
        })),
      });
      return;
    }
    if (method !== "tools/call") {
      json({});
      return;
    }
    const tool = getString(getRecord(message, "params"), "name");
    const progressToken = getRecord(getRecord(message, "params"), "_meta")?.progressToken;
    if (tool === "no_headers") {
      openStreams.add(response);
      return;
    }
    response.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-cache" });
    response.flushHeaders();
    openStreams.add(response);
    if (tool === "silent_after_headers") {
      const ping = setInterval(() => {
        response.write(": pi");
        setTimeout(() => response.write("ng\n\n"), 100);
      }, 1_000);
      response.once("close", () => clearInterval(ping));
      return;
    }
    if (tool === "partial_event") {
      response.write('event: message\ndata: {"jsonrpc":"2.0","method":"notifications/progress","par');
      return;
    }
    if (tool === "answered_stream_open") {
      const answer = { jsonrpc: "2.0", id, result: { content: [{ type: "text", text: OPEN_ANSWER }] } };
      response.write(`event: message\ndata: ${JSON.stringify(answer)}\n\n`);
      const ping = setInterval(() => response.write(": ping\n\n"), 1_000);
      response.once("close", () => clearInterval(ping));
      return;
    }
    let sent = 0;
    const progress = setInterval(() => {
      sent += 1;
      if (sent <= 6) {
        const notification = {
          jsonrpc: "2.0",
          method: "notifications/progress",
          params: { progressToken, progress: sent },
        };
        response.write(`event: message\ndata: ${JSON.stringify(notification)}\n\n`);
        return;
      }
      clearInterval(progress);
      const answer = { jsonrpc: "2.0", id, result: { content: [{ type: "text", text: SLOW_ANSWER }] } };
      response.end(`event: message\ndata: ${JSON.stringify(answer)}\n\n`);
    }, 1_000);
    response.once("close", () => clearInterval(progress));
  })().catch((error: unknown) => {
    if (!response.headersSent) response.writeHead(500);
    response.end(String(error));
  });
});

async function freePort(): Promise<number> {
  const probe = createTcpServer();
  await new Promise<void>((listening) => probe.listen(0, "127.0.0.1", listening));
  const address = probe.address();
  await new Promise<void>((closed) => probe.close(() => closed()));
  if (!address || typeof address === "string") throw new Error("The port probe has no port.");
  return address.port;
}

const root = await mkdtemp(join(tmpdir(), "openbot-opencode-mcp-call-stall-"));
const clients: AgentClient[] = [];
const proxyHosts: ChildProcess[] = [];
let cliPath: string | null = null;

const PROXY_HOST = `
import { Effect } from "effect";
import { runCauseEffect } from ${JSON.stringify(resolve(import.meta.dirname, "../src/backend/effect-boundary.ts"))};
import { McpOAuthProxy } from ${JSON.stringify(resolve(import.meta.dirname, "../src/backend/mcp-oauth-proxy.ts"))};
const [url, token, idle] = process.argv.slice(2);
const proxy = new McpOAuthProxy({
  settings: null,
  target: () => Effect.succeed({ url, headers: [], token }),
  refresh: () => Effect.succeed(null),
  scopeRefused: () => Effect.void,
  signInEnded: () => false,
  callIdleMs: Number(idle),
});
const route = await runCauseEffect(proxy.route("0123456789abcdef0123456789abcdef"));
process.stdout.write("ROUTE " + JSON.stringify(route) + "\\n");
`;

async function startNodeProxy(): Promise<{ url: string; bearer: string }> {
  const folder = join(OUT, "proxy-host");
  await mkdir(folder, { recursive: true });
  const entry = join(folder, "entry.ts");
  await writeFile(entry, PROXY_HOST);
  const built = await Bun.build({ entrypoints: [entry], outdir: folder, target: "node", format: "esm" });
  const output = built.outputs[0]?.path;
  if (!built.success || !output) throw new Error(`The proxy host did not build: ${built.logs.join("\n")}`);
  const host = spawn("node", [output, `http://127.0.0.1:${upstreamPort()}/mcp`, TOKEN, String(IDLE_MS)], {
    stdio: ["ignore", "pipe", "inherit"],
  });
  proxyHosts.push(host);
  return await new Promise((started, failed) => {
    let text = "";
    host.stdout?.on("data", (chunk: Buffer) => {
      text += chunk.toString("utf8");
      const line = text.split("\n").find((entry) => entry.startsWith("ROUTE "));
      if (line) started(JSON.parse(line.slice("ROUTE ".length)));
    });
    host.once("exit", (code) => failed(new Error(`The Node proxy host exited with code ${code}.`)));
  });
}
function upstreamPort(): number {
  const address = upstream.address();
  if (!address || typeof address === "string") throw new Error("The fake MCP server has no port.");
  return address.port;
}
try {
  await new Promise<void>((listening) => model.listen(0, "127.0.0.1", listening));
  await new Promise<void>((listening) => upstream.listen(0, "127.0.0.1", listening));
  const address = model.address();
  if (!address || typeof address === "string") throw new Error("The fake endpoint has no port.");
  for (const [name, folder] of [
    ["HOME", "home"],
    ["XDG_CONFIG_HOME", "config"],
    ["XDG_DATA_HOME", "data"],
    ["XDG_STATE_HOME", "state"],
    ["XDG_CACHE_HOME", "cache"],
  ] as const) {
    process.env[name] = join(root, folder);
    await mkdir(join(root, folder), { recursive: true });
  }
  const workspace = join(root, "workspace");
  await mkdir(workspace, { recursive: true });
  const endpoint: CustomProviderConfig = {
    id: ENDPOINT,
    name: "Spark",
    baseUrl: `http://127.0.0.1:${address.port}/v1`,
    apiKey: null,
    headers: [],
    models: [{ id: MODEL, name: "Agent model" }],
  };
  const route = await startNodeProxy();
  const server: McpServerConfig = {
    id: "mcp-stall-e2e",
    name: SERVER,
    transport: "http",
    enabled: true,
    command: "",
    args: [],
    env: [],
    envPassthrough: [],
    workingDirectory: "",
    url: route.url,
    headers: [{ key: "Authorization", value: `Bearer ${route.bearer}` }],
  };

  const cli = await runCauseEffect(resolveOpencodeCli({ bundledExecutable: process.env.OPENCODE_CLI }));
  report.openCodeVersion = cli.version;
  cliPath = cli.executable;
  await run(cli.executable, ["service", "set", "port", String(await freePort())], { env: process.env });
  const client = requireProviderDriver("opencode").createClient(cli, 120_000, {
    apiKey: () => null,
    customProviders: () => [endpoint],
    mcpServers: () => [server],
    providerStateDirectory: join(root, "provider-state"),
  });
  clients.push(client);
  client.start();
  const started = await runCauseEffect(
    client.request(
      "thread/start",
      { cwd: workspace, model: `${ENDPOINT}/${MODEL}`, openbotAgentId: "agent-e2e" },
      (value) => value,
    ),
  );
  const thread = getString(getRecord(started, "thread"), "id");
  if (!thread) throw new Error("thread/start answers no thread id.");
  const warmup = await runTurn(client, thread, { text: "Get ready.", timeoutMs: 120_000 });
  assert.equal(warmup.error, null, `The first turn failed: ${warmup.error}`);

  for (const tool of TOOLS) {
    const before = toolResults.length;
    const startedAt = Date.now();
    const turn = await runTurn(client, thread, { text: `CALL_TOOL:${tool}`, timeoutMs: 120_000 });
    report.cases.push({
      tool,
      toolResult: toolResults[before] ?? null,
      turnError: turn.error,
      status: turn.status,
      seconds: (Date.now() - startedAt) / 1000,
    });
  }
  for (const result of report.cases) {
    assert.equal(result.status, "completed", `The ${result.tool} turn did not complete: ${result.turnError}`);
    assert.ok(result.seconds < 60, `The ${result.tool} turn took ${result.seconds} s.`);
  }
  const [silent, noHeaders, slow, partial, answered] = report.cases;
  assert.ok(silent?.toolResult?.includes(NO_ANSWER), `A call with only keepalives must fail: ${silent?.toolResult}`);
  assert.ok(noHeaders?.toolResult?.includes(NO_ANSWER), `A call with no headers must fail: ${noHeaders?.toolResult}`);
  assert.ok(slow?.toolResult?.includes(SLOW_ANSWER), `Progress must keep a slow call open: ${slow?.toolResult}`);
  assert.ok(partial?.toolResult?.includes(NO_ANSWER), `A call cut in an event must fail: ${partial?.toolResult}`);
  assert.ok(
    answered?.toolResult?.includes(OPEN_ANSWER),
    `An answer on an open stream must arrive: ${answered?.toolResult}`,
  );
  assert.ok(!answered?.toolResult?.includes(NO_ANSWER), "An answered call must not get the stall error.");
  report.passed = true;
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
  process.exitCode = 1;
} finally {
  await stopClients(clients);
  if (cliPath) await run(cliPath, ["service", "stop"], { env: process.env }).catch(() => undefined);
  for (const host of proxyHosts) host.kill();
  for (const stream of openStreams) stream.destroy();
  model.close();
  upstream.close();
  await rm(root, { recursive: true, force: true });
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`${report.passed ? "passed" : "failed"}: ${join(OUT, "report.json")}\n`);
  process.exit();
}
