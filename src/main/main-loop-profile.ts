import { Session } from "node:inspector";
import { Effect, Option, Schema } from "effect";
import { AnalyticsOperationFailure } from "./analytics-effects";

export const PROFILE_STALL_MS = 2_000;
const PROFILE_TOP_COUNT = 20;

export const SAMPLING_INTERVAL_US = 20_000;
const STACK_DEPTH = 8;
const MAX_NAME_LENGTH = 60;
const EXTERNAL = "(external)";
const ANONYMOUS = "(anonymous)";
const ENGINE_NAMES = new Set(["(program)", "(garbage collector)", "(idle)", "(root)"]);
const PROFILER_MODULE = "node:inspector";
const PROFILER_POST = "post";
const FUNCTION_NAME = /^[A-Za-z_$][\w$.]*$/;
const FILE_NAME = /^[\w.-]+$/;
const NODE_MODULE = /^node:(?:[a-z_]+|(?:internal|electron)\/[a-z0-9_/]+)$/;
const PACKAGE_NAME = /^(?:@[a-z0-9][\w.-]{0,27}\/)?[a-z0-9][\w.-]{0,27}$/;

const FRAME_PATTERN =
  /^(?:\((?:program|garbage collector|external|anonymous)\)|(?:[A-Za-z_$][\w$.]{0,59}|\(anonymous\)) (?:native|node:(?:[a-z_]{1,60}|(?:internal|electron)\/[a-z0-9_/]{1,50})|npm:(?:@[a-z0-9][\w.-]{0,27}\/)?[a-z0-9][\w.-]{0,27}|app:[\w.-]{1,60}:\d{1,8}))$/;
const RENDERER_FRAME_PATTERN =
  /^(?:\((?:program|garbage collector|external|anonymous)\)|(?:[A-Za-z_$][\w$.]{0,59}|\(anonymous\)) (?:native|app:[\w.-]{1,60}:\d{1,8}:\d{1,8}))$/;
const RENDERER_APP_ORIGIN = "openbot-app://app/";
const STACK_SEPARATOR = " < ";
const MAX_STACK_LENGTH = 900;

interface CpuProfileNode {
  id: number;
  callFrame: CpuProfileCallFrame;
  children?: readonly number[];
}

interface CpuProfileCallFrame {
  functionName: string;
  url: string;
  lineNumber: number;
  columnNumber?: number;
}

export interface CpuProfile {
  nodes: readonly CpuProfileNode[];
  startTime: number;
  endTime: number;
  samples?: readonly number[];
  timeDeltas?: readonly number[];
}

interface ProfileFunction {
  frame: string;
  selfPct: number;
  stack: string;
}

export interface MainLoopProfileSummary {
  profiledMs: number;
  busyPct: number;
  top: ProfileFunction[];
}

export function isProfileFrame(value: unknown): value is string {
  return typeof value === "string" && FRAME_PATTERN.test(value);
}

export function isProfileStack(value: unknown): value is string {
  if (typeof value !== "string" || value.length > MAX_STACK_LENGTH) return false;
  return value === "" || value.split(STACK_SEPARATOR).every(isProfileFrame);
}

export function isRendererProfileFrame(value: unknown): value is string {
  return typeof value === "string" && RENDERER_FRAME_PATTERN.test(value);
}

export function isRendererProfileStack(value: unknown): value is string {
  if (typeof value !== "string" || value.length > MAX_STACK_LENGTH) return false;
  return value === "" || value.split(STACK_SEPARATOR).every(isRendererProfileFrame);
}

function framePlace(url: string, lineNumber: number, appRoot: string): string | null {
  if (url === "") return "native";
  if (url.startsWith("node:")) return NODE_MODULE.test(url) && url.length <= 65 ? url : null;
  const path = url.startsWith("file://") ? filePath(url) : url;
  if (path === null) return null;
  const normalized = comparablePath(path);
  const root = comparablePath(appRoot).replace(/\/+$/, "");
  if (normalized.split("/").some((part) => part === ".." || part === ".")) return null;
  if (root === "" || !normalized.startsWith(`${root}/`)) return null;
  const inside = normalized.slice(root.length + 1);
  const packageAt = inside.lastIndexOf("node_modules/");
  if (packageAt >= 0) {
    const parts = inside.slice(packageAt + "node_modules/".length).split("/");
    const name = parts[0]?.startsWith("@") ? `${parts[0]}/${parts[1] ?? ""}` : (parts[0] ?? "");
    return PACKAGE_NAME.test(name) ? `npm:${name}` : null;
  }
  const file = inside.slice(inside.lastIndexOf("/") + 1);
  if (!FILE_NAME.test(file) || file.length > 50) return null;
  return `app:${file}:${Math.max(0, Math.min(99_999_999, Math.trunc(lineNumber) + 1))}`;
}

