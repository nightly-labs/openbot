import { createHistogram, performance, type RecordableHistogram } from "node:perf_hooks";

const NS_PER_MS = 1e6;

export class EventLoopDelayMonitor {
  readonly #resolutionMs: number;
  readonly #histogram: RecordableHistogram = createHistogram();
  #timer: NodeJS.Timeout | null = null;
  #previousAt: number | null = null;

  constructor(resolutionMs: number) {
    this.#resolutionMs = resolutionMs;
  }

  get count(): number {
    return this.#histogram.count;
  }

  get max(): number {
    return this.#histogram.max;
  }

  percentile(percentile: number): number {
    return this.#histogram.percentile(percentile);
  }

  enable(): boolean {
    if (this.#timer) return false;
    this.#timer = setInterval(this.#tick, this.#resolutionMs);
    this.#timer.unref();
    return true;
  }

  disable(): boolean {
    if (!this.#timer) return false;
    clearInterval(this.#timer);
    this.#timer = null;
    this.#previousAt = null;
    return true;
  }

  reset(): void {
    this.#histogram.reset();
    this.#previousAt = null;
  }

  readonly #tick = () => {
    const now = performance.now();
    const previousAt = this.#previousAt;
    this.#previousAt = now;
    if (previousAt === null || now <= previousAt) return;
    this.#histogram.record(Math.max(1, Math.round((now - previousAt) * NS_PER_MS)));
  };
}
