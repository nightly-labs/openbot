import { spawn } from "node:child_process";

const CAFFEINATE_PATH = "/usr/bin/caffeinate";
const INSTALL_AND_RELAUNCH_MARGIN_SECONDS = 120;

export function updateRestartWakeHoldSeconds(shutdownDeadlineMs: number): number {
  return Math.ceil(shutdownDeadlineMs / 1_000) + INSTALL_AND_RELAUNCH_MARGIN_SECONDS;
}

export interface UpdateRestartWakeHoldOptions {
  platform: NodeJS.Platform;
  keptAwake: boolean;
  shutdownDeadlineMs: number;
  onError: (error: Error) => void;
  command?: string;
}

export function holdWakeOverUpdateRestart(options: UpdateRestartWakeHoldOptions): boolean {
  if (options.platform !== "darwin" || !options.keptAwake) return false;
  try {
    const child = spawn(
      options.command ?? CAFFEINATE_PATH,
      ["-i", "-s", "-t", String(updateRestartWakeHoldSeconds(options.shutdownDeadlineMs))],
      { detached: true, stdio: "ignore" },
    );
    child.once("error", options.onError);
    child.unref();
    return true;
  } catch (error) {
    options.onError(error instanceof Error ? error : new Error(String(error)));
    return false;
  }
}
