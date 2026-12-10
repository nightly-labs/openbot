import { accessSync, constants } from "node:fs";
import { homedir } from "node:os";

export type LaunchWorkingDirectory = "kept" | "moved-home" | "unusable";

function canOpenWorkingDirectory(): boolean {
  try {
    accessSync(process.cwd(), constants.R_OK | constants.X_OK);
    return true;
  } catch {
    return false;
  }
}

export function leaveUnusableWorkingDirectory(): LaunchWorkingDirectory {
  if (canOpenWorkingDirectory()) return "kept";
  try {
    process.chdir(homedir());
    return "moved-home";
  } catch {
    return "unusable";
  }
}
