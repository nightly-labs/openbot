import { Effect } from "effect";
import { type MacScreen, macScreenStaysLocked } from "./mac-screen-wake";

const IDLE_RELEASE_MS = 600_000;

export interface ComputerUseDisplayAwakeOptions {
  turnRunning: () => boolean;
  start: () => number;
  stop: (id: number) => void;
  screen: MacScreen;
}

export class ComputerUseDisplayAwake {
  readonly #options: ComputerUseDisplayAwakeOptions;
  #blocker: number | null = null;
  #idleRelease: ReturnType<typeof setTimeout> | null = null;

  constructor(options: ComputerUseDisplayAwakeOptions) {
    this.#options = options;
  }

  noteToolCall(): Effect.Effect<void> | null {
    const firstCall = this.#blocker === null;
    if (firstCall) this.#blocker = this.#options.start();
    if (this.#idleRelease) clearTimeout(this.#idleRelease);
    this.#idleRelease = setTimeout(() => this.release(), IDLE_RELEASE_MS);
    this.#idleRelease.unref?.();
    if (!firstCall || !this.#options.screen.locked()) return null;
    return Effect.asVoid(macScreenStaysLocked(this.#options.screen));
  }

  turnEnded(): void {
    if (!this.#options.turnRunning()) this.release();
  }

  release(): void {
    if (this.#idleRelease) {
      clearTimeout(this.#idleRelease);
      this.#idleRelease = null;
    }
    const blocker = this.#blocker;
    if (blocker === null) return;
    this.#blocker = null;
    this.#options.stop(blocker);
  }
}
