import { spawn } from "node:child_process";

const CAFFEINATE_PATH = "/usr/bin/caffeinate";
export const UPDATE_RESTART_WAKE_HOLD_SECONDS = 300;

export interface UpdateRestartWakeHoldOptions {
  platform: NodeJS.Platform;
  keptAwake: boolean;
  onError: (error: Error) => void;
  command?: string;
}

export function holdWakeOverUpdateRestart(options: UpdateRestartWakeHoldOptions): boolean {
  if (options.platform !== "darwin" || !options.keptAwake) return false;
  try {
    const child = spawn(
      options.command ?? CAFFEINATE_PATH,
      ["-i", "-s", "-t", String(UPDATE_RESTART_WAKE_HOLD_SECONDS)],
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
