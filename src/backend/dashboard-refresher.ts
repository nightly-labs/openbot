import { execFile } from "node:child_process";
import {
  DASHBOARD_LIMITS,
  type DashboardCard,
  type DashboardCardBody,
  type DashboardRefreshFailure,
  dashboardChartSource,
  decodeDashboardCardBody,
} from "@openbot/contracts/ipc";
import { type DynamicRecord, isDynamicRecord } from "@openbot/contracts/runtime-values";
import { Effect, Result, Semaphore } from "effect";
import type { DashboardStore } from "./dashboard-store";
import { limitProcessOutputDrain, releaseProcessOutput } from "./process-launch";
import { PROVIDER_PROCESS_GROUP, readProcessGroupOutput } from "./provider-process-group";
import { stopWindowsProcessTree } from "./windows-process-tree";

const RUN_TIMEOUT_MS = 20_000;
const OUTPUT_LIMIT = 64 * 1024;
const MAX_RUNNING = 2;
const MAX_BACKOFF_MS = 3_600_000;
const START_SPACING_MS = 500;

export type DashboardRefreshOutcome = "ok" | "gone" | DashboardRefreshFailure;

interface DashboardCommandContext {
  cwd: string | undefined;
  env: NodeJS.ProcessEnv;
}

export interface DashboardCommandRun {
  command: string;
  context: DashboardCommandContext;
  timeout: number;
  signal: AbortSignal;
}

export interface DashboardRefresherSources {
  store: Pick<DashboardStore, "getSnapshot" | "onChanged" | "refresh" | "flush">;
  context: (agentId: string) => Effect.Effect<DashboardCommandContext>;
  runCommand?: (run: DashboardCommandRun) => Promise<string>;
}

interface Slot {
  command: string;
  everySeconds: number;
  nextAt: number;
  failures: number;
  controller: AbortController | null;
  running: Promise<DashboardRefreshOutcome> | null;
}

type CommandFailure = Error & { code?: string | number | null; killed?: boolean };

export function runShellCommand(run: DashboardCommandRun): Promise<string> {
  const { command, context, timeout, signal } = run;
  if (PROVIDER_PROCESS_GROUP)
    return readProcessGroupOutput("/bin/sh", ["-c", command], {
      env: context.env,
      timeout,
      maxBuffer: OUTPUT_LIMIT,
      signal,
      ...(context.cwd === undefined ? {} : { cwd: context.cwd }),
    }).then(({ stdout }) => stdout);
  return runPowerShellCommand(run);
}

function runPowerShellCommand({ command, context, timeout, signal }: DashboardCommandRun): Promise<string> {
  return new Promise((resolve, reject) => {
    let timedOut = false;
    const child = execFile(
      "powershell.exe",
      ["-NoProfile", "-NonInteractive", "-Command", command],
      {
        env: context.env,
        maxBuffer: OUTPUT_LIMIT,
        windowsHide: true,
        encoding: "utf8",
        ...(context.cwd === undefined ? {} : { cwd: context.cwd }),
      },
      (error, stdout) => {
        clearTimeout(timer);
        signal.removeEventListener("abort", stopTree);
        if (!error) return resolve(stdout);
        reject(timedOut ? Object.assign(error, { killed: true }) : error);
      },
    );
    limitProcessOutputDrain(child);
    const stopTree = () => {
      releaseProcessOutput(child);
      void Effect.runPromise(stopWindowsProcessTree(child).pipe(Effect.ignore));
    };
    const timer = setTimeout(() => {
      timedOut = true;
      stopTree();
    }, timeout);
    signal.addEventListener("abort", stopTree, { once: true });
    if (signal.aborted) stopTree();
  });
}

export function dashboardCommandEnvironment(path: string | null): NodeJS.ProcessEnv {
  const environment: NodeJS.ProcessEnv = {};
  for (const [name, value] of Object.entries(process.env)) {
    if (name === "ELECTRON_RUN_AS_NODE" || name.startsWith("OPENBOT_DEV_")) continue;
    environment[name] = value;
  }
  if (path) environment.PATH = path;
  return environment;
}

export function commandFailure(error: unknown): DashboardRefreshFailure {
  const failure: CommandFailure = error instanceof Error ? error : new Error(String(error));
  if (failure instanceof RangeError || failure.code === "ERR_CHILD_PROCESS_STDIO_MAXBUFFER") return "output";
  if (failure.killed) return "timeout";
  if (typeof failure.code === "number") return "exit";
  return "start";
}

