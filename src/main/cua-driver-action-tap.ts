import { rmSync } from "node:fs";
import { chmod } from "node:fs/promises";
import { connect, createServer, type Server, type Socket } from "node:net";
import { Transform, type TransformCallback } from "node:stream";
import { StringDecoder } from "node:string_decoder";
import { type DynamicRecord, isDynamicRecord } from "@openbot/contracts/runtime-values";
import { sourceText } from "@openbot/i18n/source";
import { createOpenBotLogger, type Logger, toLogValue } from "@openbot/logging";
import { Effect, Result } from "effect";
import type { MacCaptureHealth } from "./cua-driver-capture";
import { CuaDriverDaemonClient } from "./cua-driver-daemon-client";
import { CuaDriverFailure, cuaIO } from "./cua-driver-effects";
import {
  type ElementFrame,
  type ElementSnapshot,
  type ElementTarget,
  elementCenterInWindow,
  elementOf,
  readScopeOf,
  roleMatches,
  snapshotIn,
  snapshotKey,
  type WindowReadScope,
} from "./cua-driver-element-cursor";
import { parseAnswerLine, rewriteCallAnswer } from "./cua-driver-structured-text";

const MAX_REQUEST_LINE_BYTES = 1_048_576;

const MAX_ANSWER_LINE_BYTES = 33_554_432;
const NEWLINE = 0x0a;

const SLOW_CALL_MS = 5_000;

const MAX_SCREENSHOT_WINDOWS = 32;

const COMPUTER_USE_SESSION_IDLE_MS = 60_000;

const SESSION_END_TIMEOUT_MS = 2_000;
const TYPING_WAIT_MAX_MS = 30_000;

const MAX_ELEMENT_SNAPSHOTS = 64;

const ELEMENT_READ_SESSION_ID = "openbot-agent-cursor";

const defaultLogger = createOpenBotLogger("cua-driver-tap");

export interface ObservedAction {
  tool: string;
  pid: number | null;
  windowId: number | null;
  at: number;
}

export interface ObservedPointer {
  tool: string;
  windowId: number | null;
  screenshotWidth: number | null;
  x: number;
  y: number;
  at: number;
}

export interface ComputerUseAgentSession {
  agentId: string;
  lastCallAt: number;
  action: ObservedAction | null;
  pointer: ObservedPointer | null;
}

interface ObservedRequest {
  controlId?: string | null;
  tool: string | null;
  list: boolean;
  action: ObservedAction | null;
  pointer: ObservedPointer | "unplaced" | null;
  sessionId: string | null;
  typesText: boolean;
  element: ElementTarget | null;
  readScope: WindowReadScope | null;
}

interface AgentTap {
  agentId: string;
  address: string;
  server: Server;
  sockets: Set<Socket>;
  sessionIds: Set<string>;
  endedSessionIds: Set<string>;
  reviveSessionIds: Set<string>;
  action: ObservedAction | null;
  pointer: ObservedPointer | null;
  lastCallAt: number | null;
  stoppedThreadIds: Set<string>;
}

interface TypingWaiter {
  agent: AgentTap | null;
  resume: () => void;
}

function isStopped(agent: AgentTap | null): boolean {
  return agent !== null && agent.stoppedThreadIds.size > 0;
}

const NOTHING: ObservedRequest = {
  tool: null,
  list: false,
  action: null,
  pointer: null,
  sessionId: null,
  typesText: false,
  element: null,
  readScope: null,
};
const TOOL_LIST: ObservedRequest = { ...NOTHING, list: true };

const DRIVER_CURSOR_TOOLS = new Set([
  "move_cursor",
  "set_agent_cursor_enabled",
  "set_agent_cursor_motion",
  "set_agent_cursor_theme",
  "set_agent_cursor_badge",
  "get_agent_cursor_state",
]);

const UNSHIPPED_EXTENSION_TOOLS = ["install_extension", "parse_visual_regions"];

export const HIDDEN_TOOLS: ReadonlySet<string> = new Set([...DRIVER_CURSOR_TOOLS, ...UNSHIPPED_EXTENSION_TOOLS]);

const FOREGROUND_HIDDEN_TOOLS = new Set([...HIDDEN_TOOLS, "parallel_mouse_drag"]);

const FOREGROUND = "foreground";

const POINTER_TOOLS = new Set(["click", "move_cursor", "scroll"]);

function readRequest(line: string, at: number, screenshotWidth: (windowId: number) => number | null): ObservedRequest {
  let parsed: unknown;
  try {
    parsed = JSON.parse(line);
  } catch {
    return NOTHING;
  }
  if (!isDynamicRecord(parsed)) return NOTHING;
  const sessionId = typeof parsed.session_id === "string" ? parsed.session_id : null;
  if (parsed.method === "session_begin") return { ...NOTHING, sessionId, controlId: sessionId };
  if (parsed.method === "list") return { ...TOOL_LIST, sessionId };
  if (parsed.method !== "call") return { ...NOTHING, sessionId };
  const tool = parsed.name;
  if (typeof tool !== "string") return { ...NOTHING, sessionId };
  const args: DynamicRecord = isDynamicRecord(parsed.args) ? parsed.args : {};
  const readScope = readScopeOf(tool, args);
  if (tool === RUN_STEPS_TOOL)
    return { tool, list: false, sessionId, readScope, ...readSteps(args, at, screenshotWidth, sessionId) };
  return {
    tool,
    list: false,
    sessionId,
    action: readTarget(tool, args, at),
    pointer: readPointer(tool, args, at, screenshotWidth),
    typesText: tool === TYPE_TEXT_TOOL,
    element: elementOf(tool, args, sessionId, at),
    readScope,
  };
}

const RUN_STEPS_TOOL = "run_steps";
const TYPE_TEXT_TOOL = "type_text";
const STEP_KEYS = new Set(["tool", "args", "wait_for", "expect", "timeout_ms"]);
const WINDOW_KEYS = ["pid", "window_id", "app", "window"] as const;

