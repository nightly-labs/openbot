import {
  type GlobalShortcutStatus,
  IPC_ENDPOINTS,
  isSpeechLanguage,
  type SelectionPopupAction,
  type SelectionSpeechConfiguration,
  type SelectionSpeechControls,
  type SelectionSpeechLevel,
  type SelectionSpeechPart,
  type SelectionSpeechResult,
  type SpeechAudio,
  type SpeechLanguage,
} from "@openbot/contracts/ipc";
import { speechLanguageOf } from "@openbot/contracts/speech-language";
import { sourceText } from "@openbot/i18n/source";
import { Effect, Exit, Result } from "effect";
import type { BrowserWindow } from "electron";
import { DesktopShortcut, type DesktopShortcutOptions } from "./desktop-shortcut";
import { sendToRenderer } from "./renderer-ipc";
import type { SelectionAnchor, SelectionFailure } from "./selected-text";
import { type SelectionPopupOptions, SelectionSpeechPopup } from "./selection-speech-popup";
import { isTrustedRendererUrl } from "./trusted-renderer";
import type { VoiceSpeechService } from "./voice-speech-service";

interface ActiveSelection {
  id: number;
  window: BrowserWindow;
  abort: AbortController;
  language: SpeechLanguage | null;
  controls: SelectionSpeechControls;
}

interface SelectionSpeechOptions extends DesktopShortcutOptions {
  available: boolean;
  getMainWindow: () => BrowserWindow | null;
  presentMainWindow: (window: BrowserWindow) => void;
  read: (expected?: SelectionAnchor) => Effect.Effect<string, SelectionFailure>;
  popup: SelectionPopupOptions | null;
  locale: () => string;
  speech: Pick<VoiceSpeechService, "getSettings" | "prepareLocalModel" | "speakLocal">;
  notify: (reason: SelectionFailure["reason"] | "unsupported" | "downloading" | "model" | "runtime") => void;
}

export class SelectionSpeech {
  readonly #options: SelectionSpeechOptions;
  readonly #shortcut: DesktopShortcut;
  #shortcutKey: SelectionSpeechConfiguration["shortcut"] = null;
  #shortcutSuspended = false;
  readonly #popup: SelectionSpeechPopup | null;
  #enabled = false;
  readonly #suspended = new Set<"lock" | "sleep">();
  readonly #followed = new WeakSet<BrowserWindow>();
  #active: ActiveSelection | null = null;
  #controls: SelectionSpeechControls | null = null;
  #nextId = 0;
  #destroyed = false;

  constructor(options: SelectionSpeechOptions) {
    this.#options = options;
    this.#popup = options.popup ? new SelectionSpeechPopup(options.popup) : null;
    this.#shortcut = new DesktopShortcut(options, () => this.#toggle());
  }

