import { createOpenBotLogger } from "@openbot/logging";
import { app, powerMonitor } from "electron";

const SOFTWARE_SESSION_ARGUMENT = "--openbot-software-rendering-session";
const RESTART_LOOP_LIMIT = 10;
const RESTART_LOOP_WINDOW_MS = 60_000;
const REPEATED_FAILURE_LIMIT = 6;
const REPEATED_FAILURE_WINDOW_MS = 30 * 60_000;

const logger = createOpenBotLogger("windows-gpu");

export interface ConfigureWindowsGpuOptions {
  ownsInstance: boolean;
  platform?: NodeJS.Platform;
  argv?: string[];
}

export interface WindowsGpuRecovery {
  softwareSession: boolean;
  onSoftwareRestart(request: () => void): void;
}

let softwareRestartWanted = false;

export function windowsGpuRelaunchArguments(): string[] {
  return softwareRestartWanted ? [SOFTWARE_SESSION_ARGUMENT] : [];
}

export function configureWindowsGpu(options: ConfigureWindowsGpuOptions): WindowsGpuRecovery {
  const argv = options.argv ?? process.argv;
  const markerIndex = argv.indexOf(SOFTWARE_SESSION_ARGUMENT);
  if (markerIndex > 0) argv.splice(markerIndex, 1);
  const softwareSession = markerIndex > 0;
  let requestRestart: (() => void) | null = null;
  const recovery: WindowsGpuRecovery = {
    softwareSession,
    onSoftwareRestart(request) {
      requestRestart = request;
      if (softwareRestartWanted) request();
    },
  };
  if ((options.platform ?? process.platform) !== "win32") return recovery;
  app.commandLine.appendSwitch("disable-gpu-process-crash-limit");
  if (softwareSession) {
    app.disableHardwareAcceleration();
    logger.warn("The GPU process stopped many times in the previous run, so this run renders on the CPU.");
  }
  if (!options.ownsInstance) return recovery;
  let stopping = false;
  const stop = () => {
    stopping = true;
  };
  app.once("before-quit", stop);
  void app.whenReady().then(() => powerMonitor.on("shutdown", stop));
  const recentExits = exitWindow(RESTART_LOOP_WINDOW_MS);
  const repeatedExits = exitWindow(REPEATED_FAILURE_WINDOW_MS);
  app.on("child-process-gone", (_event, details) => {
    if (stopping || details.type !== "GPU" || details.reason === "clean-exit") return;
    const now = performance.now();
    const restartLoop = recentExits(now) >= RESTART_LOOP_LIMIT;
    const repeatedFailure = repeatedExits(now) >= REPEATED_FAILURE_LIMIT;
    const stopped = `The GPU process stopped (${details.reason}, exit code ${details.exitCode}).`;
    if (softwareSession && restartLoop) {
      stopping = true;
      logger.error(`${stopped} It stopped ${RESTART_LOOP_LIMIT} times in 60 s on the CPU too, so OpenBot quits.`);
      app.quit();
      return;
    }
    if (softwareSession || softwareRestartWanted || !(restartLoop || repeatedFailure)) {
      logger.warn(`${stopped} It starts again.`);
      return;
    }
    softwareRestartWanted = true;
    logger.warn(`${stopped} It stops too often, so OpenBot restarts on the CPU when the agents are idle.`);
    requestRestart?.();
  });
  return recovery;
}

function exitWindow(windowMs: number): (now: number) => number {
  const exits: number[] = [];
  return (now) => {
    while (exits.length > 0 && now - (exits[0] ?? now) >= windowMs) exits.shift();
    exits.push(now);
    return exits.length;
  };
}
