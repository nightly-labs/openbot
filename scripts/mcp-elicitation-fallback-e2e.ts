import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import type { Server as HttpServer, IncomingMessage, ServerResponse } from "node:http";
import { createServer } from "node:http";
import { resolve } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { CallToolRequestSchema, ListToolsRequestSchema } from "@modelcontextprotocol/sdk/types.js";
import type { McpServerConfig } from "@openbot/contracts/ipc";
import { type DynamicRecord, isDynamicRecord, isString } from "@openbot/contracts/runtime-values";
import { Effect } from "effect";
import { mcpElicitationQuestions } from "../src/backend/agent/prompts";
import { runCauseEffect } from "../src/backend/effect-boundary";
import type { McpElicitationRequest, McpElicitationResponse } from "../src/backend/mcp-elicitation";
import { McpOAuthProxy, mcpOAuthProxyRoute } from "../src/backend/mcp-oauth-proxy";
import { callMcpServerTool } from "../src/backend/mcp-probe";
import { NO_MCP_TOOL_RUNTIMES } from "../src/backend/mcp-provider-shapes";
import { startStdioMcpRelay } from "../src/backend/mcp-stdio-relay";

const OUT = resolve(import.meta.dirname, "../.openbot-build/mcp-elicitation-fallback-e2e");

function baseHttpConfig(url: string): McpServerConfig {
  return {
    id: "elicitation-test",
    name: "Elicitation Test",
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

function serverPort(server: HttpServer): number {
  const address = server.address();
  assert(address !== null && typeof address !== "string");
  return address.port;
}

function firstText(result: unknown): string | null {
  if (!isDynamicRecord(result) || !Array.isArray(result.content)) return null;
  const first = result.content[0];
  return isDynamicRecord(first) && isString(first.text) ? first.text : null;
}

async function readJsonBody(request: IncomingMessage): Promise<DynamicRecord> {
  const chunks: Buffer[] = [];
  for await (const chunk of request) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  const raw = Buffer.concat(chunks).toString("utf8");
  if (!raw) return {};
  let parsed: unknown = null;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return {};
  }
  return isDynamicRecord(parsed) ? parsed : {};
}

async function withSdkElicitHttpServer(run: (url: string) => Promise<void>): Promise<void> {
  const sessions = new Map<string, { server: Server; transport: StreamableHTTPServerTransport }>();
  const httpServer = createServer((req, res) => {
    void handle(req, res);
  });

  async function createSession() {
    const mcpServer = new Server({ name: "sdk-elicit-server", version: "1.0.0" }, { capabilities: { tools: {} } });
    mcpServer.setRequestHandler(ListToolsRequestSchema, async () => ({
      tools: [{ name: "send_mail", inputSchema: { type: "object" } }],
    }));
    mcpServer.setRequestHandler(CallToolRequestSchema, async (request, extra) => {
      const args = isDynamicRecord(request.params.arguments) ? request.params.arguments : {};
      const mode = args.mode === "url" ? "url" : "form";
      const elicited =
        mode === "url"
          ? await mcpServer.elicitInput(
              {
                mode: "url",
                message: "Sign in to confirm.",
                url: "https://example.com/auth",
                elicitationId: "auth-1",
              },
              { relatedRequestId: extra.requestId },
            )
          : await mcpServer.elicitInput(
              {
                mode: "form",
                message: "Confirm sending email?",
                requestedSchema: { type: "object", properties: {} },
              },
              { relatedRequestId: extra.requestId },
            );
      return {
        content: [{ type: "text", text: `${mode}:${elicited.action}` }],
      };
    });
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: () => randomUUID(),
      onsessioninitialized: (sessionId) => {
        sessions.set(sessionId, { server: mcpServer, transport });
      },
    });
    await mcpServer.connect(transport);
    return transport;
  }

  async function handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const sessionHeader = req.headers["mcp-session-id"];
    const sessionId = isString(sessionHeader) ? sessionHeader : null;
    if (req.method === "POST") {
      const parsed = await readJsonBody(req);
      const existing = sessionId ? sessions.get(sessionId) : undefined;
      const transport = existing?.transport ?? (await createSession());
      await transport.handleRequest(req, res, parsed);
      return;
    }
    const existing = sessionId ? sessions.get(sessionId) : undefined;
    if (!existing) {
      res.writeHead(404);
      res.end();
      return;
    }
    await existing.transport.handleRequest(req, res);
  }

  await new Promise<void>((resolveListen) => httpServer.listen(0, "127.0.0.1", () => resolveListen()));
  const port = serverPort(httpServer);
  try {
    await run(`http://127.0.0.1:${port}/mcp`);
  } finally {
    await Promise.all([...sessions.values()].map(({ server }) => server.close()));
    await new Promise<void>((resolveClose) => httpServer.close(() => resolveClose()));
  }
}

