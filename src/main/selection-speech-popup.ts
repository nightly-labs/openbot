import {
  IPC_ENDPOINTS,
  SELECTION_POPUP_BUTTON_SIZE,
  SELECTION_POPUP_GROWTH,
  SELECTION_POPUP_WIDTH,
  type SelectionPopupAction,
  type SelectionPopupState,
} from "@openbot/contracts/ipc";
import type { BrowserWindow, Point, Rectangle, Screen } from "electron";
import { sendToRenderer } from "./renderer-ipc";
import type { SelectionAnchor } from "./selected-text";

const PLAYER_HEIGHT = SELECTION_POPUP_BUTTON_SIZE + SELECTION_POPUP_GROWTH.height;
const GAP = 8;

export interface SelectionPopupOptions {
  screen: Pick<Screen, "getCursorScreenPoint" | "getDisplayNearestPoint">;
  createWindow: (bounds: Rectangle) => BrowserWindow;
  loadWindow: (window: BrowserWindow) => Promise<void>;
  watch: (changed: (anchor: SelectionAnchor | null) => void) => () => void;
}

interface VisiblePopup {
  anchor: SelectionAnchor;
  pointer: Point;
  state: SelectionPopupState;
}

function popupPlacement(
  screen: SelectionPopupOptions["screen"],
  { anchor, pointer, state }: VisiblePopup,
  width: number,
) {
  const rect = anchor.bounds ?? { ...pointer, width: 0, height: 0 };
  const near =
    pointer.x >= rect.x - GAP &&
    pointer.x <= rect.x + rect.width + GAP &&
    pointer.y >= rect.y - GAP &&
    pointer.y <= rect.y + rect.height + GAP;
  const center = near ? pointer.x : rect.x + rect.width / 2;
  const area = screen.getDisplayNearestPoint({ x: Math.round(center), y: Math.round(rect.y) }).workArea;
  const bottom = rect.y + rect.height + GAP;
  const spaceAbove = rect.y - GAP - area.y;
  const below = spaceAbove < PLAYER_HEIGHT + GAP && area.y + area.height - bottom > spaceAbove;
  const fitToScreen = (width: number, height: number) => ({
    x: Math.round(Math.max(area.x + GAP, Math.min(center - width / 2, area.x + area.width - width - GAP))),
    y: Math.round(
      Math.max(area.y + GAP, Math.min(below ? bottom : rect.y - GAP - height, area.y + area.height - height - GAP)),
    ),
    width,
    height,
  });
  const compact = fitToScreen(width, SELECTION_POPUP_BUTTON_SIZE);
  if (!state.reading) return { bounds: compact, state };
  const bounds = fitToScreen(width + SELECTION_POPUP_GROWTH.width, PLAYER_HEIGHT);
  return {
    bounds,
    state: { ...state, origin: { x: compact.x - bounds.x, y: compact.y - bounds.y } },
  };
}

export class SelectionSpeechPopup {
  readonly #options: SelectionPopupOptions;
  #window: BrowserWindow | null = null;
  #width = 0;
  #nextId = 0;
  #lastKey: string | null = null;
  #playback: "idle" | "waiting" | "active" = "idle";
  #visible: VisiblePopup | null = null;
  #closeTimer: ReturnType<typeof setTimeout> | null = null;
  #unwatch: (() => void) | null = null;

  constructor(options: SelectionPopupOptions) {
    this.#options = options;
  }

  get rendererId(): number | undefined {
    return this.#window?.webContents.id;
  }

  enable(): void {
    this.#unwatch ??= this.#options.watch((anchor) => this.#update(anchor));
  }

  disable(): void {
    this.#unwatch?.();
    this.#unwatch = null;
    this.#lastKey = null;
    this.#playback = "idle";
    this.#visible = null;
    this.#cancelClose();
    this.#window?.destroy();
    this.#window = null;
    this.#width = 0;
  }

