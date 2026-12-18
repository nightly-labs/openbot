import { spawn } from "node:child_process";

const IDLE_RELEASE_MS = 600_000;
const CAFFEINATE_PATH = "/usr/bin/caffeinate";

export type ReleaseDisplayHold = () => void;

export interface ComputerUseDisplayAwakeOptions {
  turnRunning: () => boolean;
  hold: (ended: () => void) => ReleaseDisplayHold;
}

export function caffeinateDisplayHold(onError: (error: Error) => void, { wakeDisplay = false } = {}) {
  const assertions = wakeDisplay ? ["-d", "-u"] : ["-d"];
  return (ended: () => void): ReleaseDisplayHold => {
    const child = spawn(CAFFEINATE_PATH, [...assertions, "-w", String(process.pid)], { stdio: "ignore" });
    child.once("error", (error) => {
      onError(error);
      ended();
    });
    child.once("exit", ended);
    child.unref();
    return () => {
      if (child.exitCode === null && child.signalCode === null) child.kill();
    };
  };
}

export class ComputerUseDisplayAwake {
  readonly #options: ComputerUseDisplayAwakeOptions;
  #releaseHold: ReleaseDisplayHold | null = null;
  #idleRelease: ReturnType<typeof setTimeout> | null = null;

  constructor(options: ComputerUseDisplayAwakeOptions) {
    this.#options = options;
  }

  noteToolCall(): void {
    if (this.#releaseHold === null) this.#startHold();
    if (this.#idleRelease) clearTimeout(this.#idleRelease);
    this.#idleRelease = setTimeout(() => this.release(), IDLE_RELEASE_MS);
    this.#idleRelease.unref?.();
  }

  turnEnded(): void {
    if (!this.#options.turnRunning()) this.release();
  }

  release(): void {
    if (this.#idleRelease) {
      clearTimeout(this.#idleRelease);
      this.#idleRelease = null;
    }
    const releaseHold = this.#releaseHold;
    if (releaseHold === null) return;
    this.#releaseHold = null;
    releaseHold();
  }

  #startHold(): void {
    let releaseHold: ReleaseDisplayHold | null = null;
    releaseHold = this.#options.hold(() => {
      if (releaseHold !== null && this.#releaseHold === releaseHold) this.#releaseHold = null;
    });
    this.#releaseHold = releaseHold;
  }
}
