import { lstatSync, readlinkSync, renameSync, rmSync, symlinkSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { createOpenBotLogger, toLogValue } from "@openbot/logging";
import { Effect } from "effect";

const logger = createOpenBotLogger("linux-appimage-launcher");

const LAUNCHER_DIRECTORY_NAME = "openbot";
const LAUNCHER_FILE_NAME = "OpenBot.AppImage";

export function dataDirectoryOf(environment: NodeJS.ProcessEnv, homeDirectory?: string): string {
  return environment.XDG_DATA_HOME?.trim() || join(homeDirectory ?? homedir(), ".local", "share");
}

export function appImageLauncherPath(dataDirectory: string): string {
  return join(dataDirectory, LAUNCHER_DIRECTORY_NAME, LAUNCHER_FILE_NAME);
}

export function pointLauncherAt(launcher: string, target: string): void {
  const staging = `${launcher}.${process.pid}.tmp`;
  rmSync(staging, { force: true });
  symlinkSync(target, staging);
  try {
    renameSync(staging, launcher);
  } catch (error) {
    rmSync(staging, { force: true });
    throw error;
  }
}

export function launcherState(launcher: string): "missing" | "link" | "other" {
  try {
    return lstatSync(launcher).isSymbolicLink() ? "link" : "other";
  } catch {
    return "missing";
  }
}

export function retargetAppImageLauncher(target: string, environment: NodeJS.ProcessEnv): Effect.Effect<void> {
  const launcher = appImageLauncherPath(dataDirectoryOf(environment));
  const updatedAppImage = environment.APPIMAGE?.trim();
  return Effect.try(() => {
    if (!updatedAppImage || launcherState(launcher) !== "link" || readlinkSync(launcher) !== updatedAppImage) return;
    pointLauncherAt(launcher, target);
    logger.info(`Pointed the launcher at ${launcher} to the updated AppImage.`);
  }).pipe(
    Effect.catch((failure) =>
      Effect.sync(() => logger.warn("Unable to point the launcher to the updated AppImage.", toLogValue(failure))),
    ),
  );
}
