import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { compareReleases, isVersion } from "@openbot/contracts/cli-version";
import type { AgentClient } from "../src/backend/agent-client";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { getRecord, getString } from "../src/backend/protocol";
import {
  type ModelRequest,
  OPENCODE_MODEL,
  type OpenCodeHarness,
  startOpenCodeHarness,
} from "./opencode-agent-harness";
import { runTurn, type TurnResult } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/opencode-idle-folder-mcp");
const PROBE_TOOL = "idle_probe";
const OPENBOT_TOOL = "idle_folder_whoami";
const MINUTE = 60_000;
const UNLOAD_WAIT_MS = 14 * MINUTE;
const BUSY_TURN_EVERY_MS = 3 * MINUTE;
const POLL_MS = 10_000;
const USER_TIMEOUT = "60 minutes";
const UNLOAD_SINCE = "2.4.3";

type CaseName = "openbot-default" | "user-timeout";

interface Report {
  passed: boolean;
  case: CaseName;
  openCodeVersion: string | null;
  defaultsFile: { name: string; content: unknown } | null;
  idleFolderMcp: number[];
  busyFolderMcp: number[];
  idleFolderMcpExitedAfterMs: number | null;
  busyFolderMcpAliveAtEnd: boolean;
  busyTurns: number;
  nextTurnHasProbeTool: boolean | null;
  nextTurnStartedMcp: boolean | null;
  firstTurnHasOpenBotTool: boolean | null;
  nextTurnHasOpenBotTool: boolean | null;
  nextTurnError: string | null;
  failures: string[];
  error?: string;
}

const caseName: CaseName = process.argv.includes("--user-timeout") ? "user-timeout" : "openbot-default";

const FAKE_MCP = `
const { appendFileSync } = require("node:fs");
const log = process.argv[2];
appendFileSync(log, JSON.stringify({ pid: process.pid, at: Date.now() }) + "\\n");
const lines = require("node:readline").createInterface({ input: process.stdin });
lines.on("line", (line) => {
  let message;
  try { message = JSON.parse(line); } catch { return; }
  if (message.id === undefined) return;
  let result = {};
  if (message.method === "initialize")
    result = { protocolVersion: message.params.protocolVersion, capabilities: { tools: {} }, serverInfo: { name: "probe", version: "1" } };
  else if (message.method === "tools/list")
    result = { tools: [{ name: "${PROBE_TOOL}", description: "Probe", inputSchema: { type: "object", properties: {} } }] };
  else if (message.method === "tools/call") result = { content: [{ type: "text", text: "probed" }] };
  process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id: message.id, result }) + "\\n");
});
setInterval(() => {}, 1 << 30);
`;

function alive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

async function mcpStarts(log: string): Promise<number[]> {
  const text = await readFile(log, "utf8").catch(() => "");
  return text
    .split("\n")
    .filter(Boolean)
    .flatMap((line) => {
      const pid = /"pid":(\d+)/u.exec(line)?.[1];
      return pid === undefined ? [] : [Number(pid)];
    });
}

async function startedDuring(log: string, action: () => Promise<unknown>): Promise<number[]> {
  const before = new Set(await mcpStarts(log));
  await action();
  await new Promise((settle) => setTimeout(settle, 2_000));
  return (await mcpStarts(log)).filter((pid) => !before.has(pid));
}

async function readDefaultsFile(harness: OpenCodeHarness): Promise<Report["defaultsFile"]> {
  const folder = join(harness.root, "provider-state", "opencode");
  const names = (await readdir(folder).catch(() => [])).filter((name) => name.endsWith(".json"));
  const name = names[0];
  if (!name) return null;
  return { name, content: JSON.parse(await readFile(join(folder, name), "utf8")) };
}

function hasOpenBotTool(request: ModelRequest | undefined): boolean {
  return request !== undefined && JSON.stringify(request.body).includes(OPENBOT_TOOL);
}

async function startThread(client: AgentClient, cwd: string): Promise<string> {
  const response = await runCauseEffect(
    client.request(
      "thread/start",
      {
        cwd,
        model: OPENCODE_MODEL,
        dynamicTools: [
          {
            type: "namespace",
            name: "openbot",
            tools: [
              {
                type: "function",
                name: OPENBOT_TOOL,
                description: "Return the thread id.",
                inputSchema: { type: "object", properties: {} },
              },
            ],
          },
        ],
      },
      (value) => value,
    ),
  );
  const id = getString(getRecord(response, "thread"), "id");
  if (!id) throw new Error("thread/start answers no thread id.");
  return id;
}

const report: Report = {
  passed: false,
  case: caseName,
  openCodeVersion: null,
  defaultsFile: null,
  idleFolderMcp: [],
  busyFolderMcp: [],
  idleFolderMcpExitedAfterMs: null,
  busyFolderMcpAliveAtEnd: false,
  busyTurns: 0,
  nextTurnHasProbeTool: null,
  nextTurnStartedMcp: null,
  firstTurnHasOpenBotTool: null,
  nextTurnHasOpenBotTool: null,
  nextTurnError: null,
  failures: [],
};

