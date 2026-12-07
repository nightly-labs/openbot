import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { isDynamicRecord } from "@openbot/contracts/runtime-values";
import { Effect } from "effect";
import * as targetWindow from "../src/main/computer-use-target-window";
import { computerUseTrayItems } from "../src/main/computer-use-tray-menu";
import { CuaDriverDaemonClient } from "../src/main/cua-driver-daemon-client";
import { CuaDriverRuntime } from "../src/main/cua-driver-runtime";

const OUT = resolve(import.meta.dirname, "../.openbot-build/computer-use-stop");
const DRIVER = resolve(import.meta.dirname, `../build/cua-driver/${process.platform}/${process.arch}/cua-driver`);
const WAIT_LIMIT_MS = 15_000;
const WATCH_AFTER_STOP_MS = 2_000;
const MANY_SESSIONS = 100;
const CALLS_AFTER_OTHER_TURN_ENDS = 5;
const MAIN_THREAD = "thread-main";
const TASK_THREAD = "thread-task";
const AGENT_A_SESSION = "read";

interface CallRecord {
  tool: string;
  start: number;
  end: number;
  ok: boolean;
  text: string;
}

interface DrivenAgent {
  id: string;
  name: string;
  pid: number;
  pointer: { x: number; y: number };
  window: { id: number; bounds: { x: number; y: number; width: number; height: number } };
  session: string | null;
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
  spec: Omit<DrivenAgent, "client" | "calls" | "running" | "loop">,
): Promise<DrivenAgent> {
  const config = runtime.mcpServerConfig(spec.id);
  if (!config) throw new Error("The driver gave no MCP configuration.");
  const env: Record<string, string> = { PATH: process.env.PATH ?? "", HOME: process.env.HOME ?? "" };
  for (const entry of config.env) env[entry.key] = entry.value;
  const transport = new StdioClientTransport({ command: config.command, args: config.args, env, stderr: "ignore" });
  const client = new Client({ name: `computer-use-stop-e2e-${spec.name}`, version: "1.0.0" });
  await client.connect(transport);
  if (spec.session !== null) {
    const started = await client.callTool({ name: "start_session", arguments: { session: spec.session } });
    if (started.isError === true) throw new Error(`The driver did not start session ${spec.session}.`);
  }
  const agent: DrivenAgent = { ...spec, client, calls: [], running: true, loop: Promise.resolve() };
  agent.loop = drive(agent);
  return agent;
}

