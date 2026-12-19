import { createRequire } from "node:module";
import { createOpenBotLogger, toLogValue } from "@openbot/logging";
import type { BrowserWindow } from "electron";
import type * as Koffi from "koffi";

const logger = createOpenBotLogger("linux-x11-activation");
const requireModule = createRequire(import.meta.url);

const X11_CLIENT_MESSAGE_EVENT = 33;
const SUBSTRUCTURE_NOTIFY_MASK = 1 << 19;
const SUBSTRUCTURE_REDIRECT_MASK = 1 << 20;
const EWMH_SOURCE_PAGER_OR_TOOL = 2;
const X11_CURRENT_TIME = 0;
const NO_REQUESTOR_ACTIVE_WINDOW = 0;
const X_EVENT_SIZE_IN_LONGS = 24;
const X_SUCCESS = 0;
const ANY_PROPERTY_TYPE = 0;
const CARDINAL_FORMAT = 32;
const WHOLE_PROPERTY_IN_LONGS = 0x10000;

interface Xlib {
  koffi: typeof Koffi;
  openDisplay: (name: null) => unknown;
  closeDisplay: (display: unknown) => number;
  defaultRootWindow: (display: unknown) => number;
  defaultScreen: (display: unknown) => number;
  getSelectionOwner: (display: unknown, selection: number) => number;
  internAtom: (display: unknown, name: string, onlyIfExists: number) => number;
  sendEvent: (display: unknown, window: number, propagate: number, mask: number, event: unknown) => number;
  getWindowProperty: (
    display: unknown,
    window: number,
    property: number,
    offset: number,
    length: number,
    remove: number,
    requestedType: number,
    actualType: [number],
    actualFormat: [number],
    items: [number],
    bytesAfter: [number],
    data: [unknown],
  ) => number;
  free: (data: unknown) => number;
}

export interface X11RootProperties {
  atom: (name: string) => number;
  cardinals: (name: string) => number[] | null;
  close: () => void;
}

let xlibAfterFirstLoad: Xlib | null | undefined;

function loadXlibOnce(): Xlib | null {
  if (xlibAfterFirstLoad !== undefined) return xlibAfterFirstLoad;
  try {
    const koffi: typeof Koffi = requireModule("koffi");
    const library = koffi.load("libX11.so.6");
    const clientMessage = koffi.struct("OpenBotXClientMessageEvent", {
      type: "int",
      serial: "unsigned long",
      send_event: "int",
      display: "void *",
      window: "unsigned long",
      message_type: "unsigned long",
      format: "int",
      data: koffi.array("long", 5),
    });
    const event = koffi.union("OpenBotXEvent", {
      xclient: clientMessage,
      pad: koffi.array("long", X_EVENT_SIZE_IN_LONGS),
    });
    xlibAfterFirstLoad = {
      koffi,
      openDisplay: library.func("void *XOpenDisplay(const char *name)"),
      closeDisplay: library.func("int XCloseDisplay(void *display)"),
      defaultRootWindow: library.func("unsigned long XDefaultRootWindow(void *display)"),
      defaultScreen: library.func("int XDefaultScreen(void *display)"),
      getSelectionOwner: library.func("unsigned long XGetSelectionOwner(void *display, unsigned long selection)"),
      internAtom: library.func("unsigned long XInternAtom(void *display, const char *name, int only_if_exists)"),
      sendEvent: library.func("XSendEvent", "int", ["void *", "unsigned long", "int", "long", koffi.pointer(event)]),
      getWindowProperty: library.func(
        "int XGetWindowProperty(void *display, unsigned long window, unsigned long property, long offset, long length, int remove, unsigned long requested_type, _Out_ unsigned long *actual_type, _Out_ int *actual_format, _Out_ unsigned long *items, _Out_ unsigned long *bytes_after, _Out_ void **data)",
      ),
      free: library.func("int XFree(void *data)"),
    };
  } catch (error) {
    xlibAfterFirstLoad = null;
    logger.warn("Unable to load Xlib for the dock windows:", toLogValue(error));
  }
  return xlibAfterFirstLoad;
}

export function forceActivateX11Window(window: BrowserWindow): void {
  if (process.platform !== "linux") return;
  const x = loadXlibOnce();
  if (!x) return;
  try {
    const handle = window.getNativeWindowHandle();
    const xid = Number(x.koffi.decode(handle, handle.length === 8 ? "uint64_t" : "uint32_t"));
    const display = x.openDisplay(null);
    if (!display) {
      logger.warn("Unable to open the X11 display to focus a dock window.");
      return;
    }
    try {
      x.sendEvent(display, x.defaultRootWindow(display), 0, SUBSTRUCTURE_NOTIFY_MASK | SUBSTRUCTURE_REDIRECT_MASK, {
        xclient: {
          type: X11_CLIENT_MESSAGE_EVENT,
          serial: 0,
          send_event: 1,
          display,
          window: xid,
          message_type: x.internAtom(display, "_NET_ACTIVE_WINDOW", 0),
          format: 32,
          data: [EWMH_SOURCE_PAGER_OR_TOOL, X11_CURRENT_TIME, NO_REQUESTOR_ACTIVE_WINDOW, 0, 0],
        },
      });
    } finally {
      x.closeDisplay(display);
    }
  } catch (error) {
    logger.warn("Unable to ask the X11 window manager to focus a dock window:", toLogValue(error));
  }
}

export function openX11RootProperties(): X11RootProperties | null {
  if (process.platform !== "linux") return null;
  const x = loadXlibOnce();
  if (!x) return null;
  const display = x.openDisplay(null);
  if (!display) return null;
  const root = x.defaultRootWindow(display);
  const atoms = new Map<string, number>();
  const atom = (name: string) => {
    const known = atoms.get(name);
    if (known !== undefined) return known;
    const found = Number(x.internAtom(display, name, 1));
    if (found !== 0) atoms.set(name, found);
    return found;
  };
  return {
    atom,
    cardinals: (name) => {
      const property = atom(name);
      if (property === 0) return null;
      const format: [number] = [0];
      const items: [number] = [0];
      const data: [unknown] = [null];
      const status = x.getWindowProperty(
        display,
        root,
        property,
        0,
        WHOLE_PROPERTY_IN_LONGS,
        0,
        ANY_PROPERTY_TYPE,
        [0],
        format,
        items,
        [0],
        data,
      );
      if (status !== X_SUCCESS || !data[0]) return null;
      try {
        const count = Number(items[0]);
        if (format[0] !== CARDINAL_FORMAT || count === 0) return null;
        return Array.from<unknown, number>(x.koffi.decode(data[0], "long", count), Number);
      } finally {
        x.free(data[0]);
      }
    },
    close: () => x.closeDisplay(display),
  };
}

let compositorRunningAtFirstCheck: boolean | undefined;

export function x11CompositorRunning(): boolean {
  compositorRunningAtFirstCheck ??= askX11ForCompositor();
  return compositorRunningAtFirstCheck;
}

function askX11ForCompositor(): boolean {
  const x = loadXlibOnce();
  if (!x) return true;
  try {
    const display = x.openDisplay(null);
    if (!display) return true;
    try {
      const selection = x.internAtom(display, `_NET_WM_CM_S${x.defaultScreen(display)}`, 0);
      return Number(x.getSelectionOwner(display, selection)) !== 0;
    } finally {
      x.closeDisplay(display);
    }
  } catch (error) {
    logger.warn("Unable to ask X11 whether a compositor runs:", toLogValue(error));
    return true;
  }
}