  ready(width: number): void {
    if (this.#width === width && this.#window?.isVisible()) return;
    this.#width = width;
    this.#present();
  }

  action({ id, action }: SelectionPopupAction): SelectionAnchor | null {
    if (action === "dismiss" && this.#closeTimer && id === this.#nextId) {
      this.#finishClose();
      return null;
    }
    const current = this.#visible;
    if (!current || current.state.id !== id || !this.#window?.isVisible()) return null;
    if (action === "settings" || action === "dismiss") {
      this.#hide();
      return action === "settings" ? current.anchor : null;
    }
    if (current.state.reading !== (action === "stop")) return null;
    return current.anchor;
  }

  reading(): void {
    this.#playback = this.#visible ? "active" : "waiting";
    if (!this.#visible) return;
    this.#visible.state = { ...this.#visible.state, id: ++this.#nextId, reading: true };
    this.#present();
  }

  publishLevel(level: number): boolean {
    if (!this.#visible?.state.reading) return this.#playback === "waiting";
    if (!this.#window?.isVisible()) return true;
    return sendToRenderer(this.#window, IPC_ENDPOINTS.selectionSpeech.popup, { ...this.#visible.state, level });
  }

  finished(): void {
    this.#playback = "idle";
    if (this.#visible?.state.reading) this.#hide();
  }

  #hide(): void {
    const current = this.#visible;
    if (!current) return;
    this.#visible = null;
    const window = this.#window;
    if (!window?.isVisible()) return;
    if (
      current.state.reading &&
      sendToRenderer(window, IPC_ENDPOINTS.selectionSpeech.popup, {
        id: ++this.#nextId,
        reading: true,
        closing: true,
      })
    ) {
      window.setIgnoreMouseEvents(true);
      this.#closeTimer = setTimeout(() => this.#finishClose(), 600);
    } else window.hide();
  }

  #cancelClose(): void {
    if (!this.#closeTimer) return;
    clearTimeout(this.#closeTimer);
    this.#closeTimer = null;
    this.#window?.setIgnoreMouseEvents(false);
  }

  #finishClose(): void {
    this.#window?.hide();
    this.#cancelClose();
  }

  #update(anchor: SelectionAnchor | null): void {
    const sameSelection = anchor?.key === this.#lastKey;
    this.#lastKey = anchor?.key ?? null;
    if (this.#playback === "active") return;
    if (!anchor) {
      this.#hide();
      return;
    }
    if (sameSelection && this.#playback === "idle") {
      if (!this.#visible) return;
      const previous = this.#visible.anchor.bounds;
      const next = anchor.bounds;
      if (
        previous?.x === next?.x &&
        previous?.y === next?.y &&
        previous?.width === next?.width &&
        previous?.height === next?.height
      )
        return;
      this.#visible.anchor = anchor;
      this.#present();
      return;
    }
    const reading = this.#playback === "waiting";
    if (reading) this.#playback = "active";
    this.#visible = {
      anchor,
      pointer: this.#options.screen.getCursorScreenPoint(),
      state: { id: ++this.#nextId, reading },
    };
    if (this.#window) {
      this.#present();
      return;
    }
    const window = this.#options.createWindow(
      popupPlacement(this.#options.screen, this.#visible, SELECTION_POPUP_WIDTH).bounds,
    );
    this.#window = window;
    window.once("closed", () => {
      if (this.#window !== window) return;
      this.#window = null;
      this.#cancelClose();
      this.#width = 0;
      this.#visible = null;
      this.#lastKey = null;
    });
    window.webContents.once("render-process-gone", () => window.destroy());
    void this.#options.loadWindow(window).then(
      () => {
        if (window === this.#window && !window.isVisible()) this.#present();
      },
      () => {
        if (!window.isDestroyed()) window.destroy();
      },
    );
  }

  #present(): void {
    const window = this.#window;
    if (!window || !this.#visible || !this.#width) return;
    this.#cancelClose();
    const { bounds, state } = popupPlacement(this.#options.screen, this.#visible, this.#width);
    window.setBounds(bounds, false);
    if (!sendToRenderer(window, IPC_ENDPOINTS.selectionSpeech.popup, state)) return;
    if (!window.isVisible()) window.showInactive();
  }
}
