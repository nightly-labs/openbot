import { readFile } from "node:fs/promises";
import { isDynamicRecord, isNumber } from "@openbot/contracts/runtime-values";
import { Deferred, Effect } from "effect";
import type { BrowserWindow, Rectangle, Screen } from "electron";
import { writeJsonFileAtomically } from "../backend/atomic-json-file";
import { isMissingFileError } from "../backend/file-errors";
import { NARROWEST_DESKTOP_LAYOUT_WIDTH } from "./linux-tiling-desktop";
import { type RemoteWorkflowError, remoteCall, remoteDecode, toRemoteWorkflowError } from "./remote-service-effects";

interface WindowSize {
  width: number;
  height: number;
}

interface MainWindowPresentationTarget {
  isMinimized(): boolean;
  restore(): void;
  hide(): void;
  show(): void;
  focus(): void;
}

export async function ensureMacApplicationPresence(
  platform: NodeJS.Platform,
  setActivationPolicy: (policy: "regular") => void,
  showDock: () => Promise<void>,
): Promise<void> {
  if (platform !== "darwin") return;
  setActivationPolicy("regular");
  await showDock();
}

export function presentMainWindow(
  window: MainWindowPresentationTarget,
  platform: NodeJS.Platform,
  showApplication: () => void,
  waylandWindows: boolean,
): void {
  if (platform === "darwin") showApplication();
  if (window.isMinimized()) {
    window.restore();
    if (waylandWindows) window.hide();
  }
  window.show();
  window.focus();
}

export interface SecondLaunchState {
  sessionEnding: boolean;
  quitting: boolean;
  hasMainWindow: boolean;
  started: boolean;
}

export type SecondLaunchResponse = "present" | "reopen" | "relaunch" | "ignore";

export function secondLaunchResponse(state: SecondLaunchState): SecondLaunchResponse {
  if (state.sessionEnding) return "ignore";
  if (state.quitting) return "relaunch";
  if (state.hasMainWindow) return "present";
  return state.started ? "reopen" : "ignore";
}

export const readMainWindowBounds = Effect.fn("MainWindow.readBounds")(
  function* (path: string) {
    const raw = yield* remoteCall(() => readFile(path, "utf8"));
    const parsed = yield* remoteDecode(() => JSON.parse(raw));
    if (
      !isDynamicRecord(parsed) ||
      parsed.version !== 1 ||
      !isNumber(parsed.x) ||
      !isNumber(parsed.y) ||
      !isNumber(parsed.width) ||
      !isNumber(parsed.height) ||
      !Number.isFinite(parsed.x) ||
      !Number.isFinite(parsed.y) ||
      !Number.isFinite(parsed.width) ||
      !Number.isFinite(parsed.height) ||
      parsed.width <= 0 ||
      parsed.height <= 0
    ) {
      return null;
    }
    return {
      x: Math.round(parsed.x),
      y: Math.round(parsed.y),
      width: Math.round(parsed.width),
      height: Math.round(parsed.height),
    };
  },
  Effect.catch((error) =>
    isMissingFileError(error.cause) || error.cause instanceof SyntaxError ? Effect.succeed(null) : Effect.fail(error),
  ),
);

export const writeMainWindowBounds = Effect.fn("MainWindow.writeBounds")(function* (path: string, bounds: Rectangle) {
  yield* writeJsonFileAtomically(path, { version: 1, ...bounds }).pipe(toRemoteWorkflowError);
});

interface MainWindowBoundsSource {
  isDestroyed(): boolean;
  getNormalBounds(): Rectangle;
}

export interface MainWindowBoundsDependencies {
  getMainWindow: () => MainWindowBoundsSource | null;
  readBounds: () => Effect.Effect<Rectangle | null, RemoteWorkflowError>;
  writeBounds: (bounds: Rectangle) => Effect.Effect<void, RemoteWorkflowError>;
  reportError: (message: string, error: unknown) => void;
}

