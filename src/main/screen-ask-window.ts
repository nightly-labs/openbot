import { createHash } from "node:crypto";
import { closeSync, constants, openSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  type ChatWindowTarget,
  IPC_ENDPOINTS,
  type ScreenAskChat,
  type ScreenAskDraft,
  type ScreenAskImage,
  type ScreenAskReplies,
  type ScreenAskShortcut,
  type ScreenAskSnapshot,
  type ScreenAskStatus,
  type ScreenAskTarget,
  type ScreenAskWorkspace,
  screenAskKey,
  screenAskPanel,
} from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { createOpenBotLogger } from "@openbot/logging";
import { Deferred, Effect } from "effect";
import type { BrowserWindow, Display, GlobalShortcut, Rectangle, Screen } from "electron";
import type { ScreenCaptureFailed } from "../backend/agent/screen-capture";
import { forceActivateX11Window } from "./linux-x11-activation";
import { sendToRenderer } from "./renderer-ipc";

const logger = createOpenBotLogger("screen-ask");
const STARTUP_LIMIT_MS = 15_000;
const STANDBY_DELAY_MS = 1_500;
const DRAFT_LIFETIME_MS = 60_000;
const DARWIN_O_EXLOCK = 0x20;

interface ScreenAskOptions {
  available: boolean;
  screen: Pick<Screen, "getDisplayNearestPoint" | "getCursorScreenPoint">;
  shortcuts: Pick<GlobalShortcut, "register" | "unregister">;
  heldByAnotherApp: (shortcut: ScreenAskShortcut) => boolean;
  captureDisplay: (displayId: string) => Effect.Effect<ScreenAskImage, ScreenCaptureFailed>;
  getMainWindow: () => BrowserWindow | null;
  presentMainWindow: (window: BrowserWindow) => void;
  createWindow: (bounds: Rectangle) => BrowserWindow;
  loadWindow: (window: BrowserWindow) => Promise<void>;
  showInDock: (target: ScreenAskTarget, displayId: number) => boolean;
  reportFailure: (reason: "permission" | "denied" | "capture" | "send") => void;
}

interface SelectionWindow {
  window: BrowserWindow;
  display: Display;
  snapshot: Deferred.Deferred<ScreenAskSnapshot, Error> | null;
  shortcutPreview: "recording" | "active" | null;
  claimed: boolean;
  sending: boolean;
  closeAfterSend: boolean;
  abort: AbortController;
  target: ScreenAskTarget | null;
  opened: boolean;
  shown: boolean;
  deadline: ReturnType<typeof setTimeout> | undefined;
}

function sameDisplay(a: Display, b: Display): boolean {
  return (
    a.id === b.id &&
    a.scaleFactor === b.scaleFactor &&
    a.bounds.x === b.bounds.x &&
    a.bounds.y === b.bounds.y &&
    a.bounds.width === b.bounds.width &&
    a.bounds.height === b.bounds.height
  );
}

function relativeWorkArea({ bounds, workArea }: Display): Rectangle {
  return { ...workArea, x: Math.max(0, workArea.x - bounds.x), y: Math.max(0, workArea.y - bounds.y) };
}

function acceleratorFor(shortcut: ScreenAskShortcut): string {
  const keys = [];
  if (shortcut.ctrl) keys.push("Control");
  if (shortcut.alt) keys.push("Alt");
  if (shortcut.shift) keys.push("Shift");
  if (shortcut.meta) keys.push(process.platform === "darwin" ? "Command" : "Super");
  keys.push(screenAskKey(shortcut.code));
  return keys.join("+");
}

interface RegisteredShortcut {
  accelerator: string;
  lock: number | null;
}

function reserveMacShortcut(accelerator: string): number {
  const identifier = createHash("sha256").update(accelerator).digest("hex");
  return openSync(
    join(tmpdir(), `openbot-screen-${identifier}.lock`),
    constants.O_RDONLY | constants.O_CREAT | constants.O_NOFOLLOW | constants.O_NONBLOCK | DARWIN_O_EXLOCK,
    0o600,
  );
}

