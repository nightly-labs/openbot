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
  IMAGE_GROW,
  SLIDE,
  TILE_HIDE_DURATION,
  ZOOM_OUT,
  ZOOM_OUT_DURATION,
} from "./lightbox-motion";
import { fittedImageWheel } from "./lightbox-wheel";
import { rememberedMediaSize, rememberMediaSize } from "./media-size-memory";
import { createSteadyImageUrl } from "./steady-image-url";
import { type Camera, ZoomControls } from "./ZoomControls";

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
const ZOOM_STEP = 2;
const MAX_IMAGE_SCALE = 6;
const KEYBOARD_PAN = 50;
const SWIPE_DISTANCE = 48;
const DRAG_DISTANCE = 4;
const COPIED_DURATION = 1500;

const FIT: Camera = { x: 0, y: 0, scale: 1 };

interface Point {
  x: number;
  y: number;
}

function galleryRatio(ratio: number): number {
  return Math.min(GALLERY_MAX_RATIO, Math.max(GALLERY_MIN_RATIO, ratio));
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

function rememberedImageRatio(attachment: AttachmentSummary): number | undefined {
  const size = rememberedMediaSize(attachment.id);
  if (size) return size.width / size.height;
  const sent = knownImageSize(attachment);
  return copyRatios.get(attachment.id) ?? (sent ? sent.width / sent.height : undefined);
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
      props.images.map((image, index) => ratios[index] ?? galleryRatio(rememberedImageRatio(image) ?? 1)),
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
            const ratio = naturalWidth / naturalHeight;
            if (untrack(copy)) rememberCopyRatio(image().id, ratio);
            else rememberMediaSize(image().id, { width: naturalWidth, height: naturalHeight });
            setRatios((state) => {
              state[index] = galleryRatio(ratio);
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
                onBlur={(event) => event.currentTarget.removeAttribute("data-viewer-return")}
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
  if (!element?.isConnected || !element.checkVisibility({ visibilityProperty: true })) return undefined;
  const rect = element.getBoundingClientRect();
  if (rect.width === 0 || rect.height === 0) return undefined;
  if (rect.top < 0 || rect.left < 0 || rect.bottom > window.innerHeight || rect.right > window.innerWidth)
    return undefined;
  for (let parent = element.parentElement; parent; parent = parent.parentElement) {
    const { overflowX, overflowY } = getComputedStyle(parent);
    if (overflowX === "visible" && overflowY === "visible") continue;
    const bounds = parent.getBoundingClientRect();
    if (overflowX !== "visible" && (rect.left < bounds.left - 1 || rect.right > bounds.right + 1)) return undefined;
    if (overflowY !== "visible" && (rect.top < bounds.top - 1 || rect.bottom > bounds.bottom + 1)) return undefined;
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
  const openerControl = opener?.closest("button") ?? opener;
  let keyboardInput = openerControl?.matches(":focus-visible") ?? false;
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
  const widestRatio = createMemo(() =>
    images().reduce((widest, image) => Math.max(widest, galleryRatio(rememberedImageRatio(image) ?? 16 / 9)), 0),
  );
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
  let content: HTMLElement | undefined;
  let overlay: HTMLElement | undefined;
  let track: HTMLDivElement | undefined;
  let strip: HTMLElement | undefined;
  createEffect(index, (selected) => {
    strip?.children[selected]?.scrollIntoView({ block: "nearest", inline: "nearest" });
  });
  let slide: Animation | undefined;
  let cancelWheel: (() => void) | undefined;
  let opened = false;
  let swipeStart: { x: number; y: number } | undefined;
  let swiped = false;
  const [zoom, setZoom] = createSignal(1);
  const [scale, setScale] = createSignal(1);
  const zoomed = () => scale() > 1;
  let stage: HTMLDivElement | undefined;
  let camera = FIT;
  const pointers = new Map<number, Point>();
  let gesture: { camera: Camera; point: Point; distance: number } | undefined;

  const zoomImage = (entry = current()) => {
    const image = entry && !showsCopy(entry) ? imageElements.get(entry.id) : undefined;
    return image?.isConnected && image.complete && image.naturalWidth ? image : undefined;
  };
  const limited = (scale: number) => Math.min(Math.max(scale, 1), MAX_IMAGE_SCALE);
  const settled = (from: Camera, image: HTMLImageElement): Camera => {
    const scale = limited(from.scale);
    const viewport = images().length > 1 ? content : stage;
    const bounds = viewport?.getBoundingClientRect();
    const base = stage?.getBoundingClientRect();
    const axis = (position: number, size: number, length: number, centerOffset: number) => {
      const room = (size * scale - length) / 2;
      if (room <= 0 || scale === 1) return 0;
      return Math.min(Math.max(position, Math.min(0, centerOffset - room)), Math.max(0, centerOffset + room));
    };
    const centerY = bounds && base ? bounds.top + bounds.height / 2 - base.top - base.height / 2 : 0;
    return {
      scale,
      x: axis(from.x, image.offsetWidth, viewport?.clientWidth ?? 0, 0),
      y: axis(from.y, image.offsetHeight, viewport?.clientHeight ?? 0, centerY),
    };
  };
  const move = (next: Camera, animate = false, entry = current()) => {
    if (closing()) return;
    const image = zoomImage(entry);
    camera = image ? settled(next, image) : FIT;
    const isZoomed = camera.scale > 1;
    if (isZoomed) cancelWheel?.();
    setScale(camera.scale);
    stage?.toggleAttribute("data-zoom-glide", animate && motion);
    stage?.style.setProperty("--image-lightbox-visual-scale", String(camera.scale));
    if (!image) {
      setZoom(1);
      stage?.removeAttribute("data-zoomed");
      return;
    }
    setZoom((camera.scale * image.offsetWidth * screenPixelRatio()) / image.naturalWidth);
    const glide = animate && motion;
    image.toggleAttribute("data-settling", glide);
    stage?.toggleAttribute("data-zoomed", isZoomed);
    image.toggleAttribute("data-zoomed", isZoomed);
    image.style.scale = isZoomed ? String(camera.scale) : "";
    image.style.translate = isZoomed ? `${camera.x}px ${camera.y}px` : "";
  };
  const zoomAround = (from: Camera, point: Point, scale: number): Camera => {
    const image = zoomImage();
    const next = image ? limited(scale) : 1;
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

  const slideSpacing = (next: number) => {
    const active = current();
    const adjacent = images()[next];
    const center = active && imageElements.get(active.id)?.closest<HTMLElement>(".image-lightbox-slide");
    const side = adjacent && imageElements.get(adjacent.id)?.closest<HTMLElement>(".image-lightbox-slide");
    if (!center || !side) return track?.clientWidth ?? 0;
    return Math.abs(side.offsetLeft - center.offsetLeft + (side.offsetWidth - center.offsetWidth) / 2);
  };

  const dragSlides = (distance: number) => {
    if (!track || closing()) return;
    if (distance === 0) {
      const previous = track.style.transform;
      track.style.removeProperty("transform");
      if (previous && motion && !closing())
        slide = track.animate([{ transform: previous }, { transform: "none" }], SLIDE);
      return;
    }
    if (zoomed() || closing() || images().length < 2) return;
    if (images().length === 2) setDirection(Math.sign(distance));
    if (!motion) return;
    slide?.cancel();
    const count = images().length;
    const limit = slideSpacing((index() - Math.sign(distance) + count) % count);
    track.style.transform = `translateX(${Math.max(-limit, Math.min(distance, limit))}px)`;
  };

  onSettled(() => {
    const area = stage;
    if (!area) return;
    let rebound: Animation | undefined;
    const fitted = fittedImageWheel(
      step,
      close,
      (distance) => {
        if (!track || !motion || closing()) return;
        const previous = track.style.translate;
        rebound?.cancel();
        if (distance > 0) {
          track.style.translate = `0 ${distance / (1 + distance / 140)}px`;
        } else {
          track.style.removeProperty("translate");
          if (previous && !closing())
            rebound = track.animate([{ translate: previous }, { translate: "0 0" }], IMAGE_FADE_IN);
        }
      },
      dragSlides,
    );
    cancelWheel = fitted.reset;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      if (closing()) return;
      if (event.ctrlKey || event.metaKey) {
        fitted.reset();
        const delta =
          event.deltaY *
          (event.deltaMode === WheelEvent.DOM_DELTA_LINE
            ? 16
            : event.deltaMode === WheelEvent.DOM_DELTA_PAGE
              ? area.clientHeight
              : 1);
        const factor = Math.min(1 + Math.abs(delta) / 100, 2) ** -Math.sign(delta);
        move(zoomAround(camera, stagePoint(event), camera.scale * factor));
        return;
      }
      if (!zoomed()) {
        fitted.wheel(event);
        return;
      }
      fitted.reset();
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
      if (event.target !== zoomImage()) return;
      if (zoomed()) move(FIT, true);
      else move(zoomAround(camera, stagePoint(event), ZOOM_STEP), true);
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
      cancelWheel = undefined;
      fitted.reset();
      rebound?.cancel();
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
    content?.focus({ preventScroll: true });
    if (!motion) return;
    overlay?.animate([{ opacity: 0 }, { opacity: 1 }], BACKDROP_IN);
    if (!originRect || !props.thumbnail) return;
    const observer = new IntersectionObserver((entries) => {
      observer.disconnect();
      const selected = current();
      if (closing() || !selected) return;
      const activeTile = props.thumbnail?.(selected);
      for (const { target, intersectionRect, boundingClientRect } of entries) {
        if (
          !(target instanceof HTMLElement) ||
          !target.isConnected ||
          !intersectionRect.width ||
          !intersectionRect.height
        )
          continue;
        if (target === activeTile) tiles.hide(target, 0);
        else tiles.recede(target, originRect, false, boundingClientRect);
      }
    });
    for (const entry of images()) {
      const tile = entry.id === openedId ? undefined : props.thumbnail?.(entry);
      if (tile) observer.observe(tile);
    }
    return () => observer.disconnect();
  });
  onCleanup(() => {
    slide?.cancel();
    tiles.cancel();
  });

  createEffect(
    () => {
      const entry = current();
      return !closing() && entry && showsCopy(entry) && fullFailed[entry.id] !== true ? entry : undefined;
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
        if (done) return;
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

  const showsOutside = (next: number, side: number) => {
    if (slideOffset(next) !== undefined) return false;
    const count = images().length;
    const opposite = (index() - 2 * side + 2 * count) % count;
    return opposite !== next || side === (direction() < 0 ? -1 : 1);
  };

  const reveal = (shown: AttachmentSummary, element: HTMLImageElement) => {
    if (closing()) return;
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
        IMAGE_GROW,
      );
      element.animate([{ opacity: 0 }, { opacity: 1 }], IMAGE_FADE_IN);
      const tile = tilesMove ? props.thumbnail?.(shown) : undefined;
      if (tile) tiles.hide(tile, TILE_HIDE_DURATION);
    } else {
      element.animate(FADE_KEYFRAMES, IMAGE_FADE_IN);
    }
  };

  const go = (next: number, offset: number, timing = SLIDE) => {
    if (next === index() || closing()) return;
    const previous = current();
    const count = images().length;
    const distance = (next - index() + count) % count;
    const neighbour = count === 2 || distance === (offset > 0 ? 1 : count - 1);
    const stride = slideSpacing(next);
    const from = motion && track ? new DOMMatrixReadOnly(getComputedStyle(track).transform).m41 : 0;
    const fading = [previous, images()[next]].flatMap((photo) => {
      const frame = photo && imageElements.get(photo.id)?.closest<HTMLElement>(".image-lightbox-photo-frame");
      return frame?.isConnected ? [{ frame, opacity: getComputedStyle(frame).opacity }] : [];
    });
    cancelWheel?.();
    slide?.cancel();
    move(FIT);
    setDirection(offset);
    setIndex(next);
    move(FIT, false, images()[next]);
    const shown = current();
    if (tilesMove && originRect && previous && shown) {
      const left = props.thumbnail?.(previous);
      const entered = props.thumbnail?.(shown);
      if (entered && tiles.has(entered)) tiles.hide(entered, 0);
      if (left && (previous.id === openedId || tiles.has(left))) tiles.recede(left, originRect, true);
    }
    if (!motion || !track) return;
    const travel = neighbour ? stride : Math.min(stride, track.clientWidth / 3);
    slide = track.animate([{ transform: `translateX(${from + offset * travel}px)` }, { transform: "none" }], timing);
    for (const { frame, opacity } of fading) frame.animate([{ opacity, offset: 0 }], timing);
    return slide;
  };

  const selectImage = (next: number, offset = Math.sign(next - index())) => {
    if (slide) slide.onfinish = null;
    const count = images().length;
    const distance = ((next - index()) * offset + count) % count;
    if (motion && distance === 2) {
      const first = go((index() + offset + count) % count, offset, { ...SLIDE, duration: 145, easing: "ease-in" });
      if (first) first.onfinish = () => go(next, offset, { ...SLIDE, duration: 185 });
    } else {
      go(next, offset);
    }
  };

  const step = (offset: number) => {
    const count = images().length;
    if (count < 2) return;
    go((index() + offset + count) % count, offset);
  };

  const close = () => {
    if (closing()) return;
    setClosing(true);
    cancelWheel?.();
    const shown = current();
    const thumbnail = shown
      ? (props.thumbnail?.(shown) ?? (shown.id === openedId ? props.opening.origin : undefined))
      : undefined;
    const animations: Animation[] = [];
    if (motion && content) {
      const image = shown && imageElements.get(shown.id);
      const target = visibleRect(thumbnail);
      const imageRect =
        image?.isConnected && image.complete && image.naturalWidth ? image.getBoundingClientRect() : undefined;
      const moving = [track, image].some((element) =>
        element?.getAnimations().some((animation) => animation.playState === "running"),
      );
      for (const animation of content.getAnimations({ subtree: true })) {
        if (animation.playState === "running") animation.pause();
      }
      const fade = (element: HTMLElement) =>
        animations.push(
          element.animate([{ opacity: getComputedStyle(element).opacity }, { opacity: 0 }], BACKDROP_OUT),
        );
      if (
        image &&
        imageRect?.width &&
        imageRect.height &&
        target &&
        thumbnail &&
        !moving &&
        !zoomed() &&
        !track?.style.transform &&
        !track?.style.translate &&
        getComputedStyle(image).opacity === "1"
      ) {
        stage?.setAttribute("data-returning", "");
        animations.push(
          image.animate(
            zoomKeyframes(target, imageRect, cornerRadius(thumbnail), cornerRadius(image)).reverse(),
            ZOOM_OUT,
          ),
          image.animate(IMAGE_FADE_OUT_KEYFRAMES, IMAGE_FADE_OUT),
        );
        for (const element of content.querySelectorAll<HTMLElement>(
          '.image-lightbox-slide[aria-hidden="true"], [data-position="0"] > .image-lightbox-continuation, .image-lightbox-chrome',
        ))
          fade(element);
        tiles.restore(thumbnail, ZOOM_OUT_DURATION);
      } else {
        fade(content);
      }
      tiles.returnAll();
      if (overlay) fade(overlay);
    }
    const focusTarget = thumbnail?.isConnected ? (thumbnail.closest("button") ?? thumbnail) : openerControl;
    void Promise.allSettled(animations.map((animation) => animation.finished)).then(() => {
      if (!content?.isConnected) return;
      props.onClose();
      window.requestAnimationFrame(() => {
        const activeDialog = document.activeElement?.closest(".ui-dialog-content");
        if (focusTarget?.isConnected && (!activeDialog || activeDialog.contains(focusTarget))) {
          if (!keyboardInput && focusTarget.matches(".image-gallery-tile"))
            focusTarget.setAttribute("data-viewer-return", "");
          focusTarget.focus({ preventScroll: !keyboardInput });
        }
      });
    });
  };

  return (
    <Dialog.Root open onOpenChange={(open) => !open && close()}>
      <Dialog.Portal>
        <Dialog.Overlay ref={overlay} class="image-lightbox-backdrop" />
        <Dialog.Content
          ref={(element) => (content = element)}
          class={`image-lightbox${props.macWindowControls ? " image-lightbox-mac-controls" : ""}`}
          data-dialog-surface="unstyled"
          data-gallery={images().length > 1 ? "" : undefined}
          style={{ "--image-lightbox-widest": widestRatio() }}
          data-closing={closing() ? "" : undefined}
          onOpenAutoFocus={(event: Event) => event.preventDefault()}
          onFocusOut={(event: FocusEvent) => {
            if (event.relatedTarget === null && event.target instanceof HTMLButtonElement && event.target.disabled)
              content?.focus({ preventScroll: true });
          }}
          onWheel={() => {
            keyboardInput = false;
          }}
          onPointerDown={(event: PointerEvent) => {
            keyboardInput = false;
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
            else if (event.target instanceof HTMLImageElement && event.target.closest(".image-lightbox-slide")) {
              if (event.target.dataset.imageIndex !== undefined) {
                if (images().length === 2) step(Number(event.target.dataset.side));
                else selectImage(Number(event.target.dataset.imageIndex), Number(event.target.dataset.side));
                return;
              }
              const offset = Number(event.target.closest<HTMLElement>(".image-lightbox-slide")?.dataset.position);
              if (offset === -1 || offset === 1) step(offset);
            } else if (event.target instanceof Element && !event.target.closest("button, a, .image-lightbox-image"))
              close();
          }}
          onContextMenu={(event: MouseEvent) => event.stopPropagation()}
          onKeyDown={(event: KeyboardEvent & { currentTarget: HTMLElement }) => {
            keyboardInput = true;
            if (closing()) return;
            const pan = {
              ArrowLeft: { x: 1, y: 0 },
              ArrowRight: { x: -1, y: 0 },
              ArrowUp: { x: 0, y: 1 },
              ArrowDown: { x: 0, y: -1 },
            }[event.key];
            if (pan && zoomed() && !event.metaKey && !event.ctrlKey && !event.altKey) {
              const distance = KEYBOARD_PAN * camera.scale;
              move({ ...camera, x: camera.x + pan.x * distance, y: camera.y + pan.y * distance }, true);
              event.preventDefault();
              return;
            }
            const offset = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
            if (offset !== undefined) step(offset);
            else if (event.key === "Home") selectImage(0);
            else if (event.key === "End") selectImage(images().length - 1);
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
            <div class="image-lightbox-actions">
              <ZoomControls
                class="image-lightbox-zoom"
                levelClass="image-lightbox-zoom-level"
                buttonClass="image-lightbox-action"
                zoom={zoom()}
                canZoomOut={zoomed()}
                canZoomIn={shownImageLoaded() && scale() < MAX_IMAGE_SCALE}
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
          <div
            ref={(element) => (stage = element)}
            class="image-lightbox-stage"
            data-gallery={images().length > 1 ? "" : undefined}
          >
            <div ref={(element) => (track = element)} class="image-lightbox-track">
              <For each={images()}>
                {(entry, position) => {
                  const offset = () => slideOffset(position());
                  const outside = createMemo(() => {
                    const count = images().length;
                    let side = offset();
                    if (side === undefined || count < 2) return;
                    if (side === 0) {
                      if (count !== 2) return;
                      side = direction() > 0 ? 1 : -1;
                    }
                    const next = (position() + side + count) % count;
                    if (count > 2 && !showsOutside(next, side)) return;
                    const photo = images()[next];
                    if (photo && !failed[photo.id]) return { photo, side, next };
                  });
                  return (
                    <Show when={offset() !== undefined}>
                      <div
                        class="image-lightbox-slide"
                        data-position={offset()}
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
                          <div class="image-lightbox-photo-frame">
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
                                if (closing()) return;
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
                                if (closing()) return;
                                if (showsCopy(entry) && fullFailed[entry.id] !== true)
                                  setCopyFailed((state) => {
                                    state[entry.id] = true;
                                  });
                                else failImage(entry);
                              }}
                            />
                          </div>
                        </Show>
                        <Show when={outside()}>
                          {(neighbor) => (
                            <img
                              class="image-lightbox-image image-lightbox-continuation"
                              data-side={neighbor().side}
                              data-image-index={neighbor().next}
                              src={sourceOf(neighbor().photo) ?? ""}
                              alt=""
                              aria-hidden="true"
                              referrerpolicy="no-referrer"
                              draggable={false}
                            />
                          )}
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
          <footer class="image-lightbox-footer image-lightbox-chrome">
            <span class="image-lightbox-caption">
              <span class="image-lightbox-name">{current()?.name}</span>
              <Show when={images().length > 1}>
                <span class="image-lightbox-position" aria-live="polite">
                  {t("chat.image.lightbox.position", { current: index() + 1, total: images().length })}
                </span>
              </Show>
            </span>
            <Show when={images().length > 1}>
              <nav
                ref={(element) => (strip = element)}
                class="image-lightbox-strip"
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
                      onClick={() => selectImage(position())}
                    >
                      <img
                        src={
                          (props.stripUrl ? props.stripUrl(entry) : (copies()?.copyUrl(entry) ?? entry.previewUrl)) ??
                          ""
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
          </footer>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
