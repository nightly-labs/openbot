import type { ClientAgentSummary } from "@openbot/contracts/ipc";
import type { RemoteTeamEvent } from "@openbot/team-client/remote-peer";
import type { MobileAgent } from "@/features/workspace/model/workspace-types";

const PROBE_GLOBAL = "__openbotWorkload";
const CONTROL_URL = process.env.EXPO_PUBLIC_OPENBOT_WORKLOAD_CONTROL ?? "";
const CONTROL_AT_BOOT = process.env.EXPO_PUBLIC_OPENBOT_WORKLOAD_CONTROL_AT_BOOT === "1";
const CONTROL_RETRY_MS = 1_000;
const SETTLE_FRAMES = 2;
const FRAME_BUDGET_MS = 1000 / 60;

type TeamEventSink = (serverId: string, event: RemoteTeamEvent) => void;

export type ControlHandler = (args: unknown[]) => Promise<string>;

const registeredCalls = new Map<string, ControlHandler>();

type AgentReader = () => readonly MobileAgent[];

interface StormOptions {
  agents: number;
  events: number;
  batch: number;
  fromEnd?: boolean;
}

interface StormTarget {
  serverId: string;
  agentIds: string[];
}

function stormTarget(agents: readonly MobileAgent[], count: number, fromEnd: boolean): StormTarget | null {
  const byServer = new Map<string, string[]>();
  for (const agent of agents) byServer.set(agent.serverId, [...(byServer.get(agent.serverId) ?? []), agent.id]);
  const [serverId, agentIds] = [...byServer].sort((a, b) => b[1].length - a[1].length)[0] ?? [];
  if (!serverId || !agentIds) return null;
  return { serverId, agentIds: fromEnd ? agentIds.slice(-count) : agentIds.slice(0, count) };
}

interface FrameWindow {
  frames: number;
  blockedMs: number;
  longestMs: number;
}

const STARTUP_WINDOW_MS = 20_000;
const LONG_FRAME_MS = 50;

const bootAt = Date.now();
let firstListAt: number | null = null;
const startup = { frames: 0, blockedMs: 0, longestMs: 0, longFrames: 0, lastLongFrameMs: 0, done: false };

function watchStartupFrames() {
  const startedAt = performance.now();
  let last = startedAt;
  const tick = (now: number) => {
    const gap = now - last;
    last = now;
    startup.frames += 1;
    startup.blockedMs += Math.max(0, gap - FRAME_BUDGET_MS * 1.5);
    startup.longestMs = Math.max(startup.longestMs, gap);
    if (gap >= LONG_FRAME_MS) {
      startup.longFrames += 1;
      startup.lastLongFrameMs = now - startedAt;
    }
    if (now - startedAt < STARTUP_WINDOW_MS) requestAnimationFrame(tick);
    else startup.done = true;
  };
  requestAnimationFrame(tick);
}

