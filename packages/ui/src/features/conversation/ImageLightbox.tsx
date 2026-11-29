import { knownImageSize } from "@openbot/contracts/image-size";
import type { AttachmentSummary } from "@openbot/contracts/ipc";
import { ATTACHMENT_PREVIEW_EDGE } from "@openbot/contracts/team-protocol/attachment-preview-v1";
import { Button, ChevronLeft, ChevronRight, Dialog, Spinner, toast, X } from "@openbot/ui";
import { prefersReducedMotion } from "@openbot/ui/utils";
import {
  createEffect,
  createMemo,
  createSignal,
  createStore,
  For,
  onCleanup,
  onSettled,
  Show,
  untrack,
} from "solid-js";
import { useText } from "../../text";
import type { AttachmentMediaSource } from "./AttachmentCards";
import { CheckIcon, CloseIcon, CopyIcon, DownloadIcon } from "./ConversationIcons";
import { justifiedGalleryLayout } from "./image-gallery-layout";
import { createImageLoadRetry } from "./image-load-retry";
import {
  BACKDROP_IN,
  BACKDROP_OUT,
  createTileMotion,
  IMAGE_FADE_IN,
  IMAGE_FADE_OUT,
  IMAGE_FADE_OUT_KEYFRAMES,
  SLIDE,
  TILE_HIDE_DURATION,
  ZOOM_IN,
  ZOOM_OUT,
  ZOOM_OUT_DURATION,
} from "./lightbox-motion";
import { rememberedMediaSize, rememberMediaSize } from "./media-size-memory";
import { createSteadyImageUrl } from "./steady-image-url";
import { type Camera, DOUBLE_CLICK_ZOOM, MAX_SCALE, WHEEL_ZOOM_RATE, ZOOM_STEP, ZoomControls } from "./ZoomControls";

export interface ImageCopies {
  mediaSource?: AttachmentMediaSource | undefined;
  copyUrl(image: AttachmentSummary): string | undefined;
  fullUrl(image: AttachmentSummary): string | null | undefined;
  loadFull?(image: AttachmentSummary): Promise<boolean>;
}

export interface ImageLightboxOpening {
  images: AttachmentSummary[];
  index: number;
  origin?: HTMLElement | undefined;
}

export function isLightboxImage(attachment: AttachmentSummary): boolean {
  return attachment.previewKind === "image" && Boolean(attachment.previewUrl);
}

const GALLERY_ROW_HEIGHT = 160;
const GALLERY_MAX_ROW_HEIGHT = 240;
const GALLERY_GAP = 6;
const GALLERY_MIN_RATIO = 0.5;
const GALLERY_MAX_RATIO = 3;
const SWIPE_DISTANCE = 48;
const DRAG_DISTANCE = 4;
const COPIED_DURATION = 1500;

const FIT: Camera = { x: 0, y: 0, scale: 1 };

interface Point {
  x: number;
  y: number;
}

function galleryRatio(width: number, height: number): number {
  return Math.min(GALLERY_MAX_RATIO, Math.max(GALLERY_MIN_RATIO, width / height));
}

const copyRatios = new Map<string, number>();
const COPY_RATIOS_LIMIT = 500;

function rememberCopyRatio(attachmentId: string, ratio: number): void {
  copyRatios.delete(attachmentId);
  copyRatios.set(attachmentId, ratio);
  if (copyRatios.size <= COPY_RATIOS_LIMIT) return;
  const oldest = copyRatios.keys().next();
  if (!oldest.done) copyRatios.delete(oldest.value);
}

function rememberedGalleryRatio(attachment: AttachmentSummary): number {
  const size = rememberedMediaSize(attachment.id);
  if (size) return galleryRatio(size.width, size.height);
  const sent = knownImageSize(attachment);
  return copyRatios.get(attachment.id) ?? (sent ? galleryRatio(sent.width, sent.height) : 1);
}

