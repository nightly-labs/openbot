import assert from "node:assert/strict";
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { isAgentModel, savedCustomModelId } from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import type { AgentClient } from "../src/backend/agent-client";
import { resolvePiCli } from "../src/backend/cli";
import { runCauseEffect } from "../src/backend/effect-boundary";
import {
  type CustomProviderConfig,
  customProvidersOn,
  OPENCODE_PROFILE_CONFIG,
  openCodeConfigEnv,
} from "../src/backend/opencode-config";
import { getArray, getRecord, getString, isRecord } from "../src/backend/protocol";
import { requireProviderDriver } from "../src/backend/provider-drivers";
import { runTurn, startThread, stopClients } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/custom-provider-pi-harness");
const REPLY = "pong from the fake endpoint";
const KEY = "!sk-e2e-$HOME-literal";
const HEADER_VALUE = "team-$PATH";
const FAILING_MODEL = "fake-broken";
const EFFORT_MODEL = "fake-thinker";
const SAVED_EFFORTS = ["none", "low", "max"] as const;
const VISION_MODEL = "fake-vision";
const VENDOR_MODEL = "@cf/openai/gpt-oss-120b";
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
  "base64",
);

interface Request {
  path: string;
  authorization: string | null;
  header: string | null;
  model: string | null;
  budget: number | null;
  reasoningEffort: string | null;
  images: number;
}

interface Report {
  passed: boolean;
  piVersion?: string;
  models?: string[];
  efforts?: Record<string, string[]>;
  requests: Request[];
  reply?: string;
  status?: string | null;
  failure?: { error: string | null; status: string | null; messages: string[] };
  unreachable?: { error: string | null; status: string | null };
  extensionFiles?: string[];
  openCodeEndpoints?: string[];
  error?: string;
}

const report: Report = { passed: false, requests: [] };
const root = await mkdtemp(join(tmpdir(), "openbot-custom-pi-e2e-"));
const clients: AgentClient[] = [];

function header(request: IncomingMessage, name: string): string | null {
  const value = request.headers[name];
  return typeof value === "string" ? value : null;
}

async function requestedModel(
  request: IncomingMessage,
): Promise<Pick<Request, "model" | "budget" | "reasoningEffort" | "images">> {
  const chunks: Buffer[] = [];
  for await (const part of request) chunks.push(Buffer.from(part));
  const text = Buffer.concat(chunks).toString("utf8");
  const value = text ? JSON.parse(text) : null;
  const sent = isRecord(value) ? (value.max_completion_tokens ?? value.max_tokens) : null;
  const budget = typeof sent === "number" ? sent : null;
  const images = getArray(value, "messages")
    .flatMap((message) => getArray(message, "content"))
    .filter((part) => getString(part, "type") === "image_url").length;
  return { model: getString(value, "model"), budget, reasoningEffort: getString(value, "reasoning_effort"), images };
}

function chunk(model: string, content: string | null): string {
  const choice = content
    ? { index: 0, delta: { role: "assistant", content }, finish_reason: null }
    : { index: 0, delta: {}, finish_reason: "stop" };
  const value = { id: "chatcmpl-e2e", object: "chat.completion.chunk", created: 0, model, choices: [choice] };
  return `data: ${JSON.stringify(value)}\n\n`;
}

const server = createServer((request: IncomingMessage, response: ServerResponse) => {
  void (async () => {
    const sent = await requestedModel(request);
    const { model } = sent;
    const authorization = header(request, "authorization");
    report.requests.push({ path: request.url ?? "", authorization, header: header(request, "x-e2e"), ...sent });
    if (model === FAILING_MODEL) {
      response.writeHead(401, { "content-type": "application/json" });
      response.end(JSON.stringify({ error: { message: `Key refused: ${authorization}`, type: "invalid_key" } }));
      return;
    }
    response.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-cache" });
    response.write(chunk(model ?? "", REPLY));
    response.write(chunk(model ?? "", null));
    response.end("data: [DONE]\n\n");
  })().catch((error: unknown) => {
    response.writeHead(500);
    response.end(String(error));
  });
});

async function closedLocalHost(): Promise<string> {
  const probe = createServer();
  await new Promise<void>((listening) => probe.listen(0, "127.0.0.1", listening));
  const address = probe.address();
  await new Promise<void>((closed) => probe.close(() => closed()));
  if (!address || typeof address === "string") throw new Error("The closed port probe has no port.");
  return `127.0.0.1:${address.port}`;
}

async function extensionFiles(directory: string): Promise<{ names: string[]; text: string }> {
  const names: string[] = [];
  let text = "";
  for (const folder of await readdir(directory).catch(() => [])) {
    if (!folder.startsWith("openbot-pi-")) continue;
    for (const name of await readdir(join(directory, folder))) {
      names.push(`${folder}/${name}`);
      text += await readFile(join(directory, folder, name), "utf8");
    }
  }
  return { names, text };
}

