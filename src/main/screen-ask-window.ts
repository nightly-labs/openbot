import { createHash } from "node:crypto";
import { closeSync, constants, openSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  type ChatWindowTarget,
  IPC_ENDPOINTS,
  type ScreenAskChat,
  type ScreenAskDraft,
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
import type { ScreenCaptureFailed, ScreenCaptureImage } from "../backend/agent/screen-capture";
import { forceActivateX11Window } from "./linux-x11-activation";
import { sendToRenderer } from "./renderer-ipc";

const logger = createOpenBotLogger("screen-ask");
const STARTUP_LIMIT_MS = 15_000;
const DRAFT_LIFETIME_MS = 60_000;
const PRESS_REQUEST_LIFETIME_MS = 60_000;
const DARWIN_O_EXLOCK = 0x20;

interface ScreenAskOptions {
  available: boolean;
  inFrontOnly: boolean;
  screen: Pick<Screen, "getDisplayNearestPoint" | "getCursorScreenPoint">;
  shortcuts: Pick<GlobalShortcut, "register" | "unregister">;
  heldByAnotherApp: (shortcut: ScreenAskShortcut) => boolean;
  captureDisplay: (displayId: string) => Effect.Effect<ScreenCaptureImage, ScreenCaptureFailed>;
  getMainWindow: () => BrowserWindow | null;
  presentMainWindow: (window: BrowserWindow) => void;
  createWindow: (bounds: Rectangle) => BrowserWindow;
  loadWindow: (window: BrowserWindow) => Promise<void>;
  showInDock: (target: ScreenAskTarget, displayId: number) => boolean;
  reportFailure: (reason: "permission" | "capture" | "send") => void;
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

export class ScreenAskWindowController {
  readonly #options: ScreenAskOptions;
  #workspace: ScreenAskWorkspace | null = null;
  #selection: SelectionWindow | null = null;
  #draft: ScreenAskDraft | null = null;
  #expiry: ReturnType<typeof setTimeout> | undefined;
  #registered: RegisteredShortcut | null = null;
  #pressRequestedAt: number | null = null;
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

  get inFrontOnly(): boolean {
    return this.available && this.#options.inFrontOnly;
  }

  #activeStatus(): ScreenAskStatus {
    return this.#options.inFrontOnly ? "foreground" : "on";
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
    this.#openRequestedPress();
    return status;
  }

  requestPress(): boolean {
    if (!this.available) return false;
    if (!this.#workspace) {
      this.#pressRequestedAt = Date.now();
      return false;
    }
    if (!this.accelerator) return false;
    this.pressShortcut();
    return true;
  }

  #openRequestedPress(): void {
    const requestedAt = this.#pressRequestedAt;
    if (requestedAt === null || !this.#workspace) return;
    this.#pressRequestedAt = null;
    if (this.accelerator && Date.now() - requestedAt < PRESS_REQUEST_LIFETIME_MS) this.open();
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
    if (accelerator === this.accelerator) return this.#activeStatus();
    let lock: number | null = null;
    let registered = false;
    try {
      if (process.platform === "darwin") lock = reserveMacShortcut(accelerator);
      if (this.#options.heldByAnotherApp(shortcut)) return "taken";
      registered = this.#options.shortcuts.register(accelerator, () => this.pressShortcut());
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
    return this.#activeStatus();
  }

  pressShortcut(): void {
    if (this.#selection?.sending) return;
    if (this.#selection && !this.#selection.target) this.close();
    else this.open();
  }

  open(target?: ChatWindowTarget): void {
    const workspace = this.#workspace;
    if (!this.available || !workspace) return;
    if (
      target &&
      (target.serverId !== workspace.serverId || !workspace.agents.some((agent) => agent.id === target.agentId))
    )
      return;
    if (this.#selection && !this.#selection.target) {
      if (this.#selection.window.isVisible()) this.#selection.window.focus();
      return;
    }
    if (this.#selection) this.close();
    try {
      this.#start({ ...workspace, agentId: target?.agentId ?? workspace.agentId });
    } catch {
      this.close();
      this.#options.reportFailure("capture");
    }
  }

  #start(workspace: ScreenAskWorkspace): void {
    if (this.#draft?.serverId !== workspace.serverId || this.#draft.agentId !== workspace.agentId) this.#clearDraft();
    const { screen, createWindow, loadWindow } = this.#options;
    const display = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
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
    };
    this.#selection = entry;
    const deadline = setTimeout(() => this.#fail(entry, false), STARTUP_LIMIT_MS);
    let shown = false;
    window.once("show", () => {
      clearTimeout(deadline);
      shown = true;
    });
    window.once("closed", () => {
      clearTimeout(deadline);
      if (this.#selection !== entry) return;
      this.#forget();
      if (!shown) this.#options.reportFailure("capture");
    });
    window.webContents.once("render-process-gone", () => this.#fail(entry, false));
    window.on("blur", () => {
      if (this.#selection !== entry || entry.target || !window.isVisible()) return;
      if (entry.sending) window.hide();
      else this.#dismiss();
    });
    const prepare = Effect.all([this.#capture(entry, workspace), Effect.tryPromise(() => loadWindow(window))], {
      concurrency: 2,
      discard: true,
    });
    void Effect.runPromise(prepare, { signal: entry.abort.signal }).catch(() => this.#fail(entry, false));
  }

  #fail(entry: SelectionWindow, permission: boolean): void {
    if (this.#selection !== entry) return;
    this.close();
    this.#options.reportFailure(permission ? "permission" : "capture");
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
      this.#fail(entry, result.failure.reason === sourceText("error.agent.screenCapturePermissionMissing"));
      return;
    }
    const point = screen.getCursorScreenPoint();
    const { bounds } = display;
    yield* Deferred.succeed(entry.snapshot, {
      workspace,
      ...(this.#draft ? { draft: this.#draft.text } : {}),
      png: result.success.png,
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
    if (!entry || entry.snapshot || entry.target || entry.sending || entry.window.isVisible()) return;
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
    if (entry?.sending) {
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
    this.#clearDraft();
    const entry = this.#selection;
    this.#selection = null;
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
    this.#workspace = null;
    this.#replaceShortcut(null);
    this.#shortcutListeners.clear();
    this.close();
  }
}
