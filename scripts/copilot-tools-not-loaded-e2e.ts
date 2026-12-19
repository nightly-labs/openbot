import { existsSync, readdirSync } from "node:fs";
import { chmod, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { homedir, tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { agentProviderName } from "@openbot/contracts/agent-providers";
import { isDynamicRecord } from "@openbot/contracts/runtime-values";
import { sourceText } from "@openbot/i18n/source";
import { visibleDynamicTools } from "../src/backend/agent/tool-catalog";
import type { AgentClient } from "../src/backend/agent-client";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { getRecord, getString } from "../src/backend/protocol";
import { requireProviderDriver } from "../src/backend/provider-drivers";
import { runTurn, stopClients, type TurnResult } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/copilot-tools-not-loaded-e2e");
const RUNTIME_DIRECTORY = join(
  homedir(),
  process.platform === "darwin" ? "Library/Application Support" : ".config",
  "OpenBot/provider-runtimes/copilot",
  `${process.platform}-${process.arch}`,
);
const COPILOT = process.env.OPENBOT_REAL_COPILOT_PATH ?? newestManagedCopilot();
const MODEL = "gpt-4o";

interface CaseReport {
  turn: TurnResult;
  openBotToolsSent: boolean[];
}

const report: {
  copilot: string;
  passed: boolean;
  cases: Record<string, CaseReport>;
  failures: string[];
  error?: string;
} = { copilot: COPILOT, passed: false, cases: {}, failures: [] };
const root = await mkdtemp(join(tmpdir(), "openbot-copilot-tools-not-loaded-"));
const copilotHome = join(root, "copilot-home");
const clients: AgentClient[] = [];
const openBotServers = visibleDynamicTools("copilot").map((namespace) => namespace.name);
let requestTools: boolean[] = [];

function newestManagedCopilot(): string {
  const versions = existsSync(RUNTIME_DIRECTORY)
    ? readdirSync(RUNTIME_DIRECTORY).filter((name) => /^\d+\.\d+\.\d+$/u.test(name))
    : [];
  const newest = versions.sort((left, right) => left.localeCompare(right, "en", { numeric: true })).at(-1);
  return join(RUNTIME_DIRECTORY, newest ?? "missing", "bin", "copilot");
}

function readBody(request: IncomingMessage): Promise<string> {
  return new Promise((done, fail) => {
    let text = "";
    request.setEncoding("utf8");
    request.on("data", (part) => {
      text += part;
    });
    request.on("end", () => done(text));
    request.on("error", fail);
  });
}

function sentOpenBotTools(body: unknown): boolean {
  if (!isDynamicRecord(body) || !Array.isArray(body.tools)) return false;
  return body.tools.some((tool) => {
    const name = isDynamicRecord(tool) ? (getString(tool.function, "name") ?? getString(tool, "name") ?? "") : "";
    return openBotServers.some((server) => name.startsWith(`${server}-`));
  });
}

function answer(response: ServerResponse, stream: boolean): void {
  const base = { id: "e2e", created: 1, model: MODEL };
  if (!stream) {
    response.writeHead(200, { "content-type": "application/json" });
    response.end(
      JSON.stringify({
        ...base,
        object: "chat.completion",
        choices: [{ index: 0, message: { role: "assistant", content: "OK" }, finish_reason: "stop" }],
        usage: { prompt_tokens: 10, completion_tokens: 1, total_tokens: 11 },
      }),
    );
    return;
  }
  response.writeHead(200, { "content-type": "text/event-stream" });
  const write = (choices: unknown[], usage?: unknown) =>
    response.write(`data: ${JSON.stringify({ ...base, object: "chat.completion.chunk", choices, usage })}\n\n`);
  write([{ index: 0, delta: { role: "assistant", content: "OK" }, finish_reason: null }]);
  write([{ index: 0, delta: {}, finish_reason: "stop" }]);
  write([], { prompt_tokens: 10, completion_tokens: 1, total_tokens: 11 });
  response.end("data: [DONE]\n\n");
}

const server = createServer((request, response) => {
  if (request.method === "GET") {
    response.writeHead(200, { "content-type": "application/json" });
    response.end(JSON.stringify({ object: "list", data: [{ id: MODEL, object: "model" }] }));
    return;
  }
  void readBody(request)
    .then((text) => {
      const body = JSON.parse(text);
      requestTools.push(sentOpenBotTools(body));
      answer(response, isDynamicRecord(body) && body.stream === true);
    })
    .catch(() => {
      response.writeHead(400);
      response.end();
    });
});

async function startCopilotThread(client: AgentClient, cwd: string): Promise<string> {
  const response = await runCauseEffect(
    client.request("thread/start", { cwd, dynamicTools: visibleDynamicTools("copilot") }, (value) => value),
  );
  const id = getString(getRecord(response, "thread"), "id");
  if (!id) throw new Error("thread/start answers no thread id.");
  return id;
}

async function blockOpenBotServers(blocked: boolean): Promise<void> {
  const settings = blocked ? { disabledMcpServers: openBotServers } : {};
  await writeFile(join(copilotHome, "settings.json"), JSON.stringify(settings));
}

async function runCase(name: string, client: AgentClient, thread: string): Promise<CaseReport> {
  requestTools = [];
  const turn = await runTurn(client, thread, { text: "Reply with OK only.", timeoutMs: 120_000 });
  const entry = { turn, openBotToolsSent: requestTools };
  report.cases[name] = entry;
  return entry;
}

function expectWorks(name: string, entry: CaseReport): void {
  if (entry.turn.status !== "completed") report.failures.push(`${name}: the turn ended as ${entry.turn.status}.`);
  if (entry.turn.error !== null) report.failures.push(`${name}: the turn failed with "${entry.turn.error}".`);
  if (!entry.turn.reply.includes("OK")) report.failures.push(`${name}: the reply is "${entry.turn.reply}".`);
}

try {
  if (!existsSync(COPILOT)) throw new Error(`No Copilot CLI at ${COPILOT}. Set OPENBOT_REAL_COPILOT_PATH.`);
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("The test endpoint has no port.");
  const workspace = join(root, "workspace");
  await mkdir(workspace, { recursive: true });
  await mkdir(copilotHome, { recursive: true });
  await blockOpenBotServers(false);
  const wrapper = join(root, "bin", "copilot");
  await mkdir(join(root, "bin"), { recursive: true });
  const environment = {
    COPILOT_HOME: copilotHome,
    COPILOT_PROVIDER_BASE_URL: `http://127.0.0.1:${address.port}/v1`,
    COPILOT_PROVIDER_API_KEY: "e2e",
    COPILOT_MODEL: MODEL,
    COPILOT_PROVIDER_MODEL_ID: MODEL,
    COPILOT_PROVIDER_MAX_PROMPT_TOKENS: "100000",
    COPILOT_PROVIDER_MAX_OUTPUT_TOKENS: "4000",
  };
  const exports = Object.entries(environment)
    .map(([key, value]) => `export ${key}=${JSON.stringify(value)}\n`)
    .join("");
  await writeFile(wrapper, `#!/bin/sh\n${exports}exec ${JSON.stringify(COPILOT)} "$@"\n`);
  await chmod(wrapper, 0o755);

  const client = requireProviderDriver("copilot").createClient(
    { executable: wrapper, version: basename(dirname(dirname(COPILOT))), source: "managed" },
    60_000,
    { apiKey: () => null, customProviders: () => [], mcpServers: () => [] },
  );
  clients.push(client);
  client.start();

  const healthy = await startCopilotThread(client, workspace);
  const first = await runCase("first", client, healthy);
  expectWorks("first", first);
  if (!first.openBotToolsSent.some(Boolean)) report.failures.push("first: Copilot did not send OpenBot's tools.");
  const plain = await runCase("followUp", client, healthy);
  expectWorks("followUp", plain);

  await blockOpenBotServers(true);
  const blockedThread = await startCopilotThread(client, workspace);
  const blocked = await runCase("blocked", client, blockedThread);
  if (blocked.openBotToolsSent.some(Boolean)) report.failures.push("blocked: Copilot still sent OpenBot's tools.");
  const expected = sourceText("error.provider.acpToolsNotLoaded", { provider: agentProviderName("copilot") });
  if (blocked.turn.error !== expected)
    report.failures.push(`blocked: the turn error is "${blocked.turn.error}", not "${expected}".`);
  if (!blocked.turn.reply.includes("OK")) report.failures.push("blocked: the answer of the turn is not kept.");

  await blockOpenBotServers(false);
  const recovered = await runCase("recovered", client, blockedThread);
  expectWorks("recovered", recovered);
  if (!recovered.openBotToolsSent.some(Boolean))
    report.failures.push("recovered: Copilot did not send OpenBot's tools after the session opened again.");

  report.passed = report.failures.length === 0;
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
} finally {
  await stopClients(clients);
  server.close();
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  if (!report.passed) process.exitCode = 1;
}
