import { type DynamicRecord, isDynamicRecord } from "@openbot/contracts/runtime-values";
import { Effect } from "effect";
import { changeCustomWidgetValues } from "./agent/custom-widget-checks";
import type { CustomWidgetRefreshResult, CustomWidgetStore, StoredCustomWidget } from "./custom-widget-store";
import { commandFailure, type DashboardCommandRun, runShellCommand } from "./dashboard-refresher";

const RUN_TIMEOUT_MS = 30_000;
const MAX_RUNNING = 2;
const MAX_BACKOFF_MS = 6 * 3_600_000;
const START_SPACING_MS = 2_000;
const DETAIL_LIMIT = 800;
const OUTPUT_HINT = 'The command must print one JSON line as its last line: {"values": {...}}.';

interface CustomWidgetCommandContext {
  cwd: string | undefined;
  env: NodeJS.ProcessEnv;
}

export interface CustomWidgetRefresherSources {
  store: Pick<CustomWidgetStore, "all" | "find" | "onChanged" | "recordRefresh">;
  context: (agentId: string) => Effect.Effect<CustomWidgetCommandContext>;
  runCommand?: (run: DashboardCommandRun) => Promise<string>;
}

interface Slot {
  command: string;
  everyMinutes: number;
  nextAt: number;
  failures: number;
  controller: AbortController | null;
  running: Promise<CustomWidgetRefreshResult> | null;
}

function clip(text: string): string {
  return text.length > DETAIL_LIMIT ? `${text.slice(0, DETAIL_LIMIT)}…` : text;
}