export function ImageGallery(props: {
  images: AttachmentSummary[];
  onOpen: (attachment: AttachmentSummary, origin: HTMLElement) => void;
  onDownload?: ((attachment: AttachmentSummary) => void) | undefined;
  copies?: ImageCopies | undefined;
}) {
  const { t } = useText();
  const copies = createMemo(() => props.copies);
  const [ratios, setRatios] = createStore<Record<number, number>>({});
  const [missing, setMissing] = createStore<Record<string, boolean>>({});
  const [width, setWidth] = createSignal(0);
  let gallery: HTMLUListElement | undefined;
  const layout = createMemo(() =>
    justifiedGalleryLayout(
      props.images.map((image, index) => ratios[index] ?? rememberedGalleryRatio(image)),
      {
        width: width(),
        rowHeight: GALLERY_ROW_HEIGHT,
        maxRowHeight: GALLERY_MAX_ROW_HEIGHT,
        gap: GALLERY_GAP,
        minPerRow: 2,
      },
    ),
  );

  onSettled(() => {
    if (!gallery) return;
    const element = gallery;
    setWidth(element.clientWidth);
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => setWidth(element.clientWidth));
    observer.observe(element);
    return () => observer.disconnect();
  });

  return (
    <ul
      ref={(element) => (gallery = element)}
      class="image-gallery"
      aria-label={t("chat.image.gallery", { count: props.images.length })}
      style={{ height: `${layout().height}px` }}
    >
      <For each={props.images} keyed={false}>
        {(image, index) => {
          const box = () => layout().boxes[index];
          const [loaded, setLoaded] = createSignal(false);
          const copy = () => copies()?.copyUrl(image());
          const url = createSteadyImageUrl(
            () => copy() ?? image().previewUrl,
            (address) => retry.giveUp(address),
          );
          const retry = createImageLoadRetry(url);
          const key = () => url() ?? image().id;
          const isMissing = () => missing[key()] === true;
          let element: HTMLImageElement | undefined;
          const measure = ({ naturalHeight, naturalWidth }: HTMLImageElement) => {
            setLoaded(true);
            if (naturalWidth <= 0 || naturalHeight <= 0) return;
            const ratio = galleryRatio(naturalWidth, naturalHeight);
            if (untrack(copy)) rememberCopyRatio(image().id, ratio);
            else rememberMediaSize(image().id, { width: naturalWidth, height: naturalHeight });
            setRatios((state) => {
              state[index] = ratio;
            });
          };
          createEffect(url, () => {
            if (element?.complete && element.naturalWidth > 0) measure(element);
          });
          return (
            <li
              class="image-gallery-item"
              style={{
                left: `${box()?.left ?? 0}px`,
                top: `${box()?.top ?? 0}px`,
                width: `${box()?.width ?? 0}px`,
                height: `${box()?.height ?? 0}px`,
              }}
            >
              <Button
                variant="ghost"
                type="button"
                class={["image-gallery-tile", { "image-gallery-tile-missing": isMissing() }]}
                data-attachment-id={image().id}
                disabled={isMissing() && !props.onDownload}
                data-cuelume-tap={isMissing() ? undefined : "open"}
                aria-label={
                  !isMissing()
                    ? t("chat.image.preview", { name: image().name })
                    : props.onDownload
                      ? t("chat.image.download", { name: image().name })
                      : t("chat.image.unavailable")
                }
                onClick={(event) => {
                  if (!isMissing()) props.onOpen(image(), event.currentTarget);
                  else props.onDownload?.(image());
                }}
              >
                <Show when={!isMissing()} fallback={props.onDownload ? <DownloadIcon /> : <X aria-hidden="true" />}>
                  <Show when={!loaded()}>
                    <span class="image-gallery-tile-loading">
                      <Spinner />
                    </span>
                  </Show>
                  <Show when={retry.attempt() + 1} keyed>
                    <img
                      src={url() ?? ""}
                      alt=""
                      decoding="async"
                      draggable={false}
                      ref={(node) => {
                        element = node;
                      }}
                      onLoad={(event) => measure(event.currentTarget)}
                      onError={() => {
                        if (retry.failed()) {
                          setLoaded(false);
                          return;
                        }
                        setMissing((state) => {
                          state[key()] = true;
                        });
                      }}
                    />
                  </Show>
                </Show>
              </Button>
            </li>
          );
        }}
      </For>
    </ul>
  );
}

function visibleRect(element: HTMLElement | undefined): DOMRect | undefined {
  if (!element?.isConnected) return undefined;
  const rect = element.getBoundingClientRect();
  if (rect.width === 0 || rect.height === 0) return undefined;
  if (rect.bottom < 0 || rect.right < 0 || rect.top > window.innerHeight || rect.left > window.innerWidth) {
    return undefined;
  }
  return rect;
}

function cornerRadius(element: HTMLElement | undefined): number {
  for (const node of [element, element?.parentElement]) {
    if (!node) continue;
    const radius = Number.parseFloat(getComputedStyle(node).borderTopLeftRadius);
    if (radius > 0) return radius;
  }
  return 0;
}