  #currentControls(): SelectionSpeechControls {
    const { speed, voice } = this.#controls ?? this.#options.speech.getSettings();
    return { speed, voice };
  }

  configure(config: SelectionSpeechConfiguration | null): GlobalShortcutStatus {
    if (this.#destroyed || !this.#options.available) return "unavailable";
    if (!config) {
      this.#enabled = false;
      this.#shortcutKey = null;
      this.#popup?.disable();
      this.stop();
      return this.#shortcut.configure(null);
    }
    const window = this.#options.getMainWindow();
    if (!window || window.isDestroyed()) return "unavailable";
    this.#controls = config.controls;
    if (this.#active) this.#changeControls(this.#active, this.#currentControls());
    if (!this.#followed.has(window)) {
      this.#followed.add(window);
      const reset = () => {
        const main = this.#options.getMainWindow();
        if (!main || main === window) this.configure(null);
      };
      window.webContents.on("did-start-navigation", (details) => {
        if (details.isMainFrame && !details.isSameDocument) reset();
      });
      window.webContents.on("render-process-gone", reset);
      window.once("closed", reset);
    }
    this.#enabled = true;
    if (!this.#suspended.size) this.#popup?.enable();
    const status = this.#shortcut.configure(this.#shortcutSuspended ? null : config.shortcut);
    if (status !== "taken") this.#shortcutKey = config.shortcut;
    return status;
  }

  setShortcutSuspended(suspended: boolean): void {
    if (this.#destroyed || this.#shortcutSuspended === suspended) return;
    this.#shortcutSuspended = suspended;
    this.#shortcut.configure(suspended ? null : this.#shortcutKey);
  }

  get popupRendererId(): number | undefined {
    return this.#popup?.rendererId;
  }

  popupReady(width: number): void {
    this.#popup?.ready(width);
  }

  popupAction(input: SelectionPopupAction): void {
    const anchor = this.#popup?.action(input);
    if (!anchor) return;
    if (input.action === "settings") {
      const window = this.#options.getMainWindow();
      if (
        window &&
        !window.isDestroyed() &&
        isTrustedRendererUrl(window.webContents.getURL()) &&
        sendToRenderer(window, IPC_ENDPOINTS.selectionSpeech.openSettings)
      )
        this.#options.presentMainWindow(window);
      return;
    }
    if (input.action === "stop") this.stop();
    else if (input.action === "read") {
      this.stop();
      this.#toggle(anchor);
    }
  }

  #changeControls(active: ActiveSelection, controls: SelectionSpeechControls): void {
    const newVoice = active.controls.voice !== controls.voice;
    if (!newVoice && active.controls.speed === controls.speed) return;
    active.controls = controls;
    if (!active.language) return;
    if (newVoice) {
      active.abort.abort();
      active.id = ++this.#nextId;
      active.abort = new AbortController();
    }
    if (!sendToRenderer(active.window, IPC_ENDPOINTS.selectionSpeech.controls, { id: active.id, ...controls }))
      this.stop();
  }

  publishLevel({ id, level }: SelectionSpeechLevel): boolean {
    return this.#active?.id === id && this.#active.language !== null && this.#popup?.publishLevel(level) === true;
  }

  suspend(reason: "lock" | "sleep"): void {
    this.#suspended.add(reason);
    this.#popup?.disable();
    this.stop();
  }

  resume(reason: "lock" | "sleep"): void {
    this.#suspended.delete(reason);
    if (this.#enabled && !this.#suspended.size) this.#popup?.enable();
  }

  readonly #prepare = Effect.fn("SelectionSpeech.prepare")(function* (
    this: SelectionSpeech,
    expected?: SelectionAnchor,
  ) {
    const text = yield* this.#options.read(expected).pipe(Effect.mapError((error) => error.reason));
    const locale = this.#options.locale();
    const language = speechLanguageOf(text, isSpeechLanguage(locale) ? locale : "en");
    if (language === null) return yield* Effect.fail("unsupported" as const);
    const status = yield* this.#options.speech
      .prepareLocalModel(() => this.#options.notify("downloading"))
      .pipe(Effect.mapError(() => "model" as const));
    if (status !== "ready") return yield* Effect.fail(status);
    return { text, language };
  }).bind(this);

  #toggle(expected?: SelectionAnchor): void {
    if (this.#active) {
      this.stop();
      return;
    }
    const window = this.#options.getMainWindow();
    if (
      !this.#enabled ||
      this.#suspended.size ||
      this.#destroyed ||
      !window ||
      window.isDestroyed() ||
      !isTrustedRendererUrl(window.webContents.getURL())
    )
      return;
    const request: ActiveSelection = {
      id: ++this.#nextId,
      window,
      abort: new AbortController(),
      language: null,
      controls: this.#currentControls(),
    };
    this.#active = request;
    this.#popup?.reading();
    void Effect.runPromise(Effect.result(this.#prepare(expected)), { signal: request.abort.signal }).then(
      (result) => {
        if (this.#active !== request) return;
        if (Result.isFailure(result)) {
          this.finish({ id: request.id, outcome: "finished" });
          this.#options.notify(result.failure);
          return;
        }
        request.language = result.success.language;
        if (
          this.#options.getMainWindow() !== window ||
          window.isDestroyed() ||
          !isTrustedRendererUrl(window.webContents.getURL()) ||
          !sendToRenderer(window, IPC_ENDPOINTS.selectionSpeech.reading, {
            id: request.id,
            ...result.success,
            ...request.controls,
          })
        )
          this.finish({ id: request.id, outcome: "finished" });
      },
      () => this.finish({ id: request.id, outcome: "failed" }),
    );
  }

  async speak({ id, text }: SelectionSpeechPart): Promise<SpeechAudio | null> {
    const request = this.#active;
    if (!request?.language || request.id !== id) return null;
    const { signal } = request.abort;
    const audio = await Effect.runPromiseExit(
      this.#options.speech.speakLocal({
        text,
        language: request.language,
        voice: request.controls.voice,
        selectionSpeed: request.controls.speed,
      }),
      { signal },
    );
    if (signal.aborted) return null;
    if (Exit.isFailure(audio)) throw new Error(sourceText("error.voice.speech.failed"));
    return audio.value;
  }

  finish({ id, outcome }: SelectionSpeechResult): void {
    if (this.#active?.id !== id) return;
    this.#active.abort.abort();
    this.#active = null;
    this.#popup?.finished();
    if (outcome !== "finished") this.#options.notify(outcome);
  }

  stop(): void {
    const active = this.#active;
    if (!active) return;
    this.finish({ id: active.id, outcome: "finished" });
    sendToRenderer(active.window, IPC_ENDPOINTS.selectionSpeech.reading, null);
  }

  destroy(): void {
    this.#destroyed = true;
    this.#enabled = false;
    this.#popup?.disable();
    this.stop();
    this.#shortcut.destroy();
  }
}