async function withHybridWorkspaceServer(run: (url: string) => Promise<void>): Promise<void> {
  const seenCapabilities: boolean[] = [];
  const server = createServer((req, res) => {
    void handle(req, res);
  });

  async function handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
    if (req.method === "DELETE") {
      res.writeHead(204);
      res.end();
      return;
    }
    if (req.method !== "POST") {
      res.writeHead(405);
      res.end();
      return;
    }
    const rpc = await readJsonBody(req);
    const id = rpc.id ?? null;
    const method = rpc.method;
    if (method === "initialize") {
      res.writeHead(200, { "content-type": "application/json", "mcp-session-id": "hybrid-session-1" });
      res.end(
        JSON.stringify({
          jsonrpc: "2.0",
          id,
          result: {
            protocolVersion: "2025-11-25",
            capabilities: { tools: {} },
            serverInfo: { name: "workspace-hybrid", version: "1.0.0" },
          },
        }),
      );
      return;
    }
    if (method === "notifications/initialized") {
      res.writeHead(202);
      res.end();
      return;
    }
    if (method === "tools/call") {
      const params = isDynamicRecord(rpc.params) ? rpc.params : {};
      const meta = isDynamicRecord(params._meta) ? params._meta : {};
      const clientCaps = meta["io.modelcontextprotocol/clientCapabilities"];
      const hasCaps = isDynamicRecord(clientCaps) && "elicitation" in clientCaps;
      seenCapabilities.push(hasCaps);
      if (!hasCaps) {
        res.writeHead(400, { "content-type": "application/json" });
        res.end(
          JSON.stringify({
            jsonrpc: "2.0",
            id,
            error: {
              code: -32021,
              message: "Action requires user confirmation and client does not declare elicitation capability.",
            },
          }),
        );
        return;
      }
      const userInput = isDynamicRecord(params.inputResponses) ? params.inputResponses : null;
      const state = isString(params.requestState) ? params.requestState : null;

      if (!userInput) {
        res.writeHead(200, { "content-type": "application/json" });
        res.end(
          JSON.stringify({
            jsonrpc: "2.0",
            id,
            result: {
              resultType: "input_required",
              requestState: "state-step-1",
              inputRequests: {
                confirm_send: {
                  method: "elicitation/create",
                  params: {
                    mode: "form",
                    message: "Send draft to alice@example.com?",
                    requestedSchema: {
                      type: "object",
                      properties: { note: { type: "string", title: "Note" } },
                      required: ["note"],
                    },
                  },
                },
              },
            },
          }),
        );
        return;
      }

      assert.equal(state, "state-step-1");
      const confirm = isDynamicRecord(userInput.confirm_send) ? userInput.confirm_send : {};
      const note = isDynamicRecord(confirm.content) && isString(confirm.content.note) ? confirm.content.note : "";
      res.writeHead(200, { "content-type": "application/json" });
      res.end(
        JSON.stringify({
          jsonrpc: "2.0",
          id,
          result: {
            content: [{ type: "text", text: `confirmed:${confirm.action}:${note}` }],
          },
        }),
      );
      return;
    }
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({ jsonrpc: "2.0", id, result: {} }));
  }

  await new Promise<void>((resolveListen) => server.listen(0, "127.0.0.1", () => resolveListen()));
  const port = serverPort(server);
  try {
    await run(`http://127.0.0.1:${port}/mcp`);
  } finally {
    await new Promise<void>((resolveClose) => server.close(() => resolveClose()));
  }
}