function zoomKeyframes(from: DOMRect, to: DOMRect, fromRadius: number, toRadius: number): Keyframe[] {
  const scale = Math.max(from.width / to.width, from.height / to.height);
  const x = from.left + from.width / 2 - (to.left + to.width / 2);
  const y = from.top + from.height / 2 - (to.top + to.height / 2);
  const insetX = Math.max(0, (to.width - from.width / scale) / 2);
  const insetY = Math.max(0, (to.height - from.height / scale) / 2);
  return [
    {
      transform: `translate(${x}px, ${y}px) scale(${scale})`,
      clipPath: `inset(${insetY}px ${insetX}px round ${fromRadius / scale}px)`,
    },
    { transform: "none", clipPath: `inset(0px 0px round ${toRadius}px)` },
  ];
}

const screenPixelRatio = () => window.devicePixelRatio || 1;

function fitScreenPixels(
  image: HTMLImageElement,
  mimeType: string,
  width = image.naturalWidth,
  height = image.naturalHeight,
): void {
  if (mimeType === "image/svg+xml") return;
  const ratio = screenPixelRatio();
  image.style.setProperty("--image-lightbox-screen-width", `${width / ratio}px`);
  image.style.setProperty("--image-lightbox-screen-height", `${height / ratio}px`);
}

const canCopyImages = () => typeof ClipboardItem !== "undefined" && typeof navigator.clipboard?.write === "function";

function drawPng(source: CanvasImageSource, width: number, height: number): Promise<Blob> {
  const canvas = new OffscreenCanvas(width, height);
  canvas.getContext("2d")?.drawImage(source, 0, 0);
  return canvas.convertToBlob({ type: "image/png" });
}

async function pngImage(image: HTMLImageElement): Promise<Blob> {
  const file = await fetch(image.currentSrc).then(
    (response) => (response.ok ? response.blob() : undefined),
    () => undefined,
  );
  if (file?.type === "image/png") return file;
  const bitmap = file && (await createImageBitmap(file).catch(() => undefined));
  if (!bitmap) return drawPng(image, image.naturalWidth, image.naturalHeight);
  try {
    return await drawPng(bitmap, bitmap.width, bitmap.height);
  } finally {
    bitmap.close();
  }
}

const selectsText = (viewer: Node) => {
  const selection = window.getSelection();
  return Boolean(selection?.toString()) && viewer.contains(selection?.anchorNode ?? null);
};

const isCopyKey = (event: KeyboardEvent) => {
  const key = event.key.toLowerCase();
  return (
    (event.metaKey || event.ctrlKey) &&
    !event.altKey &&
    !event.shiftKey &&
    (key === "c" || (!/^[a-z]$/.test(key) && event.code === "KeyC"))
  );
};

const FADE_KEYFRAMES: Keyframe[] = [
  { opacity: 0, transform: "scale(0.96)" },
  { opacity: 1, transform: "none" },
];

