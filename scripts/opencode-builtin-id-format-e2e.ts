import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { openCodeConfigEnv } from "../src/backend/opencode-config";

const OUT = resolve(import.meta.dirname, "../.openbot-build/opencode-builtin-id-format-e2e");
const binaryArgument = process.argv[2] ?? process.env.OPENBOT_OPENCODE_PATH;
if (!binaryArgument) throw new Error("Give the OpenCode binary as the first argument or in OPENBOT_OPENCODE_PATH.");
const binary: string = binaryArgument;

const API_KEY = "custom-test-key";
const root = await mkdtemp(join(tmpdir(), "openbot-opencode-builtin-id-"));

interface CapturedRequest {
  readonly path: string;
  readonly status: number;
  readonly authorization: string | null;
}
const requests: CapturedRequest[] = [];

function chatStream(response: ServerResponse, model: string): void {
  const chunk = (delta: unknown, finish: string | null) => ({
    id: "c1",
    object: "chat.completion.chunk",
    created: 0,
    model,
    choices: [{ index: 0, delta, finish_reason: finish }],
  });
  response.writeHead(200, { "content-type": "text/event-stream" });
  for (const data of [
    chunk({ role: "assistant", content: "ok" }, null),
    { ...chunk({}, "stop"), usage: { prompt_tokens: 10, completion_tokens: 1, total_tokens: 11 } },
  ])
    response.write(`data: ${JSON.stringify(data)}\n\n`);
  response.end("data: [DONE]\n\n");
}

function answer(request: IncomingMessage, response: ServerResponse, body: string): void {
  const path = request.url ?? "";
  const authorization = request.headers.authorization ?? null;
  if (path.endsWith("/chat/completions")) {
    requests.push({ path, status: 200, authorization });
    chatStream(response, body ? String(JSON.parse(body).model) : "");
    return;
  }
  requests.push({ path, status: 404, authorization });
  response.writeHead(404).end("404 page not found");
}

const server = createServer((request, response) => {
  let body = "";
  request.on("data", (chunk) => {
    body += chunk;
  });
  request.on("end", () => answer(request, response, body));
});
await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
const address = server.address();
assert.ok(address && typeof address === "object", "the fake server has no port");
const baseUrl = `http://127.0.0.1:${address.port}/v1`;

function configFor(providerId: string, modelId: string): string {
  const content = openCodeConfigEnv(
    {},
    () => [
      {
        id: providerId,
        name: "MiniMax",
        baseUrl,
        apiKey: API_KEY,
        models: [{ id: modelId, name: modelId }],
        headers: [],
      },
    ],
    null,
  ).OPENCODE_CONFIG_CONTENT;
  assert.ok(content, "no OpenCode config layer");
  return content;
}

async function runOpenCode(
  content: string,
  name: string,
  model: string,
): Promise<{ readonly code: number | null; readonly stderr: string }> {
  const home = join(root, name);
  mkdirSync(home, { recursive: true });
  const child = spawn(binary, ["run", "--standalone", "--model", model, "Say ok."], {
    cwd: home,
    env: {
      PATH: process.env.PATH,
      HOME: home,
      XDG_CONFIG_HOME: join(home, ".config"),
      XDG_DATA_HOME: join(home, ".local/share"),
      XDG_CACHE_HOME: join(home, ".cache"),
      XDG_STATE_HOME: join(home, ".local/state"),
      OPENCODE_CONFIG_CONTENT: content,
      OPENCODE_DISABLE_AUTOUPDATE: "1",
    },
    stdio: ["ignore", "ignore", "pipe"],
  });
  let stderr = "";
  child.stderr.on("data", (chunk) => {
    stderr += chunk;
  });
  const code = await new Promise<number | null>((done) => child.on("close", done));
  return { code, stderr: stderr.slice(-2000) };
}

interface CaseReport {
  readonly name: string;
  readonly providerId: string;
  readonly modelId: string;
  readonly requests: readonly CapturedRequest[];
  readonly exitCode: number | null;
}
const cases: CaseReport[] = [];
const report: { binary: string; cases: CaseReport[]; result?: "pass" | "fail"; error?: string } = { binary, cases };
try {
  const checks = [
    { name: "builtin-id-catalog-model", providerId: "minimax", modelId: "MiniMax-M3" },
    { name: "builtin-id-other-model", providerId: "minimax", modelId: "my-own-model" },
    { name: "other-id-catalog-model", providerId: "minimax-api", modelId: "MiniMax-M3" },
  ] as const;
  for (const item of checks) {
    const before = requests.length;
    const run = await runOpenCode(
      configFor(item.providerId, item.modelId),
      item.name,
      `${item.providerId}/${item.modelId}`,
    );
    const sent = requests.slice(before);
    assert.ok(sent.length > 0, `${item.name}: no request (exit ${run.code}): ${run.stderr}`);
    for (const request of sent) {
      assert.equal(request.path, "/v1/chat/completions", `${item.name}: request format`);
      assert.equal(request.authorization, `Bearer ${API_KEY}`, `${item.name}: key`);
    }
    assert.equal(run.code, 0, `${item.name}: OpenCode exit ${run.code}: ${run.stderr}`);
    cases.push({ ...item, requests: sent, exitCode: run.code });
  }
  report.result = "pass";
} catch (error) {
  report.result = "fail";
  report.error = error instanceof Error ? error.message : String(error);
  throw error;
} finally {
  server.close();
  await rm(root, { recursive: true, force: true });
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
}
process.stdout.write(`PASS opencode-builtin-id-format-e2e: ${join(OUT, "report.json")}\n`);
