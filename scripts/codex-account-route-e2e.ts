import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdir, mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { AgentClient } from "../src/backend/agent-client";
import { type CodexCliInfo, resolveCodexCli } from "../src/backend/cli";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { getArray, getRecord, getString, isRecord } from "../src/backend/protocol";
import {
  NO_PROVIDER_CREDENTIALS,
  type ProviderClientContext,
  requireProviderDriver,
} from "../src/backend/provider-drivers";
import { runTurn, startThread, stopClients } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/codex-account-route-e2e");
const NL = String.fromCharCode(10);
const CATALOG_MODEL = "zai/glm-5.4";
const MISSING_METADATA = "Model metadata for";

interface RouteRead {
  modelProvider: string | null;
  openaiBaseUrl: string | null;
  modelCatalogJson: string | null;
}

interface Report {
  passed: boolean;
  codexVersion?: string;
  addedAccount?: RouteRead & { warnings: string[]; turnStatus: string | null; proxiedModels: string[] };
  apiKeyAccount?: RouteRead;
  providerVariableWins?: RouteRead;
  error?: string;
}

const report: Report = { passed: false };
const root = await realpath(await mkdtemp(join(tmpdir(), "openbot-codex-account-route-e2e-")));
const clients: AgentClient[] = [];
const proxiedModels: string[] = [];

const proxy = createServer((request: IncomingMessage, response: ServerResponse) => {
  let body = "";
  request.on("data", (chunk: Buffer) => {
    body += chunk.toString("utf8");
  });
  request.on("end", () => {
    if (request.method !== "POST" || !request.url?.endsWith("/responses")) {
      response.writeHead(404).end();
      return;
    }
    const model = getString(JSON.parse(body), "model");
    if (model) proxiedModels.push(model);
    const event = (value: { type: string; [field: string]: unknown }) =>
      `event: ${value.type}${NL}data: ${JSON.stringify(value)}${NL}${NL}`;
    response.writeHead(200, { "content-type": "text/event-stream" });
    response.end(
      event({ type: "response.created", response: { id: "resp_e2e" } }) +
        event({
          type: "response.output_item.done",
          item: { type: "message", role: "assistant", id: "msg_e2e", content: [{ type: "output_text", text: "ok" }] },
        }) +
        event({
          type: "response.completed",
          response: { id: "resp_e2e", usage: { input_tokens: 1, output_tokens: 1, total_tokens: 2 } },
        }),
    );
  });
});

function portOf(server: ReturnType<typeof createServer>): number {
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("The server has no port.");
  return address.port;
}

function writeCatalog(cli: CodexCliInfo, home: string): string {
  const bundled = spawnSync(cli.executable, ["debug", "models", "--bundled"], {
    env: { ...process.env, CODEX_HOME: home },
    encoding: "utf8",
  });
  const models = getArray(JSON.parse(bundled.stdout), "models");
  const template = models[0];
  assert.ok(isRecord(template), "Codex prints its bundled model catalog.");
  return JSON.stringify({
    models: [...models, { ...template, slug: CATALOG_MODEL, display_name: CATALOG_MODEL, priority: 0 }],
  });
}

async function startedClient(cli: CodexCliInfo, context: ProviderClientContext): Promise<AgentClient> {
  const client = requireProviderDriver("codex").createClient(cli, 60_000, context);
  clients.push(client);
  client.start();
  await runCauseEffect(
    client.request(
      "initialize",
      {
        clientInfo: { name: "openbot_e2e", title: "OpenBot E2E", version: "0.0.0" },
        capabilities: { experimentalApi: true },
      },
      (value) => value,
    ),
  );
  client.notify("initialized");
  return client;
}

async function readRoute(client: AgentClient): Promise<RouteRead> {
  const response = await runCauseEffect(client.request("config/read", { includeLayers: false }, (value) => value));
  const config = getRecord(response, "config");
  return {
    modelProvider: getString(config, "model_provider"),
    openaiBaseUrl: getString(config, "openai_base_url"),
    modelCatalogJson: getString(config, "model_catalog_json"),
  };
}