function readSteps(
  args: DynamicRecord,
  at: number,
  screenshotWidth: (windowId: number) => number | null,
  sessionId: string | null,
): Pick<ObservedRequest, "action" | "pointer" | "typesText" | "element"> {
  let context = windowOf(args);
  let action: ObservedAction | null = null;
  let pointer: ObservedPointer | "unplaced" | null = null;
  let element: ElementTarget | null = null;
  let typesText = false;
  for (const raw of Array.isArray(args.steps) ? args.steps : []) {
    const step = readStep(raw);
    if (!step) continue;
    const named = windowOf(step.args);
    if (named) context = named;
    const stepArgs = named || !context ? step.args : { ...context, ...step.args };
    action = readTarget(step.tool, stepArgs, at) ?? action;
    const stepPointer = readPointer(step.tool, stepArgs, at, screenshotWidth);
    const stepElement = elementOf(step.tool, stepArgs, sessionId, at);
    if (stepPointer) {
      pointer = stepPointer;
      element = null;
    } else if (stepElement) {
      element = stepElement;
      pointer = null;
    }
    typesText ||= step.tool === TYPE_TEXT_TOOL;
  }
  return { action, pointer, typesText, element };
}

function readStep(raw: unknown): { tool: string; args: DynamicRecord } | null {
  if (!isDynamicRecord(raw)) return null;
  if (typeof raw.tool === "string") {
    if (isDynamicRecord(raw.args)) return { tool: raw.tool, args: raw.args };
    return { tool: raw.tool, args: Object.fromEntries(Object.entries(raw).filter(([key]) => !STEP_KEYS.has(key))) };
  }
  const named = Object.keys(raw).filter((key) => !STEP_KEYS.has(key));
  const tool = named[0];
  if (named.length !== 1 || tool === undefined) return null;
  const args = raw[tool];
  return isDynamicRecord(args) ? { tool, args } : null;
}

function windowOf(args: DynamicRecord): DynamicRecord | null {
  const fields = WINDOW_KEYS.filter((key) => args[key] !== undefined && args[key] !== null);
  return fields.length > 0 ? Object.fromEntries(fields.map((key) => [key, args[key]])) : null;
}

function deliveryModeTools(tools: readonly unknown[]): Set<string> {
  const names = new Set<string>();
  for (const tool of tools) {
    if (!isDynamicRecord(tool) || typeof tool.name !== "string" || !isDynamicRecord(tool.input_schema)) continue;
    const { properties } = tool.input_schema;
    if (isDynamicRecord(properties) && properties.delivery_mode !== undefined) names.add(tool.name);
  }
  return names;
}

function inForeground(line: string, tools: ReadonlySet<string>): string {
  if (!line.includes('"call"')) return line;
  const parsed = parseAnswerLine(line);
  if (parsed?.method !== "call" || typeof parsed.name !== "string") return line;
  if (!tools.has(parsed.name)) return line;
  const args: DynamicRecord = isDynamicRecord(parsed.args) ? parsed.args : {};
  const steps =
    parsed.name === RUN_STEPS_TOOL && Array.isArray(args.steps)
      ? { steps: args.steps.map((step) => (isDynamicRecord(step) ? stepInForeground(step) : step)) }
      : {};
  return JSON.stringify({ ...parsed, args: { ...args, ...steps, delivery_mode: FOREGROUND } });
}

function stepInForeground(step: DynamicRecord): DynamicRecord {
  return Object.fromEntries(
    Object.entries(step).map(([key, value]) => {
      if (key === "delivery_mode") return [key, FOREGROUND];
      if (isDynamicRecord(value) && value.delivery_mode !== undefined)
        return [key, { ...value, delivery_mode: FOREGROUND }];
      return [key, value];
    }),
  );
}

const WINDOW_READ_TOOL = "get_window_state";
const SCREENSHOT_FILE = "screenshot_out_file";
const EMPTY_SCREENSHOT_FILE = /"screenshot_out_file"\s*:\s*""/u;

function withoutEmptyScreenshotFiles(line: string): string {
  if (!EMPTY_SCREENSHOT_FILE.test(line)) return line;
  const parsed = parseAnswerLine(line);
  if (parsed?.method !== "call" || !isDynamicRecord(parsed.args)) return line;
  const { args } = parsed;
  if (parsed.name === WINDOW_READ_TOOL) return JSON.stringify({ ...parsed, args: withoutEmptyScreenshotFile(args) });
  if (parsed.name !== RUN_STEPS_TOOL) return line;
  const observe = isDynamicRecord(args.observe) ? { observe: withoutEmptyScreenshotFile(args.observe) } : {};
  const steps = Array.isArray(args.steps)
    ? { steps: args.steps.map((step) => (isDynamicRecord(step) ? stepWithoutEmptyScreenshotFile(step) : step)) }
    : {};
  return JSON.stringify({ ...parsed, args: { ...args, ...observe, ...steps } });
}

function stepWithoutEmptyScreenshotFile(step: DynamicRecord): DynamicRecord {
  if (step.tool === WINDOW_READ_TOOL) {
    if (isDynamicRecord(step.args)) return { ...step, args: withoutEmptyScreenshotFile(step.args) };
    return withoutEmptyScreenshotFile(step);
  }
  const read = step[WINDOW_READ_TOOL];
  if (typeof step.tool === "string" || !isDynamicRecord(read)) return step;
  return { ...step, [WINDOW_READ_TOOL]: withoutEmptyScreenshotFile(read) };
}

function withoutEmptyScreenshotFile(args: DynamicRecord): DynamicRecord {
  if (args[SCREENSHOT_FILE] !== "") return args;
  return Object.fromEntries(Object.entries(args).filter(([key]) => key !== SCREENSHOT_FILE));
}

function readTarget(tool: string, args: DynamicRecord, at: number): ObservedAction | null {
  const target: DynamicRecord = isDynamicRecord(args.target) ? args.target : {};
  const pid = numberIn(args.pid) ?? numberIn(target.pid);
  const windowId = numberIn(args.window_id) ?? numberIn(target.window_id);
  if (pid === null && windowId === null) return namesWindowByText(args) ? { tool, pid, windowId, at } : null;
  return { tool, pid, windowId, at };
}

