import { type DynamicRecord, isDynamicRecord } from "@openbot/contracts/runtime-values";

export interface WindowReadScope {
  query?: string;
  max_depth?: number;
  max_elements?: number;
}

export interface ElementSnapshot {
  pid: number;
  windowId: number;
  scope: WindowReadScope;
  roles: ReadonlyMap<number, string> | null;
}

export interface ElementTarget {
  tool: string;
  sessionId: string | null;
  snapshotId: string;
  row: number;
  at: number;
}

interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ElementFrame {
  role: string | null;
  frame: Rect;
  window: Rect;
}

export interface ReadSnapshot {
  snapshotId: string;
  pid: number;
  windowId: number;
  roles: ReadonlyMap<number, string> | null;
  unchangedSince: string | null;
}

const ELEMENT_TOKEN = /^(s[0-9a-f]{8}):(\d+)$/u;
const MARKDOWN_ROW = /^\s*- \[(\d+)\] (AX\w+)/gmu;
const NO_CHANGE = "no_change";
const WINDOW_ROLE = "AXWindow";

export function elementOf(
  tool: string,
  args: DynamicRecord,
  sessionId: string | null,
  at: number,
): ElementTarget | null {
  if (typeof args.element_token !== "string") return null;
  const match = ELEMENT_TOKEN.exec(args.element_token);
  if (!match?.[1] || !match[2]) return null;
  return { tool, sessionId, snapshotId: match[1], row: Number(match[2]), at };
}

export function readScopeOf(tool: string, args: DynamicRecord): WindowReadScope | null {
  if (tool === "get_window_state") return scopeIn(args);
  if (tool === "run_steps" && isDynamicRecord(args.observe)) return scopeIn(args.observe);
  return null;
}

function scopeIn(args: DynamicRecord): WindowReadScope {
  const scope: WindowReadScope = {};
  if (typeof args.query === "string") scope.query = args.query;
  if (typeof args.max_depth === "number") scope.max_depth = args.max_depth;
  if (typeof args.max_elements === "number") scope.max_elements = args.max_elements;
  return scope;
}

export function snapshotKey(sessionId: string | null, snapshotId: string): string {
  return `${sessionId ?? ""}\n${snapshotId}`;
}

export function snapshotIn(answer: DynamicRecord): ReadSnapshot | null {
  const result = answer.ok === true && isDynamicRecord(answer.result) ? answer.result : null;
  const structured = result && isDynamicRecord(result.structuredContent) ? result.structuredContent : null;
  const observation = structured && isDynamicRecord(structured.observation) ? structured.observation : null;
  const state = observation && isDynamicRecord(observation.state) ? observation.state : structured;
  if (!state || typeof state.snapshot_id !== "string") return null;
  const pid = numberIn(state.pid);
  const windowId = numberIn(state.window_id);
  if (pid === null || windowId === null) return null;
  const unchanged = state.since_status === NO_CHANGE && typeof state.since === "string";
  return {
    snapshotId: state.snapshot_id,
    pid,
    windowId,
    roles: typeof state.tree_markdown === "string" ? rolesIn(state.tree_markdown) : null,
    unchangedSince: unchanged && typeof state.since === "string" ? state.since : null,
  };
}

function rolesIn(markdown: string): Map<number, string> {
  const roles = new Map<number, string>();
  for (const [, row, role] of markdown.matchAll(MARKDOWN_ROW)) {
    if (row !== undefined && role !== undefined) roles.set(Number(row), role);
  }
  return roles;
}

export function elementReadArgs(snapshot: ElementSnapshot): DynamicRecord {
  return {
    ...snapshot.scope,
    pid: snapshot.pid,
    window_id: snapshot.windowId,
    tree_format: "elements",
    include_screenshot: false,
  };
}

export function elementFrameIn(result: unknown, row: number): ElementFrame | null {
  const structured =
    isDynamicRecord(result) && isDynamicRecord(result.structuredContent) ? result.structuredContent : null;
  if (!structured || !Array.isArray(structured.elements)) return null;
  const window =
    rectIn(structured.window_bounds, "width", "height") ??
    rectIn(structured.elements.find(isWindowElement)?.frame, "w", "h");
  const element = structured.elements.find((entry) => isDynamicRecord(entry) && entry.element_index === row);
  if (!window || !isDynamicRecord(element)) return null;
  const frame = rectIn(element.frame, "w", "h");
  if (!frame) return null;
  return { role: typeof element.role === "string" ? element.role : null, frame, window };
}

function isWindowElement(entry: unknown): entry is DynamicRecord {
  return isDynamicRecord(entry) && entry.role === WINDOW_ROLE && entry.depth === 0;
}

function rectIn(value: unknown, width: string, height: string): Rect | null {
  if (!isDynamicRecord(value)) return null;
  const x = numberIn(value.x);
  const y = numberIn(value.y);
  const w = numberIn(value[width]);
  const h = numberIn(value[height]);
  return x === null || y === null || w === null || h === null || w <= 0 || h <= 0
    ? null
    : { x, y, width: w, height: h };
}

export function elementCenterInWindow(found: ElementFrame): { x: number; y: number } {
  const { frame, window } = found;
  const x = clamp(frame.x + frame.width / 2 - window.x, 0, window.width);
  const y = clamp(frame.y + frame.height / 2 - window.y, 0, window.height);
  return { x, y };
}

export function roleMatches(snapshot: ElementSnapshot, row: number, found: ElementFrame): boolean {
  const expected = snapshot.roles?.get(row);
  return expected === undefined || found.role === null || expected === found.role;
}

function clamp(value: number, low: number, high: number): number {
  return Math.min(Math.max(value, low), high);
}

function numberIn(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}