try {
  await new Promise<void>((listening) => proxy.listen(0, "127.0.0.1", listening));
  const proxyAddress = `http://127.0.0.1:${portOf(proxy)}/v1`;
  const ownHome = join(root, "own-codex");
  const workspace = join(root, "workspace");
  await Promise.all([ownHome, workspace].map((folder) => mkdir(folder, { recursive: true })));

  const cli = await runCauseEffect(resolveCodexCli({ bundledExecutable: process.env.CODEX_CLI ?? null }));
  report.codexVersion = cli.version;
  await writeFile(join(ownHome, "catalog.json"), writeCatalog(cli, ownHome));
  await writeFile(
    join(ownHome, "config.toml"),
    [`model_catalog_json = "catalog.json"`, `openai_base_url = "${proxyAddress}"`, ""].join(NL),
  );
  const ownSignIn = { ...NO_PROVIDER_CREDENTIALS, serverEnvironment: { CODEX_HOME: ownHome } };

  const accountHome = join(root, "added-account");
  await mkdir(accountHome, { recursive: true });
  const added = await startedClient(cli, { ...ownSignIn, accountEnvironment: { CODEX_HOME: accountHome } });
  const warnings: string[] = [];
  added.on("notification", (notification: { method: string; params?: unknown }) => {
    if (notification.method === "warning") warnings.push(getString(notification.params, "message") ?? "");
  });
  const addedRoute = await readRoute(added);
  report.addedAccount = { ...addedRoute, warnings, turnStatus: null, proxiedModels };
  assert.equal(addedRoute.openaiBaseUrl, proxyAddress, "An added account uses the proxy of the own sign-in.");
  assert.equal(
    addedRoute.modelCatalogJson,
    join(ownHome, "catalog.json"),
    "An added account uses the catalog of the own sign-in, as an absolute path.",
  );
  const thread = await startThread(added, { cwd: workspace, model: CATALOG_MODEL });
  const turn = await runTurn(added, thread, { model: CATALOG_MODEL, text: "say ok", timeoutMs: 120_000 });
  report.addedAccount.turnStatus = turn.status;
  assert.ok(
    !warnings.some((warning) => warning.includes(MISSING_METADATA)),
    "Codex finds the catalog model on the added account.",
  );
  assert.equal(turn.status, "completed", "The turn on the added account completes.");
  assert.ok(proxiedModels.includes(CATALOG_MODEL), "The request of the added account goes to the proxy.");

  const keyHome = join(root, "key-account");
  await mkdir(keyHome, { recursive: true });
  await writeFile(join(keyHome, "auth.json"), JSON.stringify({ OPENAI_API_KEY: "sk-e2e-not-a-key" }));
  const keyAccount = await startedClient(cli, { ...ownSignIn, accountEnvironment: { CODEX_HOME: keyHome } });
  report.apiKeyAccount = await readRoute(keyAccount);
  assert.equal(report.apiKeyAccount.openaiBaseUrl, null, "An API key account keeps its own route.");
  assert.equal(report.apiKeyAccount.modelCatalogJson, null, "An API key account keeps its own model list.");

  const variableHome = join(root, "variable-account");
  await mkdir(variableHome, { recursive: true });
  const variableAccount = await startedClient(cli, {
    ...ownSignIn,
    accountEnvironment: { CODEX_HOME: variableHome },
    providerEnvironment: () => ({ OPENAI_BASE_URL: "http://127.0.0.1:9/v1" }),
  });
  report.providerVariableWins = await readRoute(variableAccount);
  assert.equal(
    report.providerVariableWins.modelProvider,
    "openbot_environment",
    "The OPENAI_BASE_URL provider variable still wins over the route of the own sign-in.",
  );
  report.passed = true;
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
  process.exitCode = 1;
} finally {
  await stopClients(clients);
  proxy.close();
  await rm(root, { recursive: true, force: true });
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}${NL}`);
  process.stdout.write(`${report.passed ? "passed" : "failed"}: ${join(OUT, "report.json")}${NL}`);
}
