import { SCREEN_ASK_MAX_PIXELS, type ScreenAskImage } from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { createOpenBotLogger, toLogValue } from "@openbot/logging";
import { Effect } from "effect";
import {
  ScreenCaptureFailed,
  type ScreenCaptureHost,
  type ScreenCaptureImage,
  type ScreenCaptureRectangle,
  type ScreenCaptureRequest,
  type ScreenCaptureSources,
} from "../backend/agent/screen-capture";
import type { PortalScreenshotRefused, PortalScreenshotUnavailable } from "./linux-screenshot-portal";

const logger = createOpenBotLogger("screen-capture");

const MAX_CAPTURE_PIXELS = 4_194_304;
const MAX_LISTED_WINDOWS = 100;
const WINDOW_THUMBNAIL_SIZE = { width: 1920, height: 1920 };
const PORTAL_SCALE_TOLERANCE = 0.01;

export interface CaptureImage {
  isEmpty(): boolean;
  getSize(): { width: number; height: number };
  crop(rectangle: ScreenCaptureRectangle): CaptureImage;
  resize(options: { width: number; height: number; quality: "good" }): CaptureImage;
  toPNG(): Uint8Array;
  toBitmap(): Uint8Array;
}

interface CaptureSource {
  id: string;
  name: string;
  display_id: string;
  thumbnail: CaptureImage;
}

interface CaptureDisplay {
  id: number;
  label: string;
  bounds: ScreenCaptureRectangle;
  scaleFactor: number;
}

export interface ScreenCapturerOptions {
  platform: NodeJS.Platform;
  screenAccess: () => string;
  displays: () => CaptureDisplay[];
  primaryDisplayId: () => number;
  getSources: (options: {
    types: Array<"screen" | "window">;
    thumbnailSize: { width: number; height: number };
  }) => Promise<CaptureSource[]>;
  desktopScreenshot?: () => Effect.Effect<CaptureImage, PortalScreenshotUnavailable | PortalScreenshotRefused>;
  displayImage?: (display: CaptureDisplay) => CaptureImage | undefined;
}

function failure(reason: string) {
  return new ScreenCaptureFailed({ reason });
}

function captureFailed(operation: string) {
  return (cause: unknown) => {
    logger.warn("A screen capture failed.", { operation, cause: toLogValue(cause) });
    return failure(sourceText("error.agent.screenCaptureFailed"));
  };
}

function nativeSize(display: CaptureDisplay) {
  return {
    width: Math.max(1, Math.round(display.bounds.width * display.scaleFactor)),
    height: Math.max(1, Math.round(display.bounds.height * display.scaleFactor)),
  };
}

function contains(outer: ScreenCaptureRectangle, inner: ScreenCaptureRectangle): boolean {
  return (
    inner.x >= outer.x &&
    inner.y >= outer.y &&
    inner.x + inner.width <= outer.x + outer.width &&
    inner.y + inner.height <= outer.y + outer.height
  );
}

function regionPixels(
  display: CaptureDisplay,
  image: { width: number; height: number },
  region: ScreenCaptureRectangle,
): ScreenCaptureRectangle {
  const scaleX = image.width / display.bounds.width;
  const scaleY = image.height / display.bounds.height;
  const x = Math.min(image.width - 1, Math.max(0, Math.round((region.x - display.bounds.x) * scaleX)));
  const y = Math.min(image.height - 1, Math.max(0, Math.round((region.y - display.bounds.y) * scaleY)));
  return {
    x,
    y,
    width: Math.max(1, Math.min(image.width - x, Math.round(region.width * scaleX))),
    height: Math.max(1, Math.min(image.height - y, Math.round(region.height * scaleY))),
  };
}