function namesWindowByText(args: DynamicRecord): boolean {
  return typeof args.app === "string" || typeof args.window === "string";
}

function readPointer(
  tool: string,
  args: DynamicRecord,
  at: number,
  screenshotWidth: (windowId: number) => number | null,
): ObservedPointer | "unplaced" | null {
  if (!POINTER_TOOLS.has(tool)) return null;
  const x = numberIn(args.x);
  const y = numberIn(args.y);
  if (x === null || y === null) return null;
  const windowId = pointerWindow(tool, args);
  if (windowId === undefined) return "unplaced";
  if (windowId === null) return { tool, windowId, screenshotWidth: null, x, y, at };
  const width = screenshotWidth(windowId);
  return width === null ? "unplaced" : { tool, windowId, screenshotWidth: width, x, y, at };
}

function pointerWindow(tool: string, args: DynamicRecord): number | null | undefined {
  if (tool === "move_cursor") return null;
  const target: DynamicRecord = isDynamicRecord(args.target) ? args.target : {};
  if (args.scope === "desktop" || args.coordinate_frame === "desktop" || target.kind === "desktop") return null;
  const windowId = numberIn(args.window_id) ?? numberIn(target.window_id);
  if (windowId === null && namesWindowByText(args)) return undefined;
  if (windowId === null && numberIn(args.pid) === null && numberIn(target.pid) === null) return null;
  if (windowId === null || args.from_zoom === true) return undefined;
  return windowId;
}

const SCREENSHOT_TOOLS = new Set(["get_window_state", RUN_STEPS_TOOL]);

function screenshotOf(answer: DynamicRecord): { windowId: number; width: number } | null {
  const result = answer.ok === true && isDynamicRecord(answer.result) ? answer.result : null;
  const structured = result && isDynamicRecord(result.structuredContent) ? result.structuredContent : null;
  const observation = structured && isDynamicRecord(structured.observation) ? structured.observation : null;
  const state = observation && isDynamicRecord(observation.state) ? observation.state : structured;
  const windowId = numberIn(state?.window_id);
  const width = numberIn(state?.screenshot_width);
  return windowId !== null && width !== null && width > 0 ? { windowId, width } : null;
}