async function drive(agent: DrivenAgent): Promise<void> {
  let step = 0;
  while (agent.running) {
    const tool = step % 2 === 0 ? PROBE_TOOL : "move_cursor";
    const session = agent.session === null ? {} : { session: agent.session };
    const args = tool === PROBE_TOOL ? { pid: agent.pid, ...session } : agent.pointer;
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
    const sessionChanges: number[] = [];
    runtime.onComputerUseSessionsChanged((sessions) => sessionChanges.push(sessions.length));
    const names = new Map([
      ["agent-a", "Agent A"],
      ["agent-b", "Agent B"],
    ]);
    const traySessions = () =>
      runtime
        .computerUseSessions()
        .map((session) => ({ agentId: session.agentId, name: names.get(session.agentId) ?? session.agentId }));
    const trayLabels = (): string[] =>
      computerUseTrayItems(traySessions(), TRAY_LABELS, () => undefined).flatMap((item) =>
        item.label === undefined ? [] : [item.label],
      );
    const trayBeforeStart = trayLabels();

    agents.push(
      await startAgent(runtime, {
        id: "agent-a",
        name: "Agent A",
        pid: 41_001,
        pointer: { x: 200, y: 200 },
        window: { id: 11, bounds: { x: 0, y: 0, width: 800, height: 600 } },
        session: AGENT_A_SESSION,
      }),
      await startAgent(runtime, {
        id: "agent-b",
        name: "Agent B",
        pid: 42_002,
        pointer: { x: 1_200, y: 300 },
        window: { id: 22, bounds: { x: 900, y: 0, width: 800, height: 600 } },
        session: null,
      }),
    );
    const [agentA, agentB] = agents;
    if (!agentA || !agentB) throw new Error("The agents did not start.");
    await until(
      () => agents.every((agent) => probes(agent).filter((call) => call.ok).length >= 4),
      "both agents use the driver",
    );
    const driverSessionsWhileBothWork = activeDriverSessions(await Effect.runPromise(reads.sessions()));
    const targets = targetWindow.chooseTargets({
      windows: syntheticWindows(agents),
      sessions: runtime.computerUseSessions(),
      ownPid: process.pid,
      previous: new Map(),
      now: Date.now(),
    });
    const trayWhileBothWork = trayLabels();

    const idleStopAt = performance.now();
    runtime.stopAgentComputerUse(agentB.id);
    await until(
      () => probes(agentB).filter((call) => call.start >= idleStopAt).length >= CALLS_AFTER_OTHER_TURN_ENDS,
      "Agent B calls after a stop with no running turn",
    );
    const idleStopCalls = probes(agentB).filter((call) => call.start >= idleStopAt);

    runtime.agentTurnStarted(agentA.id, MAIN_THREAD);
    runtime.agentTurnStarted(agentA.id, TASK_THREAD);
    const stopItem = computerUseTrayItems(traySessions(), TRAY_LABELS, (agentId) =>
      runtime.stopAgentComputerUse(agentId),
    ).find((item) => item.type !== "separator" && item.agentId === agentA.id && item.click !== undefined);
    if (!stopItem || stopItem.type === "separator" || !stopItem.click)
      throw new Error("The tray has no stop item for Agent A.");
    const clickedAt = performance.now();
    stopItem.click();
    const refused = await until(
      () => probes(agentA).find((call) => call.start >= clickedAt && !call.ok),
      "Agent A gets a refusal",
    );
    const trayAfterStop = trayLabels();
    await pause(WATCH_AFTER_STOP_MS);
    const watched = performance.now();
    const afterStop = (agent: DrivenAgent) =>
      probes(agent).filter((call) => call.start >= clickedAt && call.start < watched);
    const driverSessionsAfterWatch = activeDriverSessions(await Effect.runPromise(reads.sessions()));

    runtime.agentTurnEnded(agentA.id, TASK_THREAD);
    const otherTurnEndedAt = performance.now();
    await until(
      () => probes(agentA).filter((call) => call.start >= otherTurnEndedAt).length >= CALLS_AFTER_OTHER_TURN_ENDS,
      "Agent A calls after its other turn ends",
    );
    const afterOtherTurn = probes(agentA).filter((call) => call.start >= otherTurnEndedAt);

    runtime.agentTurnEnded(agentA.id, MAIN_THREAD);
    const allowedAt = performance.now();
    const resumed = await until(
      () => probes(agentA).find((call) => call.start >= allowedAt && call.ok),
      "Agent A works again after its stopped turn ends",
    );

    const report = {
      createdAt: new Date().toISOString(),
      platform: `${process.platform}-${process.arch}`,
      driver: DRIVER.replace(resolve(import.meta.dirname, ".."), "."),
      concurrentAgents: agents.length,
      driverSessionsWhileBothWork,
      highlight: {
        outlines: targets.length,
        cursors: targets.filter((target) => target.pointer !== null).length,
        manySessions: manySessionsCase(),
      },
      tray: { beforeStart: trayBeforeStart, whileBothWork: trayWhileBothWork, afterStop: trayAfterStop },
      stop: {
        userActions: ["open the tray or menu bar menu", "choose Stop <agent name> under Computer Use"],
        userActionCount: 2,
        stopsTheWholeTurn: false,
        keepsAgentAndThread: true,
        refusedMs: Number((refused.end - clickedAt).toFixed(1)),
        stoppedAgentCallsThatReachedTheDriver: afterStop(agentA).filter((call) => call.ok).length,
        stoppedAgentRefusedCalls: afterStop(agentA).filter((call) => !call.ok).length,
        refusalText: refused.text,
        driverSessionsAfterWatch,
        watchedMs: Math.round(watched - clickedAt),
        otherAgentOkCallsAfterStop: afterStop(agentB).filter((call) => call.ok).length,
        otherAgentFailedCallsAfterStop: afterStop(agentB).filter((call) => !call.ok).length,
        sessionChangeEvents: sessionChanges,
        stoppedAgentSessionLabel: AGENT_A_SESSION,
        resumesWhenTheStoppedTurnEnds: Boolean(resumed),
      },
      concurrentTurn: {
        callsAfterOtherTurnEnded: afterOtherTurn.length,
        okCallsAfterOtherTurnEnded: afterOtherTurn.filter((call) => call.ok).length,
        staysStopped: afterOtherTurn.every((call) => !call.ok),
      },
      stopWithNoRunningTurn: {
        calls: idleStopCalls.length,
        refusedCalls: idleStopCalls.filter((call) => !call.ok).length,
        doesNothing: idleStopCalls.every((call) => call.ok),
      },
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
    const file = join(OUT, "report.json");
    writeFileSync(file, `${JSON.stringify(report, null, 2)}\n`);
    process.stdout.write(`${JSON.stringify(report, null, 2)}\nWrote ${file}\n`);
    const failures = [
      report.stop.stoppedAgentCallsThatReachedTheDriver > 0 && "a stopped call reached the driver",
      !report.concurrentTurn.staysStopped && "another turn of the agent ended the stop",
      !report.stopWithNoRunningTurn.doesNothing && "a stop with no running turn refused calls",
      report.stop.otherAgentFailedCallsAfterStop > 0 && "the other agent failed after the stop",
    ].filter((failure): failure is string => typeof failure === "string");
    if (failures.length > 0) throw new Error(`Computer Use stop E2E failed: ${failures.join("; ")}`);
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
