import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { isDynamicRecord } from "@openbot/contracts/runtime-values";
import { Effect } from "effect";
import * as targetWindow from "../src/main/computer-use-target-window";
import { CuaDriverDaemonClient } from "../src/main/cua-driver-daemon-client";
import { CuaDriverRuntime } from "../src/main/cua-driver-runtime";

const PHASE = process.argv[2] === "after" ? "after" : "before";
const OUT = resolve(import.meta.dirname, "../.openbot-build/computer-use-stop");
const DRIVER = resolve(import.meta.dirname, `../build/cua-driver/${process.platform}/${process.arch}/cua-driver`);
const WAIT_LIMIT_MS = 15_000;
const WATCH_AFTER_STOP_MS = 2_000;
const MANY_SESSIONS = 100;

interface CallRecord {
  tool: string;
  start: number;
  end: number;
  ok: boolean;
  text: string;
}

interface StopReport {
  path: "tray" | "chat";
  userActions: string[];
  userActionCount: number;
  stopsTheWholeTurn: boolean;
  keepsAgentAndThread: boolean;
  perAgentComputerUseStop?: boolean;
  refusedMs: number | null;
  driverSessionEndedMs: number | null;
  stoppedAgentCallsThatReachedTheDriver: number;
  stoppedAgentRefusedCalls?: number;
  refusalText?: string;
  driverSessionsAfterWatch: number;
  watchedMs: number;
  otherAgentOkCallsAfterStop: number;
  otherAgentFailedCallsAfterStop: number;
  trayAfterStop?: string[];
  sessionChangeEvents?: number[];
  resumesWhenTheTurnEnds?: boolean;
  note?: string;
}

interface DrivenAgent {
  id: string;
  name: string;
  pid: number;
  pointer: { x: number; y: number };
  window: { id: number; bounds: { x: number; y: number; width: number; height: number } };
  client: Client;
  calls: CallRecord[];
  running: boolean;
  loop: Promise<void>;
}

const PROBE_TOOL = "list_windows";

const probes = (agent: DrivenAgent): CallRecord[] => agent.calls.filter((call) => call.tool === PROBE_TOOL);

const pause = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

async function until<T>(read: () => T | Promise<T>, label: string, limitMs = WAIT_LIMIT_MS): Promise<NonNullable<T>> {
  const deadline = performance.now() + limitMs;
  while (performance.now() < deadline) {
    const value = await read();
    if (value) return value;
    await pause(5);
  }
  throw new Error(`Timed out: ${label}`);
}

function answerText(result: unknown): string {
  if (!isDynamicRecord(result) || !Array.isArray(result.content)) return "";
  const first = result.content[0];
  return isDynamicRecord(first) && typeof first.text === "string" ? first.text.slice(0, 200) : "";
}

async function startAgent(
  runtime: CuaDriverRuntime,
  perAgent: boolean,
  spec: Omit<DrivenAgent, "client" | "calls" | "running" | "loop">,
): Promise<DrivenAgent> {
  const config = perAgent ? runtime.mcpServerConfig(spec.id) : runtime.mcpServerConfig();
  if (!config) throw new Error("The driver gave no MCP configuration.");
  const env: Record<string, string> = { PATH: process.env.PATH ?? "", HOME: process.env.HOME ?? "" };
  for (const entry of config.env) env[entry.key] = entry.value;
  const transport = new StdioClientTransport({ command: config.command, args: config.args, env, stderr: "ignore" });
  const client = new Client({ name: `computer-use-stop-e2e-${spec.name}`, version: "1.0.0" });
  await client.connect(transport);
  const agent: DrivenAgent = { ...spec, client, calls: [], running: true, loop: Promise.resolve() };
  agent.loop = drive(agent);
  return agent;
}

async function drive(agent: DrivenAgent): Promise<void> {
  let step = 0;
  while (agent.running) {
    const tool = step % 2 === 0 ? PROBE_TOOL : "move_cursor";
    const args = tool === PROBE_TOOL ? { pid: agent.pid } : agent.pointer;
    const start = performance.now();
    try {
      const result = await agent.client.callTool({ name: tool, arguments: args });
      agent.calls.push({ tool, start, end: performance.now(), ok: result.isError !== true, text: answerText(result) });
    } catch (error) {
      const text = error instanceof Error ? error.message.slice(0, 200) : String(error);
      agent.calls.push({ tool, start, end: performance.now(), ok: false, text });
    }
    step += 1;
    await pause(20);
  }
}