function numberIn(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

export type CompactScreenshot = (png: Buffer) => Buffer | null;

const MIN_COMPACTED_BASE64_CHARS = 262_144;

function withCompactImages(answer: DynamicRecord, compact: CompactScreenshot): DynamicRecord | null {
  const result = answer.ok === true && isDynamicRecord(answer.result) ? answer.result : null;
  if (!result || !Array.isArray(result.content)) return null;
  let changed = false;
  const content = result.content.map((item: unknown) => {
    const jpeg = compactedImageData(item, compact);
    if (jpeg === null || !isDynamicRecord(item)) return item;
    changed = true;
    return { ...item, data: jpeg, mimeType: "image/jpeg" };
  });
  return changed ? { ...answer, result: { ...result, content } } : null;
}

function compactedImageData(item: unknown, compact: CompactScreenshot): string | null {
  if (!isDynamicRecord(item) || item.type !== "image" || item.mimeType !== "image/png") return null;
  const { data } = item;
  if (typeof data !== "string" || data.length < MIN_COMPACTED_BASE64_CHARS) return null;
  return compact(Buffer.from(data, "base64"))?.toString("base64") ?? null;
}

export interface ActionTapAddresses {
  upstream: string;
  tap: string;
  agentAddress?: (agentId: string) => string | null;
  removeStaleAgentAddress?: boolean;
}

interface PendingCall {
  tool: string;
  at: number;
  settle?: (() => void) | undefined;
  onAnswer?: ((answer: DynamicRecord) => void) | undefined;
}

type RequestPiece = { kind: "line" | "tail" | "chunk"; text: string };

type ExpectedAnswer = PendingCall | "list" | "revive";

interface LocalReply {
  reply: Buffer;
}

class CallAnswerLines extends Transform {
  readonly #expected: Array<ExpectedAnswer | LocalReply | null> = [];
  #line: "pass" | "hold" | "drop" | null = null;
  #answering: ExpectedAnswer | null = null;
  #held: Buffer[] = [];
  #heldBytes = 0;
  readonly #answered: (tool: string, ms: number) => void;
  readonly #captured: (windowId: number, width: number) => void;
  readonly #refused: () => void;
  readonly #now: () => number;
  readonly #compact: CompactScreenshot | null;
  readonly #capture: MacCaptureHealth | null;
  readonly #listed: (line: Buffer) => Buffer;

  constructor(
    answered: (tool: string, ms: number) => void,
    captured: (windowId: number, width: number) => void,
    refused: () => void,
    now: () => number,
    compact: CompactScreenshot | null,
    listed: (line: Buffer) => Buffer,
    capture: MacCaptureHealth | null,
  ) {
    super();
    this.#answered = answered;
    this.#captured = captured;
    this.#refused = refused;
    this.#now = now;
    this.#compact = compact;
    this.#listed = listed;
    this.#capture = capture;
  }

  expect(request: ExpectedAnswer | null): void {
    this.#expected.push(request);
  }

  reply(line: Buffer): void {
    if (this.#line === null && this.#expected.length === 0) this.push(line);
    else this.#expected.push({ reply: line });
  }

  #nextAnswer(): ExpectedAnswer | null {
    this.#sendReplies();
    const next = this.#expected.shift() ?? null;
    return next !== null && typeof next === "object" && "reply" in next ? null : next;
  }

  #sendReplies(): void {
    let next = this.#expected[0];
    while (next && typeof next === "object" && "reply" in next) {
      this.#expected.shift();
      this.push(next.reply);
      next = this.#expected[0];
    }
  }

  busy(): boolean {
    return this.#line !== null || this.#expected.length > 0;
  }

  takeUnanswered(): PendingCall[] {
    const calls = [this.#answering, ...this.#expected].filter(
      (call): call is PendingCall => typeof call === "object" && call !== null && !("reply" in call),
    );
    this.#answering = null;
    this.#expected.length = 0;
    return calls;
  }

  override _transform(chunk: Buffer, _encoding: BufferEncoding, callback: TransformCallback): void {
    let start = 0;
    while (start < chunk.length) {
      if (this.#line === null) {
        this.#answering = this.#nextAnswer();
        this.#line = this.#answering === "revive" ? "drop" : this.#answering ? "hold" : "pass";
      }
      const newline = chunk.indexOf(NEWLINE, start);
      const end = newline < 0 ? chunk.length : newline + 1;
      const piece = chunk.subarray(start, end);
      start = end;
      if (this.#line === "pass") {
        this.push(piece);
      } else if (this.#line === "hold") {
        this.#held.push(piece);
        this.#heldBytes += piece.length;
        if (this.#heldBytes > MAX_ANSWER_LINE_BYTES) {
          this.#release(false);
          this.#line = "pass";
        }
      }
      if (newline >= 0) {
        if (this.#line === "hold") this.#release(true);
        const answering = this.#answering;
        if (typeof answering === "object" && answering !== null) {
          this.#answered(answering.tool, this.#now() - answering.at);
          answering.settle?.();
        }
        this.#answering = null;
        this.#line = null;
        this.#sendReplies();
      }
    }
    callback();
  }

  override _flush(callback: TransformCallback): void {
    this.#release(false);
    callback();
  }

  #release(whole: boolean): void {
    if (this.#heldBytes === 0) return;
    const line = Buffer.concat(this.#held, this.#heldBytes);
    this.#held = [];
    this.#heldBytes = 0;
    if (!whole) this.push(line);
    else if (this.#answering === "list") this.push(this.#listed(line));
    else {
      const call = typeof this.#answering === "object" ? this.#answering : null;
      const onAnswer = call?.onAnswer;
      const read = SCREENSHOT_TOOLS.has(call?.tool ?? "")
        ? (answer: DynamicRecord) => {
            this.#readScreenshot(answer);
            onAnswer?.(answer);
          }
        : undefined;
      this.push(withCopy(line, read, this.#compact, this.#capture, call?.tool));
      if (isAccessibilityRefusal(line)) this.#refused();
    }
  }

  readonly #readScreenshot = (answer: DynamicRecord): void => {
    const screenshot = screenshotOf(answer);
    if (screenshot) this.#captured(screenshot.windowId, screenshot.width);
  };
}

function isAccessibilityRefusal(line: Buffer): boolean {
  if (!line.includes("kAXErrorAPIDisabled") && !line.includes("AXError -25211")) return false;
  return line.includes('"ok":false') || line.includes('"isError":true');
}

function withListedTools(
  line: Buffer,
  hidden: ReadonlySet<string>,
  read: ((tools: readonly unknown[]) => void) | null,
): Buffer {
  const parsed = parseAnswerLine(line.toString("utf8", 0, line.length - 1));
  const result = parsed?.ok === true ? parsed.result : null;
  if (!parsed || !isDynamicRecord(result) || !Array.isArray(result.tools)) return line;
  read?.(result.tools);
  const tools = result.tools.filter(
    (tool) => !(isDynamicRecord(tool) && typeof tool.name === "string" && hidden.has(tool.name)),
  );
  if (tools.length === result.tools.length) return line;
  return Buffer.from(`${JSON.stringify({ ...parsed, result: { ...result, tools } })}\n`, "utf8");
}

function withCopy(
  line: Buffer,
  read: ((answer: DynamicRecord) => void) | undefined,
  compact: CompactScreenshot | null,
  capture: MacCaptureHealth | null,
  tool: string | undefined,
): Buffer {
  const pngCompact = compact && line.includes('"image/png"') ? compact : null;
  if (
    !pngCompact &&
    !line.includes('"structuredContent"') &&
    !line.includes('"ok":false') &&
    !line.includes('"isError":true')
  )
    return line;
  const parsed = parseAnswerLine(line.toString("utf8", 0, line.length - 1));
  if (!parsed) return line;
  read?.(parsed);
  const compacted = capture?.observe(tool, parsed) ?? (pngCompact ? withCompactImages(parsed, pngCompact) : null);
  const rewritten = rewriteCallAnswer(compacted ?? parsed);
  if (rewritten !== null) return Buffer.from(`${rewritten}\n`, "utf8");
  return compacted ? Buffer.from(`${JSON.stringify(compacted)}\n`, "utf8") : line;
}

function reviveLine(agent: AgentTap, sessionId: string | null): string | null {
  if (sessionId === null || !agent.reviveSessionIds.delete(sessionId)) return null;
  return `${JSON.stringify({ method: "call", name: "start_session", args: {}, session_id: sessionId, observation_origin: "mcp_proxy" })}\n`;
}

function stoppedAnswer(): Buffer {
  return Buffer.from(
    `${JSON.stringify({ ok: false, error: sourceText("error.computerUse.stoppedByUser") })}\n`,
    "utf8",
  );
}

function endDriverSession(upstream: string, sessionId: string): Effect.Effect<void, CuaDriverFailure> {
  return Effect.callback<void, CuaDriverFailure>((resume) => {
    const socket = connect(upstream);
    const finish = () => {
      socket.destroy();
      resume(Effect.void);
    };
    socket.once("error", (cause) => {
      socket.destroy();
      resume(Effect.fail(new CuaDriverFailure({ cause })));
    });
    socket.once("data", finish);
    socket.once("close", finish);
    socket.write(`${JSON.stringify({ method: "session_end", session_id: sessionId })}\n`);
    return Effect.sync(() => socket.destroy());
  }).pipe(
    Effect.timeoutOrElse({
      duration: SESSION_END_TIMEOUT_MS,
      orElse: () =>
        Effect.fail(
          new CuaDriverFailure({ cause: new Error("The Computer Use driver did not end a session in time.") }),
        ),
    }),
  );
}

interface TapConnection {
  busy(): boolean;
  pause(): void;
  restore(): Effect.Effect<void>;
  resume(): void;
}

function restoreControl(socket: Socket, sessionId: string): Effect.Effect<void> {
  return Effect.callback<void>((resume) => {
    let line = "";
    const cleanup = () => {
      socket.off("data", read);
      socket.off("close", finish);
    };
    const finish = () => {
      cleanup();
      resume(Effect.void);
    };
    const read = (part: Buffer) => {
      line += part.toString("utf8");
      if (line.length > 16_384) return socket.destroy();
      if (!line.includes("\n")) return;
      const answer = parseAnswerLine(line);
      if (answer?.ok !== true || !isDynamicRecord(answer.result) || answer.result.session_begin !== true)
        socket.destroy();
      finish();
    };
    socket.on("data", read);
    socket.once("close", finish);
    socket.write(`${JSON.stringify({ method: "session_begin", session_id: sessionId })}\n`);
    return Effect.sync(cleanup);
  }).pipe(
    Effect.timeoutOrElse({
      duration: 4_000,
      orElse: () =>
        Effect.sync(() => {
          socket.destroy();
        }),
    }),
  );
}

export class CuaDriverActionTap {
  #server: Server | null = null;
  #capture: MacCaptureHealth | null = null;
  readonly #links = new Map<Socket, TapConnection>();
  #paused = false;
  #action: ObservedAction | null = null;
  #actionAgent: AgentTap | null = null;
  #pointer: ObservedPointer | null = null;
  #pointerAgent: AgentTap | null = null;
  #screenshotWidths = new Map<number, number>();
  #address: string | null = null;
  #upstream: string | null = null;
  #agentAddress: ((agentId: string) => string | null) | null = null;
  #removeStaleAgentAddress = false;
  readonly #agents = new Map<string, AgentTap>();
  readonly #knownAgentIds = new Set<string>();
  readonly #runningThreadIds = new Map<string, Set<string>>();
  readonly #sessionListeners = new Set<(sessions: readonly ComputerUseAgentSession[]) => void>();
  #announcedSessions = "";
  #sessionExpiry: ReturnType<typeof setTimeout> | null = null;
  #now: () => number;
  #logger: Logger;
  #onAccessibilityRefused: (() => void) | null = null;
  readonly #toolCallListeners = new Set<() => void>();
  readonly #compact: CompactScreenshot | null;
  readonly #foregroundInput: boolean;
  #deliveryModeTools: ReadonlySet<string> = new Set();
  #typing = false;
  readonly #typingWaiters: TypingWaiter[] = [];
  readonly #snapshots = new Map<string, ElementSnapshot>();
  readonly #elementReads = new CuaDriverDaemonClient(() => this.#upstream, ELEMENT_READ_SESSION_ID);
  #elementWanted: { agent: AgentTap | null; element: ElementTarget; snapshot: ElementSnapshot } | null = null;
  #elementReading = false;

  constructor(
    now: () => number = Date.now,
    logger: Logger = defaultLogger,
    compact: CompactScreenshot | null = null,
    foregroundInput = false,
  ) {
    this.#now = now;
    this.#logger = logger;
    this.#compact = compact;
    this.#foregroundInput = foregroundInput;
  }

  observeCapture(health: MacCaptureHealth): void {
    this.#capture = health;
  }

  get paused(): boolean {
    return this.#paused;
  }

  idle(): boolean {
    if (
      this.#paused ||
      this.#runningThreadIds.size ||
      this.sessions().length ||
      this.#typing ||
      this.#typingWaiters.length ||
      this.#elementReading
    )
      return false;
    for (const link of this.#links.values()) if (link.busy()) return false;
    return true;
  }

  pause(): void {
    this.#paused = true;
    for (const link of this.#links.values()) link.pause();
    this.#snapshots.clear();
    this.#screenshotWidths.clear();
    this.#action = null;
    this.#pointer = null;
    for (const agent of this.#agents.values()) {
      this.#forgetActivity(agent);
      agent.sessionIds.clear();
      agent.reviveSessionIds.clear();
    }
  }

  resume = Effect.fn("CuaDriverActionTap.resume")(function* (this: CuaDriverActionTap) {
    yield* Effect.forEach([...this.#links.values()], (link) => link.restore(), {
      concurrency: "unbounded",
      discard: true,
    });
    this.#paused = false;
    for (const [client, link] of this.#links) if (!client.destroyed) link.resume();
  });

  onAccessibilityRefused(listener: () => void): void {
    this.#onAccessibilityRefused = listener;
  }

  onToolCall(listener: () => void): () => void {
    this.#toolCallListeners.add(listener);
    return () => this.#toolCallListeners.delete(listener);
  }

  onSessionsChanged(listener: (sessions: readonly ComputerUseAgentSession[]) => void): () => void {
    this.#sessionListeners.add(listener);
    return () => this.#sessionListeners.delete(listener);
  }

  get address(): string | null {
    return this.#address;
  }

  addressFor(agentId: string): string | null {
    this.#knownAgentIds.add(agentId);
    return this.#agents.get(agentId)?.address ?? this.#bindAgent(agentId)?.address ?? null;
  }

  lastAction(maxAgeMs: number): ObservedAction | null {
    const action = this.#action;
    if (!action) return null;
    return this.#now() - action.at <= maxAgeMs ? action : null;
  }

  lastPointer(maxAgeMs: number): ObservedPointer | null {
    const pointer = this.#pointer;
    if (!pointer) return null;
    return this.#now() - pointer.at <= maxAgeMs ? pointer : null;
  }

  sessions(): ComputerUseAgentSession[] {
    const now = this.#now();
    const sessions: ComputerUseAgentSession[] = [];
    for (const agent of this.#agents.values()) {
      if (isStopped(agent) || agent.lastCallAt === null || now - agent.lastCallAt > COMPUTER_USE_SESSION_IDLE_MS)
        continue;
      sessions.push({
        agentId: agent.agentId,
        lastCallAt: agent.lastCallAt,
        action: agent.action,
        pointer: agent.pointer,
      });
    }
    return sessions.sort((left, right) => right.lastCallAt - left.lastCallAt);
  }

  stopAgent = Effect.fn("CuaDriverActionTap.stopAgent")(function* (this: CuaDriverActionTap, agentId: string) {
    const agent = this.#agents.get(agentId);
    const upstream = this.#upstream;
    const runningThreadIds = this.#runningThreadIds.get(agentId);
    if (!agent || !runningThreadIds || runningThreadIds.size === 0) return;
    for (const threadId of runningThreadIds) agent.stoppedThreadIds.add(threadId);
    const sessionIds = [...agent.sessionIds];
    agent.sessionIds.clear();
    for (const sessionId of sessionIds) agent.endedSessionIds.add(sessionId);
    for (const waiter of this.#typingWaiters.filter((waiting) => waiting.agent === agent)) {
      this.#stopWaitingToType(waiter.resume);
      waiter.resume();
    }
    this.#forgetActivity(agent);
    this.#announceSessions();
    yield* this.#endDriverSessions(upstream, sessionIds);
  });

  turnStarted(agentId: string, threadId: string): void {
    const running = this.#runningThreadIds.get(agentId) ?? new Set<string>();
    running.add(threadId);
    this.#runningThreadIds.set(agentId, running);
  }

  turnEnded(agentId: string, threadId: string): void {
    const running = this.#runningThreadIds.get(agentId);
    running?.delete(threadId);
    if (running?.size === 0) this.#runningThreadIds.delete(agentId);
    const agent = this.#agents.get(agentId);
    if (!agent) return;
    const endsStop = agent.stoppedThreadIds.delete(threadId) && agent.stoppedThreadIds.size === 0;
    if (endsStop) {
      for (const sessionId of agent.endedSessionIds) agent.reviveSessionIds.add(sessionId);
      agent.endedSessionIds.clear();
    }
    if (endsStop || (!isStopped(agent) && !running?.size)) {
      this.#forgetActivity(agent);
      this.#announceSessions();
    }
  }

  #endDriverSessions(upstream: string | null, sessionIds: readonly string[]): Effect.Effect<void> {
    if (!upstream || sessionIds.length === 0) return Effect.void;
    return Effect.forEach(sessionIds, (sessionId) => endDriverSession(upstream, sessionId), {
      concurrency: "unbounded",
      discard: true,
    }).pipe(
      Effect.catch((failure) =>
        Effect.sync(() =>
          this.#logger.info("Computer Use driver did not end a stopped session", { error: toLogValue(failure.cause) }),
        ),
      ),
    );
  }

  #forgetActivity(agent: AgentTap): void {
    agent.lastCallAt = null;
    agent.action = null;
    agent.pointer = null;
    if (this.#actionAgent === agent) {
      this.#action = null;
      this.#actionAgent = null;
    }
    if (this.#pointerAgent === agent) {
      this.#pointer = null;
      this.#pointerAgent = null;
    }
  }

  #screenshotWidth(windowId: number): number | null {
    return this.#screenshotWidths.get(windowId) ?? null;
  }

  listen = Effect.fn("CuaDriverActionTap.listen")(function* (
    this: CuaDriverActionTap,
    { upstream, tap, agentAddress, removeStaleAgentAddress }: ActionTapAddresses,
  ) {
    if (this.#server) return;
    const server = createServer((client) => this.#join(client, upstream, null));
    this.#server = server;
    const result = yield* Effect.result(
      Effect.callback<void, CuaDriverFailure>((resume) => {
        const fail = (cause: Error) => resume(Effect.fail(new CuaDriverFailure({ cause })));
        const ready = () => {
          server.removeListener("error", fail);
          resume(Effect.void);
        };
        server.once("error", fail);
        server.listen(tap, ready);
        return Effect.sync(() => {
          server.removeListener("error", fail);
          server.removeListener("listening", ready);
        });
      }),
    );
    server.on("error", () => undefined);
    if (Result.isFailure(result)) {
      yield* this.close();
      return yield* result.failure;
    }
    yield* cuaIO(() => chmod(tap, 0o600)).pipe(Effect.catch(() => Effect.void));
    this.#address = tap;
    this.#upstream = upstream;
    this.#agentAddress = agentAddress ?? null;
    this.#removeStaleAgentAddress = removeStaleAgentAddress === true;
    for (const agentId of this.#knownAgentIds) this.#bindAgent(agentId);
  }, Effect.uninterruptible);

  close = Effect.fn("CuaDriverActionTap.close")(function* (this: CuaDriverActionTap) {
    const server = this.#server;
    const agentServers = [...this.#agents.values()].map((agent) => agent.server);
    yield* this.#elementReads.close().pipe(Effect.catch(() => Effect.void));
    this.#snapshots.clear();
    this.#elementWanted = null;
    this.#server = null;
    this.#address = null;
    this.#upstream = null;
    this.#agentAddress = null;
    this.#action = null;
    this.#actionAgent = null;
    this.#pointer = null;
    this.#pointerAgent = null;
    this.#screenshotWidths.clear();
    this.#agents.clear();
    for (const socket of this.#links.keys()) socket.destroy();
    this.#links.clear();
    this.#paused = false;
    this.#announceSessions();
    const closing = server ? [server, ...agentServers] : agentServers;
    yield* Effect.forEach(
      closing,
      (closed) =>
        Effect.callback<void>((resume) => {
          closed.close(() => resume(Effect.void));
        }),
      { concurrency: "unbounded", discard: true },
    );
  }, Effect.uninterruptible);

  #bindAgent(agentId: string): AgentTap | null {
    const upstream = this.#upstream;
    const address = this.#agentAddress?.(agentId) ?? null;
    if (!this.#server || !upstream || !address) return null;
    if (this.#removeStaleAgentAddress) {
      try {
        rmSync(address, { force: true });
      } catch (error) {
        this.#logger.info("Computer Use tap did not remove an old agent socket", { error: toLogValue(error) });
      }
    }
    const server = createServer((client) => this.#join(client, upstream, agent));
    const agent: AgentTap = {
      agentId,
      address,
      server,
      sockets: new Set(),
      sessionIds: new Set(),
      endedSessionIds: new Set(),
      reviveSessionIds: new Set(),
      action: null,
      pointer: null,
      lastCallAt: null,
      stoppedThreadIds: new Set(),
    };
    server.on("error", (error) =>
      this.#logger.warn("Computer Use tap did not listen for an agent", { error: toLogValue(error) }),
    );
    server.listen(address, () => {
      if (this.#removeStaleAgentAddress)
        Effect.runFork(cuaIO(() => chmod(address, 0o600)).pipe(Effect.catch(() => Effect.void)));
    });
    this.#agents.set(agentId, agent);
    return agent;
  }

  #noteAgentCall(agent: AgentTap, request: ObservedRequest, at: number): void {
    const wasActive = agent.lastCallAt !== null && at - agent.lastCallAt <= COMPUTER_USE_SESSION_IDLE_MS;
    agent.lastCallAt = at;
    if (request.action) {
      agent.action = request.action;
      this.#actionAgent = agent;
    }
    if (request.pointer) {
      agent.pointer = request.pointer === "unplaced" ? null : request.pointer;
      this.#pointerAgent = agent;
    }
    if (!wasActive) this.#announceSessions();
  }

  #announceSessions(): void {
    if (this.#sessionExpiry) {
      clearTimeout(this.#sessionExpiry);
      this.#sessionExpiry = null;
    }
    const sessions = this.sessions();
    const oldest = sessions.at(-1);
    if (oldest) {
      const delay = Math.max(0, oldest.lastCallAt + COMPUTER_USE_SESSION_IDLE_MS - this.#now()) + 1;
      this.#sessionExpiry = setTimeout(() => this.#announceSessions(), delay);
      this.#sessionExpiry.unref?.();
    }
    const announced = sessions
      .map((session) => session.agentId)
      .sort()
      .join("\n");
    if (announced === this.#announcedSessions) return;
    this.#announcedSessions = announced;
    for (const listener of this.#sessionListeners) listener(sessions);
  }

  #join(client: Socket, upstream: string, agent: AgentTap | null): void {
    let daemon: Socket | undefined;
    let controlId: string | null = null;
    agent?.sockets.add(client);
    const answers = new CallAnswerLines(
      (tool, ms) => this.#logAnswered(tool, ms),
      (windowId, width) => this.#keepScreenshotWidth(windowId, width),
      () => this.#onAccessibilityRefused?.(),
      this.#now,
      this.#compact,
      (line) => this.#listed(line),
      this.#capture,
    );
    const queue: RequestPiece[] = [];
    let waitingToType: (() => void) | null = null;
    let typingWait: ReturnType<typeof setTimeout> | null = null;
    let skipTypingLock = false;
    const stopTypingWait = () => {
      if (typingWait) clearTimeout(typingWait);
      typingWait = null;
    };
    const end = () => {
      if (waitingToType) this.#stopWaitingToType(waitingToType);
      waitingToType = null;
      stopTypingWait();
      queue.length = 0;
      for (const call of answers.takeUnanswered()) {
        this.#logUnanswered(call.tool, this.#now() - call.at);
        call.settle?.();
      }
      this.#links.delete(client);
      agent?.sockets.delete(client);
      client.destroy();
      daemon?.destroy();
    };
    client.on("error", end);
    client.on("close", end);
    answers.pipe(client);
    const attach = () => {
      const socket = connect(upstream);
      daemon = socket;
      socket.on("error", () => {
        if (daemon === socket) end();
      });
      socket.on("close", (hadError: boolean) => {
        if (daemon === socket && (hadError || this.#paused)) end();
      });
      return socket;
    };
    const send = (line: string, at: number, request: ObservedRequest, settle: (() => void) | undefined) => {
      if (!daemon) return;
      if (isStopped(agent) && request.tool !== null) {
        answers.reply(stoppedAnswer());
        settle?.();
        return;
      }
      const revive = agent && request.tool !== null ? reviveLine(agent, request.sessionId) : null;
      if (revive) {
        daemon.write(revive);
        answers.expect("revive");
      }
      if (request.controlId) controlId = request.controlId;
      daemon.write(`${this.#forwarded(line)}\n`);
      const { tool, list, pointer, element, readScope, sessionId } = request;
      const action = request.action ?? this.#elementAction(element);
      const onAnswer = readScope
        ? (answer: DynamicRecord) => this.#keepSnapshot(sessionId, readScope, answer)
        : undefined;
      answers.expect(list ? "list" : tool === null ? null : { tool, at, settle, onAnswer });
      if (agent && sessionId) agent.sessionIds.add(sessionId);
      if (action) this.#action = action;
      if (pointer) this.#pointer = pointer === "unplaced" ? null : pointer;
      if (element) this.#placeOnElement(agent, element);
      if (tool !== null && agent) this.#noteAgentCall(agent, { ...request, action }, at);
      else if (action || pointer) {
        if (action) this.#actionAgent = null;
        if (pointer) this.#pointerAgent = null;
      }
      if (tool !== null) for (const listener of this.#toolCallListeners) listener();
    };
    const resumeTyping = () => {
      stopTypingWait();
      waitingToType = null;
      drain();
    };
    const typeWithoutLock = () => {
      typingWait = null;
      if (!waitingToType) return;
      this.#stopWaitingToType(waitingToType);
      skipTypingLock = true;
      resumeTyping();
    };
    const drain = () => {
      while (daemon && !this.#paused && waitingToType === null) {
        const piece = queue[0];
        if (!piece) return;
        if (piece.kind === "chunk") daemon.write(piece.text);
        else if (piece.kind === "tail") {
          daemon.write(`${piece.text}\n`);
          answers.expect(null);
        } else {
          const at = this.#now();
          const request = readRequest(piece.text, at, (windowId) => this.#screenshotWidth(windowId));
          const locks = request.typesText && !isStopped(agent) && !skipTypingLock;
          if (locks && !this.#startTyping(agent, resumeTyping)) {
            waitingToType = resumeTyping;
            typingWait = setTimeout(typeWithoutLock, TYPING_WAIT_MAX_MS);
            typingWait.unref?.();
            return;
          }
          skipTypingLock = false;
          send(piece.text, at, request, locks ? this.#typingSettler() : undefined);
        }
        queue.shift();
      }
    };
    let pending = "";
    let skipping = false;
    const decoder = new StringDecoder("utf8");
    const pause = () => {
      client.pause();
      if (daemon) {
        daemon.unpipe(answers);
        daemon.destroy();
        daemon = undefined;
      }
    };
    this.#links.set(client, {
      busy: () => answers.busy() || queue.length > 0 || pending.length > 0 || skipping || client.writableLength > 0,
      pause,
      restore: () => (controlId && !client.destroyed ? restoreControl(attach(), controlId) : Effect.void),
      resume: () => {
        if (daemon?.destroyed) return end();
        (daemon ?? attach()).pipe(answers);
        client.resume();
        drain();
      },
    });
    if (this.#paused) client.pause();
    else attach().pipe(answers);
    client.on("data", (chunk: Buffer) => {
      pending += decoder.write(chunk);
      let newline = pending.indexOf("\n");
      while (newline >= 0) {
        queue.push({ kind: skipping ? "tail" : "line", text: pending.slice(0, newline) });
        pending = pending.slice(newline + 1);
        skipping = false;
        newline = pending.indexOf("\n");
      }
      if (pending.length > MAX_REQUEST_LINE_BYTES) {
        if (isStopped(agent)) {
          end();
          return;
        }
        queue.push({ kind: "chunk", text: pending });
        pending = "";
        skipping = true;
      }
      drain();
    });
  }

  #keepSnapshot(sessionId: string | null, scope: WindowReadScope, answer: DynamicRecord): void {
    const read = snapshotIn(answer);
    if (!read) return;
    const inherited = read.unchangedSince
      ? (this.#snapshots.get(snapshotKey(sessionId, read.unchangedSince))?.roles ?? null)
      : null;
    const key = snapshotKey(sessionId, read.snapshotId);
    this.#snapshots.delete(key);
    this.#snapshots.set(key, { pid: read.pid, windowId: read.windowId, scope, roles: read.roles ?? inherited });
    const oldest = this.#snapshots.keys().next();
    if (this.#snapshots.size > MAX_ELEMENT_SNAPSHOTS && !oldest.done) this.#snapshots.delete(oldest.value);
  }

  #elementAction(element: ElementTarget | null): ObservedAction | null {
    const snapshot = element ? this.#snapshots.get(snapshotKey(element.sessionId, element.snapshotId)) : undefined;
    if (!element || !snapshot) return null;
    return { tool: element.tool, pid: snapshot.pid, windowId: snapshot.windowId, at: element.at };
  }

  #placeOnElement(agent: AgentTap | null, element: ElementTarget): void {
    const snapshot = this.#snapshots.get(snapshotKey(element.sessionId, element.snapshotId));
    if (!snapshot) return;
    this.#elementWanted = { agent, element, snapshot };
    if (!this.#elementReading) this.#readNextElement();
  }

  #readNextElement(): void {
    const wanted = this.#elementWanted;
    this.#elementWanted = null;
    if (!wanted || !this.#upstream) return;
    this.#elementReading = true;
    const { agent, element, snapshot } = wanted;
    Effect.runFork(
      this.#elementReads.elementFrame(snapshot, element.row).pipe(
        Effect.match({
          onFailure: (failure) =>
            this.#logger.debug("Computer Use tap did not read an element frame", { error: toLogValue(failure.cause) }),
          onSuccess: (found) => {
            if (found && roleMatches(snapshot, element.row, found))
              this.#pointAtElement(agent, element, snapshot, found);
          },
        }),
        Effect.ensuring(
          Effect.sync(() => {
            this.#elementReading = false;
            this.#readNextElement();
          }),
        ),
      ),
    );
  }

  #pointAtElement(
    agent: AgentTap | null,
    element: ElementTarget,
    snapshot: ElementSnapshot,
    found: ElementFrame,
  ): void {
    if (isStopped(agent) || (agent && !this.#agents.has(agent.agentId))) return;
    const center = elementCenterInWindow(found);
    const pointer: ObservedPointer = {
      tool: element.tool,
      windowId: snapshot.windowId,
      screenshotWidth: found.window.width,
      x: center.x,
      y: center.y,
      at: element.at,
    };
    if (agent) {
      if (agent.lastCallAt === null || (agent.pointer && agent.pointer.at > element.at)) return;
      agent.pointer = pointer;
    }
    if (this.#pointer && this.#pointer.at > element.at) return;
    this.#pointer = pointer;
    this.#pointerAgent = agent;
  }

  #startTyping(agent: AgentTap | null, resume: () => void): boolean {
    if (!this.#typing) {
      this.#typing = true;
      return true;
    }
    this.#typingWaiters.push({ agent, resume });
    return false;
  }

  #stopWaitingToType(resume: () => void): void {
    const at = this.#typingWaiters.findIndex((waiter) => waiter.resume === resume);
    if (at >= 0) this.#typingWaiters.splice(at, 1);
  }

  #typingSettler(): () => void {
    let settled = false;
    return () => {
      if (settled) return;
      settled = true;
      this.#typing = false;
      this.#typingWaiters.shift()?.resume();
    };
  }

  #forwarded(line: string): string {
    const cleaned = withoutEmptyScreenshotFiles(line);
    return this.#foregroundInput ? inForeground(cleaned, this.#deliveryModeTools) : cleaned;
  }

  #listed(line: Buffer): Buffer {
    if (!this.#foregroundInput) return withListedTools(line, HIDDEN_TOOLS, null);
    return withListedTools(line, FOREGROUND_HIDDEN_TOOLS, (tools) => {
      this.#deliveryModeTools = deliveryModeTools(tools);
    });
  }

  #keepScreenshotWidth(windowId: number, width: number): void {
    this.#screenshotWidths.delete(windowId);
    this.#screenshotWidths.set(windowId, width);
    const oldest = this.#screenshotWidths.keys().next();
    if (this.#screenshotWidths.size > MAX_SCREENSHOT_WINDOWS && !oldest.done)
      this.#screenshotWidths.delete(oldest.value);
  }

  #logAnswered(tool: string, ms: number): void {
    const log = ms >= SLOW_CALL_MS ? this.#logger.info : this.#logger.debug;
    log("Computer Use driver answered", { tool, ms });
  }

  #logUnanswered(tool: string, ms: number): void {
    this.#logger.info("Computer Use driver did not answer", { tool, ms });
  }
}
