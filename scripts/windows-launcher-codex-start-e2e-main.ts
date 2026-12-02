import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { performance } from "node:perf_hooks";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import type { Transport } from "@modelcontextprotocol/sdk/shared/transport.js";
import { Effect } from "effect";
import { app } from "electron";
import { CodexAppServerClient } from "../src/backend/app-server-client";
import { startStdioMcpRelay } from "../src/backend/mcp-stdio-relay";
import type { ProcessLaunch } from "../src/backend/process-launch";
import { decodeRecordResponse } from "../src/backend/protocol";
import { forkProcessLauncherHost, ProcessLauncher } from "../src/main/process-launcher";
import type { ProcessLauncherRequest } from "../src/main/process-launcher-protocol";

const reportPath = process.env.WINDOWS_LAUNCHER_CODEX_E2E_REPORT ?? "";
const hostPath = process.env.WINDOWS_LAUNCHER_CODEX_E2E_HOST ?? "";
const workDir = process.env.WINDOWS_LAUNCHER_CODEX_E2E_WORK ?? "";
const STOP_WAIT_MS = 10_000;

const FAKE_CODEX = `
const { spawn } = require("node:child_process");
const grandchild = spawn(process.execPath, ["-e", "setInterval(() => {}, 1000)"], { stdio: "ignore", env: process.env });
let buffer = "";
const write = (message) => process.stdout.write(JSON.stringify(message) + "\\n");
process.stdin.setEncoding("utf8");
process.stdin.on("data", (chunk) => {
  buffer += chunk;
  let newline = buffer.indexOf("\\n");
  while (newline >= 0) {
    const line = buffer.slice(0, newline);
    buffer = buffer.slice(newline + 1);
    newline = buffer.indexOf("\\n");
    if (!line) continue;
    const message = JSON.parse(line);
    if (message.id === undefined) continue;
    if (message.method === "fake/processes") {
      write({ id: message.id, result: { pid: process.pid, grandchild: grandchild.pid, echo: message.params.text } });
    } else {
      write({ id: message.id, error: { code: -32601, message: "Method not found: " + message.method } });
    }
  }
});
setInterval(() => {}, 1000);
`;

const FAKE_MCP_SERVER = `
const { spawn } = require("node:child_process");
const helper = spawn(process.execPath, ["-e", "setInterval(() => {}, 1000)"], { stdio: "ignore", env: process.env });
let buffer = "";
const write = (message) => process.stdout.write(JSON.stringify(message) + "\\n");
process.stdin.setEncoding("utf8");
process.stdin.on("end", () => process.exit(0));
process.stdin.on("data", (chunk) => {
  buffer += chunk;
  let newline = buffer.indexOf("\\n");
  while (newline >= 0) {
    const line = buffer.slice(0, newline);
    buffer = buffer.slice(newline + 1);
    newline = buffer.indexOf("\\n");
    if (!line) continue;
    const message = JSON.parse(line);
    if (message.id === undefined) continue;
    const params = message.params || {};
    if (message.method === "initialize") {
      write({ jsonrpc: "2.0", id: message.id, result: { protocolVersion: params.protocolVersion, capabilities: { tools: {} }, serverInfo: { name: "fake", version: "1.0.0" } } });
    } else if (message.method === "tools/list") {
      write({ jsonrpc: "2.0", id: message.id, result: { tools: [{ name: "whoami", inputSchema: { type: "object" } }] } });
    } else if (message.method === "tools/call") {
      write({ jsonrpc: "2.0", id: message.id, result: { content: [{ type: "text", text: process.pid + " " + helper.pid }] } });
    } else {
      write({ jsonrpc: "2.0", id: message.id, error: { code: -32601, message: "Method not found" } });
    }
  }
});
`;

interface CodexRun {
  roundTrip: boolean;
  startBlockingMs: number;
  roundTripMs: number;
  stopMs: number;
  pid: number;
  grandchild: number;
  pidRunningAfterStop: boolean;
  grandchildRunningAfterStop: boolean;
}

interface RelayRun {
  toolAnswer: string;
  serverPid: number;
  serverRunningAfterClose: boolean;
  helperPid: number;
  helperRunningAfterClose: boolean;
  closeMs: number;
}

function launcherScript(name: string, source: string): string {
  const program = join(workDir, `${name}.cjs`);
  writeFileSync(program, source);
  if (process.platform === "win32") {
    const script = join(workDir, `${name}.cmd`);
    writeFileSync(script, `@echo off\r\n"${process.execPath}" "${program}" %*\r\n`);
    return script;
  }
  const script = join(workDir, name);
  writeFileSync(script, `#!/bin/sh\nexec "${process.execPath}" "${program}" "$@"\n`, { mode: 0o755 });
  return script;
}

function definedEnvironment(): Record<string, string> {
  return Object.fromEntries(
    Object.entries(process.env).filter((entry): entry is [string, string] => entry[1] !== undefined),
  );
}

function isRunning(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return error instanceof Error && "code" in error && error.code === "EPERM";
  }
}

async function waitUntilEnded(pid: number): Promise<boolean> {
  const deadline = performance.now() + STOP_WAIT_MS;
  while (isRunning(pid) && performance.now() < deadline) await new Promise((resolve) => setTimeout(resolve, 50));
  return isRunning(pid);
}