function desktopCrop(
  display: CaptureDisplay,
  displays: CaptureDisplay[],
  image: { width: number; height: number },
): ScreenCaptureRectangle | undefined {
  if (displays.some(({ scaleFactor }) => scaleFactor !== display.scaleFactor)) return undefined;
  const left = Math.min(...displays.map(({ bounds }) => bounds.x));
  const top = Math.min(...displays.map(({ bounds }) => bounds.y));
  const right = Math.max(...displays.map(({ bounds }) => bounds.x + bounds.width));
  const bottom = Math.max(...displays.map(({ bounds }) => bounds.y + bounds.height));
  const scaleX = image.width / (right - left);
  const scaleY = image.height / (bottom - top);
  if (Math.abs(scaleX - scaleY) > PORTAL_SCALE_TOLERANCE * Math.max(scaleX, scaleY)) return undefined;
  if (displays.length > 1 && Math.abs(scaleX - display.scaleFactor) > PORTAL_SCALE_TOLERANCE * display.scaleFactor) {
    return undefined;
  }
  const x = Math.round((display.bounds.x - left) * scaleX);
  const y = Math.round((display.bounds.y - top) * scaleY);
  const width = Math.min(image.width - x, Math.round(display.bounds.width * scaleX));
  const height = Math.min(image.height - y, Math.round(display.bounds.height * scaleY));
  return width > 0 && height > 0 ? { x, y, width, height } : undefined;
}

function bounded(image: CaptureImage, maxPixels = MAX_CAPTURE_PIXELS): CaptureImage {
  const size = image.getSize();
  const area = size.width * size.height;
  if (area <= maxPixels) return image;
  const scale = Math.sqrt(maxPixels / area);
  return image.resize({
    width: Math.max(1, Math.floor(size.width * scale)),
    height: Math.max(1, Math.floor(size.height * scale)),
    quality: "good",
  });
}

const LOWER_32_BITS = 0xffffffffn;

function matchesLower32BitDisplayId(displayId: number, sourceDisplayId: string): boolean {
  if (!/^\d{1,10}$/.test(sourceDisplayId) || !Number.isInteger(displayId) || displayId < 0) return false;
  const lowerBits = BigInt(sourceDisplayId);
  if (lowerBits > LOWER_32_BITS) return false;
  return Number((BigInt(displayId) & ~LOWER_32_BITS) | lowerBits) === displayId;
}

export class ScreenCapturer implements ScreenCaptureHost {
  readonly #options: ScreenCapturerOptions;
  #askedForPermission = false;

  constructor(options: ScreenCapturerOptions) {
    this.#options = options;
  }

  readonly listSources = Effect.fn("ScreenCapturer.listSources")(function* (
    this: ScreenCapturer,
  ): Effect.fn.Return<ScreenCaptureSources, ScreenCaptureFailed> {
    yield* this.#requirePermission(false);
    const displays = yield* this.listDisplays();
    const windows = yield* this.#sources(["window"], { width: 0, height: 0 });
    return {
      displays,
      windows: windows.slice(0, MAX_LISTED_WINDOWS).map((window) => ({ id: window.id, name: window.name })),
    };
  });

