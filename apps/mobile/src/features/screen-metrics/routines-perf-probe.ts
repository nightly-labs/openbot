import { calendarDayOf } from "@openbot/team-client/routine-calendar-dates";
import { router } from "expo-router";
import { prefetchFirstScheduleWeek } from "@/features/servers/model/schedule-weeks";
import type { QueryScope } from "@/features/workspace/model/query-keys";
import { forgetRoutineReads } from "@/features/workspace/model/routine-read-cache";
import type { MobileWorkspaceContextValue } from "@/features/workspace/model/workspace-types";
import { queryClient } from "@/shared/lib/query-client";
import { type RoutinePerfState, setRoutinePerfSink } from "./perf-marks";
import { type ControlHandler, workloadProbe } from "./workload-probe";

const WAIT_MS = 180_000;
const SETTLE_FRAMES = 20;
const FRAME_BUDGET_MS = 1000 / 60;

function afterFrames(count: number): Promise<number> {
  return new Promise((resolve) => {
    const step = (left: number) =>
      requestAnimationFrame(() => (left <= 1 ? resolve(performance.now()) : step(left - 1)));
    step(count);
  });
}

function watchFrames() {
  let last = performance.now();
  let longest = 0;
  let blocked = 0;
  let frames = 0;
  let watching = true;
  const tick = (now: number) => {
    if (!watching) return;
    const gap = now - last;
    last = now;
    frames += 1;
    longest = Math.max(longest, gap);
    blocked += Math.max(0, gap - FRAME_BUDGET_MS * 1.5);
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  return () => {
    watching = false;
    return { frames, longestFrameMs: Math.round(longest), blockedMs: Math.round(blocked) };
  };
}

function createRoutinesPerfProbe() {
  let workspace: (() => MobileWorkspaceContextValue) | null = null;
  let scope: QueryScope | null = null;
  let latencyMs = 0;
  let requests = 0;
  const listeners = new Set<(state: RoutinePerfState, at: number) => void>();

  const next = (wanted: RoutinePerfState[]) =>
    new Promise<{ state: RoutinePerfState; at: number } | null>((resolve) => {
      const timer = setTimeout(() => {
        listeners.delete(listener);
        resolve(null);
      }, WAIT_MS);
      const listener = (state: RoutinePerfState, at: number) => {
        if (!wanted.includes(state)) return;
        clearTimeout(timer);
        listeners.delete(listener);
        resolve({ state, at });
      };
      listeners.add(listener);
    });

  setRoutinePerfSink({
    request: () => {
      requests += 1;
      return latencyMs > 0 ? new Promise((resolve) => setTimeout(resolve, latencyMs)) : null;
    },
    routines: (state) => {
      const at = performance.now();
      for (const listener of [...listeners]) listener(state, at);
    },
  });

  const home = async () => {
    if (router.canDismiss()) router.dismissAll();
    await afterFrames(SETTLE_FRAMES);
  };

  const prefetch = (serverId: string) => {
    const current = workspace?.();
    if (!current || !scope) throw new Error("The workspace is not ready.");
    const today = calendarDayOf(new Date(), Intl.DateTimeFormat().resolvedOptions().timeZone);
    void prefetchFirstScheduleWeek(queryClient, scope, serverId, today, current.loadCompactRoutineCalendar);
  };

  const open = async (serverId: string, latency: number, cold: boolean, prefetchMs: number | null = null) => {
    await home();
    if (cold) {
      queryClient.removeQueries({ queryKey: ["server-routines"] });
      forgetRoutineReads();
    }
    await afterFrames(SETTLE_FRAMES);
    latencyMs = latency;
    requests = 0;
    if (prefetchMs !== null) {
      prefetch(serverId);
      await new Promise((resolve) => setTimeout(resolve, prefetchMs));
    }
    const shown = next(["shown", "failed"]);
    const complete = next(["complete", "failed"]);
    const stopFrames = watchFrames();
    const startedAt = performance.now();
    router.push({ pathname: "/server-routines", params: { serverId } });
    const shownAt = await shown;
    const shownRequests = requests;
    const completeAt = await complete;
    await afterFrames(SETTLE_FRAMES);
    const frames = stopFrames();
    const totalRequests = requests;
    latencyMs = 0;
    const calendars = queryClient.getQueriesData<{
      routines: unknown[];
      runs: unknown[];
      scheduled?: { times: number[] }[];
    }>({ queryKey: ["server-routines"] });
    return {
      latencyMs: latency,
      cold,
      prefetchMs,
      state: completeAt?.state ?? shownAt?.state ?? "timeout",
      shownMs: shownAt === null ? null : Math.round(shownAt.at - startedAt),
      completeMs: completeAt === null ? null : Math.round(completeAt.at - startedAt),
      shownRequests,
      requests: totalRequests,
      weeks: calendars.length,
      runs: calendars.reduce(
        (sum, [, data]) =>
          sum +
          (data?.runs.length ?? 0) +
          (data?.scheduled ?? []).reduce((count, { times }) => count + times.length, 0),
        0,
      ),
      routines: Math.max(0, ...calendars.map(([, data]) => data?.routines.length ?? 0)),
      ...frames,
    };
  };

  const text = (value: unknown) => (typeof value === "string" ? value : "");
  const number = (value: unknown, fallback: number) => (typeof value === "number" ? value : fallback);

  const calls: Record<string, ControlHandler> = {
    "routines.open": async (args) => JSON.stringify(await open(text(args[0]), number(args[1], 0), args[2] !== false)),
    "routines.openAfterPrefetch": async (args) =>
      JSON.stringify(await open(text(args[0]), number(args[1], 0), true, number(args[2], 0))),
    "routines.home": async () => {
      await home();
      return "{}";
    },
  };
  workloadProbe?.registerCalls(calls);

  return {
    requests: () => requests,
    readWorkspace: (reader: () => MobileWorkspaceContextValue, queryScope: QueryScope) => {
      workspace = reader;
      scope = queryScope;
      return () => {
        if (workspace === reader) workspace = null;
      };
    },
  };
}

export const routinesPerfProbe = workloadProbe ? createRoutinesPerfProbe() : null;
