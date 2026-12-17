import { win32 } from "node:path";
import { createOpenBotLogger } from "@openbot/logging";

const logger = createOpenBotLogger("provider-runtime");

let reported = false;

export function windowsPowerShellPathEnv(
  environment: NodeJS.ProcessEnv,
  platform: NodeJS.Platform = process.platform,
): Record<string, string> {
  if (platform !== "win32") return {};
  const key = Object.keys(environment).findLast((name) => name.toUpperCase() === "PATH") ?? "Path";
  const path = environment[key] ?? "";
  const systemRoot = Object.entries(environment).findLast(([name]) => name.toUpperCase() === "SYSTEMROOT")?.[1];
  const folder = win32.join(systemRoot || "C:\\Windows", "System32", "WindowsPowerShell", "v1.0");
  if (path.split(win32.delimiter).some((entry) => sameFolder(entry, folder))) return {};
  if (!reported) logger.info("An agent gets the Windows PowerShell folder, because PATH does not have it.");
  reported = true;
  return { [key]: [path.replace(/;+$/u, ""), folder].filter(Boolean).join(win32.delimiter) };
}

function sameFolder(entry: string, folder: string): boolean {
  const normalized = entry
    .trim()
    .replace(/^"(.*)"$/u, "$1")
    .replace(/[\\/]+$/u, "");
  return normalized.length > 0 && win32.normalize(normalized).toLowerCase() === folder.toLowerCase();
}
