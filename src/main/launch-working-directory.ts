import { accessSync, constants } from "node:fs";
import { homedir } from "node:os";

export type LaunchWorkingDirectory = "kept" | "moved-home" | "unusable";

function currentDirectory(): string | null {
  try {
    return process.cwd();
  } catch {
    return null;
  }
}

function canEnter(directory: string): boolean {
  try {
    accessSync(directory, constants.R_OK | constants.X_OK);
    return true;
  } catch {
    return false;
  }
}

export function leaveUnusableLaunchDirectory(home: string = homedir()): LaunchWorkingDirectory {
  const current = currentDirectory();
  if (current !== null && canEnter(current)) return "kept";
  try {
    process.chdir(home);
    return "moved-home";
  } catch {
    return "unusable";
  }
}