function watchFrames(): () => FrameWindow {
  const window: FrameWindow = { frames: 0, blockedMs: 0, longestMs: 0 };
  let last = performance.now();
  let watching = true;
  const tick = (now: number) => {
    if (!watching) return;
    const gap = now - last;
    last = now;
    window.frames += 1;
    window.blockedMs += Math.max(0, gap - FRAME_BUDGET_MS * 1.5);
    window.longestMs = Math.max(window.longestMs, gap);
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  return () => {
    watching = false;
    return { frames: window.frames, blockedMs: round(window.blockedMs), longestMs: round(window.longestMs) };
  };
}

function afterFrames(count: number): Promise<number> {
  return new Promise((resolve) => {
    const step = (left: number) =>
      requestAnimationFrame(() => (left <= 1 ? resolve(performance.now()) : step(left - 1)));
    step(count);
  });
}

function percentile(sorted: number[], fraction: number): number {
  if (sorted.length === 0) return 0;
  return sorted[Math.max(0, Math.ceil(fraction * sorted.length) - 1)] ?? 0;
}

function round(value: number): number {
  return Math.round(value * 100) / 100;
}

function clientSummary(agent: MobileAgent, preview: string, updatedAt: string | null): ClientAgentSummary {
  return {
    id: agent.id,
    name: agent.name,
    title: agent.title,
    description: agent.description,
    notifications: agent.notifications ?? true,
    provider: agent.provider ?? agent.foreignProvider ?? "codex",
    model: agent.model ?? "",
    reasoningEffort: agent.reasoningEffort ?? "medium",
    threadId: null,
    workspacePath: agent.workspacePath ?? "",
    preview,
    updatedAt,
    avatarSeed: agent.avatarSeed,
    avatarHue: agent.avatarHue,
    avatarUrl: agent.avatarUrl ?? null,
  };
}

function agentsChanged(
  agents: readonly MobileAgent[],
  serverId: string,
  agentId: string,
  preview: string,
  updatedAt: string,
): RemoteTeamEvent {
  return {
    type: "agents-changed",
    agents: agents
      .filter((agent) => agent.serverId === serverId)
      .map((agent) =>
        agent.id === agentId
          ? clientSummary(agent, preview, updatedAt)
          : clientSummary(agent, agent.preview, agent.updatedAt),
      ),
  };
}

type StormEvent = RemoteTeamEvent | (() => RemoteTeamEvent);

function stormEvents(
  agentIds: readonly string[],
  events: number,
  finished: (agentId: string, preview: string) => RemoteTeamEvent,
): StormEvent[] {
  const list: StormEvent[] = [];
  const createdAt = new Date().toISOString();
  let round = 0;
  while (list.length < events) {
    for (const agentId of agentIds) {
      if (list.length >= events) break;
      const threadId = `${agentId}:probe-thread`;
      const turnId = `${agentId}:probe-turn-${Math.floor(round / 12)}`;
      const step = round % 12;
      if (step === 0) list.push({ type: "turn-started", agentId, threadId, turnId, origin: "user" });
      else if (step === 11) {
        list.push({ type: "turn-completed", agentId, threadId, turnId, status: "completed" });
        const preview = `Probe reply ${round}`;
        list.push(() => finished(agentId, preview));
      } else if (step % 4 === 1)
        list.push({ type: "turn-progress", agentId, threadId, turnId, detail: `Reading file ${round}.ts` });
      else
        list.push({
          type: "conversation-delta",
          agentId,
          threadId,
          turnId,
          messageId: `${turnId}:reply`,
          delta: `token ${round} `,
          createdAt,
          revision: round + 1,
          itemType: "assistant",
        });
    }
    round += 1;
  }
  return list;
}

function createWorkloadProbe() {
  watchStartupFrames();
  const sinks = new Set<TeamEventSink>();
  let readAgents: AgentReader = () => [];

  const dispatch = (serverId: string, event: RemoteTeamEvent) => {
    for (const sink of sinks) sink(serverId, event);
  };

  const probe = {
    info: () =>
      JSON.stringify({
        sinks: sinks.size,
        agents: readAgents().length,
        bootAt,
        firstListAt,
        bootToListMs: firstListAt === null ? null : firstListAt - bootAt,
        startup,
      }),
    storm: async (options: StormOptions) => {
      const target = stormTarget(readAgents(), options.agents, options.fromEnd === true);
      if (!target) throw new Error("The workspace has no agents.");
      const events = stormEvents(target.agentIds, options.events, (agentId, preview) =>
        agentsChanged(readAgents(), target.serverId, agentId, preview, new Date().toISOString()),
      );
      const batches: number[] = [];
      const stopFrames = watchFrames();
      const startedAt = performance.now();
      for (let index = 0; index < events.length; index += options.batch) {
        const batchStart = performance.now();
        for (const event of events.slice(index, index + options.batch))
          dispatch(target.serverId, typeof event === "function" ? event() : event);
        const settledAt = await afterFrames(SETTLE_FRAMES);
        batches.push(settledAt - batchStart);
      }
      const totalMs = performance.now() - startedAt;
      const frames = stopFrames();
      const sorted = [...batches].sort((a, b) => a - b);
      return JSON.stringify({
        events: events.length,
        agents: target.agentIds.length,
        batches: batches.length,
        totalMs: round(totalMs),
        batchP50Ms: round(percentile(sorted, 0.5)),
        batchP90Ms: round(percentile(sorted, 0.9)),
        batchMaxMs: round(sorted[sorted.length - 1] ?? 0),
        batchMaxIndex: batches.indexOf(sorted[sorted.length - 1] ?? 0),
        frames: frames.frames,
        blockedMs: frames.blockedMs,
        longestFrameMs: frames.longestMs,
      });
    },
    frames: (windowMs: number) =>
      new Promise<string>((resolve) => {
        const stopFrames = watchFrames();
        setTimeout(() => resolve(JSON.stringify(stopFrames())), windowMs);
      }),
  };
  Object.assign(globalThis, { [PROBE_GLOBAL]: probe });
  let following = false;
  const follow = () => {
    if (following || !CONTROL_URL) return;
    following = true;
    void followControl(CONTROL_URL, probe, probe.info);
  };
  if (CONTROL_AT_BOOT) setTimeout(follow, 0);

  return {
    listShown: () => {
      if (firstListAt !== null) return;
      firstListAt = Date.now();
      follow();
    },
    dispatch,
    registerCalls: (calls: Record<string, ControlHandler>) => {
      for (const [name, handler] of Object.entries(calls)) registeredCalls.set(name, handler);
    },
    receiveTeamEvents: (sink: TeamEventSink, agents: AgentReader) => {
      sinks.add(sink);
      readAgents = agents;
      return () => {
        sinks.delete(sink);
      };
    },
  };
}

interface WorkloadProbe {
  info: () => string;
  storm: (options: StormOptions) => Promise<string>;
  frames: (windowMs: number) => Promise<string>;
}

type ControlCall =
  | { method: "info" }
  | { method: "frames"; windowMs: number }
  | { method: "storm"; options: StormOptions }
  | { method: "registered"; handler: ControlHandler; args: unknown[] };

interface ControlCommand {
  id: number;
  call: ControlCall;
}

function isStormOptions(value: unknown): value is StormOptions {
  return (
    typeof value === "object" &&
    value !== null &&
    "agents" in value &&
    typeof value.agents === "number" &&
    "events" in value &&
    typeof value.events === "number" &&
    "batch" in value &&
    typeof value.batch === "number"
  );
}

function controlCall(method: unknown, args: unknown): ControlCall | null {
  const list: unknown[] = Array.isArray(args) ? args : [];
  const [first] = list;
  const handler = typeof method === "string" ? registeredCalls.get(method) : undefined;
  if (handler) return { method: "registered", handler, args: list };
  if (method === "info") return { method };
  if (method === "frames" && typeof first === "number") return { method, windowMs: first };
  if (method === "storm" && isStormOptions(first)) return { method, options: first };
  return null;
}

function controlCommand(value: unknown): ControlCommand | null {
  if (typeof value !== "object" || value === null || !("id" in value) || typeof value.id !== "number") return null;
  const call = controlCall("method" in value ? value.method : null, "args" in value ? value.args : null);
  return call ? { id: value.id, call } : null;
}

async function nextControlCommand(url: string): Promise<ControlCommand | null> {
  const response = await fetch(`${url}/command?bootAt=${bootAt}`).catch(() => null);
  if (!response?.ok) return null;
  return controlCommand(await response.json().catch(() => null));
}

async function runControlCall(probe: WorkloadProbe, call: ControlCall): Promise<string> {
  try {
    if (call.method === "info") return probe.info();
    if (call.method === "frames") return await probe.frames(call.windowMs);
    if (call.method === "registered") return await call.handler(call.args);
    return await probe.storm(call.options);
  } catch (error) {
    return JSON.stringify({ error: String(error) });
  }
}

async function followControl(url: string, probe: WorkloadProbe, info: () => string): Promise<void> {
  await fetch(`${url}/listed`, { method: "POST", body: info() }).catch(() => null);
  for (;;) {
    const command = await nextControlCommand(url);
    if (!command) {
      await new Promise((resolve) => setTimeout(resolve, CONTROL_RETRY_MS));
      continue;
    }
    const result = await runControlCall(probe, command.call);
    await fetch(`${url}/result?id=${command.id}&bootAt=${bootAt}`, { method: "POST", body: result }).catch(() => null);
  }
}

const workloadMetricsEnabled = __DEV__ || process.env.EXPO_PUBLIC_OPENBOT_SCREEN_METRICS === "1";

export const workloadProbe = workloadMetricsEnabled ? createWorkloadProbe() : null;
