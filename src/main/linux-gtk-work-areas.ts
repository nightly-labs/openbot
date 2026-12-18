import { isDeepStrictEqual } from "node:util";
import { createOpenBotLogger, toLogValue } from "@openbot/logging";
import { Effect, Schema } from "effect";
import type { Display, Rectangle } from "electron";
import type { OverlayScreen, OverlayWorkAreas } from "./linux-hyprland-overlay";
import { openX11RootProperties, type X11RootProperties } from "./linux-x11-activation";

const logger = createOpenBotLogger("linux-gtk-work-areas");

const READ_INTERVAL_MS = 2000;
const RECTANGLE_VALUES = 4;

class GtkWorkAreasReadFailed extends Schema.TaggedError<GtkWorkAreasReadFailed>()("GtkWorkAreasReadFailed", {
  cause: Schema.Defect(),
}) {}

function readOrLog<T>(read: () => T, fallback: T, message: string): T {
  return Effect.runSync(
    Effect.try({ try: read, catch: (cause) => new GtkWorkAreasReadFailed({ cause }) }).pipe(
      Effect.catch((error) =>
        Effect.sync(() => {
          logger.warn(message, toLogValue(error.cause));
          return fallback;
        }),
      ),
    ),
  );
}

function rectangles(values: readonly number[]): Rectangle[] {
  if (values.length % RECTANGLE_VALUES !== 0) return [];
  const result: Rectangle[] = [];
  for (let index = 0; index < values.length; index += RECTANGLE_VALUES) {
    const [x = 0, y = 0, width = 0, height = 0] = values.slice(index, index + RECTANGLE_VALUES);
    if (width > 0 && height > 0) result.push({ x, y, width, height });
  }
  return result;
}

function overlap(first: Rectangle, second: Rectangle): Rectangle | null {
  const x = Math.max(first.x, second.x);
  const y = Math.max(first.y, second.y);
  const endX = Math.min(first.x + first.width, second.x + second.width);
  const endY = Math.min(first.y + first.height, second.y + second.height);
  return endX > x && endY > y ? { x, y, width: endX - x, height: endY - y } : null;
}

function pixelBounds(display: Display): Rectangle {
  return {
    x: display.nativeOrigin.x,
    y: display.nativeOrigin.y,
    width: Math.round(display.bounds.width * display.scaleFactor),
    height: Math.round(display.bounds.height * display.scaleFactor),
  };
}

function largestOverlap(bounds: Rectangle, workAreas: readonly Rectangle[]): Rectangle | null {
  let largest: Rectangle | null = null;
  for (const workArea of workAreas) {
    const candidate = overlap(bounds, workArea);
    if (candidate && candidate.width * candidate.height > (largest ? largest.width * largest.height : 0)) {
      largest = candidate;
    }
  }
  return largest;
}

function gtkWorkArea(display: Display, workAreas: readonly Rectangle[]): Rectangle | null {
  const pixels = pixelBounds(display);
  const area = largestOverlap(pixels, workAreas);
  if (!area || display.scaleFactor <= 0) return null;
  const { bounds, scaleFactor } = display;
  const x = Math.round(bounds.x + (area.x - pixels.x) / scaleFactor);
  const y = Math.round(bounds.y + (area.y - pixels.y) / scaleFactor);
  const endX = Math.round(bounds.x + bounds.width - (pixels.x + pixels.width - area.x - area.width) / scaleFactor);
  const endY = Math.round(bounds.y + bounds.height - (pixels.y + pixels.height - area.y - area.height) / scaleFactor);
  return endX > x && endY > y ? { x, y, width: endX - x, height: endY - y } : null;
}

export class GtkWorkAreas implements OverlayWorkAreas {
  readonly #properties: X11RootProperties;
  readonly #listeners = new Set<() => void>();
  #workAreas: readonly Rectangle[] = [];
  #timer: ReturnType<typeof setInterval> | null = null;

  constructor(properties: X11RootProperties) {
    this.#properties = properties;
  }

  start(): void {
    if (this.#timer) return;
    this.#timer = setInterval(() => this.refresh(), READ_INTERVAL_MS);
    this.#timer.unref();
    this.refresh();
  }

  onChange(listener: () => void): void {
    this.#listeners.add(listener);
    if (this.#workAreas.length > 0) listener();
  }

  screen(screen: OverlayScreen): OverlayScreen {
    const displays = () => this.#withWorkAreas(screen.getAllDisplays());
    const current = (display: Display) => displays().find((candidate) => candidate.id === display.id) ?? display;
    return {
      getAllDisplays: displays,
      getPrimaryDisplay: () => current(screen.getPrimaryDisplay()),
      getDisplayMatching: (rectangle) => current(screen.getDisplayMatching(rectangle)),
      getCursorScreenPoint: () => screen.getCursorScreenPoint(),
    };
  }

  dispose(): void {
    this.#listeners.clear();
    this.#stopReading();
    this.#properties.close();
  }

  refresh(): void {
    if (!this.#timer) return;
    const workAreas = readOrLog(() => this.#read(), null, "Could not read the work areas of the GNOME monitors:");
    if (workAreas) {
      this.#keep(workAreas);
      return;
    }
    this.#stopReading();
    this.#keep([]);
  }

  #read(): Rectangle[] {
    const desktop = this.#properties.cardinals("_NET_CURRENT_DESKTOP")?.[0] ?? 0;
    return rectangles(this.#properties.cardinals(`_GTK_WORKAREAS_D${desktop}`) ?? []);
  }

  #keep(workAreas: Rectangle[]): void {
    if (isDeepStrictEqual(workAreas, this.#workAreas)) return;
    this.#workAreas = workAreas;
    for (const listener of this.#listeners) listener();
  }

  #withWorkAreas(displays: Display[]): Display[] {
    if (this.#workAreas.length === 0) return displays;
    return displays.map((display) => {
      const workArea = gtkWorkArea(display, this.#workAreas);
      return workArea && !isDeepStrictEqual(workArea, display.workArea) ? { ...display, workArea } : display;
    });
  }

  #stopReading(): void {
    if (this.#timer) clearInterval(this.#timer);
    this.#timer = null;
  }
}

function supportsGtkWorkAreas(properties: X11RootProperties): boolean {
  const hint = properties.atom("_GTK_WORKAREAS");
  return hint !== 0 && (properties.cardinals("_NET_SUPPORTED") ?? []).includes(hint);
}

export function watchGtkWorkAreas(): GtkWorkAreas | null {
  const properties = readOrLog(openX11RootProperties, null, "Could not open the X11 display for the work areas:");
  if (!properties) return null;
  const supported = readOrLog(
    () => supportsGtkWorkAreas(properties),
    false,
    "Could not check the work areas of the GNOME monitors:",
  );
  if (!supported) {
    properties.close();
    return null;
  }
  const workAreas = new GtkWorkAreas(properties);
  workAreas.start();
  return workAreas;
}
