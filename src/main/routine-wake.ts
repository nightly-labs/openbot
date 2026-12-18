export interface RoutineWakeOptions {
  routines: { suspendRoutines(): void; resumeRoutines(): void };
  isOnline: () => boolean;
  pollMs?: number;
  onlineReads?: number;
  maxWaitMs?: number;
  minAwakeMs?: number;
}

const LOST_RESUME_MS = 10 * 60_000;

export class RoutineWake {
  readonly #routines: RoutineWakeOptions["routines"];
  readonly #isOnline: () => boolean;
  readonly #pollMs: number;
  readonly #onlineReads: number;
  readonly #maxWaitMs: number;
  readonly #minAwakeMs: number;
  #poll: NodeJS.Timeout | null = null;
  #lostResume: NodeJS.Timeout | null = null;

  constructor(options: RoutineWakeOptions) {
    this.#routines = options.routines;
    this.#isOnline = options.isOnline;
    this.#pollMs = options.pollMs ?? 2_000;
    this.#onlineReads = options.onlineReads ?? 2;
    this.#maxWaitMs = options.maxWaitMs ?? 120_000;
    this.#minAwakeMs = options.minAwakeMs ?? (process.platform === "darwin" ? 60_000 : 0);
  }

  suspend(): void {
    this.dispose();
    this.#routines.suspendRoutines();
    this.#lostResume = setTimeout(() => this.#resumeWhenOnline(this.#lostResumeWaitMs()), LOST_RESUME_MS);
    this.#lostResume.unref?.();
  }

  resume(): void {
    this.#resumeWhenOnline(this.#maxWaitMs);
  }

  #lostResumeWaitMs(): number {
    return process.platform === "darwin" ? Number.POSITIVE_INFINITY : this.#maxWaitMs;
  }

  #resumeWhenOnline(maxWaitMs: number): void {
    this.dispose();
    const wokeAt = performance.now();
    const deadline = wokeAt + Math.max(maxWaitMs, this.#minAwakeMs);
    const awakeLongEnoughAt = wokeAt + this.#minAwakeMs;
    let reads = 0;
    const check = () => {
      const now = performance.now();
      if (now >= awakeLongEnoughAt) reads = this.#isOnline() ? reads + 1 : 0;
      if (reads >= this.#onlineReads || now >= deadline) {
        this.#poll = null;
        this.#routines.resumeRoutines();
        return;
      }
      this.#poll = setTimeout(check, this.#pollMs);
      this.#poll.unref?.();
    };
    check();
  }

  dispose(): void {
    if (this.#poll) clearTimeout(this.#poll);
    this.#poll = null;
    if (this.#lostResume) clearTimeout(this.#lostResume);
    this.#lostResume = null;
  }
}
