import { LANDING_TEAM } from "../../lib/landing-content";
import type { LandingPageText } from "../../lib/landing-page-text";

export const providers = ["Claude", "Codex", "Gemini"] as const;
export type Provider = (typeof providers)[number];
export type MachineCopy = LandingPageText["machine"];

export interface MachineJob {
  provider: Provider;
  agent: string;
  task: string;
  status: string;
}

export type Point = [number, number];
export type Row = "top" | "bottom";
export const cableOrder = [1, 0, 2] as const;

export interface Cable {
  top: number;
  bottom: number;
  path: Point[];
  settling: { start: number; top: Point; bottom: Point } | null;
}

export function socket(row: Row, column: number): Point {
  return [102 + 216.5 * column, row === "top" ? 141 : 303];
}

export function cableEnd(state: MachineState, cable: Cable, row: Row): Point {
  const drag = state.drag;
  if (drag?.cable === cable && drag.row === row) return drag.point;
  const target = socket(row, cable[row]);
  const motion = cable.settling;
  if (!motion) return target;
  const progress = Math.min(1, (state.seconds - motion.start) / 0.22);
  const remaining = (1 - progress) ** 3;
  const [x, y] = motion[row];
  return [target[0] + (x - target[0]) * remaining, target[1] + (y - target[1]) * remaining];
}

export function machineJob(copy: MachineCopy, cable: Cable): MachineJob {
  const provider = providers[cable.top];
  if (!provider) throw new RangeError("Invalid provider connection");
  const target = cable.bottom;
  const agent = LANDING_TEAM[target];
  if (!agent) throw new RangeError("Invalid agent connection");
  const action = target === 0 ? "write" : target === 1 ? "build" : "test";
  return { provider, agent: agent.name, task: copy[action], status: copy.status[action] };
}

interface ReceiptTask extends MachineJob {
  checked: boolean;
  changedAt: number;
}

export type ClockField = "hour" | "minute";

export function clockValue(minutes: number, field: ClockField) {
  return field === "hour" ? Math.floor(minutes / 60) : minutes % 60;
}

export function paperOffset(state: MachineState) {
  const age = state.seconds - state.feedAt;
  return state.pull ?? state.feed * Math.max(0, 1 - age / 0.24) ** 3;
}

export function switchPosition(state: MachineState) {
  if (state.switchDrag !== null) return state.switchDrag;
  const target = Number(state.routine);
  const remaining = Math.max(0, 1 - (state.seconds - state.switchedAt) / 0.145);
  return target + (state.switchFrom - target) * remaining ** 3;
}

export interface MachineState {
  seconds: number;
  level: number;
  cables: Cable[];
  drag: { cable: Cable; row: Row; point: Point; target: number | null } | null;
  hover: Cable | ClockField | "routine" | null;
  dialing: boolean;
  dialFocus: boolean;
  held: Provider | null;
  keyAt: number;
  gaze: { x: number; y: number } | null;
  pressedAt: number;
  smileAt: number;
  partyAt: number;
  tasks: ReceiptTask[];
  pull: number | null;
  feed: number;
  feedAt: number;
  printAt: number;
  routine: boolean;
  switchedAt: number;
  switchDrag: number | null;
  switchFrom: number;
  minutes: number;
  before: number;
  flipAt: number;
  advanceAt: number;
  adjusting: ClockField | null;
  current: MachineJob;
}

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

function box(x: number, y: number, width: number, height: number): Box {
  return { x, y, width, height };
}

export const wideMachine = {
  width: 1920,
  height: 1080,
  header: box(14, 14, 868, 296),
  keys: box(14, 316, 868, 332),
  screen: box(894, 14, 638, 634),
  speaker: box(1544, 14, 362, 634),
  printer: box(14, 654, 660, 414),
  patch: box(686, 654, 637, 414),
  clock: box(1335, 654, 571, 414),
};

export const smallMachine = {
  width: 1040,
  height: 1720,
  header: null,
  screen: box(14, 14, 638, 634),
  speaker: box(664, 14, 362, 634),
  keys: box(14, 654, 1012, 387),
  printer: box(14, 1047, 502, 330),
  patch: box(528, 1047, 498, 330),
  clock: box(14, 1383, 1012, 327),
};

export type MachineLayout = typeof wideMachine | typeof smallMachine;