function endLeftover(pid: number): void {
  if (!isRunning(pid)) return;
  try {
    process.kill(pid, "SIGKILL");
  } catch {}
}

async function runCodex(executable: string, launchProcess: ProcessLaunch | undefined): Promise<CodexRun> {
  const client = new CodexAppServerClient(
    executable,
    15_000,
    { ELECTRON_RUN_AS_NODE: "1" },
    undefined,
    [],
    undefined,
    launchProcess,
  );
  const failures: string[] = [];
  client.on("exit", (error) => failures.push(error.message));
  const startedAt = performance.now();
  client.start();
  const startBlockingMs = performance.now() - startedAt;
  const requestedAt = performance.now();
  const answer = await Effect.runPromise(
    client.request("fake/processes", { text: "launcher round trip" }, decodeRecordResponse),
  );
  const roundTripMs = performance.now() - requestedAt;
  const pid = Number(answer.pid);
  const grandchild = Number(answer.grandchild);
  const stoppedAt = performance.now();
  await Effect.runPromise(client.stop());
  const stopMs = performance.now() - stoppedAt;
  const pidRunningAfterStop = await waitUntilEnded(pid);
  const grandchildRunningAfterStop =
    process.platform === "win32" ? await waitUntilEnded(grandchild) : isRunning(grandchild);
  endLeftover(pid);
  endLeftover(grandchild);
  if (failures.length > 0) throw new Error(`Codex client failed: ${failures.join("; ")}`);
  return {
    roundTrip: answer.echo === "launcher round trip",
    startBlockingMs,
    roundTripMs,
    stopMs,
    pid,
    grandchild,
    pidRunningAfterStop,
    grandchildRunningAfterStop,
  };
}

async function runRelay(command: string, launchProcess: ProcessLaunch | undefined): Promise<RelayRun> {
  const relay = await Effect.runPromise(
    startStdioMcpRelay({
      command,
      args: [],
      env: { ...definedEnvironment(), ELECTRON_RUN_AS_NODE: "1" },
      cwd: workDir,
      launchProcess,
    }),
  );
  const client = new Client({ name: "windows-launcher-codex-start-e2e", version: "1.0.0" });
  const transport = new StreamableHTTPClientTransport(new URL(relay.url), {
    requestInit: { headers: { Authorization: `Bearer ${relay.token}` } },
  });
  await client.connect(asTransport(transport));
  const result = await client.callTool({ name: "whoami", arguments: {} });
  const first = Array.isArray(result.content) ? result.content[0] : undefined;
  const toolAnswer = first && typeof first === "object" && "text" in first ? String(first.text) : "";
  const [serverPid = 0, helperPid = 0] = toolAnswer.split(" ").map(Number);
  await client.close();
  const closedAt = performance.now();
  await Effect.runPromise(relay.close());
  const closeMs = performance.now() - closedAt;
  const serverRunningAfterClose = await waitUntilEnded(serverPid);
  const helperRunningAfterClose = process.platform === "win32" ? await waitUntilEnded(helperPid) : isRunning(helperPid);
  endLeftover(serverPid);
  endLeftover(helperPid);
  return { toolAnswer, serverPid, serverRunningAfterClose, helperPid, helperRunningAfterClose, closeMs };
}

function asTransport(inner: StreamableHTTPClientTransport): Transport {
  const transport: Transport = {
    start: () => {
      inner.onclose = () => transport.onclose?.();
      inner.onerror = (error) => transport.onerror?.(error);
      inner.onmessage = (message) => transport.onmessage?.(message);
      return inner.start();
    },
    send: (message, options) => inner.send(message, options),
    close: () => inner.close(),
    setProtocolVersion: (version) => inner.setProtocolVersion(version),
  };
  return transport;
}

async function run() {
  mkdirSync(workDir, { recursive: true });
  const fakeCodex = launcherScript("codex", FAKE_CODEX);
  const fakeMcp = launcherScript("mcp-server", FAKE_MCP_SERVER);
  let hostStarts = 0;
  const hostRequests: Record<string, number> = {};
  const launcher = new ProcessLauncher(() => {
    hostStarts += 1;
    const host = forkProcessLauncherHost(hostPath);
    return {
      ...host,
      send: (request: ProcessLauncherRequest) => {
        hostRequests[request.kind] = (hostRequests[request.kind] ?? 0) + 1;
        host.send(request);
      },
    };
  });
  const warmup = await runCodex(fakeCodex, launcher.launch);
  const codexLauncher = await runCodex(fakeCodex, launcher.launch);
  const codexDirect = await runCodex(fakeCodex, undefined);
  const relayLauncher = await runRelay(fakeMcp, launcher.launch);
  const relayDirect = await runRelay(fakeMcp, undefined);
  launcher.dispose();
  writeFileSync(
    reportPath,
    JSON.stringify(
      {
        platform: process.platform,
        hostStarts,
        hostRequests,
        codex: { warmup, launcher: codexLauncher, direct: codexDirect },
        relay: { launcher: relayLauncher, direct: relayDirect },
      },
      null,
      2,
    ),
  );
}

void app.whenReady().then(() =>
  run().then(
    () => app.exit(0),
    (error: unknown) => {
      writeFileSync(reportPath, JSON.stringify({ failure: String(error instanceof Error ? error.stack : error) }));
      app.exit(1);
    },
  ),
);
