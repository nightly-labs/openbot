import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import {
  type CustomProviderConfig,
  openBotModelIdOf,
  openCodeConfigEnv,
  openCodeModelIdOf,
} from "../src/backend/opencode-config";

const OUT = resolve(import.meta.dirname, "../.openbot-build/opencode-builtin-provider-id-e2e");
const binaryArgument = process.argv[2] ?? process.env.OPENBOT_OPENCODE_PATH;
if (!binaryArgument) throw new Error("Give the OpenCode binary as the first argument or in OPENBOT_OPENCODE_PATH.");
const binary: string = binaryArgument;

const MODEL = "gemini-test";
const KEY_HEADER = "x-goog-api-key";
const KEY_VALUE = "header-test-key";
const root = await mkdtemp(join(tmpdir(), "openbot-opencode-builtin-id-"));

interface CapturedRequest {
  readonly path: string;
  readonly key: string | null;
  readonly authorization: string | null;
}
const requests: CapturedRequest[] = [];

function sse(response: ServerResponse, events: readonly unknown[]): void {
  response.writeHead(200, { "content-type": "text/event-stream" });
  for (const data of events) response.write(`data: ${typeof data === "string" ? data : JSON.stringify(data)}\n\n`);
  response.end();
}

function answer(request: IncomingMessage, response: ServerResponse): void {
  const path = request.url ?? "";
  if (!path.endsWith("/chat/completions")) {
    response.writeHead(404).end();
    return;
  }
  const key = request.headers[KEY_HEADER];
  requests.push({
    path,
    key: typeof key === "string" ? key : null,
    authorization: request.headers.authorization ?? null,
  });
  const chunk = (delta: unknown, finish: string | null) => ({
    id: "c1",
    object: "chat.completion.chunk",
    created: 0,
    model: MODEL,
    choices: [{ index: 0, delta, finish_reason: finish }],
  });
  sse(response, [
    chunk({ role: "assistant", content: "ok" }, null),
    { ...chunk({}, "stop"), usage: { prompt_tokens: 10, completion_tokens: 1, total_tokens: 11 } },
    "[DONE]",
  ]);
}

const server = createServer((request, response) => {
  request.resume();
  request.on("end", () => answer(request, response));
});
await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
const address = server.address();
assert.ok(address && typeof address === "object", "the fake server has no port");
const baseUrl = `http://127.0.0.1:${address.port}/v1`;

const API_KEY = "api-test-key";

function providerWithId(id: string, apiKey: string | null): CustomProviderConfig {
  return {
    id,
    name: `Test ${id}`,
    baseUrl,
    apiKey,
    models: [{ id: MODEL, name: "Gemini test" }],
    headers: [{ name: KEY_HEADER, value: KEY_VALUE }],
  };
}

interface ProviderLayer {
  readonly npm: string;
}

interface ConfigLayer {
  readonly provider: Readonly<Record<string, ProviderLayer>>;
}

function configContent(providers: () => readonly CustomProviderConfig[]): ConfigLayer {
  const content = openCodeConfigEnv({}, providers, null).OPENCODE_CONFIG_CONTENT;
  assert.ok(content, "no OpenCode config layer");
  return JSON.parse(content);
}

function withRawProviderKey(config: ConfigLayer, key: string, id: string): string {
  const { [key]: entry, ...others } = config.provider;
  return JSON.stringify({ ...config, provider: { ...others, [id]: entry } });
}

async function runOpenCode(
  content: string,
  model: string,
  name: string,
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

interface RunReport {
  readonly exitCode: number | null;
  readonly requests: readonly CapturedRequest[];
  readonly stderr: string;
}

interface CaseReport {
  readonly id: string;
  readonly apiKey: boolean;
  readonly configKey: string;
  readonly openCodeModel: string;
  readonly openBotModel: string;
  readonly run: RunReport;
  readonly rawKeyRun: RunReport | null;
}
const cases: CaseReport[] = [];
const report: { binary: string; cases: CaseReport[]; result?: "pass" | "fail"; error?: string } = {
  binary,
  cases,
};

async function recordedRun(content: string, model: string, name: string): Promise<RunReport> {
  const start = requests.length;
  const run = await runOpenCode(content, model, name);
  return { exitCode: run.code, requests: requests.slice(start), stderr: run.stderr };
}

const CHECKS = [
  { id: "google-vertex", apiKey: null, ownKey: true },
  { id: "google-vertex", apiKey: API_KEY, ownKey: true },
  { id: "google-vertex-anthropic", apiKey: null, ownKey: true },
  { id: "azure-cognitive-services", apiKey: API_KEY, ownKey: true },
  { id: "zai", apiKey: null, ownKey: true },
  { id: "zai", apiKey: API_KEY, ownKey: false },
  { id: "my-vertex", apiKey: null, ownKey: false },
] as const;

try {
  assert.equal(
    openCodeModelIdOf("google-vertex/gemini", () => []),
    "google-vertex/gemini",
    "a built-in model",
  );
  assert.equal(openBotModelIdOf("openbot.my-vertex/gemini"), "openbot.my-vertex/gemini", "an unlisted key");
  assert.equal(
    openCodeModelIdOf("google-vertex/gemini-builtin", () => [providerWithId("google-vertex", null)]),
    "google-vertex/gemini-builtin",
    "a built-in model under the ID of a custom provider",
  );

  for (const check of CHECKS) {
    const name = `${check.id}-${check.apiKey ? "key" : "header"}`;
    const providers = () => [providerWithId(check.id, check.apiKey)];
    const config = configContent(providers);
    const [configKey] = Object.keys(config.provider);
    assert.ok(configKey, `${name}: no provider entry`);
    assert.equal(configKey !== check.id, check.ownKey, `${name}: config key ${configKey}`);
    const openBotModel = `${check.id}/${MODEL}`;
    const openCodeModel = openCodeModelIdOf(openBotModel, providers);
    assert.equal(openCodeModel, `${configKey}/${MODEL}`, `${name}: model ID sent to OpenCode`);
    assert.equal(openBotModelIdOf(openCodeModel), openBotModel, `${name}: model ID read back`);

    const run = await recordedRun(JSON.stringify(config), openCodeModel, name);
    assert.equal(run.exitCode, 0, `${name}: OpenCode exit ${run.exitCode}: ${run.stderr}`);
    assert.ok(run.requests.length > 0, `${name}: no request reached the endpoint`);
    for (const request of run.requests) {
      assert.equal(request.key, KEY_VALUE, `${name}: the key header did not arrive`);
      assert.equal(request.authorization, check.apiKey ? `Bearer ${check.apiKey}` : null, `${name}: sign-in`);
    }
    const rawKeyRun = check.ownKey
      ? await recordedRun(withRawProviderKey(config, configKey, check.id), openBotModel, `${name}-raw`)
      : null;
    if (rawKeyRun)
      assert.ok(
        rawKeyRun.exitCode !== 0 && rawKeyRun.requests.length === 0,
        `${name}: the built-in key did not fail, so it does not need its own key`,
      );
    cases.push({ id: check.id, apiKey: Boolean(check.apiKey), configKey, openCodeModel, openBotModel, run, rawKeyRun });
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
process.stdout.write(`PASS opencode-builtin-provider-id-e2e: ${join(OUT, "report.json")}\n`);
