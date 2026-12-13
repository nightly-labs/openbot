import { writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import type { AppAppearancePreference, AppThemePalette } from "@openbot/contracts/app-appearance";
import { Effect } from "effect";
import { app, BrowserWindow, nativeTheme } from "electron";
import type * as Koffi from "koffi";
import { readSavedScheme } from "../src/main/appearance-service";
import { usesX11Windows } from "../src/main/linux-wayland-output";
import { followNativeFrameTheme, setInitialFrameScheme, setWindowAppearance } from "../src/main/window-appearance";

function argument(name: string): string {
  const value = process.argv.find((item) => item.startsWith(`--${name}=`));
  if (!value) throw new Error(`Missing --${name}=`);
  return value.slice(name.length + 3);
}

const userDataPath = argument("user-data");
const preferenceFile = argument("preference-file");
const expectedAtStart = argument("expect-start") === "dark" ? "dark" : null;
app.setPath("userData", userDataPath);

const koffi: typeof Koffi = createRequire(import.meta.url)("koffi");
const x11 = koffi.load("libX11.so.6");
const openDisplay = x11.func("void *XOpenDisplay(const char *name)");
const internAtom = x11.func("unsigned long XInternAtom(void *display, const char *name, int onlyIfExists)");
const getWindowProperty = x11.func(
  "int XGetWindowProperty(void *display, unsigned long window, unsigned long property, long offset, long length, int remove, unsigned long type, _Out_ unsigned long *actualType, _Out_ int *actualFormat, _Out_ unsigned long *count, _Out_ unsigned long *after, _Out_ void **data)",
);
const xFree = x11.func("int XFree(void *data)");
const readerDisplay = openDisplay(null);
const variantAtom = internAtom(readerDisplay, "_GTK_THEME_VARIANT", 0);

function themeVariant(window: BrowserWindow): string | null {
  const handle = window.getNativeWindowHandle();
  const xid = koffi.decode(handle, handle.length === 8 ? "uint64_t" : "uint32_t");
  const type = [0];
  const format = [0];
  const count = [0];
  const after = [0];
  const data: unknown[] = [null];
  getWindowProperty(readerDisplay, xid, variantAtom, 0, 64, 0, 0, type, format, count, after, data);
  if (!data[0]) return null;
  const text = Number(count[0]) > 0 ? String(koffi.decode(data[0], "char", Number(count[0]))) : null;
  xFree(data[0]);
  return text;
}

async function settledVariant(window: BrowserWindow, expected: string | null): Promise<string | null> {
  const deadline = Date.now() + 3_000;
  let value = themeVariant(window);
  while (value !== expected && Date.now() < deadline) {
    await new Promise((done) => setImmediate(done));
    value = themeVariant(window);
  }
  return value;
}

const darkPalette: AppThemePalette = {
  id: "night",
  name: "Night",
  scheme: "dark",
  colors: {
    canvas: "#101010",
    frame: "#101010",
    sidebar: "#101010",
    surface: "#101010",
    text: "#f0f0f0",
    textMuted: "#a0a0a0",
    border: "#303030",
    accent: "#4060ff",
    accentForeground: "#ffffff",
    success: "#20a040",
    warning: "#c09020",
    danger: "#c03030",
  },
};

function preference(change: Partial<AppAppearancePreference>): AppAppearancePreference {
  return {
    appearance: "light",
    transparentWindow: false,
    palette: null,
    palettes: [darkPalette],
    chatBackgroundLight: null,
    chatBackgroundDark: null,
    interfaceFont: null,
    codeFont: null,
    ...change,
  };
}

interface Step {
  name: string;
  expected: string | null;
  actual: string | null;
}

void app.whenReady().then(async () => {
  const steps: Step[] = [];
  const check = async (name: string, window: BrowserWindow, expected: string | null) => {
    steps.push({ name, expected, actual: await settledVariant(window, expected) });
  };
  const x11Windows = usesX11Windows();
  setInitialFrameScheme(await Effect.runPromise(readSavedScheme(preferenceFile, join(userDataPath, "themes"))));
  const first = new BrowserWindow({ width: 480, height: 320, show: false });
  followNativeFrameTheme(first);
  await check("saved theme before the window shows", first, expectedAtStart);
  await first.loadURL("data:text/html,<p>frame theme</p>");
  first.show();
  await check("saved theme after the window shows", first, expectedAtStart);
  setWindowAppearance(preference({ appearance: "dark" }));
  await check("change to dark", first, "dark");
  setWindowAppearance(preference({ appearance: "light" }));
  await check("change to light", first, null);
  setWindowAppearance(preference({ appearance: "light", palette: darkPalette.id }));
  await check("dark palette over light", first, "dark");
  setWindowAppearance(preference({ appearance: "system" }));
  await check("system theme", first, nativeTheme.shouldUseDarkColors ? "dark" : null);
  setWindowAppearance(preference({ appearance: "dark" }));
  const second = new BrowserWindow({ width: 480, height: 320, show: false });
  followNativeFrameTheme(second);
  await check("new window after a change to dark", second, "dark");
  first.destroy();
  setWindowAppearance(preference({ appearance: "light" }));
  await check("change to light after a window closed", second, null);
  writeFileSync(
    argument("report"),
    JSON.stringify({ x11Windows, steps, passed: x11Windows && steps.every((s) => s.actual === s.expected) }),
  );
  app.quit();
});