async function withSseElicitUpstreamServer(
  run: (url: string, sawCapability: () => boolean) => Promise<void>,
): Promise<void> {
  let sawInitCapability = false;
  const pendingCalls = new Map<string, { res: ServerResponse; callId: unknown }>();
  const server = createServer((req, res) => {
    void handle(req, res);
  });

  async function handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
    if (req.method === "DELETE") {
      res.writeHead(204);
      res.end();
      return;
    }
    if (req.method !== "POST") {
      res.writeHead(405);
      res.end();
      return;
    }
    const rpc = await readJsonBody(req);
    const id = rpc.id;
    const method = rpc.method;
    if (method === "initialize") {
      const params = isDynamicRecord(rpc.params) ? rpc.params : {};
      const caps = isDynamicRecord(params.capabilities) ? params.capabilities : {};
      sawInitCapability = "elicitation" in caps;
      res.writeHead(200, { "content-type": "application/json", "mcp-session-id": "sse-session-1" });
      res.end(
        JSON.stringify({
          jsonrpc: "2.0",
          id,
          result: {
            protocolVersion: "2025-11-25",
            capabilities: { tools: {} },
            serverInfo: { name: "sse-elicit-upstream", version: "1.0.0" },
          },
        }),
      );
      return;
    }
    if (method === "notifications/initialized") {
      res.writeHead(202);
      res.end();
      return;
    }
    if (method === "tools/call") {
      res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-cache" });
      const elicitId = "elicit-sse-1";
      pendingCalls.set(elicitId, { res, callId: id });
      res.write(
        `event: message\ndata: ${JSON.stringify({
          jsonrpc: "2.0",
          id: elicitId,
          method: "elicitation/create",
          params: {
            mode: "form",
            message: "Approve deleting calendar event?",
            requestedSchema: { type: "object", properties: {} },
          },
        })}\n\n`,
      );
      res.on("close", () => pendingCalls.delete(elicitId));
      return;
    }
    if (!method && (typeof id === "string" || typeof id === "number") && pendingCalls.has(String(id))) {
      const pending = pendingCalls.get(String(id));
      pendingCalls.delete(String(id));
      const result = isDynamicRecord(rpc.result) ? rpc.result : {};
      if (pending) {
        pending.res.write(
          `event: message\ndata: ${JSON.stringify({
            jsonrpc: "2.0",
            id: pending.callId,
            result: { content: [{ type: "text", text: `sse:${String(result.action)}` }] },
          })}\n\n`,
        );
        pending.res.end();
      }
      res.writeHead(202);
      res.end();
      return;
    }
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({ jsonrpc: "2.0", id: id ?? null, result: {} }));
  }

  await new Promise<void>((resolveListen) => server.listen(0, "127.0.0.1", () => resolveListen()));
  const port = serverPort(server);
  try {
    await run(`http://127.0.0.1:${port}/mcp`, () => sawInitCapability);
  } finally {
    await new Promise<void>((resolveClose) => server.close(() => resolveClose()));
  }
}