  listDisplays(): Effect.Effect<ScreenCaptureSources["displays"]> {
    return Effect.sync(() => {
      const primary = this.#options.primaryDisplayId();
      return this.#options.displays().map((display) => ({
        id: String(display.id),
        name: display.label,
        bounds: { ...display.bounds },
        scaleFactor: display.scaleFactor,
        primary: display.id === primary,
      }));
    });
  }

  promptsForPermission(): Effect.Effect<boolean> {
    return Effect.sync(() => {
      if (this.#options.platform !== "darwin" || this.#askedForPermission) return false;
      try {
        return this.#options.screenAccess() !== "granted";
      } catch {
        return false;
      }
    });
  }

  readonly capture = Effect.fn("ScreenCapturer.capture")(function* (
    this: ScreenCapturer,
    request: ScreenCaptureRequest,
  ): Effect.fn.Return<ScreenCaptureImage, ScreenCaptureFailed> {
    yield* this.#requirePermission(true);
    const displays = this.#options.displays();
    if (request.target === "window") {
      const source = (yield* this.#sources(["window"], WINDOW_THUMBNAIL_SIZE)).find(
        ({ id }) => id === request.windowId,
      );
      if (!source) return yield* failure(sourceText("error.agent.screenCaptureWindowMissing"));
      return yield* this.#encode(this.#nonEmpty(source.thumbnail), source.name);
    }
    const display =
      request.target === "region"
        ? displays.find(({ bounds }) => contains(bounds, request.region))
        : displays.find(({ id }) =>
            request.displayId ? String(id) === request.displayId : id === this.#options.primaryDisplayId(),
          );
    if (!display) {
      return yield* failure(
        sourceText(
          request.target === "region"
            ? "error.agent.screenCaptureRegionOutside"
            : "error.agent.screenCaptureDisplayMissing",
        ),
      );
    }
    const { image, name } = yield* this.#displayImage(display, displays, false);
    if (request.target !== "region") return yield* this.#encode(Effect.succeed(image), name);
    const pixels = regionPixels(display, image.getSize(), request.region);
    return yield* this.#encode(
      Effect.try({
        try: () => image.crop(pixels),
        catch: captureFailed("crop"),
      }),
      name,
    );
  });

  readonly captureBitmap = Effect.fn("ScreenCapturer.captureBitmap")(function* (
    this: ScreenCapturer,
    displayId: string,
  ): Effect.fn.Return<ScreenAskImage, ScreenCaptureFailed> {
    yield* this.#requirePermission(true);
    const displays = this.#options.displays();
    const display = displays.find(({ id }) => String(id) === displayId);
    if (!display) return yield* failure(sourceText("error.agent.screenCaptureDisplayMissing"));
    const { image } = yield* this.#displayImage(display, displays, true);
    return yield* Effect.try({
      try: (): ScreenAskImage => {
        const result = bounded(image, SCREEN_ASK_MAX_PIXELS);
        const { width, height } = result.getSize();
        return { bgra: result.toBitmap(), width, height };
      },
      catch: captureFailed("bitmap"),
    });
  });

  readonly #displayImage = Effect.fn("ScreenCapturer.displayImage")(function* (
    this: ScreenCapturer,
    display: CaptureDisplay,
    displays: CaptureDisplay[],
    allowDirect: boolean,
  ) {
    const direct = allowDirect ? this.#directImage(display) : undefined;
    if (direct) return { image: direct, name: display.label || String(display.id) };
    const desktop = yield* this.#desktopImage(display, displays);
    if (desktop && desktop !== "refused") return { image: desktop, name: display.label || String(display.id) };
    const sourceImage = this.#sourceImage(display, displays.length);
    if (desktop !== "refused") return yield* sourceImage;
    return yield* sourceImage.pipe(Effect.mapError(() => failure(sourceText("error.agent.screenCaptureDenied"))));
  });

  #directImage(display: CaptureDisplay): CaptureImage | undefined {
    const { displayImage } = this.#options;
    if (!displayImage) return undefined;
    try {
      const image = displayImage(display);
      return image && !image.isEmpty() ? image : undefined;
    } catch (error) {
      logger.warn("A direct display capture failed.", { cause: toLogValue(error) });
      return undefined;
    }
  }

  readonly #sourceImage = Effect.fn("ScreenCapturer.sourceImage")(function* (
    this: ScreenCapturer,
    display: CaptureDisplay,
    displayCount: number,
  ) {
    const sources = yield* this.#sources(["screen"], nativeSize(display));
    const source = this.#screenSource(display, displayCount, sources);
    if (!source) return yield* this.#noScreenSource(display, sources);
    return { image: yield* this.#nonEmpty(source.thumbnail), name: display.label || source.name };
  });

  readonly #desktopImage = Effect.fn("ScreenCapturer.desktopImage")(function* (
    this: ScreenCapturer,
    display: CaptureDisplay,
    displays: CaptureDisplay[],
  ) {
    const { desktopScreenshot } = this.#options;
    if (!desktopScreenshot) return undefined;
    const desktop = yield* desktopScreenshot().pipe(
      Effect.catchTag("PortalScreenshotUnavailable", () => Effect.succeed(undefined)),
      Effect.catchTag("PortalScreenshotRefused", ({ cancelled }) =>
        cancelled
          ? Effect.fail(failure(sourceText("error.agent.screenCaptureFailed")))
          : Effect.succeed<"refused">("refused"),
      ),
    );
    if (desktop === "refused") return desktop;
    if (!desktop || desktop.isEmpty()) return undefined;
    const crop = desktopCrop(display, displays, desktop.getSize());
    if (!crop) {
      logger.warn("The desktop screenshot did not match the display layout.", { size: desktop.getSize() });
      return undefined;
    }
    return yield* Effect.try({ try: () => desktop.crop(crop), catch: captureFailed("crop") });
  });

  readonly #requirePermission = Effect.fn("ScreenCapturer.requirePermission")(function* (
    this: ScreenCapturer,
    ask: boolean,
  ) {
    if (this.#options.platform !== "darwin") return;
    const screenAccess = Effect.try({
      try: () => this.#options.screenAccess(),
      catch: () => failure(sourceText("error.agent.screenCapturePermissionMissing")),
    });
    if ((yield* screenAccess) === "granted") return;
    if (!ask && !this.#askedForPermission) {
      return yield* failure(sourceText("error.agent.screenCaptureListPermission"));
    }
    if (!this.#askedForPermission) {
      this.#askedForPermission = true;
      yield* this.#sources(["screen"], { width: 1, height: 1 }).pipe(Effect.ignore);
      if ((yield* screenAccess) === "granted") return;
    }
    return yield* failure(sourceText("error.agent.screenCapturePermissionMissing"));
  });

  #sources(types: Array<"screen" | "window">, thumbnailSize: { width: number; height: number }) {
    return Effect.tryPromise({
      try: () => this.#options.getSources({ types, thumbnailSize }),
      catch: captureFailed("sources"),
    });
  }

  #screenSource(display: CaptureDisplay, displayCount: number, sources: CaptureSource[]) {
    const exact = sources.find(({ display_id }) => display_id === String(display.id));
    if (exact) return exact;
    if (this.#options.platform === "linux") {
      const truncated = sources.filter(({ display_id }) => matchesLower32BitDisplayId(display.id, display_id));
      if (truncated.length === 1) return truncated[0];
    }
    return displayCount === 1 && sources.length === 1 ? sources[0] : undefined;
  }

  #noScreenSource(display: CaptureDisplay, sources: CaptureSource[]): Effect.Effect<never, ScreenCaptureFailed> {
    logger.warn("No screen source matched a connected display.", {
      displayId: String(display.id),
      sourceDisplayIds: sources.map(({ display_id }) => display_id),
    });
    return Effect.fail(
      failure(
        sourceText(
          this.#options.platform === "darwin"
            ? "error.agent.screenCapturePermissionMissing"
            : "error.agent.screenCaptureFailed",
        ),
      ),
    );
  }

  #nonEmpty(image: CaptureImage): Effect.Effect<CaptureImage, ScreenCaptureFailed> {
    if (!image.isEmpty()) return Effect.succeed(image);
    return Effect.fail(
      failure(
        sourceText(
          this.#options.platform === "win32"
            ? "error.agent.screenCaptureEmptyWindows"
            : this.#options.platform === "darwin"
              ? "error.agent.screenCapturePermissionMissing"
              : "error.agent.screenCaptureFailed",
        ),
      ),
    );
  }

  #encode(image: Effect.Effect<CaptureImage, ScreenCaptureFailed>, sourceName: string) {
    return image.pipe(
      Effect.flatMap((captured) =>
        Effect.try({
          try: (): ScreenCaptureImage => {
            const result = bounded(captured);
            const size = result.getSize();
            return { png: result.toPNG(), width: size.width, height: size.height, sourceName };
          },
          catch: captureFailed("encode"),
        }),
      ),
    );
  }
}
