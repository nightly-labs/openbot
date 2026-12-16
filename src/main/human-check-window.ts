import { randomUUID } from "node:crypto";
import { Effect } from "effect";
import { BrowserWindow, session as electronSession, type Session, shell, type WebContents } from "electron";

const WINDOW_WIDTH = 460;
const WINDOW_HEIGHT = 600;
const HUMAN_CHECK_PATH = "/human-check";
const HUMAN_CHECK_API_PATH = "/v1/auth/human-check";
const ERR_ABORTED = -3;

export interface HumanCheckWindowOptions {
  parent: () => BrowserWindow | null;
  locale: () => string;
}

interface OpenCheck {
  window: BrowserWindow;
  finish: (passed: boolean) => void;
}

function sameAddress(value: string, origin: string, path: string): boolean {
  if (!URL.canParse(value)) return false;
  const url = new URL(value);
  return url.origin === origin && url.pathname === path;
}

function openOutside(value: string): void {
  if (URL.canParse(value) && new URL(value).protocol === "https:")
    void shell.openExternal(value).catch(() => undefined);
}

export class HumanCheckWindow {
  readonly #options: HumanCheckWindowOptions;
  #open: OpenCheck | null = null;

  constructor(options: HumanCheckWindowOptions) {
    this.#options = options;
  }

  open(url: string): Effect.Effect<boolean> {
    return Effect.callback<boolean>((resume) => {
      this.#open?.finish(false);
      const check = this.#start(new URL(url), (passed) => resume(Effect.succeed(passed)));
      return Effect.sync(() => check.finish(false));
    });
  }

  #start(page: URL, resolve: (passed: boolean) => void): OpenCheck {
    const session = electronSession.fromPartition(`openbot-human-check-${randomUUID()}`, { cache: false });
    session.setUserAgent(session.getUserAgent(), this.#options.locale());
    session.setPermissionRequestHandler((_contents, _permission, callback) => callback(false));
    session.setPermissionCheckHandler(() => false);
    session.on("will-download", (event) => event.preventDefault());
    const parent = this.#options.parent();
    const window = new BrowserWindow({
      width: WINDOW_WIDTH,
      height: WINDOW_HEIGHT,
      ...(parent && !parent.isDestroyed() ? { parent } : {}),
      show: false,
      autoHideMenuBar: true,
      minimizable: false,
      maximizable: false,
      fullscreenable: false,
      webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, session },
    });
    let finished = false;
    const check: OpenCheck = {
      window,
      finish: (passed) => {
        if (finished) return;
        finished = true;
        if (this.#open === check) this.#open = null;
        resolve(passed);
        if (!window.isDestroyed()) window.destroy();
        void clearSession(session);
      },
    };
    this.#open = check;
    session.webRequest.onCompleted((details) => {
      if (
        details.method === "POST" &&
        details.statusCode === 200 &&
        sameAddress(details.url, page.origin, HUMAN_CHECK_API_PATH)
      )
        check.finish(true);
    });
    window.once("ready-to-show", () => window.show());
    window.on("closed", () => check.finish(false));
    const contents = window.webContents;
    contents.on("did-fail-load", (_event, code, _description, _url, isMainFrame) => {
      if (isMainFrame && code !== ERR_ABORTED) check.finish(false);
    });
    contents.on("render-process-gone", () => check.finish(false));
    guard(contents, page.origin);
    void window.loadURL(page.toString()).catch(() => check.finish(false));
    return check;
  }
}

function guard(contents: WebContents, origin: string): void {
  contents.on("will-navigate", (event) => {
    if (sameAddress(event.url, origin, HUMAN_CHECK_PATH)) return;
    event.preventDefault();
    openOutside(event.url);
  });
  contents.on("will-redirect", (event) => {
    if (event.isMainFrame && !sameAddress(event.url, origin, HUMAN_CHECK_PATH)) event.preventDefault();
  });
  contents.setWindowOpenHandler(({ url }) => {
    openOutside(url);
    return { action: "deny" };
  });
}

async function clearSession(session: Session): Promise<void> {
  await session.clearStorageData().catch(() => undefined);
}
