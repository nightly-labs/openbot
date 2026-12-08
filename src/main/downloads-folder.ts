import { mkdir, stat } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { sourceText } from "@openbot/i18n/source";
import { createOpenBotLogger, toLogValue } from "@openbot/logging";
import { app } from "electron";

const logger = createOpenBotLogger("downloads-folder");

function systemDownloadsFolder(): string | null {
  try {
    return app.getPath("downloads");
  } catch (cause) {
    logger.warn(
      "The system did not give the Downloads folder. OpenBot uses the home Downloads folder.",
      toLogValue(cause),
    );
    return null;
  }
}

function homeDownloadsFolder(): string {
  return join(homedir(), "Downloads");
}

async function isFolder(path: string): Promise<boolean> {
  return stat(path).then(
    (info) => info.isDirectory(),
    () => false,
  );
}

export async function downloadsSaveDialogPath(fileName: string): Promise<string> {
  const system = systemDownloadsFolder();
  if (system) return join(system, fileName);
  const fallback = homeDownloadsFolder();
  return (await isFolder(fallback)) ? join(fallback, fileName) : fileName;
}

export async function downloadsFolderForSave(): Promise<string> {
  const system = systemDownloadsFolder();
  if (system) return system;
  const fallback = homeDownloadsFolder();
  try {
    await mkdir(fallback, { recursive: true });
  } catch (cause) {
    logger.warn("OpenBot could not make the home Downloads folder.", toLogValue(cause));
    throw new Error(sourceText("error.attachment.downloadsUnavailable"));
  }
  return fallback;
}
