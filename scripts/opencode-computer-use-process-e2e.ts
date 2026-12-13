import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { createServer as createTcpServer } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import { COMPUTER_USE_MCP_SERVER_ID, COMPUTER_USE_MCP_SERVER_NAME, type McpServerConfig } from "@openbot/contracts/ipc";
import type { AgentClient } from "../src/backend/agent-client";
import { resolveOpencodeCli } from "../src/backend/cli";
import { runCauseEffect } from "../src/backend/effect-boundary";
import type { CustomProviderConfig } from "../src/backend/opencode-config";
import { getArray, getRecord, getString, isRecord } from "../src/backend/protocol";
import { requireProviderDriver } from "../src/backend/provider-drivers";
import { runTurn, stopClients } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/opencode-computer-use-process");
const FAKE_SERVER = resolve(import.meta.dirname, "provider-fakes/stdio-mcp-server.ts");
const ENDPOINT = "spark";
const MODEL = "agent-model";
const COMPUTER_CATALOG = `- ${COMPUTER_USE_MCP_SERVER_NAME} (`;
const COMPUTER_CALL = `return await tools.${COMPUTER_USE_MCP_SERVER_NAME}.screenshot({})`;
const ERROR_LINE = /Maximum reconnection|ECONNREFUSED|Failed to reconnect/i;
const run = promisify(execFile);

interface Step {
  label: string;
  threadId: string;
  computerTools: boolean;
  history: string[];
  toolResult: string | null;
  openCodeProcesses: number;
  error: string | null;
}

interface Report {
  passed: boolean;
  openCodeVersion?: string;
  steps: Step[];
  openCodeErrorLines: string[];
  liveComputerUseServersAtEnd: number;
  error?: string;
}

const report: Report = { passed: false, steps: [], openCodeErrorLines: [], liveComputerUseServersAtEnd: -1 };

interface Seen {
  computerTools: boolean;
  history: string[];
  toolResult: string | null;
}

const seen = new Map<string, Seen>();

function messageText(message: unknown): string {
  if (!isRecord(message)) return "";
  const content = message.content;
  if (typeof content === "string") return content;
  return getArray(message, "content")
    .map((part) => getString(part, "text") ?? "")
    .join("");
}

interface ChatRequest {
  systemText: string;
  userTexts: string[];
  lastRole: string | null;
  lastText: string;
}

async function readChatRequest(request: IncomingMessage): Promise<ChatRequest> {
  const chunks: Buffer[] = [];
  for await (const chunk of request) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  const text = Buffer.concat(chunks).toString("utf8");
  const messages = getArray(text ? JSON.parse(text) : null, "messages");
  const withRole = (role: string) => messages.filter((message) => getString(message, "role") === role).map(messageText);
  const last = messages.at(-1);
  return {
    systemText: withRole("system").join("\n"),
    userTexts: withRole("user"),
    lastRole: getString(last, "role"),
    lastText: messageText(last),
  };
}

function catalogUpdate(available: boolean, userText: string): boolean {
  if (!userText.includes("<system-update>")) return available;
  if (userText.includes("no longer available") && userText.includes(`\`${COMPUTER_USE_MCP_SERVER_NAME}\``))
    return false;
  if (userText.includes("New tools are available") && userText.includes(COMPUTER_CATALOG)) return true;
  return available;
}

function sse(response: ServerResponse, delta: unknown, finish: string): void {
  const chunk = (value: unknown, reason: string | null) =>
    `data: ${JSON.stringify({ id: "e2e", object: "chat.completion.chunk", created: 0, model: MODEL, choices: [{ index: 0, delta: value, finish_reason: reason }] })}\n\n`;
  response.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-cache" });
  response.write(chunk(delta, null));
  response.write(chunk({}, finish));
  response.end("data: [DONE]\n\n");
}