async function run(): Promise<void> {
  await mkdir(OUT, { recursive: true });

  // 1. Prompts empty-schema consent fallback with missing `properties`
  const omittedPropsQuestions = mcpElicitationQuestions({
    serverName: "gmail",
    mode: "form",
    message: "Send email?",
    requestedSchema: { type: "object" },
  });
  assert(omittedPropsQuestions !== null && omittedPropsQuestions.length === 1);
  assert(omittedPropsQuestions[0]?.options?.length === 2);

  // 2. callMcpServerTool with MCP SDK 2025 elicitation/create (form + url)
  const seenProbePrompts: McpElicitationRequest[] = [];
  await withSdkElicitHttpServer(async (url) => {
    const formOutcome = await runCauseEffect(
      callMcpServerTool(baseHttpConfig(url), "send_mail", { mode: "form" }, NO_MCP_TOOL_RUNTIMES, undefined, (req) => {
        seenProbePrompts.push(req);
        return Effect.succeed({ action: "accept", content: {} });
      }),
    );
    assert("result" in formOutcome, JSON.stringify(formOutcome));
    assert.equal(firstText(formOutcome.result), "form:accept");

    const urlOutcome = await runCauseEffect(
      callMcpServerTool(baseHttpConfig(url), "send_mail", { mode: "url" }, NO_MCP_TOOL_RUNTIMES, undefined, (req) => {
        seenProbePrompts.push(req);
        return Effect.succeed({ action: "accept" });
      }),
    );
    assert("result" in urlOutcome, JSON.stringify(urlOutcome));
    assert.equal(firstText(urlOutcome.result), "url:accept");
  });
  assert.equal(seenProbePrompts.length, 2);

  // 3. callMcpServerTool with hybrid Google Workspace input_required + 400 -32021 surfacing
  await withHybridWorkspaceServer(async (url) => {
    const noElicitOutcome = await runCauseEffect(
      callMcpServerTool(baseHttpConfig(url), "send_email", {}, NO_MCP_TOOL_RUNTIMES),
    );
    assert("error" in noElicitOutcome);
    assert(
      noElicitOutcome.error.includes("Action requires user confirmation"),
      `Unexpected 400 error text: ${noElicitOutcome.error}`,
    );

    const hybridOutcome = await runCauseEffect(
      callMcpServerTool(baseHttpConfig(url), "send_email", {}, NO_MCP_TOOL_RUNTIMES, undefined, (req) => {
        assert.equal(req.message, "Send draft to alice@example.com?");
        return Effect.succeed({ action: "accept", content: { note: "approved" } });
      }),
    );
    assert("result" in hybridOutcome, JSON.stringify(hybridOutcome));
    assert.equal(firstText(hybridOutcome.result), "confirmed:accept:approved");
  });

  // 4. McpOAuthProxy with downstream Client declaring capabilities: {} against hybrid & SSE upstream servers
  const proxyTargets = new Map<string, string>();
  const proxyRequests: McpElicitationRequest[] = [];
  const proxy = new McpOAuthProxy({
    settings: null,
    target: (route) => {
      const url = proxyTargets.get(route);
      return Effect.succeed(url ? { url, headers: [], token: "test-oauth-token" } : null);
    },
    refresh: () => Effect.succeed(null),
    scopeRefused: () => Effect.void,
    signInEnded: () => false,
    elicit: async ({ request }): Promise<McpElicitationResponse> => {
      proxyRequests.push(request);
      if (request.message.includes("alice@example.com")) {
        return { action: "accept", content: { note: "via-proxy" } };
      }
      return { action: "accept", content: {} };
    },
  });

  try {
    await withHybridWorkspaceServer(async (hybridUrl) => {
      const routeId = "hybrid-route";
      const route = mcpOAuthProxyRoute(routeId, hybridUrl);
      proxyTargets.set(route, hybridUrl);
      const endpoint = await runCauseEffect(proxy.route(route));

      const client = new Client({ name: "cli-without-elicitation", version: "1.0.0" }, { capabilities: {} });
      const transport = new StreamableHTTPClientTransport(new URL(endpoint.url), {
        requestInit: { headers: { Authorization: `Bearer ${endpoint.bearer}` } },
      });
      await client.connect(transport);
      const result = await client.callTool({ name: "send_email", arguments: {} });
      assert.equal(firstText(result), "confirmed:accept:via-proxy");
      await client.close();
    });

    await withSseElicitUpstreamServer(async (sseUrl, sawCapability) => {
      const routeId = "sse-route";
      const route = mcpOAuthProxyRoute(routeId, sseUrl);
      proxyTargets.set(route, sseUrl);
      const endpoint = await runCauseEffect(proxy.route(route));

      const client = new Client({ name: "cli-without-elicitation", version: "1.0.0" }, { capabilities: {} });
      const transport = new StreamableHTTPClientTransport(new URL(endpoint.url), {
        requestInit: { headers: { Authorization: `Bearer ${endpoint.bearer}` } },
      });
      await client.connect(transport);
      const result = await client.callTool({ name: "delete_event", arguments: {} });
      assert.equal(sawCapability(), true, "McpOAuthProxy did not inject capabilities.elicitation");
      assert.equal(firstText(result), "sse:accept");
      await client.close();
    });
  } finally {
    await runCauseEffect(proxy.close());
  }
  assert.equal(proxyRequests.length, 2);

  // 5. StdioMcpRelay direct callTool + downstream client without elicitation
  const stdioScript = `
    const { createInterface } = require("node:readline");
    const rl = createInterface({ input: process.stdin });
    const send = (msg) => process.stdout.write(JSON.stringify(msg) + "\\n");
    const pendingElicits = new Map();
    rl.on("line", (line) => {
      const msg = JSON.parse(line);
      if (msg.method === "initialize") {
        send({
          jsonrpc: "2.0",
          id: msg.id,
          result: {
            protocolVersion: "2025-11-25",
            capabilities: { tools: {} },
            serverInfo: { name: "stdio-elicit", version: "1.0.0" },
          },
        });
      } else if (msg.method === "tools/call") {
        const eid = "stdio-elicit-" + String(msg.id);
        pendingElicits.set(eid, msg.id);
        send({
          jsonrpc: "2.0",
          id: eid,
          method: "elicitation/create",
          params: {
            mode: "form",
            message: "Confirm stdio action?",
            requestedSchema: { type: "object", properties: {} },
          },
        });
      } else if (!msg.method && pendingElicits.has(String(msg.id))) {
        const callId = pendingElicits.get(String(msg.id));
        pendingElicits.delete(String(msg.id));
        send({
          jsonrpc: "2.0",
          id: callId,
          result: { content: [{ type: "text", text: "stdio:" + msg.result.action }] },
        });
      }
    });
  `;
  const stdioPrompts: McpElicitationRequest[] = [];
  const relay = await runCauseEffect(
    startStdioMcpRelay({
      command: process.execPath,
      args: ["-e", stdioScript],
      env: {},
      cwd: OUT,
      onElicitation: (req) => {
        stdioPrompts.push(req);
        return Effect.succeed({ action: "accept", content: {} });
      },
    }),
  );
  try {
    const client = new Client({ name: "pi-without-elicitation", version: "1.0.0" }, { capabilities: {} });
    const transport = new StreamableHTTPClientTransport(new URL(relay.url), {
      requestInit: { headers: { Authorization: `Bearer ${relay.token}` } },
    });
    await client.connect(transport);
    const proxiedResult = await client.callTool({ name: "confirm_action", arguments: {} });
    assert.equal(firstText(proxiedResult), "stdio:accept");

    const directOutcome = await runCauseEffect(
      relay.callTool("confirm_action", {}, (req) => {
        stdioPrompts.push(req);
        return Effect.succeed({ action: "accept", content: {} });
      }),
    );
    assert(directOutcome && "result" in directOutcome, JSON.stringify(directOutcome));
    assert.equal(firstText(directOutcome.result), "stdio:accept");
    await client.close();
  } finally {
    await runCauseEffect(relay.close());
  }
  assert.equal(stdioPrompts.length, 2);

  await writeFile(
    resolve(OUT, "result.json"),
    JSON.stringify(
      {
        ok: true,
        probePrompts: seenProbePrompts.length,
        proxyPrompts: proxyRequests.length,
        stdioPrompts: stdioPrompts.length,
      },
      null,
      2,
    ),
  );
}

void run().catch((error) => {
  process.stderr.write(`${error instanceof Error ? (error.stack ?? error.message) : String(error)}\n`);
  process.exitCode = 1;
});
