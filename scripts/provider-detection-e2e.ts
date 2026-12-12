import assert from "node:assert/strict";
import { chmod, mkdir, mkdtemp, readFile, rm, stat, utimes, writeFile } from "node:fs/promises";
import { createServer, type IncomingMessage, type Server } from "node:http";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { isDiscoverModelsResult } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { type CustomProviderCipher, CustomProviderStore } from "../src/main/custom-provider-store";
import { probeModels } from "../src/main/model-server-probe";
import { ModelReleaseCatalog } from "../src/main/model-visibility";
import { createProviderDetection } from "../src/main/provider-detection";
import { ProviderDetectionSettingsStore } from "../src/main/provider-detection-settings-store";

const OUT = resolve(import.meta.dirname, "../.openbot-build/provider-detection-e2e");
const KEY = "sk-e2e-endpoint-key";
const HEADER = { name: "X-Team", value: "e2e-header-value" };

interface Seen {
  path: string;
  authorization: string | null;
  team: string | null;
}

interface FakeServer {
  baseUrl: string;
  seen: Seen[];
  close: () => Promise<void>;
}

interface ListedModel {
  id: string;
  object?: string;
  modalities?: { input?: string[] | string };
  limit?: { context?: number; output?: number };
  context_length?: number;
  architecture?: { input_modalities: string[] };
  top_provider?: { max_completion_tokens: number };
  max_model_len?: number;
}

async function fakeServer(models: (string | ListedModel)[], redirectTo?: string): Promise<FakeServer> {
  const seen: Seen[] = [];
  const server: Server = createServer((request: IncomingMessage, response) => {
    seen.push({
      path: request.url ?? "",
      authorization: request.headers.authorization ?? null,
      team: typeof request.headers["x-team"] === "string" ? request.headers["x-team"] : null,
    });
    if (redirectTo) {
      response.writeHead(302, { location: `${redirectTo}/models` }).end();
      return;
    }
    response.writeHead(200, { "content-type": "application/json" });
    const data = models.map((model) => (typeof model === "string" ? { id: model, object: "model" } : model));
    response.end(JSON.stringify({ object: "list", data }));
  });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  const address = server.address();
  assert.ok(address && typeof address === "object", "The fake server listens on a port.");
  return {
    baseUrl: `http://127.0.0.1:${address.port}/v1`,
    seen,
    close: () => new Promise((done) => server.close(() => done())),
  };
}

async function fakeOllama(
  listed: ListedModel[],
  capabilities: Record<string, string[] | null>,
  hangingModels: readonly string[] = [],
): Promise<FakeServer> {
  const seen: Seen[] = [];
  const server: Server = createServer((request: IncomingMessage, response) => {
    seen.push({ path: request.url ?? "", authorization: request.headers.authorization ?? null, team: null });
    if (request.url === "/v1/models") {
      response.writeHead(200, { "content-type": "application/json" });
      response.end(JSON.stringify({ object: "list", data: listed }));
      return;
    }
    if (request.url === "/api/version") {
      response.writeHead(200, { "content-type": "application/json" });
      response.end(JSON.stringify({ version: "0.12.0" }));
      return;
    }
    if (request.url === "/api/show" && request.method === "POST") {
      let body = "";
      request.on("data", (chunk: Buffer) => {
        body += chunk.toString("utf8");
      });
      request.on("end", () => {
        const asked = String(JSON.parse(body).model);
        if (hangingModels.includes(asked)) return;
        const found = Object.hasOwn(capabilities, asked) ? capabilities[asked] : undefined;
        if (found === undefined) {
          response.writeHead(404, { "content-type": "application/json" }).end('{"error":"model not found"}');
          return;
        }
        response.writeHead(200, { "content-type": "application/json" });
        response.end(JSON.stringify(found === null ? { modelfile: "" } : { capabilities: found }));
      });
      return;
    }
    response.writeHead(404).end();
  });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  const address = server.address();
  assert.ok(address && typeof address === "object", "The fake Ollama server listens on a port.");
  return {
    baseUrl: `http://127.0.0.1:${address.port}/v1`,
    seen,
    close: () =>
      new Promise((done) => {
        server.closeAllConnections();
        server.close(() => done());
      }),
  };
}