try {
  await new Promise<void>((listening) => server.listen(0, "127.0.0.1", listening));
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("The fake endpoint has no port.");
  const baseUrl = `http://127.0.0.1:${address.port}/v1`;
  const closedHost = await closedLocalHost();

  const agentDirectory = join(root, "agent");
  await mkdir(agentDirectory, { recursive: true });
  await writeFile(join(agentDirectory, "settings.json"), "{}\n");
  await writeFile(join(agentDirectory, "auth.json"), "{}");
  process.env.PI_CODING_AGENT_DIR = agentDirectory;
  const stateDirectory = join(root, "state");
  const workspace = join(root, "workspace");
  await mkdir(workspace, { recursive: true });

  const onPi: CustomProviderConfig = {
    id: "spark-e2e",
    name: "Spark E2E",
    baseUrl,
    apiKey: KEY,
    headers: [{ name: "X-E2E", value: HEADER_VALUE }],
    models: [
      { id: "fake-coder", name: "Fake coder", contextWindow: 32_768, maxOutput: 12_000 },
      { id: FAILING_MODEL, name: "Fake broken" },
      { id: EFFORT_MODEL, name: "Fake thinker", reasoningEfforts: [...SAVED_EFFORTS] },
      { id: VISION_MODEL, name: "Fake vision", inputs: ["image", "pdf"] },
      { id: VENDOR_MODEL, name: VENDOR_MODEL },
    ],
    harness: "pi",
  };
  const onOpenCode: CustomProviderConfig = {
    id: "oc-only",
    name: "OpenCode only",
    baseUrl,
    apiKey: null,
    headers: [],
    models: [{ id: "oc-model", name: "OpenCode model" }],
    harness: "opencode",
  };
  const stopped: CustomProviderConfig = {
    id: "stopped-e2e",
    name: "Stopped E2E",
    baseUrl: `http://${closedHost}/v1`,
    apiKey: null,
    headers: [],
    models: [{ id: "stopped-model", name: "Stopped model" }],
    harness: "pi",
  };
  const source = () => [onPi, onOpenCode, stopped];

  const layer = openCodeConfigEnv(OPENCODE_PROFILE_CONFIG, customProvidersOn(source, "opencode"), null);
  report.openCodeEndpoints = Object.keys(
    getRecord(JSON.parse(layer.OPENCODE_CONFIG_CONTENT ?? "{}"), "provider") ?? {},
  );
  assert.ok(report.openCodeEndpoints.includes("oc-only"), "OpenCode must get its endpoint.");
  assert.ok(!report.openCodeEndpoints.includes("spark-e2e"), "OpenCode must not get the endpoint that runs on Pi.");

  const cli = await runCauseEffect(resolvePiCli({ bundledExecutable: process.env.PI_CLI }));
  report.piVersion = cli.version;
  const client = requireProviderDriver("pi").createClient(cli, 60_000, {
    apiKey: () => null,
    customProviders: source,
    mcpServers: () => [],
    providerStateDirectory: stateDirectory,
  });
  clients.push(client);
  const messages: string[] = [];
  client.on("diagnostic", (text: string) => messages.push(text));
  client.on("notification", (notification) => messages.push(JSON.stringify(notification.params)));
  client.start();

  const listed = await runCauseEffect(client.request("model/list", {}, (value) => value));
  report.models = getArray(listed, "data").flatMap((model) => getString(model, "model") ?? []);
  assert.ok(report.models.includes("spark-e2e/fake-coder"), "Pi must list the endpoint's model.");
  assert.ok(!report.models.some((model) => model.startsWith("oc-only/")), "Pi must not list the OpenCode endpoint.");
  report.efforts = Object.fromEntries(
    getArray(listed, "data").map((model) => [
      getString(model, "model") ?? "",
      getArray(model, "supportedReasoningEfforts").flatMap((effort) => getString(effort, "reasoningEffort") ?? []),
    ]),
  );
  assert.deepEqual(
    report.efforts[`spark-e2e/${EFFORT_MODEL}`],
    [...SAVED_EFFORTS],
    "A model with saved efforts must list exactly those efforts.",
  );
  assert.deepEqual(report.efforts["spark-e2e/fake-coder"], [], "A model with no saved efforts must not reason.");

  const thread = await startThread(client, { cwd: workspace, model: "spark-e2e/fake-coder" });
  const files = await extensionFiles(stateDirectory);
  report.extensionFiles = files.names;
  assert.ok(
    files.names.some((name) => name.endsWith("custom-endpoints.mjs")),
    "Pi must get the extension.",
  );
  assert.ok(!files.text.includes("sk-e2e"), "The extension file must not hold the key.");
  assert.ok(!files.text.includes(HEADER_VALUE), "The extension file must not hold the header value.");

  const turn = await runTurn(client, thread, { text: "Say pong.", timeoutMs: 60_000 });
  report.reply = turn.reply;
  report.status = turn.status;
  assert.equal(turn.error, null, `The turn failed: ${turn.error}`);
  assert.match(turn.reply, new RegExp(REPLY, "u"));
  const sent = report.requests.find((request) => request.model === "fake-coder");
  assert.ok(sent, "The endpoint got no request for fake-coder.");
  assert.equal(sent.path, "/v1/chat/completions");
  assert.equal(sent.authorization, `Bearer ${KEY}`, "Pi must send the key literally.");
  assert.equal(sent.header, HEADER_VALUE, "Pi must send the header literally.");
  assert.equal(sent.budget, 12_000, "Pi must ask for the saved output limit.");
  assert.equal(sent.reasoningEffort, null, "A model with no saved efforts must not send an effort.");

  const vendorModel = savedCustomModelId("spark-e2e", "pi", VENDOR_MODEL);
  assert.ok(isAgentModel(vendorModel), `${vendorModel} must be a valid model id.`);
  assert.ok(report.models.includes(vendorModel), `Pi must list ${VENDOR_MODEL} as ${vendorModel}.`);
  const vendorTurn = await runTurn(client, thread, { model: vendorModel, text: "Say pong.", timeoutMs: 60_000 });
  assert.equal(vendorTurn.error, null, `The turn on ${vendorModel} failed: ${vendorTurn.error}`);
  assert.ok(
    report.requests.some((request) => request.model === VENDOR_MODEL),
    "A turn must send the vendor's own model id.",
  );

  for (const effort of ["max", "none"] as const) {
    const effortTurn = await runTurn(client, thread, {
      model: `spark-e2e/${EFFORT_MODEL}`,
      effort,
      text: "Think.",
      timeoutMs: 60_000,
    });
    assert.equal(effortTurn.error, null, `The turn at ${effort} failed: ${effortTurn.error}`);
    const last = report.requests.filter((request) => request.model === EFFORT_MODEL).at(-1);
    assert.equal(last?.reasoningEffort, effort, `Pi must send the effort ${effort}.`);
  }

  const image = join(workspace, "pixel.png");
  await writeFile(image, PNG);
  const visionTurn = await runTurn(client, thread, {
    model: `spark-e2e/${VISION_MODEL}`,
    text: "What is in the image?",
    images: [image],
    timeoutMs: 60_000,
  });
  assert.equal(visionTurn.error, null, `The turn with an image failed: ${visionTurn.error}`);
  const visionRequest = report.requests.filter((request) => request.model === VISION_MODEL).at(-1);
  assert.ok(visionRequest, `The endpoint got no request for ${VISION_MODEL}.`);
  assert.equal(visionRequest.images, 1, "Pi must send the image to a model saved with image input.");
  const textTurns = report.requests.filter((request) => request.model === "fake-coder").length;
  await runTurn(client, thread, {
    model: "spark-e2e/fake-coder",
    text: "What is in the image?",
    images: [image],
    timeoutMs: 60_000,
  });
  const textRequests = report.requests.filter((request) => request.model === "fake-coder").slice(textTurns);
  assert.ok(textRequests.length > 0, "The endpoint got no request for the text-only model.");
  for (const request of textRequests) {
    assert.equal(request.images, 0, "Pi must not send an image to a text-only model.");
  }

  const failure = await runTurn(client, thread, {
    model: `spark-e2e/${FAILING_MODEL}`,
    text: "Fail.",
    timeoutMs: 60_000,
  });
  const refused = messages.filter((message) => message.includes("Key refused"));
  report.failure = { error: failure.error, status: failure.status, messages: refused };
  assert.ok(refused.length > 0, "The refusal must reach OpenBot.");
  assert.ok(
    report.requests.some((request) => request.model === FAILING_MODEL),
    "The endpoint got no request for the failing model.",
  );
  assert.ok(failure.error, "A refused key must fail the turn.");
  const shownErrors: string[] = [];
  client.on("notification", (notification) => {
    if (notification.method !== "error" || getString(notification.params, "threadId") !== thread) return;
    const shown = getString(getRecord(notification.params, "error"), "message");
    if (shown) shownErrors.push(shown);
  });
  const unreachableTurn = await runTurn(client, thread, {
    model: "stopped-e2e/stopped-model",
    text: "Reach the stopped service.",
    timeoutMs: 120_000,
  });
  const unreachable = { error: shownErrors.at(-1) ?? null, status: unreachableTurn.status };
  report.unreachable = unreachable;
  const [unreachableAdvice] = sourceText("error.provider.customEndpointUnreachable", {
    provider: stopped.name,
    host: closedHost,
    detail: "",
  }).split("\n");
  assert.ok(unreachableAdvice, "The unreachable endpoint text must have a first line.");
  assert.ok(
    unreachable.error?.startsWith(`${unreachableAdvice}\n`),
    `A refused connection must name the endpoint and its host: ${unreachable.error}`,
  );

  for (const message of messages) {
    assert.ok(!message.includes("sk-e2e"), `A message holds the key: ${message}`);
    assert.ok(!message.includes(HEADER_VALUE), `A message holds the header value: ${message}`);
  }

  await stopClients(clients);
  assert.deepEqual((await extensionFiles(stateDirectory)).names, [], "The client must remove the extension.");
  report.passed = true;
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
  process.exitCode = 1;
} finally {
  await stopClients(clients);
  server.close();
  await rm(root, { recursive: true, force: true });
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`${report.passed ? "passed" : "failed"}: ${join(OUT, "report.json")}\n`);
}