function comparablePath(path: string): string {
  const slashed = path.replaceAll("\\", "/");
  return /^[A-Za-z]:\//.test(slashed) ? slashed.charAt(0).toLowerCase() + slashed.slice(1) : slashed;
}

function filePath(url: string): string | null {
  try {
    const { pathname } = new URL(url);
    const decoded = decodeURIComponent(pathname);
    return /^\/[A-Za-z]:\//.test(decoded) ? decoded.slice(1) : decoded;
  } catch {
    return null;
  }
}

export function profileFrameLabel(callFrame: CpuProfileCallFrame, appRoot: string): string {
  const { functionName, url, lineNumber } = callFrame;
  if (ENGINE_NAMES.has(functionName)) return functionName;
  const place = framePlace(url, lineNumber, appRoot);
  if (place === null) return EXTERNAL;
  const name = FUNCTION_NAME.test(functionName) && functionName.length <= MAX_NAME_LENGTH ? functionName : ANONYMOUS;
  if (place === "native" && name === ANONYMOUS) return EXTERNAL;
  const label = `${name} ${place}`;
  return FRAME_PATTERN.test(label) ? label : EXTERNAL;
}

function rendererFramePlace(url: string, lineNumber: number, columnNumber: number): string | null {
  if (url === "") return "native";
  if (!url.startsWith(RENDERER_APP_ORIGIN)) return null;
  const path = url.slice(RENDERER_APP_ORIGIN.length).split(/[?#]/)[0] ?? "";
  const file = path.slice(path.lastIndexOf("/") + 1);
  if (!FILE_NAME.test(file) || file.length > 50) return null;
  const position = (value: number) => Math.max(0, Math.min(99_999_999, Math.trunc(value) + 1));
  return `app:${file}:${position(lineNumber)}:${position(columnNumber)}`;
}

export function rendererProfileFrameLabel(callFrame: CpuProfileCallFrame): string {
  const { functionName, url, lineNumber, columnNumber } = callFrame;
  if (ENGINE_NAMES.has(functionName)) return functionName;
  const place = rendererFramePlace(url, lineNumber, columnNumber ?? 0);
  if (place === null) return EXTERNAL;
  const name = FUNCTION_NAME.test(functionName) && functionName.length <= MAX_NAME_LENGTH ? functionName : ANONYMOUS;
  if (place === "native" && name === ANONYMOUS) return EXTERNAL;
  const label = `${name} ${place}`;
  return RENDERER_FRAME_PATTERN.test(label) ? label : EXTERNAL;
}

export function summarizeCpuProfile(profile: CpuProfile, appRoot: string): MainLoopProfileSummary {
  return summarizeProfile(profile, (callFrame) => profileFrameLabel(callFrame, appRoot));
}

export function summarizeRendererProfile(profile: CpuProfile): MainLoopProfileSummary {
  return summarizeProfile(profile, rendererProfileFrameLabel);
}

function summarizeProfile(
  profile: CpuProfile,
  frameLabel: (callFrame: CpuProfileCallFrame) => string,
): MainLoopProfileSummary {
  const selfUs = new Map<number, number>();
  const samples = profile.samples ?? [];
  const deltas = profile.timeDeltas ?? [];
  for (let index = 0; index < samples.length; index += 1) {
    const id = samples[index];
    const delta = deltas[index];
    if (id === undefined || delta === undefined || !(delta > 0)) continue;
    selfUs.set(id, (selfUs.get(id) ?? 0) + delta);
  }
  const byId = new Map<number, CpuProfileNode>();
  const parent = new Map<number, number>();
  for (const node of profile.nodes) {
    byId.set(node.id, node);
    for (const child of node.children ?? []) parent.set(child, node.id);
  }
  const profilerOwn = new Map<number, boolean>();
  const isProfilerOwn = (id: number): boolean => {
    const known = profilerOwn.get(id);
    if (known !== undefined) return known;
    const frame = byId.get(id)?.callFrame;
    const parentId = parent.get(id);
    const own =
      (frame?.url === PROFILER_MODULE && frame.functionName === PROFILER_POST) ||
      (parentId !== undefined && isProfilerOwn(parentId));
    profilerOwn.set(id, own);
    return own;
  };
  const labels = new Map<number, string>();
  const label = (id: number): string => {
    let value = labels.get(id);
    if (value === undefined) {
      const node = byId.get(id);
      value = node ? frameLabel(node.callFrame) : EXTERNAL;
      labels.set(id, value);
    }
    return value;
  };

  let totalUs = 0;
  let idleUs = 0;
  const functions = new Map<string, { selfUs: number; heaviest: number; heaviestUs: number }>();
  for (const [id, us] of selfUs) {
    if (isProfilerOwn(id)) continue;
    totalUs += us;
    const frame = label(id);
    if (frame === "(idle)") {
      idleUs += us;
      continue;
    }
    if (frame === "(root)") continue;
    const entry = functions.get(frame);
    if (!entry) functions.set(frame, { selfUs: us, heaviest: id, heaviestUs: us });
    else {
      entry.selfUs += us;
      if (us > entry.heaviestUs) {
        entry.heaviest = id;
        entry.heaviestUs = us;
      }
    }
  }
  const pct = (us: number) => (totalUs > 0 ? Math.round((us / totalUs) * 1000) / 10 : 0);
  const top = [...functions]
    .sort((left, right) => right[1].selfUs - left[1].selfUs)
    .slice(0, PROFILE_TOP_COUNT)
    .map(([frame, entry]): ProfileFunction => {
      const callers: string[] = [];
      let length = 0;
      let current = parent.get(entry.heaviest);
      while (current !== undefined && callers.length < STACK_DEPTH) {
        const caller = label(current);
        if (caller === "(root)") break;
        if (caller !== callers.at(-1)) {
          length += caller.length + STACK_SEPARATOR.length;
          if (length > MAX_STACK_LENGTH) break;
          callers.push(caller);
        }
        current = parent.get(current);
      }
      return { frame, selfPct: pct(entry.selfUs), stack: callers.join(STACK_SEPARATOR) };
    });
  return {
    profiledMs: Math.max(0, Math.round((profile.endTime - profile.startTime) / 1000)),
    busyPct: pct(totalUs - idleUs),
    top,
  };
}

const post = (session: Session, method: string, params?: { interval: number }) =>
  Effect.callback<unknown, AnalyticsOperationFailure>((resume) => {
    try {
      session.post(method, params, (error, result) => {
        resume(error ? Effect.fail(new AnalyticsOperationFailure({ cause: error })) : Effect.succeed(result));
      });
    } catch (cause) {
      resume(Effect.fail(new AnalyticsOperationFailure({ cause })));
    }
  });

const ProfileNode = Schema.Struct({
  id: Schema.Number,
  callFrame: Schema.Struct({
    functionName: Schema.String,
    url: Schema.String,
    lineNumber: Schema.Number,
    columnNumber: Schema.optionalKey(Schema.Number),
  }),
  children: Schema.optionalKey(Schema.Array(Schema.Number)),
});
const decodeStopResult = Schema.decodeUnknownOption(
  Schema.Struct({
    profile: Schema.Struct({
      nodes: Schema.Array(ProfileNode),
      startTime: Schema.Number,
      endTime: Schema.Number,
      samples: Schema.optionalKey(Schema.Array(Schema.Number)),
      timeDeltas: Schema.optionalKey(Schema.Array(Schema.Number)),
    }),
  }),
);

export function decodeProfileStop(result: unknown): CpuProfile | null {
  return Option.getOrNull(decodeStopResult(result))?.profile ?? null;
}

export class MainLoopProfiler {
  #session: Session | null = null;

  get running(): boolean {
    return this.#session !== null;
  }

  readonly start = Effect.fn("MainLoopProfiler.start")(function* (this: MainLoopProfiler) {
    if (this.#session) return;
    const session = new Session();
    this.#session = session;
    yield* Effect.gen(function* () {
      yield* Effect.try({
        try: () => session.connect(),
        catch: (cause) => new AnalyticsOperationFailure({ cause }),
      });
      yield* post(session, "Profiler.enable");
      yield* post(session, "Profiler.setSamplingInterval", { interval: SAMPLING_INTERVAL_US });
      yield* post(session, "Profiler.start");
    }).pipe(Effect.tapError(() => Effect.sync(() => this.discard())));
  });

  readonly stop = Effect.fn("MainLoopProfiler.stop")(function* (this: MainLoopProfiler) {
    const session = this.#session;
    if (!session) return null;
    return yield* post(session, "Profiler.stop").pipe(
      Effect.map(decodeProfileStop),
      Effect.ensuring(Effect.sync(() => this.discard())),
    );
  });

  discard(): void {
    const session = this.#session;
    this.#session = null;
    try {
      session?.disconnect();
    } catch {}
  }
}