function syntheticWindows(windows: ReadonlyArray<{ pid: number; window: DrivenAgent["window"] }>) {
  return {
    windows: windows.map(({ pid, window }, index) => ({
      window_id: window.id,
      pid,
      app_name: `E2E app ${pid}`,
      title: `E2E window ${window.id}`,
      bounds: window.bounds,
      z_index: index + 1,
      is_on_screen: true,
      on_current_space: true,
    })),
  };
}

const TRAY_LABELS = {
  heading: "Computer Use",
  more: "More agents",
  stopAll: "Stop all Computer Use",
  stop: (name: string) => `Stop ${name}`,
};

function activeDriverSessions(payload: unknown): number {
  if (!isDynamicRecord(payload) || !Array.isArray(payload.sessions)) return 0;
  return payload.sessions.filter(
    (entry) => isDynamicRecord(entry) && entry.client_kind !== "cli" && entry.state === "active",
  ).length;
}

function manySessionsCase() {
  const now = Date.now();
  const placed = Array.from({ length: MANY_SESSIONS }, (_, index) => ({
    pid: 50_000 + index,
    window: {
      id: 90_000 + index,
      bounds: { x: (index % 10) * 200, y: Math.floor(index / 10) * 150, width: 190, height: 140 },
    },
  }));
  const windows = syntheticWindows(placed);
  const beforeSession = targetWindow.liveSession({
    sessions: placed.map((_, index) => ({ client_kind: "mcp", state: "active", idle_seconds: index % 30 })),
  });
  const beforeTarget = targetWindow.chooseTarget({
    windows,
    session: beforeSession,
    action: { tool: "list_windows", pid: placed[0]?.pid ?? null, windowId: placed[0]?.window.id ?? null, at: now },
    ownPid: process.pid,
    previous: null,
  });
  if (!("chooseTargets" in targetWindow)) return { sessions: MANY_SESSIONS, outlines: beforeTarget ? 1 : 0 };
  const sessions = placed.map(({ pid, window }, index) => ({
    agentId: `agent-${index}`,
    lastCallAt: now - index * 10,
    action: { tool: "list_windows", pid, windowId: window.id, at: now - index * 10 },
    pointer: null,
  }));
  const started = performance.now();
  const targets = targetWindow.chooseTargets({ windows, sessions, ownPid: process.pid, previous: new Map(), now });
  return {
    sessions: MANY_SESSIONS,
    outlines: targets.length,
    limit: targetWindow.COMPUTER_USE_HIGHLIGHT_LIMIT,
    chooseMs: Number((performance.now() - started).toFixed(3)),
  };
}

