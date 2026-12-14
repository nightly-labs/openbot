import type { ComputerUsePermissionApp, MacPermissionId } from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { Effect, Schema } from "effect";
import type { BrowserWindow, NativeImage } from "electron";
import { causeHelpers } from "../backend/effect-boundary";
import { applicationBundleName } from "./computer-use-permission-app";

export interface PermissionHelpWindow {
  showInactive(): void;
  hide(): void;
  close(): void;
  isDestroyed(): boolean;
  on(event: "closed", listener: () => void): unknown;
  readonly webContents: { id: number };
}

export interface PermissionAppDragSender {
  readonly id: number;
  startDrag(item: { file: string; icon: NativeImage | string }): void;
}

export interface PermissionGuide {
  close(): void;
}

export interface ComputerUsePermissionHelpWindowOptions<W extends PermissionHelpWindow = BrowserWindow> {
  createWindow: () => W;
  startGuide: (window: W, permission: MacPermissionId) => PermissionGuide;
  loadWindow: (window: W, permission: MacPermissionId, application?: "sunshine" | "screen-ask") => Promise<void>;
  bundlePath: () => string | null;
  bundleIcon: (path: string) => Promise<NativeImage | string>;
  revealPath: (path: string) => void;
}

export class ComputerUsePermissionHelpWindowController<W extends PermissionHelpWindow = BrowserWindow> {
  readonly #options: ComputerUsePermissionHelpWindowOptions<W>;
  #window: W | null = null;
  #guide: PermissionGuide | null = null;
  #permission: MacPermissionId | null = null;
  #generation = 0;
  #sunshineAppPath: string | null = null;

  constructor(options: ComputerUsePermissionHelpWindowOptions<W>) {
    this.#options = options;
  }

  get open(): boolean {
    return this.#window !== null && !this.#window.isDestroyed();
  }

  readonly show = Effect.fn("PermissionHelpWindow.show")(function* (
    this: ComputerUsePermissionHelpWindowController<W>,
    permission: MacPermissionId,
    source?: "screen-ask" | { sunshineAppPath: string },
  ): Effect.fn.Return<void, PermissionHelpFailed> {
    const generation = ++this.#generation;
    this.setGuideVisible(false);
    const window = this.#ensureWindow();
    this.#permission = permission;
    this.#sunshineAppPath = typeof source === "object" ? source.sunshineAppPath : null;
    const application = typeof source === "object" ? "sunshine" : source;
    yield* helpCall(() => this.#options.loadWindow(window, permission, application));
    if (generation !== this.#generation || window.isDestroyed()) return;
    window.showInactive();
  }).bind(this);

  readonly permissionApp = Effect.fn("PermissionHelpWindow.permissionApp")(function* (
    this: ComputerUsePermissionHelpWindowController<W>,
    senderId?: number,
  ): Effect.fn.Return<ComputerUsePermissionApp | null> {
    const path = this.#bundlePath(senderId);
    if (!path) return null;
    const icon = yield* helpCall(() => this.#options.bundleIcon(path)).pipe(Effect.orElseSucceed(() => null));
    return {
      name: applicationBundleName(path),
      iconDataUrl: typeof icon === "string" ? icon : (icon?.toDataURL() ?? null),
    };
  }).bind(this);

  readonly startDrag = Effect.fn("PermissionHelpWindow.startDrag")(function* (
    this: ComputerUsePermissionHelpWindowController<W>,
    sender: PermissionAppDragSender,
  ): Effect.fn.Return<void, PermissionHelpFailed> {
    if (sender.id !== this.rendererId)
      return yield* new PermissionHelpFailed({
        cause: new Error("The Computer Use drag must start in the help window."),
      });
    const generation = this.#generation;
    this.setGuideVisible(false);
    const path = this.#bundlePath(sender.id);
    if (!path)
      return yield* new PermissionHelpFailed({ cause: new Error(sourceText("error.computerUse.noAppToDrag")) });
    const icon = yield* helpCall(() => this.#options.bundleIcon(path));
    if (generation !== this.#generation || sender.id !== this.rendererId) {
      return yield* new PermissionHelpFailed({
        cause: new Error(sourceText("error.computerUse.helpWindowChanged")),
      });
    }
    sender.startDrag({ file: path, icon: typeof icon === "string" ? icon : icon.resize({ width: 48, height: 48 }) });
  }).bind(this);

  reveal(senderId?: number): void {
    const path = this.#bundlePath(senderId);
    if (!path) throw new Error(sourceText("error.computerUse.noAppToShow"));
    this.#options.revealPath(path);
  }

  #bundlePath(senderId?: number): string | null {
    return this.#sunshineAppPath && senderId === this.rendererId ? this.#sunshineAppPath : this.#options.bundlePath();
  }

  setGuideVisible(visible: boolean): void {
    this.#guide?.close();
    this.#guide =
      visible && !this.#sunshineAppPath && this.#window && !this.#window.isDestroyed() && this.#permission
        ? this.#options.startGuide(this.#window, this.#permission)
        : null;
  }

  get rendererId(): number | null {
    return this.#window && !this.#window.isDestroyed() ? this.#window.webContents.id : null;
  }

  closeScreenRecordingHelp(): void {
    if (this.#permission !== "screen-recording" || this.#sunshineAppPath || !this.open) return;
    this.#window?.hide();
    this.close();
  }

  close(): void {
    this.setGuideVisible(false);
    this.#generation += 1;
    const window = this.#window;
    this.#window = null;
    this.#sunshineAppPath = null;
    if (window && !window.isDestroyed()) window.close();
  }

  #ensureWindow(): W {
    if (this.#window && !this.#window.isDestroyed()) return this.#window;
    const window = this.#options.createWindow();
    this.#window = window;
    window.on("closed", () => {
      if (this.#window === window) {
        this.setGuideVisible(false);
        this.#window = null;
      }
    });
    return window;
  }
}

export class PermissionHelpFailed extends Schema.TaggedError<PermissionHelpFailed>()("PermissionHelpFailed", {
  cause: Schema.Defect(),
}) {}

const { io: helpCall } = causeHelpers(PermissionHelpFailed);
