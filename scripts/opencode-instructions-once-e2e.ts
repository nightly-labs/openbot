import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { createServer as createTcpServer } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import type { AgentClient } from "../src/backend/agent-client";
import { resolveOpencodeCli } from "../src/backend/cli";
import { runCauseEffect } from "../src/backend/effect-boundary";
import type { CustomProviderConfig } from "../src/backend/opencode-config";
import { getArray, getRecord, getString, isRecord } from "../src/backend/protocol";
import { requireProviderDriver } from "../src/backend/provider-drivers";
import { runTurn, stopClients } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/opencode-instructions-once");
const ENDPOINT = "spark";
const MODEL = "agent-model";
const TAG = "<openbot-developer-instructions>";
const INSTRUCTIONS = "You are a teammate in OpenBot. Answer in one short sentence.";
const run = promisify(execFile);

type Answer = "failure-after-text" | "failure" | "text";

interface ModelRequest {
  session: string | null;
  userMessages: number;
  instructionBlocks: number;
  answered: Answer;
}

interface Case {
  name: string;
  setupAnswer: Answer;
  expectedBlocks: number;
  requests: ModelRequest[];
  turns: Array<{ text: string; reply: string; error: string | null; status: string | null }>;
}

interface Report {
  passed: boolean;
  openCodeVersion?: string;
  cases: Case[];
  error?: string;
}

const report: Report = {
  passed: false,
  cases: [
    {
      name: "setup fails after an update",
      setupAnswer: "failure-after-text",
      expectedBlocks: 1,
      requests: [],
      turns: [],
    },
    { name: "setup fails with no update", setupAnswer: "failure", expectedBlocks: 2, requests: [], turns: [] },
  ],
};
let current: Case | undefined;

function messageText(message: unknown): string {
  const content = isRecord(message) ? message.content : undefined;
  if (typeof content === "string") return content;
  return getArray({ content }, "content")
    .map((part) => getString(part, "text") ?? "")
    .join("\n");
}

interface ChatRequest {
  tools: number;
  userTexts: string[];
}

async function readChatRequest(request: IncomingMessage): Promise<ChatRequest> {
  const chunks: Buffer[] = [];
  for await (const chunk of request) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  const text = Buffer.concat(chunks).toString("utf8");
  const body = text ? JSON.parse(text) : null;
  return {
    tools: getArray(body, "tools").length,
    userTexts: getArray(body, "messages")
      .filter((message) => getString(message, "role") === "user")
      .map(messageText),
  };
}

const chunk = (delta: unknown, reason: string | null) =>
  `data: ${JSON.stringify({ id: "e2e", object: "chat.completion.chunk", created: 0, model: MODEL, choices: [{ index: 0, delta, finish_reason: reason }] })}\n\n`;

function sse(response: ServerResponse, content: string): void {
  response.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-cache" });
  response.write(chunk({ role: "assistant", content }, null));
  response.write(chunk({}, "stop"));
  response.end("data: [DONE]\n\n");
}

function failAfterText(response: ServerResponse): void {
  response.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-cache" });
  response.write(chunk({ role: "assistant", content: "Hello" }, null));
  response.end(
    `data: ${JSON.stringify({ error: { message: "Bad request for the test", type: "invalid_request_error" } })}\n\n`,
  );
}

function fail(response: ServerResponse): void {
  response.writeHead(400, { "content-type": "application/json" });
  response.end(JSON.stringify({ error: { message: "Bad request for the test", type: "invalid_request_error" } }));
}
const model = createServer((request, response) => {
  void (async () => {
    const { tools, userTexts } = await readChatRequest(request);
    if (tools === 0) {
      sse(response, "Title");
      return;
    }
    const instructionBlocks = userTexts.reduce((count, text) => count + text.split(TAG).length - 1, 0);
    if (!current) throw new Error("No test case is running.");
    const answered: Answer = current.requests.length === 0 ? current.setupAnswer : "text";
    current.requests.push({
      session: typeof request.headers["x-opencode-session"] === "string" ? request.headers["x-opencode-session"] : null,
      userMessages: userTexts.length,
      instructionBlocks,
      answered,
    });
    if (answered === "failure-after-text") failAfterText(response);
    else if (answered === "failure") fail(response);
    else sse(response, "Done.");
  })().catch((error: unknown) => {
    response.writeHead(500);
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

const root = await mkdtemp(join(tmpdir(), "openbot-opencode-instructions-once-"));
const clients: AgentClient[] = [];
let cliPath: string | null = null;
try {
  await new Promise<void>((listening) => model.listen(0, "127.0.0.1", listening));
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

  const cli = await runCauseEffect(resolveOpencodeCli({ bundledExecutable: process.env.OPENCODE_CLI }));
  report.openCodeVersion = cli.version;
  cliPath = cli.executable;
  await run(cli.executable, ["service", "set", "port", String(await freePort())], { env: process.env });

  const client = requireProviderDriver("opencode").createClient(cli, 120_000, {
    apiKey: () => null,
    customProviders: () => [endpoint],
    mcpServers: () => [],
    providerStateDirectory: join(root, "provider-state"),
  });
  clients.push(client);
  client.start();

  for (const testCase of report.cases) {
    current = testCase;
    const started = await runCauseEffect(
      client.request(
        "thread/start",
        { cwd: workspace, model: `${ENDPOINT}/${MODEL}`, developerInstructions: INSTRUCTIONS },
        (value) => value,
      ),
    );
    const thread = getString(getRecord(started, "thread"), "id");
    if (!thread) throw new Error("thread/start answers no thread id.");
    for (const text of ["Welcome the user.", "What can you do?"]) {
      const turn = await runTurn(client, thread, { text, timeoutMs: 180_000 });
      testCase.turns.push({ text, ...turn });
    }
    const [setup, first] = testCase.turns;
    assert.equal(setup?.status, "failed", `${testCase.name}: the setup turn must fail.`);
    assert.equal(first?.status, "completed", `${testCase.name}: the first user turn failed: ${first?.error}`);
    const [failed, answered] = testCase.requests;
    assert.ok(failed && answered, `${testCase.name}: OpenCode must call the model for both turns.`);
    assert.equal(answered.session, failed.session, `${testCase.name}: both turns must run in one OpenCode session.`);
    assert.equal(answered.userMessages, 2, `${testCase.name}: OpenCode must keep the failed setup message.`);
    assert.equal(failed.instructionBlocks, 1, `${testCase.name}: the setup message must carry the instructions.`);
    assert.equal(
      answered.instructionBlocks,
      testCase.expectedBlocks,
      `${testCase.name}: the session must hold ${testCase.expectedBlocks} instructions block(s).`,
    );
  }
  report.passed = true;
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
  process.exitCode = 1;
} finally {
  await stopClients(clients);
  if (cliPath) await run(cliPath, ["service", "stop"], { env: process.env }).catch(() => undefined);
  model.closeAllConnections();
  await new Promise<void>((closed) => model.close(() => closed()));
  await rm(root, { recursive: true, force: true });
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`${report.passed ? "passed" : "failed"}: ${join(OUT, "report.json")}\n`);
}
