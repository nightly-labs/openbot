import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { Effect } from "effect";
import { z } from "zod";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { type DynamicToolNamespace, LocalMcpBridge, type LocalMcpSession } from "../src/backend/local-mcp-bridge";
import { isRecord } from "../src/backend/protocol";

// Gemini's Antigravity speaks MCP 2026-07-28: it opens each server with a stateless
// `server/discover` and sends no `initialize`. This drives the bridge the same way.

const OUT = resolve(import.meta.dirname, "../.openbot-build/acp-mcp-modern-discover-e2e");
const MODERN = "2026-07-28";

const ResultSchema = z.looseObject({
  resultType: z.optional(z.string()),
  supportedVersions: z.optional(z.array(z.string())),
  capabilities: z.optional(z.looseObject({ tools: z.optional(z.looseObject({})) })),
  instructions: z.optional(z.string()),
  _meta: z.optional(
    z.looseObject({ "io.modelcontextprotocol/serverInfo": z.optional(z.looseObject({ name: z.string() })) }),
  ),
  tools: z.optional(z.array(z.looseObject({ name: z.string() }))),
  content: z.optional(z.array(z.looseObject({ type: z.string(), text: z.optional(z.string()) }))),
});

const ReplySchema = z.looseObject({
  result: z.optional(ResultSchema),
  error: z.optional(z.looseObject({ code: z.number(), message: z.string() })),
});

type Reply = z.infer<typeof ReplySchema>;

type Result = z.infer<typeof ResultSchema>;

interface Exchange {
  method: string;
  version: string;
  status: number;
  body: Reply;
}

interface Report {
  passed: boolean;
  exchanges: Exchange[];
  legacyCall?: string;
  requests?: string[];
}

const namespace: DynamicToolNamespace = {
  type: "namespace",
  name: "openbot",
  description: "OpenBot tools.",
  tools: [{ type: "function", name: "whoami", inputSchema: { type: "object", properties: {} } }],
};

const report: Report = { passed: false, exchanges: [] };
const bridge = new LocalMcpBridge();

function authorization(session: LocalMcpSession): string {
  const header = session.servers[0]?.headers.find((candidate) => candidate.name === "Authorization");
  assert.ok(header, "The session's server carries a token.");
  return header.value;
}

function jsonRpcBody(text: string): Reply {
  const data = text
    .split("\n")
    .filter((line) => line.startsWith("data:"))
    .map((line) => line.slice(5).trim())
    .find((line) => line.length > 0);
  return ReplySchema.parse(JSON.parse(data ?? text));
}

async function send(session: LocalMcpSession, version: string, method: string, tool?: string): Promise<Exchange> {
  const server = session.servers[0];
  assert.ok(server);
  const response = await fetch(server.url, {
    method: "POST",
    headers: {
      Authorization: authorization(session),
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
      "MCP-Protocol-Version": version,
      "Mcp-Method": method,
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: `${method}-1`,
      method,
      params: {
        ...(tool === undefined ? {} : { name: tool, arguments: {} }),
        _meta: {
          "io.modelcontextprotocol/protocolVersion": version,
          "io.modelcontextprotocol/clientInfo": { name: "e2e-modern", version: "1.0.0" },
          "io.modelcontextprotocol/clientCapabilities": {},
        },
      },
    }),
  });
  const exchange = { method, version, status: response.status, body: jsonRpcBody(await response.text()) };
  report.exchanges.push(exchange);
  return exchange;
}

function resultOf(exchange: Exchange): Result {
  assert.equal(exchange.status, 200, `${exchange.method} answers 200: ${JSON.stringify(exchange.body)}`);
  assert.ok(exchange.body.result, `${exchange.method} returns a result.`);
  return exchange.body.result;
}

try {
  const session = await runCauseEffect(
    bridge.createSession(
      "thread-gemini",
      [namespace],
      () => "turn-gemini",
      (call) => Effect.succeed({ success: true, contentItems: [{ type: "inputText" as const, text: call.threadId }] }),
    ),
  );
  const from = Date.now();

  const discovered = resultOf(await send(session, MODERN, "server/discover"));
  assert.equal(discovered.resultType, "complete", "Discovery is complete.");
  assert.deepEqual(discovered.supportedVersions, [MODERN], "Discovery names the modern version.");
  assert.ok(discovered.capabilities?.tools, "Discovery offers tools.");
  assert.equal(discovered.instructions, "OpenBot tools.", "Discovery carries the namespace description.");
  assert.equal(
    discovered._meta?.["io.modelcontextprotocol/serverInfo"]?.name,
    "openbot",
    "Discovery names the server.",
  );

  const listed = resultOf(await send(session, MODERN, "tools/list"));
  assert.equal(listed.resultType, "complete", "The modern tool list is complete.");
  assert.ok(
    listed.tools?.some((tool) => tool.name === "whoami"),
    "A modern client lists OpenBot's tools without initialize.",
  );
  assert.equal(session.trace(from).servers[0]?.listed, true, "The bridge counts the modern tool list.");

  const called = resultOf(await send(session, MODERN, "tools/call", "whoami"));
  assert.equal(called.resultType, "complete", "The modern tool result is complete.");
  assert.equal(called.content?.[0]?.text, "thread-gemini", "A modern client calls OpenBot's tools.");

  const unknown = await send(session, "2099-01-01", "tools/list");
  assert.equal(unknown.status, 400, "A version that the bridge does not know is still refused.");

  const server = session.servers[0];
  assert.ok(server);
  const client = new Client({ name: "e2e-legacy", version: "1.0.0" });
  try {
    await client.connect(
      new StreamableHTTPClientTransport(new URL(server.url), {
        requestInit: { headers: { Authorization: authorization(session) } },
      }),
    );
    const legacy = await client.callTool({ name: "whoami", arguments: {} });
    const legacyContent = Array.isArray(legacy.content) ? legacy.content[0] : undefined;
    report.legacyCall = isRecord(legacyContent) && typeof legacyContent.text === "string" ? legacyContent.text : "";
    assert.equal(report.legacyCall, "thread-gemini", "A client with initialize still calls OpenBot's tools.");
    assert.ok(!("resultType" in legacy), "A legacy result has no modern fields.");
  } finally {
    await client.close().catch(() => undefined);
  }

  report.requests = session.trace(from).servers[0]?.requests;
  for (const expected of [/ POST server\/discover 200 in \d+ms$/, / POST initialize 200 in \d+ms$/])
    assert.ok(
      report.requests?.some((request) => expected.test(request)),
      `The trace has a request like ${expected}: ${report.requests?.join("; ")}`,
    );
  session.close();
  report.passed = true;
} finally {
  await runCauseEffect(bridge.close());
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
}