export interface MainWindowBoundsRecorder {
  restoreMainWindowBounds: () => Effect.Effect<void>;
  currentMainWindowBounds: () => Rectangle | null;
  rememberMainWindowBounds: (bounds: Rectangle) => void;
  flushMainWindowBounds: () => Effect.Effect<void, RemoteWorkflowError>;
}

const BOUNDS_WRITE_DELAY_MS = 250;

export function createMainWindowBoundsRecorder({
  getMainWindow,
  readBounds,
  writeBounds,
  reportError,
}: MainWindowBoundsDependencies): MainWindowBoundsRecorder {
  let bounds: Rectangle | null = null;
  let writeTimer: ReturnType<typeof setTimeout> | null = null;
  let write: Deferred.Deferred<void, RemoteWorkflowError> | null = null;

  function queueWrite(): Effect.Effect<void, RemoteWorkflowError> {
    return Effect.suspend(() => {
      if (!bounds) return write ? Deferred.await(write) : Effect.void;
      const pending = { ...bounds };
      const previous = write;
      const done = Deferred.makeUnsafe<void, RemoteWorkflowError>();
      write = done;
      return (previous ? Deferred.await(previous) : Effect.void).pipe(
        Effect.catch((error) =>
          Effect.sync(() => reportError("Unable to save the previous main window position:", error.cause)),
        ),
        Effect.andThen(writeBounds(pending)),
        Effect.onExit((exit) => Deferred.done(done, exit)),
        Effect.uninterruptible,
      );
    });
  }

  return {
    restoreMainWindowBounds: () =>
      readBounds().pipe(
        Effect.catch((error) =>
          Effect.sync(() => {
            reportError("Unable to restore the main window position:", error.cause);
            return null;
          }),
        ),
        Effect.flatMap((restored) =>
          Effect.sync(() => {
            bounds = restored;
          }),
        ),
      ),
    currentMainWindowBounds: () => bounds,
    rememberMainWindowBounds(next) {
      bounds = { ...next };
      if (writeTimer) clearTimeout(writeTimer);
      writeTimer = setTimeout(() => {
        writeTimer = null;
        Effect.runFork(
          queueWrite().pipe(
            Effect.catch((error) =>
              Effect.sync(() => reportError("Unable to save the main window position:", error.cause)),
            ),
          ),
        );
      }, BOUNDS_WRITE_DELAY_MS);
    },
    flushMainWindowBounds: () =>
      Effect.suspend(() => {
        const window = getMainWindow();
        if (window && !window.isDestroyed()) bounds = window.getNormalBounds();
        if (writeTimer) {
          clearTimeout(writeTimer);
          writeTimer = null;
        }
        return queueWrite();
      }),
  };
}

export function resolveMainWindowBounds(
  stored: Rectangle | null,
  workAreas: Rectangle[],
  currentWorkArea: Rectangle,
  defaultSize: WindowSize,
  minimumSize: WindowSize,
): Rectangle {
  const storedWorkArea = stored
    ? workAreas
        .map((workArea) => ({ workArea, overlap: intersectionArea(stored, workArea) }))
        .sort((left, right) => right.overlap - left.overlap)[0]
    : undefined;
  const restoreStoredPosition = Boolean(storedWorkArea?.overlap);
  const workArea = restoreStoredPosition ? storedWorkArea?.workArea : currentWorkArea;
  if (!workArea) return { x: 0, y: 0, ...defaultSize };

  const requestedSize = stored ?? { x: 0, y: 0, ...defaultSize };
  const width = Math.min(Math.max(requestedSize.width, minimumSize.width), workArea.width);
  const height = Math.min(Math.max(requestedSize.height, minimumSize.height), workArea.height);
  if (!restoreStoredPosition || !stored) {
    return {
      x: Math.round(workArea.x + (workArea.width - width) / 2),
      y: Math.round(workArea.y + (workArea.height - height) / 2),
      width,
      height,
    };
  }
  return {
    x: clamp(stored.x, workArea.x, workArea.x + workArea.width - width),
    y: clamp(stored.y, workArea.y, workArea.y + workArea.height - height),
    width,
    height,
  };
}