interface Report {
  passed: boolean;
  ollamaInputs?: unknown;
  ollamaShowHangMs?: number;
  scan?: {
    servers: { id: string; baseUrl: string; models: number }[];
    redirectFollowed: boolean;
    scanSentKey: boolean;
    agentFound: string;
    agentStarted: boolean;
  };
  catalogLimits?: unknown;
  tornCatalog?: unknown;
  edit?: {
    keyKeptOnEdit: boolean;
    ciphertextUnchanged: boolean;
    storedKeyReachedSameOrigin: boolean;
    storedKeyReachedOtherOrigin: boolean;
    newAddressWithKeptKeyRefused: boolean;
  };
  headers?: Record<string, boolean>;
  disabled?: { requestsSent: number; savedAcrossRestart: boolean };
  catalog?: unknown[];
}

const cipher: CustomProviderCipher = {
  canPersist: () => true,
  encrypt: (value) => Buffer.from(Buffer.from(value, "utf8").map((byte) => byte ^ 0x5a)),
  decrypt: (value) => Buffer.from(value.map((byte) => byte ^ 0x5a)).toString("utf8"),
};

const root = await mkdtemp(join(tmpdir(), "openbot-provider-detection-e2e-"));
const report: Report = { passed: false };
const servers: FakeServer[] = [];

