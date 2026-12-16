import { createRequire } from "node:module";
import { createOpenBotLogger, toLogValue } from "@openbot/logging";
import type { BrowserWindow, Rectangle } from "electron";
import type * as Koffi from "koffi";

const logger = createOpenBotLogger("linux-x11-input-shape");
const requireModule = createRequire(import.meta.url);

const SHAPE_INPUT = 2;
const SHAPE_SET = 0;
const UNSORTED_RECTANGLES = 0;

interface XShape {
  koffi: typeof Koffi;
  display: unknown;
  combineRectangles: (
    display: unknown,
    window: number,
    kind: number,
    xOffset: number,
    yOffset: number,
    rectangles: Rectangle[],
    count: number,
    operation: number,
    ordering: number,
  ) => void;
  flush: (display: unknown) => number;
}

let xShapeAfterFirstLoad: XShape | null | undefined;

function loadXShapeOnce(): XShape | null {
  if (xShapeAfterFirstLoad !== undefined) return xShapeAfterFirstLoad;
  try {
    const koffi: typeof Koffi = requireModule("koffi");
    const x11 = koffi.load("libX11.so.6");
    const xext = koffi.load("libXext.so.6");
    const rectangle = koffi.struct("OpenBotXShapeRectangle", {
      x: "short",
      y: "short",
      width: "unsigned short",
      height: "unsigned short",
    });
    const openDisplay = x11.func("void *XOpenDisplay(const char *name)");
    const display = openDisplay(null);
    if (!display) throw new Error("XOpenDisplay returned no display.");
    xShapeAfterFirstLoad = {
      koffi,
      display,
      combineRectangles: xext.func("XShapeCombineRectangles", "void", [
        "void *",
        "unsigned long",
        "int",
        "int",
        "int",
        koffi.pointer(rectangle),
        "int",
        "int",
        "int",
      ]),
      flush: x11.func("int XFlush(void *display)"),
    };
  } catch (error) {
    xShapeAfterFirstLoad = null;
    logger.warn("Unable to load the X11 shape extension for the dock windows:", toLogValue(error));
  }
  return xShapeAfterFirstLoad;
}

export function setX11InputShape(window: BrowserWindow, rects: readonly Rectangle[], scaleFactor: number): void {
  if (process.platform !== "linux" || window.isDestroyed()) return;
  const x = loadXShapeOnce();
  if (!x) return;
  try {
    const handle = window.getNativeWindowHandle();
    const xid = Number(x.koffi.decode(handle, handle.length === 8 ? "uint64_t" : "uint32_t"));
    const pixels = rects
      .map((rect) => rectInPixels(rect, scaleFactor))
      .filter((rect) => rect.width > 0 && rect.height > 0);
    x.combineRectangles(x.display, xid, SHAPE_INPUT, 0, 0, pixels, pixels.length, SHAPE_SET, UNSORTED_RECTANGLES);
    x.flush(x.display);
  } catch (error) {
    logger.warn("Unable to set the click area of a dock window:", toLogValue(error));
  }
}

function rectInPixels(rect: Rectangle, scaleFactor: number): Rectangle {
  const left = pixelEdge(rect.x, scaleFactor);
  const top = pixelEdge(rect.y, scaleFactor);
  return {
    x: left,
    y: top,
    width: pixelEdge(rect.x + rect.width, scaleFactor) - left,
    height: pixelEdge(rect.y + rect.height, scaleFactor) - top,
  };
}

function pixelEdge(value: number, scaleFactor: number): number {
  return Math.round(value * scaleFactor);
}