export interface WindowMinimumSize {
  minWidth: number;
  minHeight: number;
}

type MainWindowScreen = Pick<
  Screen,
  "getAllDisplays" | "getCursorScreenPoint" | "getDisplayMatching" | "getDisplayNearestPoint"
>;

type DisplayFittedWindow = Pick<
  BrowserWindow,
  | "isDestroyed"
  | "isFullScreen"
  | "isMaximized"
  | "isMinimized"
  | "getNormalBounds"
  | "getMinimumSize"
  | "setMinimumSize"
  | "setBounds"
>;

const MAIN_WINDOW_DEFAULT_SIZE = { width: 1200, height: 820 };

export function minimumSizeWithinWorkArea(preferred: WindowMinimumSize, workArea: Rectangle): WindowMinimumSize {
  return {
    minWidth: Math.min(preferred.minWidth, Math.max(workArea.width, NARROWEST_DESKTOP_LAYOUT_WIDTH)),
    minHeight: Math.min(preferred.minHeight, workArea.height),
  };
}

export function mainWindowPlacement(
  stored: Rectangle | null,
  displays: MainWindowScreen,
  preferredMinimumSize: WindowMinimumSize,
): { bounds: Rectangle; minimumSize: WindowMinimumSize } {
  const bounds = resolveMainWindowBounds(
    stored,
    displays.getAllDisplays().map((display) => display.workArea),
    displays.getDisplayNearestPoint(displays.getCursorScreenPoint()).workArea,
    MAIN_WINDOW_DEFAULT_SIZE,
    { width: preferredMinimumSize.minWidth, height: preferredMinimumSize.minHeight },
  );
  return {
    bounds,
    minimumSize: minimumSizeWithinWorkArea(preferredMinimumSize, displays.getDisplayMatching(bounds).workArea),
  };
}

function applyMinimumSize(window: DisplayFittedWindow, { minWidth, minHeight }: WindowMinimumSize): void {
  const [currentWidth, currentHeight] = window.getMinimumSize();
  if (currentWidth !== minWidth || currentHeight !== minHeight) window.setMinimumSize(minWidth, minHeight);
}

export function fitMainWindowMinimumSizeWhileMoving(
  window: DisplayFittedWindow,
  displays: MainWindowScreen,
  preferredMinimumSize: WindowMinimumSize,
): void {
  if (window.isDestroyed()) return;
  const bounds = window.getNormalBounds();
  const fitted = minimumSizeWithinWorkArea(preferredMinimumSize, displays.getDisplayMatching(bounds).workArea);
  applyMinimumSize(window, {
    minWidth: Math.min(fitted.minWidth, bounds.width),
    minHeight: Math.min(fitted.minHeight, bounds.height),
  });
}

export function fitMainWindowToDisplay(
  window: DisplayFittedWindow,
  displays: MainWindowScreen,
  preferredMinimumSize: WindowMinimumSize,
): void {
  if (window.isDestroyed()) return;
  const bounds = window.getNormalBounds();
  const workArea = displays.getDisplayMatching(bounds).workArea;
  const minimumSize = minimumSizeWithinWorkArea(preferredMinimumSize, workArea);
  applyMinimumSize(window, minimumSize);
  if (window.isFullScreen() || window.isMaximized() || window.isMinimized()) return;
  if (bounds.width <= workArea.width && bounds.height <= workArea.height) return;
  window.setBounds(
    resolveMainWindowBounds(bounds, [workArea], workArea, bounds, {
      width: minimumSize.minWidth,
      height: minimumSize.minHeight,
    }),
  );
}

function intersectionArea(left: Rectangle, right: Rectangle): number {
  const width = Math.max(0, Math.min(left.x + left.width, right.x + right.width) - Math.max(left.x, right.x));
  const height = Math.max(0, Math.min(left.y + left.height, right.y + right.height) - Math.max(left.y, right.y));
  return width * height;
}

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(Math.max(value, minimum), maximum);
}
