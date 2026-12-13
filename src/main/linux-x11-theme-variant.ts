import { createRequire } from "node:module";
import { createOpenBotLogger, toLogValue } from "@openbot/logging";
import type { BrowserWindow } from "electron";
import type * as Koffi from "koffi";

const logger = createOpenBotLogger("linux-x11-theme-variant");
const requireModule = createRequire(import.meta.url);

const THEME_VARIANT_PROPERTY = "_GTK_THEME_VARIANT";
const DARK_VARIANT = "dark";
const BYTE_FORMAT = 8;
const PROPERTY_MODE_REPLACE = 0;

interface XThemeVariant {
  koffi: typeof Koffi;
  display: unknown;
  variantAtom: number;
  textAtom: number;
  changeProperty: (
    display: unknown,
    window: number,
    property: number,
    type: number,
    format: number,
    mode: number,
    data: string,
    count: number,
  ) => number;
  deleteProperty: (display: unknown, window: number, property: number) => number;
  flush: (display: unknown) => number;
}

let xThemeVariantAfterFirstLoad: XThemeVariant | null | undefined;

function loadXThemeVariantOnce(): XThemeVariant | null {
  if (xThemeVariantAfterFirstLoad !== undefined) return xThemeVariantAfterFirstLoad;
  try {
    const koffi: typeof Koffi = requireModule("koffi");
    const x11 = koffi.load("libX11.so.6");
    const openDisplay = x11.func("void *XOpenDisplay(const char *name)");
    const internAtom = x11.func("unsigned long XInternAtom(void *display, const char *name, int onlyIfExists)");
    const display = openDisplay(null);
    if (!display) throw new Error("XOpenDisplay returned no display.");
    xThemeVariantAfterFirstLoad = {
      koffi,
      display,
      variantAtom: Number(internAtom(display, THEME_VARIANT_PROPERTY, 0)),
      textAtom: Number(internAtom(display, "UTF8_STRING", 0)),
      changeProperty: x11.func(
        "int XChangeProperty(void *display, unsigned long window, unsigned long property, unsigned long type, int format, int mode, const char *data, int count)",
      ),
      deleteProperty: x11.func("int XDeleteProperty(void *display, unsigned long window, unsigned long property)"),
      flush: x11.func("int XFlush(void *display)"),
    };
  } catch (error) {
    xThemeVariantAfterFirstLoad = null;
    logger.warn("Unable to load Xlib for the window title bar theme:", toLogValue(error));
  }
  return xThemeVariantAfterFirstLoad;
}

export function setX11ThemeVariant(window: BrowserWindow, dark: boolean): void {
  if (process.platform !== "linux" || window.isDestroyed()) return;
  const x = loadXThemeVariantOnce();
  if (!x) return;
  try {
    const handle = window.getNativeWindowHandle();
    const xid = Number(x.koffi.decode(handle, handle.length === 8 ? "uint64_t" : "uint32_t"));
    if (dark) {
      x.changeProperty(
        x.display,
        xid,
        x.variantAtom,
        x.textAtom,
        BYTE_FORMAT,
        PROPERTY_MODE_REPLACE,
        DARK_VARIANT,
        DARK_VARIANT.length,
      );
    } else {
      x.deleteProperty(x.display, xid, x.variantAtom);
    }
    x.flush(x.display);
  } catch (error) {
    logger.warn("Unable to set the theme of a window title bar:", toLogValue(error));
  }
}
