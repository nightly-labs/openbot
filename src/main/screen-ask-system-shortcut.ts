import { spawn } from "node:child_process";
import { SCREEN_ASK_COMMAND_ARGUMENT, type ScreenAskSystemShortcut } from "@openbot/contracts/ipc";
import { createOpenBotLogger, toLogValue } from "@openbot/logging";
import { app } from "electron";
import { findLinuxProgram } from "./external-link-opener";
import { startOutsideOwnMount } from "./linux-appimage-relaunch";
import { currentDesktopNames } from "./linux-tiling-desktop";

const logger = createOpenBotLogger("screen-ask");

const KEYBOARD_SETTINGS = [
  { desktop: "gnome", program: "gnome-control-center", args: ["keyboard"] },
  { desktop: "kde", program: "systemsettings", args: ["kcm_keys"] },
] as const;

function shellWord(value: string): string {
  return /^[\w@%+=:,./-]+$/.test(value) ? value : `'${value.replaceAll("'", `'"'"'`)}'`;
}

function keyboardSettings(environment: NodeJS.ProcessEnv) {
  const desktops = currentDesktopNames(environment);
  const entry = KEYBOARD_SETTINGS.find((candidate) => desktops.includes(candidate.desktop));
  const program = entry ? findLinuxProgram([entry.program]) : null;
  return entry && program ? { program, args: [...entry.args] } : null;
}

export function screenAskSystemShortcut(environment: NodeJS.ProcessEnv = process.env): ScreenAskSystemShortcut {
  const launcher = environment.APPIMAGE?.trim() || process.execPath;
  const words = app.isPackaged ? [launcher] : [process.execPath, app.getAppPath()];
  return {
    command: [...words, SCREEN_ASK_COMMAND_ARGUMENT].map(shellWord).join(" "),
    settings: keyboardSettings(environment) !== null,
  };
}

export function openKeyboardSettings(environment: NodeJS.ProcessEnv = process.env): void {
  const settings = keyboardSettings(environment);
  if (!settings) return;
  const start = startOutsideOwnMount(settings.program, settings.args, environment);
  try {
    const child = spawn(start.command, start.args, { detached: true, stdio: "ignore", env: start.env });
    child.on("error", (error) => logger.warn("Could not open the keyboard settings.", toLogValue(error)));
    child.unref();
  } catch (error) {
    logger.warn("Could not open the keyboard settings.", toLogValue(error));
  }
}
