import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createOpenBotLogger, toLogValue } from "@openbot/logging";
import { app } from "electron";
import { isMissingFileError } from "../backend/file-errors";
import { APP_BEHAVIOR_PREFERENCE_FILE, gpuTurnedOff } from "./app-behavior-service";

const SOFTWARE_SESSION_ARGUMENT = "--openbot-software-rendering-session";
const RESTART_LOOP_LIMIT = 10;
const RESTART_LOOP_WINDOW_MS = 60_000;
const REPEATED_FAILURE_LIMIT = 6;
const REPEATED_FAILURE_WINDOW_MS = 30 * 60_000;

const logger = createOpenBotLogger("windows-gpu");

export interface ConfigureWindowsGpuOptions {
  ownsInstance: boolean;
  userDataPath?: string;
  server?: boolean;
  platform?: NodeJS.Platform;
  argv?: string[];
}

interface SoftwareRestart {
  whenIdle: () => void;
  now: () => void;
}

export interface WindowsGpuRecovery {
  softwareSession: boolean;
  onSoftwareRestart(restart: SoftwareRestart): void;
  setSessionEnding(ending: boolean): void;
}

let softwareRestartWanted = false;
let gpuChoiceAtStart = true;

export function windowsGpuChoiceAtStart(): boolean {
  return gpuChoiceAtStart;
}

export function windowsGpuRelaunchArguments(): string[] {
  return softwareRestartWanted ? [SOFTWARE_SESSION_ARGUMENT] : [];
}

export function configureWindowsGpu(options: ConfigureWindowsGpuOptions): WindowsGpuRecovery {
  const argv = options.argv ?? process.argv;
  const markerIndex = argv.indexOf(SOFTWARE_SESSION_ARGUMENT);
  if (markerIndex > 0) argv.splice(markerIndex, 1);
  const softwareSession = markerIndex > 0;
  let restart: SoftwareRestart | null = null;
  let quitting = false;
  let sessionEnding = false;
  const recovery: WindowsGpuRecovery = {
    softwareSession,
    onSoftwareRestart(handlers) {
      restart = handlers;
      if (softwareRestartWanted) handlers.whenIdle();
    },
    setSessionEnding(ending) {
      sessionEnding = ending;
    },
  };
  if ((options.platform ?? process.platform) !== "win32") return recovery;
  app.commandLine.appendSwitch("disable-gpu-process-crash-limit");
  const turnedOff =
    !options.server && options.userDataPath !== undefined && gpuTurnedOffInSettings(options.userDataPath);
  gpuChoiceAtStart = !turnedOff;
  const onCpu = softwareSession || turnedOff;
  if (onCpu) {
    app.disableHardwareAcceleration();
    app.commandLine.appendSwitch("enable-unsafe-swiftshader");
    logger.warn(
      softwareSession
        ? "The GPU process stopped many times in the previous run, so this run renders on the CPU."
        : "The graphics card is turned off in Settings, so this run renders on the CPU.",
    );
  }
  if (!options.ownsInstance) return recovery;
  app.once("before-quit", () => {
    quitting = true;
  });
  let recentExits = exitWindow(RESTART_LOOP_WINDOW_MS);
  const repeatedExits = exitWindow(REPEATED_FAILURE_WINDOW_MS);
  app.on("child-process-gone", (_event, details) => {
    if (quitting || sessionEnding || details.type !== "GPU" || details.reason === "clean-exit") return;
    const now = performance.now();
    const restartLoop = recentExits(now) >= RESTART_LOOP_LIMIT;
    const repeatedFailure = repeatedExits(now) >= REPEATED_FAILURE_LIMIT;
    const stopped = `The GPU process stopped (${details.reason}, exit code ${details.exitCode}).`;
    if (onCpu && restartLoop) {
      quitting = true;
      logger.error(`${stopped} It stopped ${RESTART_LOOP_LIMIT} times in 60 s on the CPU too, so OpenBot quits.`);
      app.quit();
      return;
    }
    if (softwareRestartWanted && restartLoop && !onCpu) {
      quitting = true;
      logger.error(
        `${stopped} It still stops ${RESTART_LOOP_LIMIT} times in 60 s, so OpenBot restarts on the CPU now.`,
      );
      if (restart) {
        restart.now();
        return;
      }
      app.relaunch({ args: [...process.argv.slice(1), SOFTWARE_SESSION_ARGUMENT] });
      app.quit();
      return;
    }
    if (onCpu || softwareRestartWanted || !(restartLoop || repeatedFailure)) {
      logger.warn(`${stopped} It starts again.`);
      return;
    }
    softwareRestartWanted = true;
    recentExits = exitWindow(RESTART_LOOP_WINDOW_MS);
    logger.warn(`${stopped} It stops too often, so OpenBot restarts on the CPU when the agents are idle.`);
    restart?.whenIdle();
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

function gpuTurnedOffInSettings(userDataPath: string): boolean {
  try {
    return gpuTurnedOff(JSON.parse(readFileSync(join(userDataPath, APP_BEHAVIOR_PREFERENCE_FILE), "utf8")));
  } catch (error) {
    if (!isMissingFileError(error)) logger.warn("The graphics card setting could not be read.", toLogValue(error));
    return false;
  }
}
