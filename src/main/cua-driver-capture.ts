import { type DynamicRecord, isDynamicRecord } from "@openbot/contracts/runtime-values";
import { sourceText } from "@openbot/i18n/source";

type Target = "desktop" | "window";

function desktopFailure(answer: DynamicRecord, result: DynamicRecord | null): string | null {
  const item = result?.isError === true && Array.isArray(result.content) ? result.content[0] : null;
  const text = answer.ok === false ? answer.error : isDynamicRecord(item) ? item.text : null;
  return typeof text === "string" && text.startsWith("Desktop screenshot failed: ") ? text : null;
}

function reportFailure(result: DynamicRecord, report: DynamicRecord): DynamicRecord | null {
  if (!Array.isArray(report.checks) || report.schema_version !== "1" || !Array.isArray(result.content)) return null;
  const check = report.checks.find((entry) => isDynamicRecord(entry) && entry.name === "screen_capture_capability");
  if (!isDynamicRecord(check) || check.status !== "skip") return null;
  const message = sourceText("error.agent.screenCaptureFailed");
  const checks = report.checks.map((entry) => (entry === check ? { ...check, status: "fail", message } : entry));
  const overall = report.overall === "ok" ? "degraded" : report.overall;
  const content = result.content.map((item) => {
    if (!isDynamicRecord(item) || item.type !== "text" || typeof item.text !== "string") return item;
    const text = item.text
      .replace(/^✅ (cua-driver .* — )ok$/mu, "⚠️ $1degraded")
      .replace(/^ {2}⏭ screen_capture_capability: .*$/mu, `  ❌ screen_capture_capability: ${message}`);
    return { ...item, text };
  });
  return { ...result, content, structuredContent: { ...report, checks, overall } };
}

export class MacCaptureHealth {
  readonly #failed = new Set<Target>();
  readonly #blocked = new Set<Target>();
  readonly #attempted = new Set<Target>();
  readonly #schedule: () => void;

  constructor(schedule: () => void) {
    this.#schedule = schedule;
  }

  get needsRestart(): boolean {
    return this.#blocked.size > 0;
  }

  reset(recovering: boolean): void {
    if (recovering) {
      for (const target of this.#failed) this.#attempted.add(target);
    } else this.#attempted.clear();
    this.#blocked.clear();
    this.#failed.clear();
  }

  observe(tool: string | undefined, answer: DynamicRecord): DynamicRecord | null {
    const result = answer.ok === true && isDynamicRecord(answer.result) ? answer.result : null;
    const data = isDynamicRecord(result?.structuredContent) ? result.structuredContent : null;
    if (tool === "health_report") {
      const updated = result && data && this.#failed.size ? reportFailure(result, data) : null;
      return updated ? { ...answer, result: updated } : null;
    }
    if (tool !== "get_window_state" && tool !== "get_desktop_state" && tool !== "run_steps") return null;
    const observation = tool === "run_steps" && isDynamicRecord(data?.observation) ? data.observation : null;
    const state = observation && isDynamicRecord(observation.state) ? observation.state : data;
    const target = tool === "get_desktop_state" ? "desktop" : "window";
    const error = state?.screenshot_error;
    const reason =
      target === "desktop"
        ? desktopFailure(answer, result)
        : isDynamicRecord(error) && error.code === "px_capture_unavailable"
          ? error.reason
          : null;
    if (typeof reason === "string") {
      const blocked = /a timed-out ScreenCaptureKit worker is still blocked after \d+ ms/u.test(reason);
      if (!blocked && !/ScreenCaptureKit capture timed out after \d+ ms/u.test(reason)) return null;
      this.#failed.add(target);
      if (blocked && !this.#attempted.has(target)) {
        this.#blocked.add(target);
        this.#schedule();
      }
    } else if (typeof state?.screenshot_width === "number" && state.screenshot_width > 0 && !error) {
      this.#failed.delete(target);
      this.#blocked.delete(target);
      this.#attempted.delete(target);
    }
    return null;
  }
}