const detections: Effect.Success<ReturnType<typeof createProviderDetection>>[] = [];
try {
  const primary = await fakeServer(["llama-3.1-8b", "qwen2.5-coder"]);
  const other = await fakeServer(["other-model"]);
  const redirecting = await fakeServer([], primary.baseUrl);
  const catalog = await fakeServer([
    {
      id: "gateway-vision",
      modalities: { input: ["text", "image", "pdf"] },
      limit: { context: 200_000, output: 32_000 },
    },
    {
      id: "router-model",
      context_length: 131_072,
      architecture: { input_modalities: ["text", "file"] },
      top_provider: { max_completion_tokens: 65_536 },
    },
    {
      id: "router-full-cap",
      context_length: 163_840,
      modalities: {},
      architecture: { input_modalities: ["text", "image"] },
      top_provider: { max_completion_tokens: 163_840 },
    },
    { id: "vllm-model", object: "model", max_model_len: 32_768 },
    { id: "text-only", modalities: { input: ["text"] } },
    { id: "odd-model", context_length: 12, limit: { output: 4_096 }, modalities: { input: "image" } },
    "bare-model",
  ]);
  servers.push(primary, other, redirecting, catalog);

  const settings = new ProviderDetectionSettingsStore(join(root, "openbot-provider-detection-v1.json"));
  await runCauseEffect(settings.load());
  const endpoints = new CustomProviderStore({ path: join(root, "custom-providers.json"), cipher });
  await runCauseEffect(endpoints.load());
  const detection = await Effect.runPromise(
    createProviderDetection({
      settings,
      customProviders: endpoints,
      customAgents: { configs: () => [] },
      probe: probeModels,
    }),
  );
  detections.push(detection);

  const agentFolder = join(root, "tools");
  const marker = join(root, "started");
  await mkdir(agentFolder);
  await writeFile(join(agentFolder, "goose"), `#!/bin/sh\ntouch "${marker}"\n`);
  await chmod(join(agentFolder, "goose"), 0o755);
  await runCauseEffect(
    settings.set({
      enabled: true,
      addresses: [primary.baseUrl, redirecting.baseUrl],
      folders: [agentFolder],
      hiddenIds: [],
    }),
  );
  const found = await Effect.runPromise(detection.scanModelServers());
  const row = found.find((server) => server.baseUrl === primary.baseUrl);
  assert.ok(row, "The listed address is found.");
  assert.deepEqual(
    row.models.map((model) => model.id),
    ["llama-3.1-8b", "qwen2.5-coder"],
  );
  assert.ok(!found.some((server) => server.baseUrl === redirecting.baseUrl), "A redirect is not a server.");
  assert.deepEqual(
    primary.seen.map((entry) => entry.path),
    ["/v1/models", "/api/version"],
    "The redirect target gets only the direct requests.",
  );
  assert.ok(
    primary.seen.every((entry) => entry.authorization === null),
    "A scan sends no key.",
  );
  const agents = await Effect.runPromise(detection.scanAgents());
  const goose = agents.find((agent) => agent.command === join(agentFolder, "goose"));
  assert.ok(goose, "The agent in the listed folder is found.");
  await assert.rejects(stat(marker), { code: "ENOENT" }, "The scan does not start the agent.");
  report.scan = {
    servers: found.map((server) => ({ id: server.id, baseUrl: server.baseUrl, models: server.models.length })),
    redirectFollowed: false,
    scanSentKey: false,
    agentFound: goose.name,
    agentStarted: false,
  };

  await runCauseEffect(
    endpoints.save({
      id: row.id,
      name: "Local server",
      baseUrl: row.baseUrl,
      apiKey: KEY,
      headers: [HEADER],
      models: [{ id: "llama-3.1-8b", name: "llama-3.1-8b" }],
    }),
  );
  const envelope = await readFile(join(root, "custom-providers.json"), "utf8");
  assert.ok(!envelope.includes(KEY) && !envelope.includes(HEADER.value), "The file holds no plain key or header.");
  const cipherBefore = JSON.parse(envelope).providers[0].secret;

  await runCauseEffect(
    endpoints.update({
      id: row.id,
      name: "Local server",
      baseUrl: row.baseUrl,
      models: [
        { id: "llama-3.1-8b", name: "llama-3.1-8b" },
        { id: "qwen2.5-coder", name: "qwen2.5-coder" },
      ],
    }),
  );
  const edited = endpoints.list().find((summary) => summary.id === row.id);
  assert.equal(edited?.models.length, 2);
  assert.equal(edited?.hasApiKey, true);
  const cipherAfter = JSON.parse(await readFile(join(root, "custom-providers.json"), "utf8")).providers[0].secret;
  assert.deepEqual(cipherAfter, cipherBefore, "A kept key keeps its ciphertext.");

  await Effect.runPromise(
    detection.discoverModels({ baseUrl: row.baseUrl, apiKey: null, headers: [], savedProviderId: row.id }),
  );
  const loaded = primary.seen.at(-1);
  assert.equal(loaded?.authorization, `Bearer ${KEY}`);
  assert.equal(loaded?.team, null, "A removed header row is not sent.");

  await Effect.runPromise(
    detection.discoverModels({ baseUrl: other.baseUrl, apiKey: null, headers: [], savedProviderId: row.id }),
  );
  assert.equal(other.seen.at(-1)?.authorization, null, "Another origin gets no stored key.");
  assert.equal(other.seen.at(-1)?.team, null, "Another origin gets no stored header.");
  await assert.rejects(
    runCauseEffect(endpoints.update({ id: row.id, name: "Local server", baseUrl: other.baseUrl, models: [] })),
    "A new address with a kept key is refused.",
  );
  const savedHeaders = endpoints.list().find((summary) => summary.id === row.id)?.headerNames;
  assert.deepEqual(savedHeaders, [HEADER.name], "The list names the saved header.");
  const editBase = { id: row.id, name: "Local server", baseUrl: row.baseUrl, models: edited?.models ?? [] };
  await runCauseEffect(endpoints.update({ ...editBase, headers: [{ name: HEADER.name, value: null }] }));
  const cipherKept = JSON.parse(await readFile(join(root, "custom-providers.json"), "utf8")).providers[0].secret;
  assert.deepEqual(cipherKept, cipherBefore, "Kept headers keep the ciphertext.");
  await Effect.runPromise(
    detection.discoverModels({
      baseUrl: row.baseUrl,
      apiKey: null,
      headers: [{ name: HEADER.name, value: "" }],
      savedProviderId: row.id,
    }),
  );
  assert.equal(primary.seen.at(-1)?.team, HEADER.value, "A kept header row loads models with the saved value.");
  await Effect.runPromise(
    detection.discoverModels({
      baseUrl: other.baseUrl,
      apiKey: null,
      headers: [{ name: HEADER.name, value: "" }],
      savedProviderId: row.id,
    }),
  );
  assert.equal(other.seen.at(-1)?.team, null, "Another origin gets no kept header value.");
  await assert.rejects(
    runCauseEffect(
      endpoints.update({
        ...editBase,
        baseUrl: other.baseUrl,
        apiKey: "sk-new",
        headers: [{ name: HEADER.name, value: null }],
      }),
    ),
    "A new address with a kept header is refused.",
  );
  await assert.rejects(
    runCauseEffect(endpoints.update({ ...editBase, headers: [{ name: "X-Unknown", value: null }] })),
    "A kept value for a name that is not saved is refused.",
  );
  await runCauseEffect(
    endpoints.update({
      ...editBase,
      headers: [
        { name: HEADER.name, value: null },
        { name: "X-Extra", value: "extra-value" },
      ],
    }),
  );
  await runCauseEffect(endpoints.update({ ...editBase, headers: [{ name: "X-Extra", value: null }] }));
  const afterRemove = endpoints.configs().find((config) => config.id === row.id);
  assert.deepEqual(
    afterRemove?.headers,
    [{ name: "X-Extra", value: "extra-value" }],
    "A removed row removes its header.",
  );
  assert.equal(afterRemove?.apiKey, KEY, "A header edit keeps the key.");
  const reopened = new CustomProviderStore({ path: join(root, "custom-providers.json"), cipher });
  await runCauseEffect(reopened.load());
  assert.deepEqual(reopened.list().find((summary) => summary.id === row.id)?.headerNames, ["X-Extra"]);
  await runCauseEffect(endpoints.update({ ...editBase, headers: [] }));
  assert.deepEqual(endpoints.list().find((summary) => summary.id === row.id)?.headerNames, [], "No rows clear them.");
  assert.equal(endpoints.configs().find((config) => config.id === row.id)?.apiKey, KEY);
  report.headers = {
    namesListed: true,
    keptCiphertextUnchanged: true,
    keptValueReachedSameOrigin: true,
    keptValueReachedOtherOrigin: false,
    newAddressWithKeptHeaderRefused: true,
    unknownKeptNameRefused: true,
    removedRowRemoved: true,
    namesSurviveReload: true,
    emptyListClears: true,
  };
  report.edit = {
    keyKeptOnEdit: true,
    ciphertextUnchanged: true,
    storedKeyReachedSameOrigin: true,
    storedKeyReachedOtherOrigin: false,
    newAddressWithKeptKeyRefused: true,
  };

  const listed = await Effect.runPromise(
    detection.discoverModels({ baseUrl: catalog.baseUrl, apiKey: null, headers: [] }),
  );
  report.catalog = listed.models;
  assert.ok(isDiscoverModelsResult(listed), "The preload decoder accepts the list.");
  assert.deepEqual(listed.models, [
    { id: "gateway-vision", inputs: ["image", "pdf"], contextWindow: 200_000, maxOutput: 32_000 },
    { id: "router-model", inputs: ["pdf"], contextWindow: 131_072, maxOutput: 65_536 },
    { id: "router-full-cap", inputs: ["image"], contextWindow: 163_840 },
    { id: "vllm-model", contextWindow: 32_768 },
    { id: "text-only", inputs: [] },
    { id: "odd-model" },
    { id: "bare-model" },
  ]);

  const cache = join(root, "cache");
  const copy = join(cache, "opencode", "models.json");
  await mkdir(join(cache, "opencode"), { recursive: true });
  await writeFile(
    copy,
    JSON.stringify({
      google: { models: { "gemini-3.8-flash": { limit: { context: 1_048_576, output: 65_536 } } } },
      "relay-a": { models: { "gemini-3.8-flash": { limit: { context: 200_000, output: 8_000 } } } },
      "relay-b": { models: { "vendor/big.model": { limit: { context: 1_000_000, output: 64_000 } } } },
      "relay-c": { models: { "big-model": { limit: { context: 1_000_000, output: 64_000 } } } },
      "relay-d": { models: { "big-model": { limit: { context: 128_000, output: 8_000 } } } },
      "relay-e": { models: { "full-cap": { limit: { context: 200_000, output: 200_000 } } } },
    }),
  );
  const later = new Date(Date.now() + 24 * 60 * 60 * 1000);
  await utimes(copy, later, later);
  const namesOnly = await fakeServer([
    "proxy/google/gemini-3.8-flash",
    "Big.Model",
    "full-cap",
    "unknown-model",
    { id: "local/big-model", context_length: 32_768 },
  ]);
  servers.push(namesOnly);
  const withCatalog = await Effect.runPromise(
    createProviderDetection({
      settings,
      customProviders: endpoints,
      customAgents: { configs: () => [] },
      probe: probeModels,
      catalog: new ModelReleaseCatalog({ XDG_CACHE_HOME: cache }, root),
    }),
  );
  detections.push(withCatalog);
  const filled = await Effect.runPromise(
    withCatalog.discoverModels({ baseUrl: namesOnly.baseUrl, apiKey: null, headers: [] }),
  );
  report.catalogLimits = filled.models;
  assert.ok(isDiscoverModelsResult(filled), "The preload decoder accepts the filled list.");
  assert.deepEqual(filled.models, [
    { id: "proxy/google/gemini-3.8-flash", contextWindow: 1_048_576, maxOutput: 65_536 },
    { id: "Big.Model", contextWindow: 1_000_000, maxOutput: 64_000 },
    { id: "full-cap", contextWindow: 200_000 },
    { id: "unknown-model" },
    { id: "local/big-model", contextWindow: 32_768 },
  ]);

  await writeFile(copy, '{"google": {"models": {"gemini-3.8-fl');
  const afterTear = new Date(later.getTime() + 60 * 1000);
  await utimes(copy, afterTear, afterTear);
  const torn = await Effect.runPromise(
    withCatalog.discoverModels({ baseUrl: namesOnly.baseUrl, apiKey: null, headers: [] }),
  );
  report.tornCatalog = torn.models;
  assert.deepEqual(torn.models, [
    { id: "proxy/google/gemini-3.8-flash" },
    { id: "Big.Model" },
    { id: "full-cap" },
    { id: "unknown-model" },
    { id: "local/big-model", contextWindow: 32_768 },
  ]);

  const ollama = await fakeOllama(
    [
      { id: "gpt-oss:latest", object: "model" },
      { id: "llava:latest", object: "model" },
      { id: "old-model:latest", object: "model" },
      { id: "missing:latest", object: "model" },
      { id: "listed-text:latest", modalities: { input: ["text"] } },
    ],
    {
      "gpt-oss:latest": ["completion", "tools", "thinking"],
      "llava:latest": ["completion", "vision"],
      "old-model:latest": null,
      "listed-text:latest": ["completion", "vision"],
    },
  );
  const hanging = await fakeOllama(
    [
      { id: "gpt-oss:latest", object: "model" },
      { id: "slow:latest", object: "model" },
    ],
    { "gpt-oss:latest": ["completion"], "slow:latest": ["completion", "vision"] },
    ["slow:latest"],
  );
  servers.push(ollama, hanging);
  const ollamaModels = await Effect.runPromise(
    detection.discoverModels({ baseUrl: ollama.baseUrl, apiKey: null, headers: [] }),
  );
  report.ollamaInputs = ollamaModels.models;
  assert.ok(isDiscoverModelsResult(ollamaModels), "The preload decoder accepts the Ollama list.");
  assert.deepEqual(ollamaModels.models, [
    { id: "gpt-oss:latest", inputs: [] },
    { id: "llava:latest", inputs: ["image"] },
    { id: "old-model:latest" },
    { id: "missing:latest" },
    { id: "listed-text:latest", inputs: [] },
  ]);
  assert.ok(
    !ollama.seen.some((entry) => entry.path === "/api/show" && entry.authorization !== null),
    "A discovery with no key sends no key to /api/show.",
  );
  const hangStarted = Date.now();
  const hangingModels = await Effect.runPromise(
    probeModels({ baseUrl: hanging.baseUrl, apiKey: null, headers: [] }, 1_000),
  );
  report.ollamaShowHangMs = Date.now() - hangStarted;
  assert.deepEqual(
    hangingModels,
    [{ id: "gpt-oss:latest", inputs: [] }, { id: "slow:latest" }],
    "A slow /api/show keeps the model list and the answers that came in time.",
  );
  assert.ok(report.ollamaShowHangMs < 1_500, "A slow /api/show ends at the discovery timeout.");

  const before = primary.seen.length;
  await runCauseEffect(settings.set({ ...settings.get(), enabled: false }));
  assert.deepEqual(await Effect.runPromise(detection.scanModelServers()), []);
  assert.deepEqual(await Effect.runPromise(detection.scanAgents()), []);
  assert.equal(primary.seen.length, before, "A disabled scan sends nothing.");
  const reloaded = new ProviderDetectionSettingsStore(join(root, "openbot-provider-detection-v1.json"));
  await runCauseEffect(reloaded.load());
  assert.equal(reloaded.get().enabled, false, "The switch survives a restart.");
  report.disabled = { requestsSent: 0, savedAcrossRestart: true };

  report.passed = true;
} finally {
  for (const detection of detections) await Effect.runPromise(detection.close());
  await Promise.all(servers.map((server) => server.close()));
  await rm(root, { recursive: true, force: true });
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
}
