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
  #waking: Effect.Effect<void> | null = null;

  constructor(options: ComputerUseDisplayAwakeOptions) {
    this.#options = options;
  }

  noteToolCall(): Effect.Effect<void> | null {
    const firstCall = this.#blocker === null;
    if (firstCall) this.#blocker = this.#options.start();
    if (this.#idleRelease) clearTimeout(this.#idleRelease);
    this.#idleRelease = setTimeout(() => this.release(), IDLE_RELEASE_MS);
    this.#idleRelease.unref?.();
    if (firstCall && this.#options.screen.locked()) this.#waking = this.#wake();
    return this.#waking;
  }

  #wake(): Effect.Effect<void> {
    const waking = Effect.runSync(
      Effect.cached(
        macScreenStaysLocked(this.#options.screen).pipe(
          Effect.ensuring(
            Effect.sync(() => {
              if (this.#waking === waking) this.#waking = null;
            }),
          ),
          Effect.asVoid,
        ),
      ),
    );
    return waking;
  }

  turnEnded(): void {
    if (!this.#options.turnRunning()) this.release();
  }

  release(): void {
    if (this.#idleRelease) {
      clearTimeout(this.#idleRelease);
      this.#idleRelease = null;
    }
    this.#waking = null;
    const blocker = this.#blocker;
    if (blocker === null) return;
    this.#blocker = null;
    this.#options.stop(blocker);
  }
}