const harness = await startOpenCodeHarness("opencode-idle-folder-mcp");
try {
  report.openCodeVersion = harness.cli.version;
  const mcpScript = join(harness.root, "probe-mcp.cjs");
  const mcpLog = join(harness.root, "probe-mcp.log");
  await writeFile(mcpScript, FAKE_MCP);
  await harness.writeGlobalConfig({
    mcp: { probe: { type: "local", command: ["node", mcpScript, mcpLog], enabled: true } },
    ...(caseName === "user-timeout" ? { experimental: { location_idle_timeout: USER_TIMEOUT } } : {}),
  });
  const idleFolder = join(harness.root, "idle-folder");
  const busyFolder = join(harness.root, "busy-folder");
  await mkdir(idleFolder, { recursive: true });
  await mkdir(busyFolder, { recursive: true });

  const client = harness.createClient();
  client.start();
  report.defaultsFile = await readDefaultsFile(harness);
  const defaults = JSON.stringify(report.defaultsFile?.content ?? null);
  const unloads =
    caseName === "openbot-default" &&
    isVersion(harness.cli.version) &&
    compareReleases(harness.cli.version, UNLOAD_SINCE) >= 0;
  if (caseName === "openbot-default" && !unloads) {
    if (defaults.includes("location_idle_timeout"))
      report.failures.push(`OpenBot set location_idle_timeout for OpenCode older than ${UNLOAD_SINCE}.`);
  } else {
    let idleThread = "";
    let busyThread = "";
    report.idleFolderMcp = await startedDuring(mcpLog, async () => {
      idleThread = await startThread(client, idleFolder);
      await runTurn(client, idleThread, { text: "idle folder first turn", timeoutMs: 180_000 });
    });
    report.firstTurnHasOpenBotTool = hasOpenBotTool(
      harness.requests.findLast((entry) => entry.lastUser.includes("idle folder first turn")),
    );
    report.busyFolderMcp = await startedDuring(mcpLog, async () => {
      busyThread = await startThread(client, busyFolder);
      await runTurn(client, busyThread, { text: "busy folder turn 0", timeoutMs: 180_000 });
    });
    if (report.idleFolderMcp.length === 0) report.failures.push("The idle folder started no MCP server.");
    if (report.busyFolderMcp.length === 0) report.failures.push("The busy folder started no MCP server.");

    const waitStart = Date.now();
    let nextBusyTurn = waitStart + BUSY_TURN_EVERY_MS;
    while (Date.now() - waitStart < UNLOAD_WAIT_MS) {
      if (report.idleFolderMcp.length > 0 && report.idleFolderMcp.every((pid) => !alive(pid))) {
        report.idleFolderMcpExitedAfterMs = Date.now() - waitStart;
        break;
      }
      if (Date.now() >= nextBusyTurn) {
        report.busyTurns += 1;
        await runTurn(client, busyThread, { text: `busy folder turn ${report.busyTurns}`, timeoutMs: 180_000 });
        nextBusyTurn = Date.now() + BUSY_TURN_EVERY_MS;
      }
      await new Promise((settle) => setTimeout(settle, POLL_MS));
    }
    report.busyFolderMcpAliveAtEnd = report.busyFolderMcp.length > 0 && report.busyFolderMcp.some(alive);

    if (unloads) {
      if (!defaults.includes('"location_idle_timeout":"10 minutes"'))
        report.failures.push("The OpenBot OpenCode defaults file has no 10-minute location_idle_timeout.");
      if (report.idleFolderMcpExitedAfterMs === null)
        report.failures.push("The MCP server of the idle folder still runs after the wait.");
      if (!report.busyFolderMcpAliveAtEnd) report.failures.push("The MCP server of the busy folder stopped.");
      const marker = "idle folder after unload";
      const nextTurns: TurnResult[] = [];
      const restarted = await startedDuring(mcpLog, async () => {
        nextTurns.push(await runTurn(client, idleThread, { text: marker, timeoutMs: 180_000 }));
      });
      report.nextTurnError = nextTurns[0]?.error ?? null;
      report.nextTurnStartedMcp = restarted.length > 0;
      const request = harness.requests.findLast((entry) => entry.lastUser.includes(marker));
      report.nextTurnHasProbeTool = request !== undefined && JSON.stringify(request.body).includes(PROBE_TOOL);
      report.nextTurnHasOpenBotTool = hasOpenBotTool(request);
      if (!report.nextTurnStartedMcp) report.failures.push("The next turn in the idle folder started no MCP server.");
      if (!report.nextTurnHasProbeTool) report.failures.push("The next turn in the idle folder has no probe tool.");
      if (!report.firstTurnHasOpenBotTool)
        report.failures.push("The first turn in the idle folder has no OpenBot tool.");
      if (!report.nextTurnHasOpenBotTool) report.failures.push("The next turn in the idle folder has no OpenBot tool.");
      if (report.nextTurnError !== null)
        report.failures.push(`The next turn in the idle folder failed: ${report.nextTurnError}`);
    } else {
      if (defaults.includes("location_idle_timeout"))
        report.failures.push("OpenBot set location_idle_timeout although the user config sets it.");
      if (report.idleFolderMcpExitedAfterMs !== null)
        report.failures.push("The idle folder unloaded although the user config keeps it for 60 minutes.");
    }
  }
  report.passed = report.failures.length === 0;
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
} finally {
  await harness.stop();
  await mkdir(OUT, { recursive: true });
  const file = join(OUT, `${caseName}-${report.openCodeVersion ?? "unknown"}.json`);
  await writeFile(file, `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(
    `${JSON.stringify({ file, passed: report.passed, failures: report.failures, error: report.error })}\n`,
  );
  process.exit(report.passed ? 0 : 1);
}
