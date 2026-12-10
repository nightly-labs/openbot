import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { createServer, type Socket } from "node:net";
import { join, resolve } from "node:path";
import { Effect } from "effect";
import { GITHUB_TOOL_SERVER_NETWORK_FAILURE } from "../src/backend/mcp-probe";
import { GitHubMcpProxy } from "../src/main/github-mcp-proxy";

const OUT = resolve(import.meta.dirname, "../.openbot-build/github-mcp-proxy-stall-e2e");
const AGENT_MCP_TIMEOUT_MS = 60_000;
const SECRET = "github-mcp-proxy-stall-e2e";

interface Attempt {
  status: number | null;
  body: string;
  elapsedMs: number;
}

interface Report {
  passed: boolean;
  attempts: Attempt[];
  upstreamConnections: number;
  upstreamConnectionsClosed: number;
  error?: string;
}

const sockets = new Set<Socket>();
let closed = 0;
const silentUpstream = createServer((socket) => {
  sockets.add(socket);
  socket.on("data", () => undefined);
  socket.once("close", () => {
    closed += 1;
    sockets.delete(socket);
  });
});
await new Promise<void>((done) => silentUpstream.listen(0, "127.0.0.1", done));
const upstreamAddress = silentUpstream.address();
assert(upstreamAddress && typeof upstreamAddress !== "string");

let connections = 0;
silentUpstream.on("connection", () => {
  connections += 1;
});

const proxy = new GitHubMcpProxy({
  upstreamUrl: `http://127.0.0.1:${upstreamAddress.port}/mcp/`,
  secret: () => SECRET,
  userToken: () => Effect.succeed("user-token"),
  botToken: () => null,
  writeBotToken: () => Effect.succeed(null),
  appRepository: () => false,
  login: () => null,
  canRead: () => Effect.succeed(null),
  refused: () => Effect.void,
});
const port = await Effect.runPromise(proxy.start(null));

async function initialize(): Promise<Attempt> {
  const started = performance.now();
  const response = await fetch(`http://127.0.0.1:${port}/mcp`, {
    method: "POST",
    headers: {
      authorization: `Bearer ${SECRET}`,
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 0,
      method: "initialize",
      params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "stall-e2e", version: "1" } },
    }),
    signal: AbortSignal.timeout(AGENT_MCP_TIMEOUT_MS),
  }).then(
    async (answer) => ({ status: answer.status, body: await answer.text() }),
    (error: unknown) => ({ status: null, body: error instanceof Error ? error.name : String(error) }),
  );
  return { ...response, elapsedMs: Math.round(performance.now() - started) };
}

const report: Report = { passed: false, attempts: [], upstreamConnections: 0, upstreamConnectionsClosed: 0 };
try {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const result = await initialize();
    report.attempts.push(result);
    assert.equal(result.status, 502, `attempt ${attempt + 1} did not answer before the agent limit`);
    assert.equal(JSON.parse(result.body).error, GITHUB_TOOL_SERVER_NETWORK_FAILURE);
    assert(result.elapsedMs < AGENT_MCP_TIMEOUT_MS / 2, `attempt ${attempt + 1} took ${result.elapsedMs} ms`);
  }
  report.upstreamConnections = connections;
  report.upstreamConnectionsClosed = closed;
  assert(connections >= 2, "the second attempt did not open a new upstream connection");
  assert(closed >= 1, "the timed-out upstream connection stayed open");
  report.passed = true;
} catch (error) {
  report.error = error instanceof Error ? error.message : String(error);
} finally {
  await Effect.runPromise(proxy.stop());
  for (const socket of sockets) socket.destroy();
  silentUpstream.close();
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
}

process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
process.exit(report.passed ? 0 : 1);
