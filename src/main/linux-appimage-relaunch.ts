import { spawn } from "node:child_process";
import { dirname } from "node:path";
import { createOpenBotLogger, toLogValue } from "@openbot/logging";
import type { App } from "electron";
import { runsFromOwnMount } from "./linux-appimage-crashpad";

const logger = createOpenBotLogger("linux-appimage-relaunch");

const CLOSE_INHERITED_DESCRIPTORS =
  'for fd in $(cd /proc/self/fd && echo *); do case $fd in *[!0-9]*|[012]) ;; *) eval "exec $fd>&-" ;; esac; done';

const START_AFTER_PARENT_EXIT = [
  CLOSE_INHERITED_DESCRIPTORS,
  'while read -r _ _ _ parent _ </proc/self/stat && [ "$parent" = "$1" ]; do sleep 0.1; done',
  'shift; exec "$@"',
].join("\n");

const START_NOW = [CLOSE_INHERITED_DESCRIPTORS, 'exec "$@"'].join("\n");

function withoutMountEntries(environment: NodeJS.ProcessEnv, mount: string): NodeJS.ProcessEnv {
  const inMount = (entry: string) => entry === mount || entry.startsWith(`${mount}/`);
  const cleaned: NodeJS.ProcessEnv = { ...environment };
  for (const [name, value] of Object.entries(environment)) {
    const entries = value?.split(":") ?? [];
    if (!entries.some(inMount)) continue;
    const kept = entries.filter((entry) => !inMount(entry)).join(":");
    if (kept) cleaned[name] = kept;
    else delete cleaned[name];
  }
  return cleaned;
}

function ownAppImageMount(): string | null {
  const mount = dirname(process.execPath);
  if (process.platform !== "linux" || !process.env.APPIMAGE?.trim() || !runsFromOwnMount(mount)) return null;
  return mount;
}

interface AppImageStart {
  command: string;
  args: string[];
  env: NodeJS.ProcessEnv | undefined;
}

export function startOutsideOwnMount(
  command: string,
  args: string[],
  env: NodeJS.ProcessEnv | undefined,
): AppImageStart {
  const mount = ownAppImageMount();
  if (!mount) return { command, args, env };
  return {
    command: "bash",
    args: ["-p", "-c", START_NOW, "bash", command, ...args],
    env: withoutMountEntries(env ?? process.env, mount),
  };
}

export function relaunchApp(app: Pick<App, "relaunch">, args: string[]): void {
  const appImage = process.env.APPIMAGE?.trim();
  const mount = ownAppImageMount();
  if (!appImage || !mount) {
    app.relaunch({ args });
    return;
  }
  try {
    const helper = spawn(
      "bash",
      ["-p", "-c", START_AFTER_PARENT_EXIT, "bash", String(process.pid), appImage, ...args],
      { detached: true, stdio: "ignore", env: withoutMountEntries(process.env, mount) },
    );
    helper.on("error", (error) => {
      logger.warn("The AppImage relaunch helper did not start.", toLogValue(error));
      app.relaunch({ args });
    });
    helper.unref();
  } catch (error) {
    logger.warn("The AppImage relaunch helper did not start.", toLogValue(error));
    app.relaunch({ args });
  }
}
