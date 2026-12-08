import { createHash } from "node:crypto";
import { access, mkdir, readdir, rename, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { createOpenBotLogger, toLogValue } from "@openbot/logging";
import { Effect, Schema } from "effect";
import { type BrowserWindow, type NativeImage, shell } from "electron";
import { causeHelpers } from "../backend/effect-boundary";

const logger = createOpenBotLogger("windows-taskbar-icon");

const ICON_FOLDER = "taskbar-icons";
const ICON_SIZES = [16, 24, 32, 48, 64, 128, 256] as const;
const ICO_HEADER_BYTES = 6;
const ICO_ENTRY_BYTES = 16;

interface WindowsTaskbarIconOptions {
  icon: NativeImage | null;
  appId: string;
  executablePath: string;
  userDataPath: string;
  appDataPath: string;
  desktopPath: string;
}

export interface WindowsTaskbarIdentity {
  appId: string;
  executablePath: string;
  iconPath: string;
}

class WindowsTaskbarIconFailure extends Schema.TaggedError<WindowsTaskbarIconFailure>()("WindowsTaskbarIconFailure", {
  cause: Schema.Defect(),
}) {}

const { io: taskbarIconIO, sync: taskbarIconSync } = causeHelpers(WindowsTaskbarIconFailure);

function encodeIco(frames: readonly { size: number; png: Buffer }[]): Buffer {
  const directory = Buffer.alloc(ICO_HEADER_BYTES + ICO_ENTRY_BYTES * frames.length);
  directory.writeUInt16LE(1, 2);
  directory.writeUInt16LE(frames.length, 4);
  let offset = directory.length;
  frames.forEach(({ size, png }, index) => {
    const entry = ICO_HEADER_BYTES + index * ICO_ENTRY_BYTES;
    directory.writeUInt8(size % 256, entry);
    directory.writeUInt8(size % 256, entry + 1);
    directory.writeUInt16LE(1, entry + 4);
    directory.writeUInt16LE(32, entry + 6);
    directory.writeUInt32LE(png.length, entry + 8);
    directory.writeUInt32LE(offset, entry + 12);
    offset += png.length;
  });
  return Buffer.concat([directory, ...frames.map((frame) => frame.png)]);
}

function icoFromImage(image: NativeImage): Buffer {
  return encodeIco(
    ICON_SIZES.map((size) => ({ size, png: image.resize({ width: size, height: size, quality: "best" }).toPNG() })),
  );
}

const writeIconFile = Effect.fn("WindowsTaskbarIcon.writeIconFile")(function* (folder: string, icon: NativeImage) {
  const bytes = yield* taskbarIconSync(() => icoFromImage(icon));
  const path = join(folder, `${createHash("sha256").update(bytes).digest("hex").slice(0, 16)}.ico`);
  if (yield* fileExists(path)) return path;
  const temporaryPath = `${path}.${process.pid}.tmp`;
  yield* taskbarIconIO(() => mkdir(folder, { recursive: true }));
  yield* taskbarIconIO(() => writeFile(temporaryPath, bytes));
  yield* taskbarIconIO(() => rename(temporaryPath, path));
  return path;
});

function fileExists(path: string): Effect.Effect<boolean> {
  return taskbarIconIO(() => access(path)).pipe(
    Effect.as(true),
    Effect.catch(() => Effect.succeed(false)),
  );
}

function samePath(left: string, right: string): boolean {
  return resolve(left).toLowerCase() === resolve(right).toLowerCase();
}

function isInFolder(path: string | undefined, folder: string): boolean {
  return (
    path !== undefined &&
    path !== "" &&
    resolve(path)
      .toLowerCase()
      .startsWith(`${resolve(folder).toLowerCase()}\\`)
  );
}

function isOpenBotShortcutName(name: string): boolean {
  const lowerName = name.toLowerCase();
  return lowerName.endsWith(".lnk") && lowerName.includes("openbot");
}

function shortcutFolders(options: WindowsTaskbarIconOptions): string[] {
  return [
    join(options.appDataPath, "Microsoft", "Windows", "Start Menu", "Programs"),
    options.desktopPath,
    join(options.appDataPath, "Microsoft", "Internet Explorer", "Quick Launch", "User Pinned", "TaskBar"),
  ];
}

const updateShortcutsIn = Effect.fn("WindowsTaskbarIcon.updateShortcutsIn")(function* (
  folder: string,
  options: WindowsTaskbarIconOptions,
  iconFolder: string,
  iconPath: string,
) {
  const names = yield* taskbarIconIO(() => readdir(folder)).pipe(Effect.catch(() => Effect.succeed<string[]>([])));
  let failed = false;
  for (const name of names.filter(isOpenBotShortcutName)) {
    const path = join(folder, name);
    const details = yield* taskbarIconSync(() => shell.readShortcutLink(path)).pipe(
      Effect.catch(() => Effect.succeed(null)),
    );
    if (!details || details.appUserModelId !== options.appId || !samePath(details.target, options.executablePath))
      continue;
    if (options.icon === null && !isInFolder(details.icon, iconFolder)) continue;
    if (details.icon !== undefined && samePath(details.icon, iconPath) && (details.iconIndex ?? 0) === 0) continue;
    const written = yield* taskbarIconSync(() =>
      shell.writeShortcutLink(path, "update", { target: details.target, icon: iconPath, iconIndex: 0 }),
    ).pipe(Effect.catch(() => Effect.succeed(false)));
    if (written) logger.info(`Set the icon of ${path} to ${iconPath}.`);
    else {
      failed = true;
      logger.warn(`Unable to set the icon of ${path}.`);
    }
  }
  return failed;
});

function iconFileNames(folder: string): Effect.Effect<string[]> {
  return taskbarIconIO(() => readdir(folder)).pipe(Effect.catch(() => Effect.succeed<string[]>([])));
}

const removeUnusedIconFiles = Effect.fn("WindowsTaskbarIcon.removeUnusedIconFiles")(function* (
  folder: string,
  keptPath: string | null,
) {
  for (const name of yield* iconFileNames(folder)) {
    const path = join(folder, name);
    if (keptPath !== null && samePath(path, keptPath)) continue;
    yield* taskbarIconIO(() => rm(path, { force: true })).pipe(Effect.ignore);
  }
});

export const applyWindowsTaskbarIcon = Effect.fn("WindowsTaskbarIcon.apply")(function* (
  options: WindowsTaskbarIconOptions,
) {
  const iconFolder = join(options.userDataPath, ICON_FOLDER);
  const result = yield* Effect.result(
    Effect.gen(function* () {
      const iconPath = options.icon === null ? options.executablePath : yield* writeIconFile(iconFolder, options.icon);
      let failed = false;
      for (const folder of shortcutFolders(options)) {
        if (yield* updateShortcutsIn(folder, options, iconFolder, iconPath)) failed = true;
      }
      if (!failed) yield* removeUnusedIconFiles(iconFolder, options.icon === null ? null : iconPath);
      return iconPath;
    }),
  );
  if (result._tag === "Success") return result.success;
  logger.warn("Unable to set the taskbar icon to the logo color.", toLogValue(result.failure.cause));
  return null;
});

export function setWindowTaskbarIdentity(window: BrowserWindow, identity: WindowsTaskbarIdentity): void {
  if (window.isDestroyed()) return;
  try {
    window.setAppDetails({
      appIconPath: identity.iconPath,
      appIconIndex: 0,
      relaunchCommand: `"${identity.executablePath}"`,
      relaunchDisplayName: "OpenBot",
    });
    window.setAppDetails({ appId: identity.appId });
  } catch (error) {
    logger.warn("Unable to set the taskbar icon of a window.", toLogValue(error));
  }
}