function clip(text: string, limit: number): string {
  return text.length > limit ? text.slice(0, limit) : text;
}

function numberJson(output: string): DynamicRecord | null {
  try {
    const input = JSON.parse(output.trim());
    return isDynamicRecord(input) && ("number" in input || "numbers" in input) ? input : null;
  } catch {
    return null;
  }
}

function withNumberAsText(record: DynamicRecord, key: string): DynamicRecord {
  const value = record[key];
  return typeof value === "number" && Number.isFinite(value) ? { ...record, [key]: String(value) } : record;
}

function numberBodyFromJson(input: DynamicRecord): DashboardCardBody | null {
  const { number, numbers, ...rest } = withNumberAsText(input, "number");
  const items = Array.isArray(numbers)
    ? numbers.map((item) => (isDynamicRecord(item) ? withNumberAsText(item, "value") : item))
    : numbers;
  try {
    return decodeDashboardCardBody(
      numbers === undefined ? { kind: "stat", value: number, ...rest } : { kind: "numbers", items, ...rest },
    );
  } catch {
    return null;
  }
}

function dashboardBodyFromOutput(previous: DashboardCardBody, output: string): DashboardCardBody | null {
  switch (previous.kind) {
    case "chart": {
      const source = dashboardChartSource(output).trim();
      return source ? { kind: "chart", source } : null;
    }
    case "numbers": {
      const json = numberJson(output);
      return json ? numberBodyFromJson(json) : null;
    }
    case "stat": {
      const json = output.trimStart().startsWith("{") ? numberJson(output) : null;
      if (json) return numberBodyFromJson(json);
      const [value, caption] = output
        .split(/\r?\n/u)
        .map((line) => line.trim())
        .filter(Boolean);
      if (value === undefined) return null;
      const shownValue = clip(value, DASHBOARD_LIMITS.statValue);
      const shown = caption === undefined ? previous.caption : clip(caption, DASHBOARD_LIMITS.statCaption);
      return shown === undefined
        ? { kind: "stat", value: shownValue }
        : { kind: "stat", value: shownValue, caption: shown };
    }
    case "text": {
      const text = output.trim();
      return text ? { kind: "text", text: clip(text, DASHBOARD_LIMITS.text) } : null;
    }
  }
}

function backoff(everySeconds: number, failures: number): number {
  const interval = everySeconds * 1000;
  return Math.min(interval * 2 ** failures, Math.max(interval, MAX_BACKOFF_MS));
}

export class DashboardRefresher {
  readonly #sources: DashboardRefresherSources;
  readonly #runCommand: (run: DashboardCommandRun) => Promise<string>;
  readonly #commands = Semaphore.makeUnsafe(MAX_RUNNING);
  readonly #slots = new Map<string, Slot>();
  #timer: ReturnType<typeof setTimeout> | null = null;
  #stopListening: (() => void) | null = null;
  #disposed = false;

  constructor(sources: DashboardRefresherSources) {
    this.#sources = sources;
    this.#runCommand = sources.runCommand ?? runShellCommand;
  }

