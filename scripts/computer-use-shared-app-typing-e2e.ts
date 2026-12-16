import { execFile, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { type DynamicRecord, isDynamicRecord } from "@openbot/contracts/runtime-values";
import { Effect } from "effect";
import { pointerOnDesktop } from "../src/main/computer-use-target-window";
import { CuaDriverRuntime } from "../src/main/cua-driver-runtime";

const OUT = resolve(import.meta.dirname, "../.openbot-build/computer-use-shared-app-typing");
const DRIVER = resolve(import.meta.dirname, `../build/cua-driver/${process.platform}/${process.arch}/cua-driver`);
const WAIT_LIMIT_MS = 15_000;
const ROUNDS = 3;
const LONG_TEXT_LENGTH = 400;
const APP = "TextEdit";
const run = promisify(execFile);

interface Typed {
  ok: boolean;
  refusedBusy: boolean;
  ms: number;
  text: string;
}

interface Agent {
  id: string;
  document: string;
  client: Client;
}

const pause = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

async function until<T>(read: () => T | Promise<T>, label: string): Promise<NonNullable<T>> {
  const deadline = performance.now() + WAIT_LIMIT_MS;
  while (performance.now() < deadline) {
    const value = await read();
    if (value) return value;
    await pause(50);
  }
  throw new Error(`Timed out: ${label}`);
}

function answerText(result: unknown): string {
  if (!isDynamicRecord(result) || !Array.isArray(result.content)) return "";
  return result.content
    .filter(isDynamicRecord)
    .map((part) => (typeof part.text === "string" ? part.text : ""))
    .join("\n");
}

async function startAgent(runtime: CuaDriverRuntime, id: string, document: string): Promise<Agent> {
  const config = runtime.mcpServerConfig(id);
  if (!config) throw new Error("The driver gave no MCP configuration.");
  const env: Record<string, string> = { PATH: process.env.PATH ?? "", HOME: process.env.HOME ?? "" };
  for (const entry of config.env) env[entry.key] = entry.value;
  const transport = new StdioClientTransport({ command: config.command, args: config.args, env, stderr: "ignore" });
  const client = new Client({ name: `computer-use-shared-app-typing-e2e-${id}`, version: "1.0.0" });
  await client.connect(transport);
  return { id, document, client };
}

function windowsIn(result: unknown): Array<{ pid: number; windowId: number; title: string }> {
  const structured = isDynamicRecord(result) ? result.structuredContent : null;
  const windows = isDynamicRecord(structured) && Array.isArray(structured.windows) ? structured.windows : [];
  return windows
    .filter(isDynamicRecord)
    .flatMap((entry) =>
      typeof entry.pid === "number" && typeof entry.window_id === "number" && typeof entry.title === "string"
        ? [{ pid: entry.pid, windowId: entry.window_id, title: entry.title }]
        : [],
    );
}

async function typeThroughTap(agent: Agent, target: { pid: number; windowId: number }, text: string): Promise<Typed> {
  const start = performance.now();
  const result = await agent.client.callTool({
    name: "type_text",
    arguments: { pid: target.pid, window_id: target.windowId, text },
  });
  const answer = answerText(result);
  return {
    ok: result.isError !== true && !answer.includes('"refused"'),
    refusedBusy: answer.includes("input_busy"),
    ms: Math.round(performance.now() - start),
    text: answer.slice(0, 160),
  };
}

async function typeStraightToDriver(socket: string, target: { pid: number; windowId: number }, text: string) {
  const args = JSON.stringify({ pid: target.pid, window_id: target.windowId, text });
  const { stdout } = await run(DRIVER, ["call", "type_text", args, "--socket", socket]).catch(
    (error: { stdout?: string }) => ({ stdout: error.stdout ?? "" }),
  );
  return { refusedBusy: stdout.includes("input_busy") };
}

interface ElementCursor {
  placed: boolean;
  insideWindow: boolean;
  actionWindowId: number | null;
  ms: number;
}

function structuredOf(result: unknown): DynamicRecord | null {
  return isDynamicRecord(result) && isDynamicRecord(result.structuredContent) ? result.structuredContent : null;
}

function boundsOf(listed: DynamicRecord | null, windowId: number) {
  const windows = listed && Array.isArray(listed.windows) ? listed.windows : [];
  const entry = windows.find((window) => isDynamicRecord(window) && window.window_id === windowId);
  const bounds = isDynamicRecord(entry) && isDynamicRecord(entry.bounds) ? entry.bounds : null;
  const numbers = bounds ? [bounds.x, bounds.y, bounds.width, bounds.height] : [];
  if (!numbers.every((value): value is number => typeof value === "number") || numbers.length !== 4) return null;
  const [x = 0, y = 0, width = 0, height = 0] = numbers;
  return { x, y, width, height };
}

async function elementCursor(
  runtime: CuaDriverRuntime,
  agent: Agent,
  target: { pid: number; windowId: number },
): Promise<ElementCursor> {
  const state = structuredOf(
    await agent.client.callTool({
      name: "get_window_state",
      arguments: { pid: target.pid, window_id: target.windowId, include_screenshot: false },
    }),
  );
  const markdown = typeof state?.tree_markdown === "string" ? state.tree_markdown : "";
  const row = /\[(\d+)\] AXTextArea/u.exec(markdown)?.[1];
  if (typeof state?.snapshot_id !== "string" || row === undefined) throw new Error("The text area is not in the read.");
  const start = Date.now();
  await agent.client.callTool({
    name: "type_text",
    arguments: { element_token: `${state.snapshot_id}:${row}`, text: " " },
  });
  const session = await until(
    () =>
      runtime
        .computerUseSessions()
        .find((entry) => entry.agentId === agent.id && entry.pointer !== null && entry.pointer.at >= start),
    "the agent cursor is on the element",
  );
  const listed = structuredOf(await agent.client.callTool({ name: "list_windows", arguments: {} }));
  const point = session.pointer ? pointerOnDesktop(session.pointer, listed) : null;
  const bounds = boundsOf(listed, target.windowId);
  const insideWindow =
    point !== null &&
    bounds !== null &&
    point.x >= bounds.x &&
    point.x <= bounds.x + bounds.width &&
    point.y >= bounds.y &&
    point.y <= bounds.y + bounds.height;
  return {
    placed: point !== null,
    insideWindow,
    actionWindowId: session.action?.windowId ?? null,
    ms: Date.now() - start,
  };
}

async function documentText(name: string): Promise<string> {
  const { stdout } = await run("osascript", ["-e", `tell application "${APP}" to get text of document "${name}"`]);
  return stdout.trim();
}

async function clearDocument(name: string): Promise<void> {
  await run("osascript", ["-e", `tell application "${APP}" to set text of document "${name}" to ""`]);
}

async function closeDocument(name: string): Promise<void> {
  await run("osascript", ["-e", `tell application "${APP}" to close document "${name}" saving no`]).catch(
    () => undefined,
  );
}

async function main(): Promise<void> {
  if (process.platform !== "darwin") throw new Error("This E2E drives TextEdit and runs on macOS only.");
  if (!existsSync(DRIVER)) throw new Error(`The pinned driver is missing: ${DRIVER}. Run bun install first.`);
  mkdirSync(OUT, { recursive: true });
  const directory = await mkdtemp(join(tmpdir(), "obcut-"));
  const documents = ["Agent A typing.txt", "Agent B typing.txt"];
  for (const name of documents) writeFileSync(join(directory, name), "");
  const runtime = new CuaDriverRuntime({
    executable: DRIVER,
    endpoint: { kind: "unix-socket", directory: join(directory, "e") },
    stateDirectory: join(directory, "home"),
    supported: true,
    hostBundleId: "run.openbot.computer-use-shared-app-typing-e2e",
    platform: process.platform,
    drawsCursor: false,
  });
  const agents: Agent[] = [];
  try {
    const opened = spawnSync("open", ["-g", "-a", APP, ...documents.map((name) => join(directory, name))]);
    if (opened.status !== 0) throw new Error(`${APP} did not open the test documents.`);
    await Effect.runPromise(runtime.start());
    const socket = runtime.socketPath();
    const [documentA, documentB] = documents;
    if (!documentA || !documentB) throw new Error("The test documents are missing.");
    agents.push(await startAgent(runtime, "agent-a", documentA), await startAgent(runtime, "agent-b", documentB));
    const [agentA, agentB] = agents;
    if (!agentA || !agentB) throw new Error("The agents did not start.");
    const windows = await until(async () => {
      const listed = windowsIn(await agentA.client.callTool({ name: "list_windows", arguments: {} }));
      const found = documents.map((name) => listed.find((entry) => entry.title.startsWith(name)));
      return found.every((entry) => entry !== undefined) ? found : null;
    }, "both test documents have a window");
    const [windowA, windowB] = windows;
    if (!windowA || !windowB) throw new Error("A test window is missing.");
    if (windowA.pid !== windowB.pid) throw new Error("The test documents are not in one app process.");

    const withoutTap: boolean[] = [];
    for (let round = 0; round < ROUNDS; round += 1) {
      const [first, second] = await Promise.all([
        typeStraightToDriver(socket, windowA, "a".repeat(LONG_TEXT_LENGTH)),
        typeStraightToDriver(socket, windowB, ` b${round}`),
      ]);
      withoutTap.push(first.refusedBusy || second.refusedBusy);
    }
    for (const name of documents) await clearDocument(name);

    const rounds: Array<{ agentA: Typed; agentB: Typed }> = [];
    for (let round = 0; round < ROUNDS; round += 1) {
      const [typedA, typedB] = await Promise.all([
        typeThroughTap(agentA, windowA, `${"A".repeat(LONG_TEXT_LENGTH)}${round}.`),
        typeThroughTap(agentB, windowB, `B${round}.`),
      ]);
      rounds.push({ agentA: typedA, agentB: typedB });
    }
    const cursor = await elementCursor(runtime, agentB, windowB);
    const textA = await documentText(documentA);
    const textB = await documentText(documentB);
    const typed = `${textA}\n${textB}`;
    const report = {
      createdAt: new Date().toISOString(),
      platform: `${process.platform}-${process.arch}`,
      driver: DRIVER.replace(resolve(import.meta.dirname, ".."), "."),
      app: APP,
      sameProcess: true,
      rounds: ROUNDS,
      withoutTap: { roundsWithBusyRefusal: withoutTap.filter(Boolean).length },
      throughTap: {
        busyRefusals: rounds.flatMap((round) => [round.agentA, round.agentB]).filter((entry) => entry.refusedBusy)
          .length,
        failedCalls: rounds.flatMap((round) => [round.agentA, round.agentB]).filter((entry) => !entry.ok).length,
        agentBWaitMs: rounds.map((round) => round.agentB.ms),
        agentAMs: rounds.map((round) => round.agentA.ms),
        failures: rounds
          .flatMap((round) => [round.agentA, round.agentB])
          .filter((entry) => !entry.ok)
          .map((entry) => entry.text),
      },
      elementCursor: { ...cursor, expectedWindowId: windowB.windowId },
      landed: Array.from({ length: ROUNDS }, (_, round) => ({
        agentA: typed.includes(`${"A".repeat(LONG_TEXT_LENGTH)}${round}.`),
        agentB: typed.includes(`B${round}.`),
      })),
    };
    const file = join(OUT, "report.json");
    writeFileSync(file, `${JSON.stringify(report, null, 2)}\n`);
    process.stdout.write(`${JSON.stringify(report, null, 2)}\nWrote ${file}\n`);
    const failures = [
      report.throughTap.busyRefusals > 0 && "the driver refused a type_text as busy through the tap",
      report.throughTap.failedCalls > 0 && "a type_text through the tap failed",
      report.landed.some((round) => !round.agentA || !round.agentB) && "a typed text is missing",
      !cursor.placed && "an element_token action showed no agent cursor",
      !cursor.insideWindow && "the agent cursor for an element_token action is outside its window",
      cursor.actionWindowId !== windowB.windowId && "an element_token action did not name its window",
    ].filter((failure): failure is string => typeof failure === "string");
    if (failures.length > 0) throw new Error(`Computer Use shared app typing E2E failed: ${failures.join("; ")}`);
  } finally {
    await Promise.all(agents.map((agent) => agent.client.close().catch(() => undefined)));
    await Effect.runPromise(runtime.stop()).catch(() => undefined);
    for (const name of documents) await closeDocument(name);
    await rm(directory, { recursive: true, force: true });
  }
}

await main();
