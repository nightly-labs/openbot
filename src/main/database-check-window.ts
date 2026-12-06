import type { AppTranslate, TranslatedLocale } from "@openbot/i18n";
import { localeDirection } from "@openbot/i18n";
import { Effect } from "effect";
import { app, BrowserWindow, nativeTheme, session } from "electron";

const PARTITION = "openbot-database-check";
const SHOW_DELAY_MS = 1_000;

export interface DatabaseCheckWindowOptions {
  locale: TranslatedLocale;
  translate: AppTranslate;
  iconPath: string;
  showWithoutFocus: boolean;
}

export function whileDatabaseCheckWindowShows<A, E, R>(
  options: DatabaseCheckWindowOptions,
  check: Effect.Effect<A, E, R>,
): Effect.Effect<A, E, R> {
  return Effect.acquireUseRelease(
    Effect.sync(() => openDatabaseCheckWindow(options)),
    () => check,
    (close) => Effect.sync(close),
  );
}

function openDatabaseCheckWindow(options: DatabaseCheckWindowOptions): () => void {
  let window: BrowserWindow | null = null;
  const showTimer = setTimeout(() => {
    window = createWindow(options);
  }, SHOW_DELAY_MS);
  return () => {
    clearTimeout(showTimer);
    if (window && !window.isDestroyed()) window.destroy();
    window = null;
  };
}

function createWindow(options: DatabaseCheckWindowOptions): BrowserWindow {
  const checkSession = session.fromPartition(PARTITION);
  checkSession.setPermissionRequestHandler((_webContents, _permission, callback) => callback(false));
  checkSession.setPermissionCheckHandler(() => false);
  checkSession.webRequest.onBeforeRequest((details, callback) =>
    callback({ cancel: !details.url.startsWith("data:") }),
  );
  const window = new BrowserWindow({
    width: 440,
    height: 220,
    useContentSize: true,
    resizable: false,
    minimizable: true,
    maximizable: false,
    fullscreenable: false,
    show: false,
    center: true,
    title: options.translate("startup.databaseCheckTitle"),
    icon: options.iconPath,
    backgroundColor: nativeTheme.shouldUseDarkColors ? "#1c1c1e" : "#ffffff",
    autoHideMenuBar: true,
    webPreferences: {
      session: checkSession,
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      webSecurity: true,
      spellcheck: false,
      devTools: !app.isPackaged,
    },
  });
  window.setMenuBarVisibility(false);
  const contents = window.webContents;
  contents.setWindowOpenHandler(() => ({ action: "deny" }));
  contents.on("will-attach-webview", (event) => event.preventDefault());
  contents.on("will-redirect", (event) => event.preventDefault());
  contents.on("will-navigate", (event) => event.preventDefault());
  window.once("ready-to-show", () => {
    if (window.isDestroyed()) return;
    if (options.showWithoutFocus) window.showInactive();
    else window.show();
  });
  void window
    .loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(databaseCheckPage(options))}`)
    .catch(() => undefined);
  return window;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function databaseCheckPage({ locale, translate }: DatabaseCheckWindowOptions): string {
  const title = escapeHtml(translate("startup.databaseCheckTitle"));
  const body = escapeHtml(translate("startup.databaseCheckBody"));
  return `<!doctype html>
<html lang="${escapeHtml(locale)}" dir="${localeDirection(locale)}">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; form-action 'none'; base-uri 'none'">
<title>${title}</title>
<style>
:root { color-scheme: light dark; --text: #1d1d1f; --muted: #6e6e73; --surface: #ffffff; --line: #d2d2d7; }
@media (prefers-color-scheme: dark) { :root { --text: #f5f5f7; --muted: #a1a1a6; --surface: #1c1c1e; --line: #3a3a3c; } }
* { box-sizing: border-box; }
html, body { margin: 0; height: 100%; }
body { background: var(--surface); color: var(--text); font: 14px/1.5 system-ui, -apple-system, "Segoe UI", sans-serif; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; padding: 24px 32px; text-align: center; -webkit-user-select: none; user-select: none; cursor: default; }
h1 { font-size: 17px; line-height: 1.3; margin: 0; font-weight: 600; }
p { margin: 0; color: var(--muted); }
.spinner { width: 22px; height: 22px; border-radius: 50%; border: 2px solid var(--line); border-top-color: var(--text); animation: spin 900ms linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }
@media (prefers-reduced-motion: reduce) { .spinner { animation-duration: 2700ms; } }
</style>
</head>
<body>
<div class="spinner" role="progressbar" aria-label="${title}"></div>
<h1>${title}</h1>
<p>${body}</p>
</body>
</html>`;
}