const model = createServer((request, response) => {
  void (async () => {
    const { systemText, userTexts: history, lastRole, lastText } = await readChatRequest(request);
    const computerTools = history.reduce(catalogUpdate, systemText.includes(COMPUTER_CATALOG));
    const marker = history.at(-1)?.match(/step-[a-z0-9-]+/)?.[0];
    if (!marker) {
      sse(response, { role: "assistant", content: "Title" }, "stop");
      return;
    }
    const entry = seen.get(marker) ?? { computerTools, history, toolResult: null };
    seen.set(marker, entry);
    if (lastRole === "tool") {
      entry.toolResult = lastText;
      sse(response, { role: "assistant", content: `done ${marker}` }, "stop");
      return;
    }
    entry.computerTools = computerTools;
    entry.history = history;
    if (history.at(-1)?.includes("use the computer") && computerTools) {
      sse(
        response,
        {
          role: "assistant",
          tool_calls: [
            {
              index: 0,
              id: `call_${marker}`,
              type: "function",
              function: { name: "execute", arguments: JSON.stringify({ code: COMPUTER_CALL }) },
            },
          ],
        },
        "tool_calls",
      );
      return;
    }
    sse(response, { role: "assistant", content: `reply ${marker}` }, "stop");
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

function processes(match: (args: string[], environment: string) => boolean): number[] {
  return readdirSync("/proc")
    .filter((entry) => /^\d+$/.test(entry))
    .flatMap((entry) => {
      try {
        const args = readFileSync(`/proc/${entry}/cmdline`, "utf8").split("\0");
        const environment = readFileSync(`/proc/${entry}/environ`, "utf8");
        return match(args, environment) ? [Number(entry)] : [];
      } catch {
        return [];
      }
    });
}

async function waitFor(check: () => boolean, label: string, timeoutMs = 30_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (!check()) {
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${label}.`);
    await new Promise((wait) => setTimeout(wait, 200));
  }
}

function openCodeErrorLines(root: string): string[] {
  const lines: string[] = [];
  const walk = (folder: string) => {
    if (!existsSync(folder)) return;
    for (const entry of readdirSync(folder, { withFileTypes: true })) {
      const path = join(folder, entry.name);
      if (entry.isDirectory()) walk(path);
      else if (entry.name.endsWith(".log"))
        lines.push(
          ...readFileSync(path, "utf8")
            .split("\n")
            .filter((line) => ERROR_LINE.test(line)),
        );
    }
  };
  walk(root);
  return lines.map((line) => line.replaceAll(root, "<root>").slice(0, 300));
}

const root = await mkdtemp(join(tmpdir(), "openbot-opencode-computer-use-"));
const pidFile = join(root, "computer-use-pids.txt");
const clients: AgentClient[] = [];
let cliPath: string | null = null;
const liveComputerUseServers = () =>
  existsSync(pidFile)
    ? readFileSync(pidFile, "utf8")
        .split("\n")
        .filter(Boolean)
        .filter((pid) => {
          try {
            process.kill(Number(pid), 0);
            return true;
          } catch {
            return false;
          }
        }).length
    : 0;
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
  const computerUse: McpServerConfig = {
    id: COMPUTER_USE_MCP_SERVER_ID,
    name: COMPUTER_USE_MCP_SERVER_NAME,
    transport: "stdio",
    enabled: true,
    command: process.execPath,
    args: [FAKE_SERVER],
    env: [{ key: "FAKE_MCP_PID_FILE", value: pidFile }],
    envPassthrough: [],
    workingDirectory: "",
    url: "",
    headers: [],
  };

  const cli = await runCauseEffect(resolveOpencodeCli({ bundledExecutable: process.env.OPENCODE_CLI }));
  report.openCodeVersion = cli.version;
  cliPath = cli.executable;
  await run(cli.executable, ["service", "set", "port", String(await freePort())], { env: process.env });
  const openCodeProcesses = () =>
    processes(
      (args, environment) =>
        args[0] === cli.executable &&
        args.includes("acp") &&
        environment.includes(`XDG_DATA_HOME=${join(root, "data")}`),
    ).length;

  const client = requireProviderDriver("opencode").createClient(cli, 120_000, {
    apiKey: () => null,
    customProviders: () => [endpoint],
    mcpServers: () => [computerUse],
    providerStateDirectory: join(root, "provider-state"),
  });
  clients.push(client);
  client.start();

  const open = async (computer: boolean, threadId?: string) => {
    const response = await runCauseEffect(
      client.request(
        threadId ? "thread/resume" : "thread/start",
        {
          cwd: workspace,
          model: `${ENDPOINT}/${MODEL}`,
          openbotAgentId: "agent-1",
          computerUse: computer,
          ...(threadId ? { threadId } : {}),
        },
        (value) => value,
      ),
    );
    const id = getString(getRecord(response, "thread"), "id");
    if (!id) throw new Error("The thread request answers no thread id.");
    return id;
  };
  const step = async (label: string, threadId: string, text: string) => {
    const turn = await runTurn(client, threadId, { text: `${label} ${text}`, timeoutMs: 120_000 });
    const entry = seen.get(label);
    const result: Step = {
      label,
      threadId,
      computerTools: entry?.computerTools ?? false,
      history: (entry?.history ?? []).map((line) => line.match(/step-[a-z0-9-]+/)?.[0] ?? line),
      toolResult: entry?.toolResult ?? null,
      openCodeProcesses: openCodeProcesses(),
      error: turn.error,
    };
    report.steps.push(result);
    assert.equal(turn.error, null, `${label} failed: ${turn.error}`);
    assert.ok(entry, `${label} did not reach the model.`);
    return result;
  };

  const chatA = await open(true);
  const a1 = await step("step-a1", chatA, "use the computer");
  assert.ok(a1.computerTools, "The Computer Use chat must list the Computer Use tools.");
  assert.ok(a1.toolResult?.includes("screen-ok"), `The Computer Use call must work: ${a1.toolResult}`);

  const chatB = await open(false);
  const b1 = await step("step-b1", chatB, "use the computer");
  assert.equal(b1.computerTools, false, "A chat with Computer Use off must not list the Computer Use tools.");
  assert.equal(b1.openCodeProcesses, 2, "The Computer Use chat must run in its own OpenCode process.");

  if (!client.releaseThread) throw new Error("The OpenCode client cannot release a chat.");
  await runCauseEffect(client.releaseThread(chatA));
  await waitFor(() => openCodeProcesses() === 1, "the Computer Use chat process to stop");
  await waitFor(() => liveComputerUseServers() === 0, "the Computer Use server to stop");

  const b2 = await step("step-b2", chatB, "use the computer");
  assert.equal(b2.computerTools, false, "After the Computer Use chat closes, the other chat must not list its tools.");

  const resumedA = await open(true, chatA);
  assert.equal(resumedA, chatA, "The Computer Use chat must keep its session.");
  const a2 = await step("step-a2", chatA, "use the computer");
  assert.ok(a2.toolResult?.includes("screen-ok"), `The resumed Computer Use call must work: ${a2.toolResult}`);
  assert.ok(a2.history.includes("step-a1"), "The resumed Computer Use chat must keep its history.");

  const toggledOn = await open(true, chatB);
  assert.equal(toggledOn, chatB, "Turning Computer Use on must keep the session.");
  const b3 = await step("step-b3", chatB, "use the computer");
  assert.ok(b3.toolResult?.includes("screen-ok"), `Computer Use must work after it is turned on: ${b3.toolResult}`);
  assert.deepEqual(
    b3.history.filter((line) => line.startsWith("step-b")),
    ["step-b1", "step-b2", "step-b3"],
    "Turning Computer Use on must keep the history.",
  );

  const toggledOff = await open(false, chatB);
  assert.equal(toggledOff, chatB, "Turning Computer Use off must keep the session.");
  const b4 = await step("step-b4", chatB, "use the computer");
  assert.equal(b4.computerTools, false, "After Computer Use is turned off, the chat must not list its tools.");
  assert.deepEqual(
    b4.history.filter((line) => line.startsWith("step-b")),
    ["step-b1", "step-b2", "step-b3", "step-b4"],
    "Turning Computer Use off must keep the history.",
  );

  await stopClients(clients);
  clients.length = 0;
  await waitFor(() => liveComputerUseServers() === 0, "all Computer Use servers to stop");
  await waitFor(() => openCodeProcesses() === 0, "all OpenCode processes to stop");
  report.liveComputerUseServersAtEnd = liveComputerUseServers();
  report.openCodeErrorLines = openCodeErrorLines(root);
  assert.deepEqual(report.openCodeErrorLines, [], "OpenCode must not reconnect to a closed Computer Use server.");
  report.passed = true;
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
  if (report.openCodeErrorLines.length === 0) report.openCodeErrorLines = openCodeErrorLines(root);
  process.exitCode = 1;
} finally {
  await stopClients(clients);
  if (cliPath) await run(cliPath, ["service", "stop"], { env: process.env }).catch(() => undefined);
  model.close();
  await rm(root, { recursive: true, force: true });
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`${report.passed ? "passed" : "failed"}: ${join(OUT, "report.json")}\n`);
}
