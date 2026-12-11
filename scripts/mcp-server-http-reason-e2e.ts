import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { join, resolve } from "node:path";
import type { McpServerConfig } from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { Effect } from "effect";
import { inspectMcpServer } from "../src/backend/mcp-probe";

const REPORT_DIR = resolve(import.meta.dirname, "..", ".openbot-build", "mcp-server-http-reason");
const SAVED_KEY = "sk-saved-key-7Hq2Zp91";

interface Answer {
  status: number;
  type: string;
  body: string;
}

let answer: Answer = { status: 400, type: "text/plain", body: "" };
const server = createServer((request, response) => {
  request.resume();
  request.on("end", () => {
    response.writeHead(answer.status, { "content-type": answer.type });
    response.end(answer.body);
  });
});
await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
const address = server.address();
if (address === null || typeof address === "string") throw new Error("The fake MCP server has no port.");

const config: McpServerConfig = {
  id: "mcp-server-http-reason",
  name: "mcp-server-http-reason",
  enabled: true,
  transport: "http",
  url: `http://127.0.0.1:${address.port}/mcp`,
  headers: [{ key: "X-Api-Key", value: SAVED_KEY }],
  command: "",
  args: [],
  env: [],
  envPassthrough: [],
  workingDirectory: "",
};

const withReason = (reason: string) => sourceText("error.backend.mcpServerHttpStatusReason", { count: 400, reason });
const bare = sourceText("error.backend.mcpServerHttpStatus", { count: 400 });
const longWords = Array.from({ length: 60 }, (_, index) => `word${index}`).join(" ");

const cases: Array<{ name: string; answer: Answer; error: string }> = [
  {
    name: "OAuth error description",
    answer: {
      status: 400,
      type: "application/json",
      body: JSON.stringify({ error: "invalid_request", error_description: "app_not_approved_for_mcp" }),
    },
    error: withReason("app_not_approved_for_mcp"),
  },
  {
    name: "OAuth error code only",
    answer: { status: 400, type: "application/json", body: JSON.stringify({ ok: false, error: "invalid_auth" }) },
    error: withReason("invalid_auth"),
  },
  {
    name: "OAuth error code with an empty description",
    answer: {
      status: 400,
      type: "application/json",
      body: JSON.stringify({ error: "invalid_client", error_description: "" }),
    },
    error: withReason("invalid_client"),
  },
  {
    name: "OAuth error code with a null description",
    answer: {
      status: 400,
      type: "application/json",
      body: JSON.stringify({ error: "invalid_request", error_description: null }),
    },
    error: withReason("invalid_request"),
  },
  {
    name: "error object with no message",
    answer: {
      status: 400,
      type: "application/json",
      body: JSON.stringify({ error: { code: 7 }, error_description: "Scope missing" }),
    },
    error: withReason("Scope missing"),
  },
  {
    name: "JSON-RPC error",
    answer: {
      status: 400,
      type: "application/json",
      body: JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32600, message: "Client is not allowed" } }),
    },
    error: withReason("Client is not allowed"),
  },
  {
    name: "JSON with no known reason",
    answer: { status: 400, type: "application/json", body: JSON.stringify({ detail: { nested: true } }) },
    error: bare,
  },
  {
    name: "first line of plain text",
    answer: { status: 400, type: "text/plain", body: "Missing team_id parameter\nTrace: abc\u0007" },
    error: withReason("Missing team_id parameter"),
  },
  {
    name: "HTML page",
    answer: { status: 400, type: "text/html", body: "<!DOCTYPE html><html><body>Bad Request</body></html>" },
    error: bare,
  },
  { name: "empty body", answer: { status: 400, type: "text/plain", body: "" }, error: bare },
  {
    name: "saved key in the reason",
    answer: { status: 400, type: "text/plain", body: `The key ${SAVED_KEY} is not allowed here` },
    error: withReason("The key ••• is not allowed here"),
  },
  {
    name: "long text cut at a space",
    answer: { status: 400, type: "text/plain", body: longWords },
    error: withReason(`${longWords.slice(0, longWords.lastIndexOf(" ", 200))}…`),
  },
  {
    name: "long text with no space",
    answer: { status: 400, type: "text/plain", body: "x".repeat(300) },
    error: bare,
  },
  {
    name: "refused key keeps its next step",
    answer: { status: 403, type: "application/json", body: JSON.stringify({ error: "forbidden" }) },
    error: sourceText("error.backend.mcpServerHttpCredentials", { status: 403 }),
  },
];

const results = [];
try {
  for (const testCase of cases) {
    answer = testCase.answer;
    const outcome = await Effect.runPromise(inspectMcpServer(config, 10_000));
    results.push({ name: testCase.name, status: testCase.answer.status, error: outcome.error });
    assert.equal(outcome.error, testCase.error, testCase.name);
    assert.ok(!outcome.error?.includes(SAVED_KEY), `${testCase.name}: the saved key is not shown`);
  }
} finally {
  server.close();
  await mkdir(REPORT_DIR, { recursive: true });
  await writeFile(join(REPORT_DIR, "report.json"), `${JSON.stringify({ results }, null, 2)}\n`);
}
process.stdout.write(
  `mcp-server-http-reason-e2e: ${results.length} cases passed. Report: ${join(REPORT_DIR, "report.json")}\n`,
);
