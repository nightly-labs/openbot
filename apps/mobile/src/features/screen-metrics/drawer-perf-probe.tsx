import { useEffect } from "react";
import { useFrameCallback, useSharedValue } from "react-native-reanimated";
import { forgetRoutineReads } from "@/features/workspace/model/routine-read-cache";
import { queryClient } from "@/shared/lib/query-client";
import { routinesPerfProbe } from "./routines-perf-probe";
import { type ControlHandler, workloadProbe } from "./workload-probe";

const FRAME_BUDGET_MS = 1000 / 60;
const SETTLE_FRAMES = 20;

interface DrawerControls {
  open: () => void;
  close: () => void;
}

interface FrameTotals {
  frames: number;
  blockedMs: number;
  longestMs: number;
}

type UiFrameReader = () => FrameTotals;

function afterFrames(count: number): Promise<void> {
  return new Promise((resolve) => {
    const step = (left: number) => requestAnimationFrame(() => (left <= 1 ? resolve() : step(left - 1)));
    step(count);
  });
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function watchJsFrames(): () => FrameTotals {
  const totals: FrameTotals = { frames: 0, blockedMs: 0, longestMs: 0 };
  let last = performance.now();
  let watching = true;
  const tick = (now: number) => {
    if (!watching) return;
    const gap = now - last;
    last = now;
    totals.frames += 1;
    totals.blockedMs += Math.max(0, gap - FRAME_BUDGET_MS * 1.5);
    totals.longestMs = Math.max(totals.longestMs, gap);
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  return () => {
    watching = false;
    return { frames: totals.frames, blockedMs: Math.round(totals.blockedMs), longestMs: Math.round(totals.longestMs) };
  };
}

function difference(after: FrameTotals, before: FrameTotals): FrameTotals {
  return {
    frames: after.frames - before.frames,
    blockedMs: Math.round(after.blockedMs - before.blockedMs),
    longestMs: Math.round(after.longestMs),
  };
}

function createDrawerPerfProbe() {
  let controls: DrawerControls | null = null;
  let readUiFrames: UiFrameReader | null = null;
  let resetUiLongest: (() => void) | null = null;

  const measure = async (action: () => void, windowMs: number) => {
    resetUiLongest?.();
    const uiBefore = readUiFrames?.() ?? null;
    const requestsBefore = routinesPerfProbe?.requests() ?? 0;
    const stopJs = watchJsFrames();
    const startedAt = performance.now();
    action();
    await wait(windowMs);
    const js = stopJs();
    const wallMs = Math.round(performance.now() - startedAt);
    const uiAfter = readUiFrames?.() ?? null;
    return {
      wallMs,
      requests: (routinesPerfProbe?.requests() ?? 0) - requestsBefore,
      js: { ...js, droppedFrames: Math.max(0, Math.round(wallMs / FRAME_BUDGET_MS) - js.frames) },
      ui: uiBefore && uiAfter ? difference(uiAfter, uiBefore) : null,
    };
  };

  const cycle = async (holdMs: number, closeMs: number, cold: boolean) => {
    const current = controls;
    if (!current) throw new Error("The drawer is not mounted.");
    if (cold) {
      queryClient.removeQueries({ queryKey: ["server-routines"] });
      forgetRoutineReads();
    }
    await afterFrames(SETTLE_FRAMES);
    const open = await measure(current.open, holdMs);
    const close = await measure(current.close, closeMs);
    await afterFrames(SETTLE_FRAMES);
    return { open, close };
  };

  const idle = async (windowMs: number) => measure(() => {}, windowMs);

  const number = (value: unknown, fallback: number) => (typeof value === "number" ? value : fallback);
  const calls: Record<string, ControlHandler> = {
    "drawer.cycle": async (args) =>
      JSON.stringify(await cycle(number(args[0], 1500), number(args[1], 800), args[2] === true)),
    "frames.idle": async (args) => JSON.stringify(await idle(number(args[0], 5000))),
  };
  workloadProbe?.registerCalls(calls);

  return {
    attach: (next: DrawerControls) => {
      controls = next;
      return () => {
        if (controls === next) controls = null;
      };
    },
    readUi: (reader: UiFrameReader, reset: () => void) => {
      readUiFrames = reader;
      resetUiLongest = reset;
      return () => {
        if (readUiFrames === reader) {
          readUiFrames = null;
          resetUiLongest = null;
        }
      };
    },
  };
}

export const drawerPerfProbe = workloadProbe ? createDrawerPerfProbe() : null;

export function UiFrameMeter(): null {
  const frames = useSharedValue(0);
  const blocked = useSharedValue(0);
  const longest = useSharedValue(0);
  useFrameCallback(({ timeSincePreviousFrame }) => {
    "worklet";
    const gap = timeSincePreviousFrame ?? 0;
    frames.set(frames.get() + 1);
    blocked.set(blocked.get() + Math.max(0, gap - FRAME_BUDGET_MS * 1.5));
    longest.set(Math.max(longest.get(), gap));
  });
  useEffect(
    () =>
      drawerPerfProbe?.readUi(
        () => ({ frames: frames.get(), blockedMs: blocked.get(), longestMs: longest.get() }),
        () => longest.set(0),
      ),
    [frames, blocked, longest],
  );
  return null;
}