function failureReason(reason: string): "permission" | "denied" | "capture" {
  if (reason === sourceText("error.agent.screenCapturePermissionMissing")) return "permission";
  return reason === sourceText("error.agent.screenCaptureDenied") ? "denied" : "capture";
}

export class ScreenAskWindowController {
  readonly #options: ScreenAskOptions;
  #workspace: ScreenAskWorkspace | null = null;
  #selection: SelectionWindow | null = null;
  #draft: ScreenAskDraft | null = null;
  #expiry: ReturnType<typeof setTimeout> | undefined;
  #registered: RegisteredShortcut | null = null;
  #standby: ReturnType<typeof setTimeout> | undefined;
  #used = false;
  #standbyFailed = false;
  readonly #shortcutListeners = new Set<() => void>();
  #destroyed = false;
  readonly #followed = new WeakSet<BrowserWindow>();

  constructor(options: ScreenAskOptions) {
    this.#options = options;
  }

  get rendererId(): number | undefined {
    const window = this.#selection?.window;
    return window && !window.isDestroyed() ? window.webContents.id : undefined;
  }

  get hasWorkspace(): boolean {
    return this.#workspace !== null;
  }

  get accelerator(): string | null {
    return this.#registered?.accelerator ?? null;
  }

  onShortcutChange(listener: () => void): () => void {
    this.#shortcutListeners.add(listener);
    return () => this.#shortcutListeners.delete(listener);
  }

  get available(): boolean {
    return this.#options.available && !this.#destroyed;
  }