  start(): void {
    if (this.#disposed || this.#stopListening) return;
    this.#stopListening = this.#sources.store.onChanged(() => this.#sync());
    this.#sync();
  }

  runNow(cardId: string): Effect.Effect<DashboardRefreshOutcome> {
    return Effect.promise(() => {
      if (!this.#stopListening) this.#sync();
      const slot = this.#slots.get(cardId);
      if (!slot) return Promise.resolve<DashboardRefreshOutcome>("gone");
      return slot.running ?? this.#start(cardId, slot);
    });
  }

  dispose(): Effect.Effect<void> {
    return Effect.suspend(() => {
      this.#disposed = true;
      this.#stopListening?.();
      this.#stopListening = null;
      if (this.#timer) clearTimeout(this.#timer);
      this.#timer = null;
      for (const slot of this.#slots.values()) slot.controller?.abort();
      this.#slots.clear();
      return this.#sources.store.flush().pipe(Effect.ignore);
    });
  }

  #sync(): void {
    if (this.#disposed) return;
    const now = Date.now();
    let delay = 0;
    const present = new Set<string>();
    for (const card of this.#sources.store.getSnapshot().cards) {
      const command = card.refresh?.command;
      if (!card.refresh || command === undefined) continue;
      present.add(card.id);
      const slot = this.#slots.get(card.id);
      if (slot && slot.command === command && slot.everySeconds === card.refresh.everySeconds) continue;
      slot?.controller?.abort();
      this.#slots.set(card.id, {
        command,
        everySeconds: card.refresh.everySeconds,
        nextAt: now + delay,
        failures: 0,
        controller: null,
        running: null,
      });
      delay += START_SPACING_MS;
    }
    for (const [cardId, slot] of this.#slots) {
      if (present.has(cardId)) continue;
      slot.controller?.abort();
      this.#slots.delete(cardId);
    }
    this.#arm();
  }

  #runningCount(): number {
    let count = 0;
    for (const slot of this.#slots.values()) if (slot.running) count += 1;
    return count;
  }

  #arm(): void {
    if (this.#timer) clearTimeout(this.#timer);
    this.#timer = null;
    if (this.#disposed || this.#runningCount() >= MAX_RUNNING) return;
    let next = Number.POSITIVE_INFINITY;
    for (const slot of this.#slots.values()) if (!slot.running) next = Math.min(next, slot.nextAt);
    if (next === Number.POSITIVE_INFINITY) return;
    this.#timer = setTimeout(() => this.#tick(), Math.max(0, next - Date.now()));
    this.#timer.unref?.();
  }

  #tick(): void {
    this.#timer = null;
    const now = Date.now();
    const due = [...this.#slots]
      .filter(([, slot]) => !slot.running && slot.nextAt <= now)
      .sort(([, left], [, right]) => left.nextAt - right.nextAt);
    for (const [cardId, slot] of due) {
      if (this.#runningCount() >= MAX_RUNNING) break;
      void this.#start(cardId, slot);
    }
    this.#arm();
  }

  #start(cardId: string, slot: Slot): Promise<DashboardRefreshOutcome> {
    const controller = new AbortController();
    slot.controller = controller;
    const running = this.#execute(cardId, slot, controller.signal).finally(() => {
      slot.controller = null;
      slot.running = null;
      if (this.#slots.get(cardId) === slot) this.#arm();
    });
    slot.running = running;
    return running;
  }

  async #execute(cardId: string, slot: Slot, signal: AbortSignal): Promise<DashboardRefreshOutcome> {
    const card = this.#sources.store.getSnapshot().cards.find((candidate) => candidate.id === cardId);
    if (!card || card.refresh?.command !== slot.command) return "gone";
    const outcome = await this.#outcome(card, slot.command, signal);
    if (outcome === "gone" || signal.aborted || this.#slots.get(cardId) !== slot) return "gone";
    if (outcome === "ok") {
      slot.failures = 0;
      slot.nextAt = Date.now() + slot.everySeconds * 1000;
      return outcome;
    }
    slot.failures += 1;
    slot.nextAt = Date.now() + backoff(slot.everySeconds, slot.failures);
    await Effect.runPromise(
      this.#sources.store
        .refresh({ type: "refresh-failed", cardId, command: slot.command, failure: outcome })
        .pipe(Effect.ignore),
    );
    return outcome;
  }

  async #outcome(card: DashboardCard, command: string, signal: AbortSignal): Promise<DashboardRefreshOutcome> {
    const run = Effect.gen({ self: this }, function* () {
      if (signal.aborted) return yield* Effect.fail("gone" as const);
      const context = yield* this.#sources.context(card.agentId);
      if (signal.aborted) return yield* Effect.fail("gone" as const);
      return yield* Effect.tryPromise({
        try: () => this.#runCommand({ command, context, timeout: RUN_TIMEOUT_MS, signal }),
        catch: commandFailure,
      });
    });
    const output = await Effect.runPromise(
      this.#commands.withPermit(run).pipe(
        Effect.catchDefect((error) => Effect.fail(commandFailure(error))),
        Effect.result,
      ),
    );
    if (signal.aborted) return "gone";
    if (Result.isFailure(output)) return output.failure;
    const body = dashboardBodyFromOutput(card.body, output.success);
    if (!body) return "output";
    const saved = await Effect.runPromise(
      this.#sources.store.refresh({ type: "refreshed", cardId: card.id, command, body }).pipe(
        Effect.as(true),
        Effect.orElseSucceed(() => false),
      ),
    );
    return saved ? "ok" : "output";
  }
}