function jsonRecord(text: string): DynamicRecord | null {
  try {
    const parsed = JSON.parse(text);
    return isDynamicRecord(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function outputValues(output: string): DynamicRecord | null {
  const lines = output
    .split(/\r?\n/u)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
  for (const candidate of [output.trim(), lines.at(-1) ?? ""]) {
    const values = jsonRecord(candidate)?.values;
    if (isDynamicRecord(values)) return values;
  }
  return null;
}

function scheduledCommand(widget: StoredCustomWidget): { command: string; everyMinutes: number } | null {
  const { refresh, refreshCommand } = widget;
  if (refresh?.source !== "command" || !refresh.on || refreshCommand === undefined) return null;
  if (widget.body.layout !== "design") return null;
  return { command: refreshCommand, everyMinutes: refresh.everyMinutes };
}

function lastRunAt(widget: StoredCustomWidget): number | null {
  if (widget.refresh?.source !== "command") return null;
  const times = [widget.refresh.refreshedAt, widget.refresh.failedAt]
    .map((value) => (value === undefined ? Number.NaN : Date.parse(value)))
    .filter((value) => Number.isFinite(value));
  return times.length > 0 ? Math.max(...times) : null;
}

function failureText(error: unknown): string {
  if (!(error instanceof Error)) return String(error);
  const stderr = "stderr" in error && typeof error.stderr === "string" ? error.stderr.trim() : "";
  return stderr ? `${error.message}\n${stderr}` : error.message;
}

function backoff(everyMinutes: number, failures: number): number {
  const interval = everyMinutes * 60_000;
  return Math.min(interval * 2 ** failures, Math.max(interval, MAX_BACKOFF_MS));
}

export class CustomWidgetRefresher {
  readonly #sources: CustomWidgetRefresherSources;
  readonly #runCommand: (run: DashboardCommandRun) => Promise<string>;
  readonly #slots = new Map<string, Slot>();
  readonly #manual = new Map<string, { running: Promise<CustomWidgetRefreshResult>; controller: AbortController }>();
  #timer: ReturnType<typeof setTimeout> | null = null;
  #stopListening: (() => void) | null = null;
  #disposed = false;

  constructor(sources: CustomWidgetRefresherSources) {
    this.#sources = sources;
    this.#runCommand = sources.runCommand ?? runShellCommand;
  }

  start(): void {
    if (this.#disposed || this.#stopListening) return;
    this.#stopListening = this.#sources.store.onChanged(() => this.#sync());
    this.#sync();
  }

  runNow(widgetId: string): Effect.Effect<CustomWidgetRefreshResult> {
    return Effect.promise(() => {
      const slot = this.#slots.get(widgetId);
      if (slot) return slot.running ?? this.#start(widgetId, slot);
      const widget = this.#sources.store.find(widgetId);
      if (!widget) return Promise.resolve<CustomWidgetRefreshResult>({ status: "gone" });
      if (widget.refresh?.source !== "command" || widget.refreshCommand === undefined)
        return Promise.resolve<CustomWidgetRefreshResult>({ status: "unsupported" });
      const manual = this.#manual.get(widgetId);
      if (manual) return manual.running;
      const controller = new AbortController();
      const running = this.#execute(widgetId, widget.refreshCommand, controller.signal).finally(() =>
        this.#manual.delete(widgetId),
      );
      this.#manual.set(widgetId, { running, controller });
      return running;
    });
  }

  dispose(): Effect.Effect<void> {
    return Effect.sync(() => {
      this.#disposed = true;
      this.#stopListening?.();
      this.#stopListening = null;
      if (this.#timer) clearTimeout(this.#timer);
      this.#timer = null;
      for (const slot of this.#slots.values()) slot.controller?.abort();
      this.#slots.clear();
      for (const manual of this.#manual.values()) manual.controller.abort();
      this.#manual.clear();
    });
  }

  #sync(): void {
    if (this.#disposed) return;
    const now = Date.now();
    let delay = 0;
    const present = new Set<string>();
    for (const widget of this.#sources.store.all()) {
      const scheduled = scheduledCommand(widget);
      if (!scheduled) continue;
      present.add(widget.id);
      const slot = this.#slots.get(widget.id);
      if (slot && slot.command === scheduled.command && slot.everyMinutes === scheduled.everyMinutes) continue;
      slot?.controller?.abort();
      delay += START_SPACING_MS;
      const last = lastRunAt(widget);
      this.#slots.set(widget.id, {
        ...scheduled,
        nextAt: Math.max(now + delay, last === null ? 0 : last + scheduled.everyMinutes * 60_000),
        failures: 0,
        controller: null,
        running: null,
      });
    }
    for (const [widgetId, slot] of this.#slots) {
      if (present.has(widgetId)) continue;
      slot.controller?.abort();
      this.#slots.delete(widgetId);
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
    for (const [widgetId, slot] of due) {
      if (this.#runningCount() >= MAX_RUNNING) break;
      void this.#start(widgetId, slot);
    }
    this.#arm();
  }

  #start(widgetId: string, slot: Slot): Promise<CustomWidgetRefreshResult> {
    const controller = new AbortController();
    slot.controller = controller;
    const running = this.#execute(widgetId, slot.command, controller.signal)
      .then((result) => {
        if (this.#slots.get(widgetId) !== slot) return result;
        slot.failures = result.status === "failed" ? slot.failures + 1 : 0;
        slot.nextAt =
          Date.now() +
          (result.status === "failed" ? backoff(slot.everyMinutes, slot.failures) : slot.everyMinutes * 60_000);
        return result;
      })
      .finally(() => {
        slot.controller = null;
        slot.running = null;
        if (this.#slots.get(widgetId) === slot) this.#arm();
      });
    slot.running = running;
    return running;
  }

  async #execute(widgetId: string, command: string, signal: AbortSignal): Promise<CustomWidgetRefreshResult> {
    const widget = this.#sources.store.find(widgetId);
    if (!widget) return { status: "gone" };
    if (widget.refreshCommand !== command) return { status: "stopped" };
    if (widget.body.layout !== "design")
      return this.#failed(widgetId, "output", "Only a widget with a design can refresh its values.");
    let output: string;
    try {
      const context = await Effect.runPromise(this.#sources.context(widget.agentId));
      output = await this.#runCommand({ command, context, timeout: RUN_TIMEOUT_MS, signal });
    } catch (error) {
      if (signal.aborted) return { status: "stopped" };
      return this.#failed(widgetId, commandFailure(error), clip(failureText(error)));
    }
    const raw = outputValues(output);
    if (raw === null) return this.#failed(widgetId, "output", clip(`${OUTPUT_HINT} The output was: ${output.trim()}`));
    if (signal.aborted) return { status: "stopped" };
    const current = this.#sources.store.find(widgetId);
    if (!current) return { status: "gone" };
    if (current.body.layout !== "design" || current.refreshCommand !== command) return { status: "stopped" };
    const at = new Date().toISOString();
    const change = changeCustomWidgetValues(current.body.design, raw);
    if (change.status === "invalid")
      return this.#failed(
        widgetId,
        "output",
        clip([change.summary, ...change.problems.map((problem) => `${problem.path}: ${problem.message}`)].join("\n")),
      );
    return Effect.runPromise(
      this.#sources.store.recordRefresh(widgetId, { at, design: change.design, basedOn: current.updatedAt }).pipe(
        Effect.map(
          (saved): CustomWidgetRefreshResult =>
            saved.updatedAt === at ? { status: "refreshed", widget: saved } : { status: "stopped" },
        ),
        Effect.orElseSucceed(() => ({ status: "gone" }) satisfies CustomWidgetRefreshResult),
      ),
    );
  }

  async #failed(
    widgetId: string,
    failure: Extract<CustomWidgetRefreshResult, { status: "failed" }>["failure"],
    detail: string,
  ): Promise<CustomWidgetRefreshResult> {
    await Effect.runPromise(
      this.#sources.store.recordRefresh(widgetId, { at: new Date().toISOString(), failure }).pipe(Effect.ignore),
    );
    return { status: "failed", failure, detail };
  }
}