  configure(workspace: ScreenAskWorkspace | null): ScreenAskStatus {
    if (!this.available) return "unavailable";
    if (
      this.#draft &&
      (workspace?.serverId !== this.#draft.serverId ||
        !workspace.agents.some((agent) => agent.id === this.#draft?.agentId))
    )
      this.#clearDraft();
    if (this.#selection) {
      const current = this.#selection.target;
      const agents = new Set(workspace?.agents.map((agent) => agent.id));
      const removed = current
        ? !agents.has(current.agentId)
        : this.#workspace?.agents.some((agent) => !agents.has(agent.id));
      if (workspace?.serverId !== this.#workspace?.serverId || removed) this.close();
    }
    this.#workspace = workspace;
    const main = this.#options.getMainWindow();
    if (main && !this.#followed.has(main)) {
      this.#followed.add(main);
      const reset = () => {
        if (main === this.#options.getMainWindow() || !this.#options.getMainWindow()) this.configure(null);
      };
      main.webContents.on("did-start-navigation", (details) => {
        if (details.isMainFrame && !details.isSameDocument) reset();
      });
      main.webContents.on("render-process-gone", reset);
      main.once("closed", reset);
    }
    if (this.#selection?.shortcutPreview === "recording") {
      if (workspace?.shortcut) return "off";
      this.#selection.shortcutPreview = null;
    }
    const status = this.#registerShortcut(workspace?.shortcut ?? null);
    this.#scheduleStandby();
    return status;
  }

  previewShortcut(shortcut: ScreenAskShortcut | null): ScreenAskStatus {
    const entry = this.#selection;
    if (!this.available || !entry || entry.snapshot || entry.target || entry.sending || !this.#workspace?.shortcut)
      return "unavailable";
    entry.shortcutPreview = shortcut ? "active" : "recording";
    return this.#registerShortcut(shortcut);
  }

  #registerShortcut(shortcut: ScreenAskShortcut | null): ScreenAskStatus {
    if (!shortcut) {
      this.#replaceShortcut(null);
      return "off";
    }
    const accelerator = acceleratorFor(shortcut);
    if (accelerator === this.accelerator) return "on";
    let lock: number | null = null;
    let registered = false;
    try {
      if (process.platform === "darwin") lock = reserveMacShortcut(accelerator);
      if (this.#options.heldByAnotherApp(shortcut)) return "taken";
      registered = this.#options.shortcuts.register(accelerator, () => {
        if (this.#selection?.sending) return;
        if (this.#selection?.opened && !this.#selection.target) this.close();
        else this.open();
      });
      if (!registered) return "taken";
    } catch (error) {
      if (!(error instanceof Error && "code" in error && error.code === "EAGAIN")) {
        logger.warn("Could not register the screen selection shortcut.");
      }
      return "taken";
    } finally {
      if (!registered && lock !== null) closeSync(lock);
    }
    this.#replaceShortcut({ accelerator, lock });
    return "on";
  }

  open(target?: ChatWindowTarget): void {
    const workspace = this.#workspace;
    if (!this.available || !workspace) return;
    if (
      target &&
      (target.serverId !== workspace.serverId || !workspace.agents.some((agent) => agent.id === target.agentId))
    )
      return;
    if (this.#selection?.opened && !this.#selection.target) {
      if (this.#selection.window.isVisible()) this.#selection.window.focus();
      return;
    }
    if (this.#selection?.opened) this.close();
    try {
      this.#start({ ...workspace, agentId: target?.agentId ?? workspace.agentId });
    } catch {
      this.close();
      this.#options.reportFailure("capture");
    }
  }

  #start(workspace: ScreenAskWorkspace): void {
    if (this.#draft?.serverId !== workspace.serverId || this.#draft.agentId !== workspace.agentId) this.#clearDraft();
    this.#cancelStandby();
    this.#used = true;
    this.#standbyFailed = false;
    const { screen } = this.#options;
    const display = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
    const standby = this.#selection;
    const entry = standby && sameDisplay(standby.display, display) ? standby : this.#prepare(display);
    entry.display = display;
    entry.opened = true;
    entry.deadline = setTimeout(() => this.#fail(entry, "capture"), STARTUP_LIMIT_MS);
    void Effect.runPromise(this.#capture(entry, workspace), { signal: entry.abort.signal }).catch(() =>
      this.#fail(entry, "capture"),
    );
  }

  #prepare(display: Display): SelectionWindow {
    if (this.#selection) this.close();
    this.#cancelStandby();
    const { createWindow, loadWindow } = this.#options;
    const window = createWindow(display.bounds);
    const entry: SelectionWindow = {
      window,
      display,
      snapshot: Deferred.makeUnsafe<ScreenAskSnapshot, Error>(),
      shortcutPreview: null,
      claimed: false,
      sending: false,
      closeAfterSend: false,
      abort: new AbortController(),
      target: null,
      opened: false,
      shown: false,
      deadline: undefined,
    };
    this.#selection = entry;
    window.once("show", () => {
      clearTimeout(entry.deadline);
      entry.shown = true;
    });
    window.once("closed", () => {
      clearTimeout(entry.deadline);
      if (this.#selection !== entry) return;
      this.#forget();
      if (entry.opened && !entry.shown) this.#options.reportFailure("capture");
    });
    window.webContents.once("render-process-gone", () => this.#fail(entry, "capture"));
    window.on("blur", () => {
      if (this.#selection !== entry || entry.target || !window.isVisible()) return;
      if (entry.sending) window.hide();
      else this.#dismiss();
    });
    void loadWindow(window).catch(() => this.#fail(entry, "capture"));
    return entry;
  }

  #cancelStandby(): void {
    clearTimeout(this.#standby);
    this.#standby = undefined;
  }

  #scheduleStandby(): void {
    if (this.#standby !== undefined || !this.#wantsStandby()) return;
    this.#standby = setTimeout(() => {
      this.#standby = undefined;
      if (!this.#wantsStandby()) return;
      const { screen } = this.#options;
      try {
        this.#prepare(screen.getDisplayNearestPoint(screen.getCursorScreenPoint()));
      } catch {
        this.#standbyFailed = true;
        logger.warn("Could not prepare the screen selection window.");
      }
    }, STANDBY_DELAY_MS);
  }

  #wantsStandby(): boolean {
    return (
      process.platform === "darwin" &&
      this.available &&
      !this.#standbyFailed &&
      !this.#selection &&
      this.#workspace !== null &&
      (this.#used || this.#registered !== null)
    );
  }

  #fail(entry: SelectionWindow, reason: "permission" | "denied" | "capture"): void {
    if (this.#selection !== entry) return;
    if (!entry.opened) this.#standbyFailed = true;
    this.close();
    if (entry.opened) this.#options.reportFailure(reason);
  }

  readonly #capture = Effect.fn("ScreenAsk.capture")(function* (
    this: ScreenAskWindowController,
    entry: SelectionWindow,
    workspace: ScreenAskWorkspace,
  ) {
    const { screen, captureDisplay } = this.#options;
    const { display } = entry;
    const result = yield* captureDisplay(String(display.id)).pipe(Effect.result);
    if (entry !== this.#selection || !entry.snapshot) return;
    if (result._tag === "Failure") {
      this.#fail(entry, failureReason(result.failure.reason));
      return;
    }
    const point = screen.getCursorScreenPoint();
    const { bounds } = display;
    yield* Deferred.succeed(entry.snapshot, {
      workspace,
      ...(this.#draft ? { draft: this.#draft.text } : {}),
      image: result.success,
      workArea: relativeWorkArea(display),
      cursor: {
        x: Math.max(0, Math.min(bounds.width - 1, point.x - bounds.x)),
        y: Math.max(0, Math.min(bounds.height - 1, point.y - bounds.y)),
      },
    });
  });

  takeSnapshot(): Effect.Effect<ScreenAskSnapshot, Error> {
    const entry = this.#selection;
    if (!entry?.snapshot || entry.claimed) return Effect.fail(new Error("No screen selection is waiting."));
    entry.claimed = true;
    return Deferred.await(entry.snapshot).pipe(
      Effect.tap(
        Effect.sync(() => {
          entry.snapshot = null;
        }),
      ),
    );
  }

  ready(): void {
    const entry = this.#selection;
    if (!entry?.opened || entry.snapshot || entry.target || entry.sending || entry.window.isVisible()) return;
    entry.window.show();
    entry.window.focus();
    if (process.platform === "linux") forceActivateX11Window(entry.window);
  }

  #clearDraft(): void {
    clearTimeout(this.#expiry);
    this.#expiry = undefined;
    this.#draft = null;
  }

  #dismiss(): void {
    const draft = this.#draft;
    this.close();
    if (draft) {
      this.#draft = draft;
      this.#expiry = setTimeout(() => this.#clearDraft(), DRAFT_LIFETIME_MS);
    }
  }

  interrupt(): void {
    const entry = this.#selection;
    if (!entry?.opened) {
      this.#clearDraft();
      return;
    }
    if (entry.sending) {
      this.#clearDraft();
      entry.closeAfterSend = true;
      entry.window.hide();
    } else this.close();
  }

  setSending(sending: boolean): void {
    const entry = this.#selection;
    if (!entry || entry.target || entry.snapshot || entry.sending === sending) return;
    entry.sending = sending;
    if (!sending && !entry.window.isVisible()) {
      this.#dismiss();
      this.#options.reportFailure("send");
    }
  }

  rememberDraft({ serverId, agentId, text }: ScreenAskDraft): void {
    const entry = this.#selection;
    if (!entry || entry.target || entry.closeAfterSend || this.#workspace?.serverId !== serverId) return;
    if (!this.#workspace.agents.some((agent) => agent.id === agentId)) return;
    this.#clearDraft();
    if (text) this.#draft = { serverId, agentId, text };
  }

  showChat({ serverId, agentId, messageId, selection }: ScreenAskChat): void {
    const entry = this.#selection;
    const workspace = this.#workspace;
    if (
      !entry ||
      entry.target ||
      (!entry.window.isVisible() && !entry.sending) ||
      workspace?.serverId !== serverId ||
      !workspace.agents.some((agent) => agent.id === agentId)
    ) {
      throw new Error(sourceText("error.backend.windowUnavailable"));
    }
    const { bounds } = entry.display;
    if (selection.x + selection.width > bounds.width || selection.y + selection.height > bounds.height) {
      throw new Error("The selection is outside the display.");
    }
    if (entry.closeAfterSend) {
      this.close();
      return;
    }
    this.#clearDraft();
    entry.sending = false;
    const target = { serverId, agentId, messageId };
    if (
      workspace.agents.some((agent) => agent.id === agentId && agent.mainChat) &&
      this.#options.showInDock(target, entry.display.id)
    ) {
      this.close();
      return;
    }
    const panel = screenAskPanel(relativeWorkArea(entry.display), selection, { width: 424, height: 384 });
    entry.target = target;
    entry.window.setBounds({ ...panel, x: panel.x + bounds.x, y: panel.y + bounds.y }, false);
    entry.window.setMovable(true);
    if (!sendToRenderer(this.#options.getMainWindow(), IPC_ENDPOINTS.screenAsk.watch, target)) {
      throw new Error(sourceText("error.backend.windowTemporarilyUnavailable"));
    }
    if (!entry.window.isVisible()) entry.window.showInactive();
  }

  openMainChat(): void {
    const main = this.#options.getMainWindow();
    const target = this.#selection?.target;
    if (!target || !main || !sendToRenderer(main, IPC_ENDPOINTS.screenAsk.focusChat, target)) {
      throw new Error(sourceText("error.backend.windowTemporarilyUnavailable"));
    }
    this.#options.presentMainWindow(main);
  }

  publishReplies(replies: ScreenAskReplies): void {
    const entry = this.#selection;
    const target = entry?.target;
    if (
      !entry ||
      !target ||
      target.serverId !== replies.serverId ||
      target.agentId !== replies.agentId ||
      target.messageId !== replies.messageId
    )
      return;
    sendToRenderer(entry.window, IPC_ENDPOINTS.screenAsk.replies, replies);
  }

  #forget(): void {
    const entry = this.#selection;
    if (entry?.opened !== false) this.#clearDraft();
    this.#selection = null;
    clearTimeout(entry?.deadline);
    entry?.abort.abort();
    if (entry?.shortcutPreview && this.available) {
      const restored = this.#registerShortcut(this.#workspace?.shortcut ?? null);
      if (restored === "taken") this.#replaceShortcut(null);
    }
    if (entry?.snapshot) {
      Deferred.doneUnsafe(entry.snapshot, Effect.fail(new Error(sourceText("error.backend.windowUnavailable"))));
      entry.snapshot = null;
    }
    if (entry?.target) sendToRenderer(this.#options.getMainWindow(), IPC_ENDPOINTS.screenAsk.watch, null);
    this.#scheduleStandby();
  }

  close(): void {
    const window = this.#selection?.window;
    this.#forget();
    if (window && !window.isDestroyed()) window.destroy();
  }

  #replaceShortcut(next: RegisteredShortcut | null): void {
    const previous = this.#registered;
    if (next === previous) return;
    if (previous) {
      this.#options.shortcuts.unregister(previous.accelerator);
      if (previous.lock !== null) closeSync(previous.lock);
    }
    this.#registered = next;
    for (const listener of this.#shortcutListeners) listener();
  }

  destroy(): void {
    this.#destroyed = true;
    this.#cancelStandby();
    this.#workspace = null;
    this.#replaceShortcut(null);
    this.#shortcutListeners.clear();
    this.close();
  }
}