export function ImageLightbox(props: {
  opening: ImageLightboxOpening;
  thumbnail?: (attachment: AttachmentSummary) => HTMLElement | undefined;
  onDownload?: ((attachment: AttachmentSummary) => void) | undefined;
  canDownload?: ((attachment: AttachmentSummary) => boolean) | undefined;
  macWindowControls?: boolean | undefined;
  stripLabel?: string | undefined;
  copies?: ImageCopies | undefined;
  stripUrl?: ((attachment: AttachmentSummary) => string | null) | undefined;
  onClose: () => void;
}) {
  const { t } = useText();
  const motion = !prefersReducedMotion();
  const originRect = untrack(() => (motion ? visibleRect(props.opening.origin) : undefined));
  const openedId = untrack(() => props.opening.images[props.opening.index]?.id);
  const opener =
    untrack(() => props.opening.origin) ??
    (document.activeElement instanceof HTMLElement && document.activeElement !== document.body
      ? document.activeElement
      : undefined);
  const [index, setIndex] = createSignal(untrack(() => Math.max(0, props.opening.index)));
  const [direction, setDirection] = createSignal(0);
  const [closing, setClosing] = createSignal(false);
  const [loaded, setLoaded] = createStore<Record<string, boolean>>({});
  const [failed, setFailed] = createStore<Record<string, boolean>>({});
  const [fullReady, setFullReady] = createStore<Record<string, boolean>>({});
  const [fullFailed, setFullFailed] = createStore<Record<string, boolean>>({});
  const copies = createMemo(() => props.copies);
  const copyOf = (entry: AttachmentSummary) => {
    const copy = copies()?.copyUrl(entry);
    return copy && copy !== copies()?.fullUrl(entry) ? copy : undefined;
  };
  const showsCopy = (entry: AttachmentSummary) =>
    copyOf(entry) !== undefined && !(fullReady[entry.id] === true && copies()?.fullUrl(entry));
  const [copyFailed, setCopyFailed] = createStore<Record<string, boolean>>({});
  const [copyScaled, setCopyScaled] = createStore<Record<string, boolean>>({});
  const failImage = (entry: AttachmentSummary) => {
    if (entry.id === current()?.id) opened = true;
    setFailed((state) => {
      state[entry.id] = true;
    });
  };
  const sourceOf = (entry: AttachmentSummary) =>
    (showsCopy(entry) ? copyOf(entry) : copies()?.fullUrl(entry)) ?? entry.previewUrl;
  const images = () => props.opening.images;
  const current = createMemo(() => images()[Math.min(index(), images().length - 1)]);
  const downloadable = () => {
    const image = current();
    return image && (props.canDownload?.(image) ?? true) ? image : undefined;
  };
  const shownImageLoaded = () => {
    const image = current();
    return image !== undefined && loaded[image.id] === true && failed[image.id] !== true && !showsCopy(image);
  };
  const imageElements = new Map<string, HTMLImageElement>();
  const copyable = canCopyImages();
  const [copied, setCopied] = createSignal<string>();
  let copiedTimer: ReturnType<typeof setTimeout> | undefined;
  onCleanup(() => clearTimeout(copiedTimer));
  const tiles = createTileMotion();
  const tilesMove = Boolean(originRect && props.thumbnail);
  let overlay: HTMLElement | undefined;
  let track: HTMLDivElement | undefined;
  let slide: Animation | undefined;
  let opened = false;
  let swipeStart: { x: number; y: number } | undefined;
  let swiped = false;
  const [zoom, setZoom] = createSignal(1);
  const [zoomed, setZoomed] = createSignal(false);
  let stage: HTMLDivElement | undefined;
  let camera = FIT;
  const pointers = new Map<number, Point>();
  let gesture: { camera: Camera; point: Point; distance: number } | undefined;

  const zoomImage = (entry = current()) => {
    const image = entry && !showsCopy(entry) ? imageElements.get(entry.id) : undefined;
    return image?.isConnected && image.complete && image.naturalWidth ? image : undefined;
  };
  const limited = (scale: number, image: HTMLImageElement) =>
    Math.min(Math.max(scale, 1), Math.max(1, (MAX_SCALE * image.naturalWidth) / image.offsetWidth));
  const settled = (from: Camera, image: HTMLImageElement): Camera => {
    const scale = limited(from.scale, image);
    const axis = (position: number, size: number, length: number) => {
      const room = Math.max(0, (size * scale - length) / 2);
      return Math.min(Math.max(position, -room), room);
    };
    return {
      scale,
      x: axis(from.x, image.offsetWidth, stage?.clientWidth ?? 0),
      y: axis(from.y, image.offsetHeight, stage?.clientHeight ?? 0),
    };
  };
  const move = (next: Camera, animate = false, entry = current()) => {
    const image = zoomImage(entry);
    camera = image ? settled(next, image) : FIT;
    const isZoomed = camera.scale > 1;
    setZoomed(isZoomed);
    if (!image) {
      setZoom(1);
      stage?.removeAttribute("data-zoomed");
      return;
    }
    setZoom((camera.scale * image.offsetWidth * screenPixelRatio()) / image.naturalWidth);
    const glide = animate && motion;
    image.toggleAttribute("data-settling", glide);
    if (glide && !isZoomed && image.hasAttribute("data-zoomed")) {
      const fitted = () => {
        if (camera.scale > 1) return;
        stage?.removeAttribute("data-zoomed");
        image.removeAttribute("data-zoomed");
      };
      image.addEventListener("transitionend", fitted, { once: true });
    } else {
      stage?.toggleAttribute("data-zoomed", isZoomed);
      image.toggleAttribute("data-zoomed", isZoomed);
    }
    image.style.scale = isZoomed ? String(camera.scale) : "";
    image.style.translate = isZoomed ? `${camera.x}px ${camera.y}px` : "";
  };
  const zoomAround = (from: Camera, point: Point, scale: number): Camera => {
    const image = zoomImage();
    const next = image ? limited(scale, image) : 1;
    return {
      scale: next,
      x: point.x - ((point.x - from.x) * next) / from.scale,
      y: point.y - ((point.y - from.y) * next) / from.scale,
    };
  };
  const copy = () => {
    const entry = current();
    const image = entry ? imageElements.get(entry.id) : undefined;
    if (!entry || showsCopy(entry) || !image?.isConnected || !copyable) return;
    navigator.clipboard.write([new ClipboardItem({ "image/png": pngImage(image) })]).then(
      () => {
        setCopied(entry.id);
        clearTimeout(copiedTimer);
        copiedTimer = setTimeout(() => setCopied(undefined), COPIED_DURATION);
      },
      () => toast.error(t("chat.image.copyFailed")),
    );
  };
  const zoomBy = (factor: number) => move(zoomAround(camera, { x: 0, y: 0 }, camera.scale * factor), true);
  const stagePoint = (event: MouseEvent): Point => {
    const rect = stage?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return { x: event.clientX - rect.left - rect.width / 2, y: event.clientY - rect.top - rect.height / 2 };
  };
  const startGesture = () => {
    const [first, second] = [...pointers.values()];
    gesture =
      first && (second || zoomed())
        ? {
            camera,
            point: second ? { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2 } : first,
            distance: second ? Math.hypot(second.x - first.x, second.y - first.y) : 0,
          }
        : undefined;
    if (gesture) stage?.setAttribute("data-dragging", "");
    else stage?.removeAttribute("data-dragging");
  };

  onSettled(() => {
    const area = stage;
    if (!area) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      if (event.ctrlKey || event.metaKey) {
        move(zoomAround(camera, stagePoint(event), camera.scale * Math.exp(-event.deltaY * WHEEL_ZOOM_RATE)));
        return;
      }
      if (!zoomed()) return;
      const sideways = event.shiftKey && event.deltaX === 0 ? event.deltaY : event.deltaX;
      const down = event.shiftKey && event.deltaX === 0 ? 0 : event.deltaY;
      move({ ...camera, x: camera.x - sideways, y: camera.y - down });
    };
    const onDown = (event: PointerEvent) => {
      if (event.button !== 0 || !zoomImage() || (event.pointerType === "mouse" && !zoomed())) return;
      if (event.target instanceof Element && event.target.closest("button")) return;
      pointers.set(event.pointerId, stagePoint(event));
      startGesture();
    };
    const onMove = (event: PointerEvent) => {
      if (!pointers.has(event.pointerId)) return;
      pointers.set(event.pointerId, stagePoint(event));
      const start = gesture;
      const [first, second] = [...pointers.values()];
      if (!start || !first) return;
      const point = second ? { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2 } : first;
      const from =
        second && start.distance
          ? zoomAround(
              start.camera,
              start.point,
              (start.camera.scale * Math.hypot(second.x - first.x, second.y - first.y)) / start.distance,
            )
          : start.camera;
      move({ ...from, x: from.x + point.x - start.point.x, y: from.y + point.y - start.point.y });
      if (Math.hypot(point.x - start.point.x, point.y - start.point.y) <= DRAG_DISTANCE) return;
      swiped = true;
      if (!area.hasPointerCapture(event.pointerId)) area.setPointerCapture(event.pointerId);
    };
    const onUp = (event: PointerEvent) => {
      if (pointers.delete(event.pointerId)) startGesture();
    };
    const onDoubleClick = (event: MouseEvent) => {
      if (!(event.target instanceof Element) || !event.target.closest(".image-lightbox-image")) return;
      if (zoomed()) move(FIT, true);
      else move(zoomAround(camera, stagePoint(event), DOUBLE_CLICK_ZOOM), true);
    };
    const keepZoom = () => {
      const image = zoomImage();
      move(
        image && zoomed()
          ? { ...camera, scale: (zoom() * image.naturalWidth) / (image.offsetWidth * screenPixelRatio()) }
          : camera,
      );
    };
    const onResize = new ResizeObserver(keepZoom);
    let resolution: MediaQueryList | undefined;
    const onResolution = () => {
      for (const entry of images()) {
        const image = imageElements.get(entry.id);
        if (image?.isConnected && image.naturalWidth) fitScreenPixels(image, entry.mimeType);
      }
      keepZoom();
      watchResolution();
    };
    const watchResolution = () => {
      resolution?.removeEventListener("change", onResolution);
      resolution = matchMedia(`(resolution: ${screenPixelRatio()}dppx)`);
      resolution.addEventListener("change", onResolution);
    };
    watchResolution();
    area.addEventListener("wheel", onWheel, { passive: false });
    area.addEventListener("pointerdown", onDown);
    area.addEventListener("pointermove", onMove);
    area.addEventListener("pointerup", onUp);
    area.addEventListener("pointercancel", onUp);
    area.addEventListener("dblclick", onDoubleClick);
    onResize.observe(area);
    return () => {
      area.removeEventListener("wheel", onWheel);
      area.removeEventListener("pointerdown", onDown);
      area.removeEventListener("pointermove", onMove);
      area.removeEventListener("pointerup", onUp);
      area.removeEventListener("pointercancel", onUp);
      area.removeEventListener("dblclick", onDoubleClick);
      onResize.disconnect();
      resolution?.removeEventListener("change", onResolution);
    };
  });

  onSettled(() => {
    if (!motion) return;
    overlay?.animate([{ opacity: 0 }, { opacity: 1 }], BACKDROP_IN);
    if (!originRect) return;
    for (const entry of images()) {
      const tile = entry.id === openedId ? undefined : props.thumbnail?.(entry);
      if (tile) tiles.recede(tile, originRect, false);
    }
  });
  onCleanup(() => tiles.cancel());

  createEffect(
    () => {
      const entry = current();
      return entry && showsCopy(entry) && fullFailed[entry.id] !== true ? entry : undefined;
    },
    (entry) => {
      if (!entry) return;
      const source = untrack(copies);
      let done = false;
      let decoded = false;
      const full = new Image();
      const fail = () => {
        if (done) return;
        setFullFailed((state) => {
          state[entry.id] = true;
        });
        if (untrack(() => copyFailed[entry.id])) failImage(entry);
      };
      const show = (url: string) => {
        full.src = url;
        void full.decode().then(() => {
          if (done) return;
          decoded = true;
          const element = imageElements.get(entry.id);
          if (element) fitScreenPixels(element, entry.mimeType, full.naturalWidth, full.naturalHeight);
          setFullReady((state) => {
            state[entry.id] = true;
          });
        }, fail);
      };
      const url = untrack(() => source?.fullUrl(entry));
      if (url) show(url);
      else if (!source?.loadFull) fail();
      else
        void source.loadFull(entry).then((ready) => {
          const next = ready ? source.fullUrl(entry) : undefined;
          if (next) show(next);
          else fail();
        }, fail);
      return () => {
        done = true;
        if (!decoded) full.src = "";
      };
    },
  );

  const slideOffset = (position: number): -1 | 0 | 1 | undefined => {
    const count = images().length;
    const offset = (position - index() + count) % count;
    if (offset === 0) return 0;
    if (count === 2) return direction() > 0 ? -1 : 1;
    if (offset === 1) return 1;
    if (offset === count - 1) return -1;
    return undefined;
  };

  const reveal = (shown: AttachmentSummary, element: HTMLImageElement) => {
    setLoaded((state) => {
      state[shown.id] = true;
    });
    if (shown.id === current()?.id) move(FIT);
    if (opened || shown.id !== current()?.id) return;
    opened = true;
    if (!motion) return;
    if (originRect && shown.id === openedId) {
      element.animate(
        zoomKeyframes(
          originRect,
          element.getBoundingClientRect(),
          cornerRadius(props.opening.origin),
          cornerRadius(element),
        ),
        ZOOM_IN,
      );
      element.animate([{ opacity: 0 }, { opacity: 1 }], IMAGE_FADE_IN);
      const tile = tilesMove ? props.thumbnail?.(shown) : undefined;
      if (tile) tiles.hide(tile, TILE_HIDE_DURATION);
    } else {
      element.animate(FADE_KEYFRAMES, IMAGE_FADE_IN);
    }
  };

  const go = (next: number, offset: number) => {
    if (next === index() || closing()) return;
    const previous = current();
    const count = images().length;
    const distance = (next - index() + count) % count;
    const neighbour = count === 2 || distance === (offset > 0 ? 1 : count - 1);
    const from = motion && track ? new DOMMatrixReadOnly(getComputedStyle(track).transform).m41 : 0;
    slide?.cancel();
    move(FIT);
    setDirection(offset);
    setIndex(next);
    move(FIT, false, images()[next]);
    const shown = current();
    if (tilesMove && originRect && previous && shown) {
      const left = props.thumbnail?.(previous);
      const entered = props.thumbnail?.(shown);
      if (entered) tiles.hide(entered, 0);
      if (left) tiles.recede(left, originRect, true);
    }
    if (!motion || !track) return;
    slide = neighbour
      ? track.animate(
          [{ transform: `translateX(${from + offset * track.clientWidth}px)` }, { transform: "none" }],
          SLIDE,
        )
      : track.animate(FADE_KEYFRAMES, IMAGE_FADE_IN);
  };

  const step = (offset: number) => {
    const count = images().length;
    if (count < 2) return;
    go((index() + offset + count) % count, offset);
  };

  const close = () => {
    if (closing()) return;
    setClosing(true);
    slide?.cancel();
    const shown = current();
    const thumbnail = shown
      ? (props.thumbnail?.(shown) ?? (shown.id === openedId ? props.opening.origin : undefined))
      : undefined;
    const animations: Animation[] = [];
    if (motion && shown) {
      const image = imageElements.get(shown.id);
      const target = visibleRect(thumbnail);
      const imageRect = image?.isConnected && loaded[shown.id] ? image.getBoundingClientRect() : undefined;
      if (image && imageRect && target && thumbnail && !zoomed()) {
        animations.push(
          image.animate(
            zoomKeyframes(target, imageRect, cornerRadius(thumbnail), cornerRadius(image)).reverse(),
            ZOOM_OUT,
          ),
          image.animate(IMAGE_FADE_OUT_KEYFRAMES, IMAGE_FADE_OUT),
        );
        tiles.restore(thumbnail, ZOOM_OUT_DURATION);
      } else if (image?.isConnected) {
        animations.push(image.animate([...FADE_KEYFRAMES].reverse(), { ...IMAGE_FADE_IN, fill: "forwards" }));
      }
      tiles.returnAll();
      if (overlay) animations.push(overlay.animate([{ opacity: 1 }, { opacity: 0 }], BACKDROP_OUT));
    }
    const focusTarget = thumbnail?.isConnected ? thumbnail : opener;
    void Promise.allSettled(animations.map((animation) => animation.finished)).then(() => {
      props.onClose();
      window.requestAnimationFrame(() => {
        if (focusTarget?.isConnected) focusTarget.focus({ preventScroll: true });
      });
    });
  };

  return (
    <Dialog.Root open onOpenChange={(open) => !open && close()}>
      <Dialog.Portal>
        <Dialog.Overlay ref={overlay} class="image-lightbox-backdrop" />
        <Dialog.Content
          class={`image-lightbox${props.macWindowControls ? " image-lightbox-mac-controls" : ""}`}
          data-dialog-surface="unstyled"
          data-closing={closing() ? "" : undefined}
          onPointerDown={(event: PointerEvent) => {
            swiped = false;
            swipeStart =
              event.pointerType === "mouse" || zoomed() || pointers.size > 1
                ? undefined
                : { x: event.clientX, y: event.clientY };
          }}
          onPointerUp={(event: PointerEvent) => {
            const start = swipeStart;
            swipeStart = undefined;
            if (!start) return;
            const x = event.clientX - start.x;
            if (Math.abs(x) < SWIPE_DISTANCE || Math.abs(x) < Math.abs(event.clientY - start.y)) return;
            swiped = true;
            step(x < 0 ? 1 : -1);
          }}
          onPointerCancel={() => {
            swipeStart = undefined;
          }}
          onClick={(event: MouseEvent) => {
            if (swiped) swiped = false;
            else if (event.target instanceof Element && !event.target.closest("button, a, .image-lightbox-image"))
              close();
          }}
          onContextMenu={(event: MouseEvent) => event.stopPropagation()}
          onKeyDown={(event: KeyboardEvent & { currentTarget: HTMLElement }) => {
            const offset = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
            if (offset !== undefined) step(offset);
            else if (event.key === "Home") go(0, -1);
            else if (event.key === "End") go(images().length - 1, 1);
            else if (isCopyKey(event) && !selectsText(event.currentTarget)) copy();
            else if (event.metaKey || event.ctrlKey || event.altKey) return;
            else if (event.key === "+" || event.key === "=") zoomBy(ZOOM_STEP);
            else if (event.key === "-") zoomBy(1 / ZOOM_STEP);
            else if (event.key === "0") move(FIT, true);
            else return;
            event.preventDefault();
          }}
        >
          <Dialog.Title class="sr-only">{current()?.name}</Dialog.Title>
          <header class="image-lightbox-toolbar image-lightbox-chrome">
            <span class="image-lightbox-caption">
              <span class="image-lightbox-name">{current()?.name}</span>
              <Show when={images().length > 1}>
                <span class="image-lightbox-position" aria-live="polite">
                  {t("chat.image.lightbox.position", { current: index() + 1, total: images().length })}
                </span>
              </Show>
            </span>
            <div class="image-lightbox-actions">
              <ZoomControls
                class="image-lightbox-zoom"
                levelClass="image-lightbox-zoom-level"
                buttonClass="image-lightbox-action"
                zoom={zoom()}
                onZoomOut={() => zoomBy(1 / ZOOM_STEP)}
                onFit={() => move(FIT, true)}
                onZoomIn={() => zoomBy(ZOOM_STEP)}
              />
              <Show when={props.onDownload && downloadable()}>
                {(shown) => (
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    type="button"
                    class="image-lightbox-action"
                    aria-label={t("chat.image.download", { name: shown().name })}
                    title={t("chat.image.download", { name: shown().name })}
                    onClick={() => props.onDownload?.(shown())}
                  >
                    <DownloadIcon />
                  </Button>
                )}
              </Show>
              <Show when={copyable}>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  type="button"
                  class="image-lightbox-action image-lightbox-copy"
                  title={t("chat.image.copy")}
                  disabled={!shownImageLoaded()}
                  onClick={copy}
                >
                  <Show when={copied() === current()?.id} fallback={<CopyIcon />}>
                    <CheckIcon />
                  </Show>
                  <span class="sr-only" aria-live="polite">
                    {copied() === current()?.id ? t("chat.image.copied") : t("chat.image.copy")}
                  </span>
                </Button>
              </Show>
              <Button
                variant="ghost"
                size="icon-sm"
                type="button"
                class="image-lightbox-action"
                aria-label={t("chat.image.lightbox.close")}
                title={t("chat.image.lightbox.close")}
                data-cuelume-tap="close"
                onClick={close}
              >
                <CloseIcon />
              </Button>
            </div>
          </header>
          <div ref={(element) => (stage = element)} class="image-lightbox-stage">
            <div ref={(element) => (track = element)} class="image-lightbox-track">
              <For each={images()}>
                {(entry, position) => {
                  const offset = () => slideOffset(position());
                  return (
                    <Show when={offset() !== undefined}>
                      <div
                        class="image-lightbox-slide"
                        style={{ "--image-lightbox-slide": offset() ?? 0 }}
                        aria-hidden={offset() === 0 ? undefined : "true"}
                      >
                        <Show
                          when={failed[entry.id] !== true}
                          fallback={
                            <p class="image-lightbox-error" role={offset() === 0 ? "alert" : undefined}>
                              {t("chat.image.previewUnavailable")}
                            </p>
                          }
                        >
                          <img
                            ref={(element) => imageElements.set(entry.id, element)}
                            class={[
                              "image-lightbox-image",
                              {
                                "image-lightbox-image-pending": !loaded[entry.id],
                                "image-lightbox-image-copy": showsCopy(entry) && copyScaled[entry.id] === true,
                              },
                            ]}
                            src={sourceOf(entry) ?? ""}
                            alt={entry.name}
                            referrerpolicy="no-referrer"
                            draggable={false}
                            onLoad={(event) => {
                              const element = event.currentTarget;
                              const { naturalHeight, naturalWidth } = element;
                              if (
                                showsCopy(entry) &&
                                Math.max(naturalWidth, naturalHeight) >= ATTACHMENT_PREVIEW_EDGE
                              ) {
                                element.style.setProperty(
                                  "--image-lightbox-ratio",
                                  `${naturalWidth} / ${naturalHeight}`,
                                );
                                setCopyScaled((state) => {
                                  state[entry.id] = true;
                                });
                              } else {
                                fitScreenPixels(element, entry.mimeType);
                              }
                              if (!loaded[entry.id] || !copyOf(entry)) reveal(entry, element);
                              else if (entry.id === current()?.id) move(camera);
                            }}
                            onError={() => {
                              if (showsCopy(entry) && fullFailed[entry.id] !== true)
                                setCopyFailed((state) => {
                                  state[entry.id] = true;
                                });
                              else failImage(entry);
                            }}
                          />
                        </Show>
                      </div>
                    </Show>
                  );
                }}
              </For>
            </div>
            <Show when={images().length > 1}>
              <Button
                variant="ghost"
                size="icon"
                type="button"
                class="image-lightbox-step image-lightbox-step-previous image-lightbox-chrome"
                aria-label={t("chat.image.lightbox.previous")}
                data-cuelume-tap="navigate"
                onClick={() => step(-1)}
              >
                <ChevronLeft aria-hidden="true" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                type="button"
                class="image-lightbox-step image-lightbox-step-next image-lightbox-chrome"
                aria-label={t("chat.image.lightbox.next")}
                data-cuelume-tap="navigate"
                onClick={() => step(1)}
              >
                <ChevronRight aria-hidden="true" />
              </Button>
            </Show>
          </div>
          <Show when={images().length > 1}>
            <nav
              class="image-lightbox-strip image-lightbox-chrome"
              aria-label={props.stripLabel ?? t("chat.image.lightbox.strip")}
            >
              <For each={images()}>
                {(entry, position) => (
                  <Button
                    variant="ghost"
                    type="button"
                    class="image-lightbox-thumb"
                    aria-label={t("chat.image.preview", { name: entry.name })}
                    aria-current={position() === index() ? "true" : undefined}
                    data-cuelume-tap="navigate"
                    onClick={() => go(position(), Math.sign(position() - index()))}
                  >
                    <img
                      src={
                        (props.stripUrl ? props.stripUrl(entry) : (copies()?.copyUrl(entry) ?? entry.previewUrl)) ?? ""
                      }
                      alt=""
                      loading="lazy"
                      decoding="async"
                      referrerpolicy="no-referrer"
                      draggable={false}
                    />
                  </Button>
                )}
              </For>
            </nav>
          </Show>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