async function main(): Promise<void> {
  if (!existsSync(DRIVER)) throw new Error(`The pinned driver is missing: ${DRIVER}. Run bun install first.`);
  mkdirSync(OUT, { recursive: true });
  const directory = await mkdtemp(join(tmpdir(), "obcu-"));
  const runtime = new CuaDriverRuntime({
    executable: DRIVER,
    endpoint: { kind: "unix-socket", directory: join(directory, "e") },
    stateDirectory: join(directory, "home"),
    supported: true,
    hostBundleId: "run.openbot.computer-use-stop-e2e",
    platform: process.platform,
    drawsCursor: false,
  });
  const reads = new CuaDriverDaemonClient(() => runtime.socketPath());
  const agents: DrivenAgent[] = [];
  try {
    await Effect.runPromise(runtime.start());
    const perAgent = "stopAgentComputerUse" in runtime;
    const trayMenu = await import("../src/main/computer-use-tray-menu").catch(() => null);
    const sessionChanges: number[] = [];
    if (perAgent) runtime.onComputerUseSessionsChanged((sessions) => sessionChanges.push(sessions.length));
    const names = new Map([
      ["agent-a", "Agent A"],
      ["agent-b", "Agent B"],
    ]);
    const trayLabels = (): string[] => {
      if (!perAgent || !trayMenu) return [];
      const sessions = runtime
        .computerUseSessions()
        .map((session) => ({ agentId: session.agentId, name: names.get(session.agentId) ?? session.agentId }));
      return trayMenu
        .computerUseTrayItems(sessions, TRAY_LABELS, () => undefined)
        .flatMap((item) => (item.label === undefined ? [] : [item.label]));
    };
    const trayBeforeStart = trayLabels();

    agents.push(
      await startAgent(runtime, perAgent, {
        id: "agent-a",
        name: "Agent A",
        pid: 41_001,
        pointer: { x: 200, y: 200 },
        window: { id: 11, bounds: { x: 0, y: 0, width: 800, height: 600 } },
      }),
      await startAgent(runtime, perAgent, {
        id: "agent-b",
        name: "Agent B",
        pid: 42_002,
        pointer: { x: 1_200, y: 300 },
        window: { id: 22, bounds: { x: 900, y: 0, width: 800, height: 600 } },
      }),
    );
    const [agentA, agentB] = agents;
    if (!agentA || !agentB) throw new Error("The agents did not start.");
    await until(
      () => agents.every((agent) => probes(agent).filter((call) => call.ok).length >= 4),
      "both agents use the driver",
    );
    const driverSessionsWhileBothWork = activeDriverSessions(await Effect.runPromise(reads.sessions()));
    const windows = syntheticWindows(agents);
    const now = Date.now();
    let outlines: number;
    let cursors: number;
    if ("chooseTargets" in targetWindow && perAgent) {
      const targets = targetWindow.chooseTargets({
        windows,
        sessions: runtime.computerUseSessions(),
        ownPid: process.pid,
        previous: new Map(),
        now,
      });
      outlines = targets.length;
      cursors = targets.filter((target) => target.pointer !== null).length;
    } else {
      const session = targetWindow.liveSession(await Effect.runPromise(reads.sessions()));
      const target = targetWindow.chooseTarget({
        windows,
        session,
        action: runtime.lastAction(targetWindow.COMPUTER_USE_ACTION_MAX_AGE_MS),
        ownPid: process.pid,
        previous: null,
        pointer: runtime.lastPointer(targetWindow.COMPUTER_USE_ACTION_MAX_AGE_MS),
      });
      outlines = target ? 1 : 0;
      cursors = target && runtime.lastPointer(targetWindow.COMPUTER_USE_CURSOR_MAX_AGE_MS) ? 1 : 0;
    }
    const trayWhileBothWork = trayLabels();

    const stopStarted = performance.now();
    let stop: StopReport;
    if (perAgent && trayMenu) {
      const sessions = runtime.computerUseSessions().map((session) => ({
        agentId: session.agentId,
        name: names.get(session.agentId) ?? session.agentId,
      }));
      const stopItem = trayMenu
        .computerUseTrayItems(sessions, TRAY_LABELS, (agentId) => Effect.runFork(runtime.stopAgentComputerUse(agentId)))
        .find((item) => item.type !== "separator" && item.agentId === agentA.id && item.click !== undefined);
      if (!stopItem || stopItem.type === "separator" || !stopItem.click)
        throw new Error("The tray has no stop item for Agent A.");
      const clickedAt = performance.now();
      stopItem.click();
      const refused = await until(
        () => probes(agentA).find((call) => call.start >= clickedAt && !call.ok),
        "Agent A gets a refusal",
      );
      await until(
        async () => activeDriverSessions(await Effect.runPromise(reads.sessions())) === 1,
        "the driver ends Agent A's session",
      );
      const sessionEndedMs = performance.now() - clickedAt;
      const trayAfterStop = trayLabels();
      await pause(WATCH_AFTER_STOP_MS);
      const watched = performance.now();
      const afterStop = (agent: DrivenAgent) =>
        probes(agent).filter((call) => call.start >= clickedAt && call.start < watched);
      const driverSessionsAfterWatch = activeDriverSessions(await Effect.runPromise(reads.sessions()));
      runtime.agentTurnEnded(agentA.id);
      const allowedAt = performance.now();
      const resumed = await until(
        () => probes(agentA).find((call) => call.start >= allowedAt && call.ok),
        "Agent A works again after its turn ends",
      );
      stop = {
        path: "tray",
        userActions: ["open the tray or menu bar menu", "choose Stop <agent name> under Computer Use"],
        userActionCount: 2,
        stopsTheWholeTurn: false,
        keepsAgentAndThread: true,
        refusedMs: Number((refused.end - clickedAt).toFixed(1)),
        driverSessionEndedMs: Number(sessionEndedMs.toFixed(1)),
        stoppedAgentCallsThatReachedTheDriver: afterStop(agentA).filter((call) => call.ok).length,
        stoppedAgentRefusedCalls: afterStop(agentA).filter((call) => !call.ok).length,
        refusalText: refused.text,
        driverSessionsAfterWatch,
        watchedMs: Math.round(watched - clickedAt),
        otherAgentOkCallsAfterStop: afterStop(agentB).filter((call) => call.ok).length,
        otherAgentFailedCallsAfterStop: afterStop(agentB).filter((call) => !call.ok).length,
        trayAfterStop,
        sessionChangeEvents: sessionChanges,
        resumesWhenTheTurnEnds: Boolean(resumed),
      };
    } else {
      await pause(WATCH_AFTER_STOP_MS);
      const watched = performance.now();
      const afterStop = (agent: DrivenAgent) =>
        probes(agent).filter((call) => call.start >= stopStarted && call.start < watched);
      stop = {
        path: "chat",
        userActions: ["open the OpenBot window", "open the agent's chat", "press Stop"],
        userActionCount: 3,
        stopsTheWholeTurn: true,
        keepsAgentAndThread: true,
        perAgentComputerUseStop: false,
        refusedMs: null,
        driverSessionEndedMs: null,
        stoppedAgentCallsThatReachedTheDriver: afterStop(agentA).filter((call) => call.ok).length,
        driverSessionsAfterWatch: activeDriverSessions(await Effect.runPromise(reads.sessions())),
        watchedMs: Math.round(watched - stopStarted),
        otherAgentOkCallsAfterStop: afterStop(agentB).filter((call) => call.ok).length,
        otherAgentFailedCallsAfterStop: afterStop(agentB).filter((call) => !call.ok).length,
        note: "No main-process action stops one agent's Computer Use. The chat Stop interrupts the whole turn and needs a model; it was not driven.",
      };
    }

    const report = {
      phase: PHASE,
      createdAt: new Date().toISOString(),
      platform: `${process.platform}-${process.arch}`,
      driver: DRIVER.replace(resolve(import.meta.dirname, ".."), "."),
      perAgentTap: perAgent,
      concurrentAgents: agents.length,
      driverSessionsWhileBothWork,
      highlight: { outlines, cursors, manySessions: manySessionsCase() },
      tray: { beforeStart: trayBeforeStart, whileBothWork: trayWhileBothWork },
      stop,
      calls: Object.fromEntries(
        agents.map((agent) => [
          agent.name,
          {
            ok: probes(agent).filter((call) => call.ok).length,
            failed: probes(agent).filter((call) => !call.ok).length,
            failures: [
              ...new Set(
                probes(agent)
                  .filter((call) => !call.ok)
                  .map((call) => call.text),
              ),
            ],
            pointerMoves: agent.calls.length - probes(agent).length,
          },
        ]),
      ),
    };
    const file = join(OUT, `${PHASE}.json`);
    writeFileSync(file, `${JSON.stringify(report, null, 2)}\n`);
    process.stdout.write(`${JSON.stringify(report, null, 2)}\nWrote ${file}\n`);
  } finally {
    for (const agent of agents) agent.running = false;
    await Promise.all(agents.map((agent) => agent.loop.catch(() => undefined)));
    await Promise.all(agents.map((agent) => agent.client.close().catch(() => undefined)));
    await Effect.runPromise(reads.close()).catch(() => undefined);
    await Effect.runPromise(runtime.stop()).catch(() => undefined);
    await rm(directory, { recursive: true, force: true });
  }
}

await main();
