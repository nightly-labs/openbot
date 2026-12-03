import { type CaptureRequest, snapshot } from "../../distortion-wave";
import { foreignMediaUrl } from "./media-origin";

const FRAME_WAIT_MS = 2000;
const VISIBLE_LAYER = { opacity: "1", visibility: "visible" };
const HIDDEN_VIDEO = { opacity: "0" };
const BORDER_SIDES = ["top", "right", "bottom", "left"] as const;

export type WaveLayer = "content" | "revealed";

export function waveLayer(root: Element | null | undefined, slot: WaveLayer) {
  const layer = root?.querySelector(`:scope > [data-wave-layer="${slot}"]`);
  return layer instanceof HTMLElement ? layer : null;
}

function flatRoot(width: number, height: number): Record<string, string> {
  return {
    "border-radius": "0",
    "clip-path": "none",
    position: "absolute",
    left: "0",
    top: "0",
    right: "auto",
    bottom: "auto",
    margin: "0",
    transform: "none",
    translate: "none",
    rotate: "none",
    scale: "none",
    opacity: "1",
    visibility: "visible",
    width: `${width}px`,
    height: `${height}px`,
    "box-sizing": "border-box",
    "min-width": "0",
    "min-height": "0",
    "max-width": "none",
    "max-height": "none",
  };
}

function hiddenZeroBorders(element: Element): Record<string, string> {
  const style = getComputedStyle(element);
  const hidden: Record<string, string> = {};
  for (const side of BORDER_SIDES) {
    if (style.getPropertyValue(`border-${side}-width`) === "0px") hidden[`border-${side}-style`] = "none";
  }
  return hidden;
}

function withinWait(ready: Promise<unknown>) {
  return new Promise<void>((resolve) => {
    const timer = setTimeout(resolve, FRAME_WAIT_MS);
    const done = () => {
      clearTimeout(timer);
      resolve();
    };
    ready.then(done, done);
  });
}

function firstFrame(video: HTMLVideoElement) {
  if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) return Promise.resolve();
  if (!video.src && !video.querySelector("source")) return Promise.resolve();
  return withinWait(new Promise((resolve) => video.addEventListener("loadeddata", resolve, { once: true })));
}

export function mediaReady(scope: Element | null | undefined) {
  if (!scope) return Promise.resolve();
  const pictures = [...scope.querySelectorAll("img")].map((picture) => withinWait(picture.decode()));
  const videos = [...scope.querySelectorAll("video")].map(firstFrame);
  return Promise.all([...pictures, ...videos]).then(() => undefined);
}

function videoScale(video: HTMLVideoElement, box: DOMRect) {
  const fit = getComputedStyle(video).objectFit;
  const wide = box.width / video.videoWidth;
  const tall = box.height / video.videoHeight;
  if (fit === "cover") return { x: Math.max(wide, tall), y: Math.max(wide, tall) };
  if (fit === "fill") return { x: wide, y: tall };
  if (fit === "none") return { x: 1, y: 1 };
  if (fit === "scale-down") return { x: Math.min(wide, tall, 1), y: Math.min(wide, tall, 1) };
  return { x: Math.min(wide, tall), y: Math.min(wide, tall) };
}

function videoFrame(video: HTMLVideoElement): [Element, Record<string, string>] | undefined {
  const parent = video.parentElement;
  if (!parent || video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA || video.videoWidth === 0) return undefined;
  const canvas = document.createElement("canvas");
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  const box = video.getBoundingClientRect();
  const frame = parent.getBoundingClientRect();
  const scale = videoScale(video, box);
  const width = video.videoWidth * scale.x;
  const height = video.videoHeight * scale.y;
  const left = box.left - frame.left - parent.clientLeft + (box.width - width) / 2;
  const top = box.top - frame.top - parent.clientTop + (box.height - height) / 2;
  try {
    canvas.getContext("2d")?.drawImage(video, 0, 0);
    return [
      parent,
      {
        "background-image": `url("${canvas.toDataURL("image/png")}")`,
        "background-size": `${width}px ${height}px`,
        "background-position": `${left}px ${top}px`,
        "background-repeat": "no-repeat",
        "background-origin": "padding-box",
      },
    ];
  } catch {
    return undefined;
  }
}

function foreignPicture(element: Element) {
  if (!(element instanceof HTMLImageElement)) return false;
  const source = element.currentSrc || element.src;
  return Boolean(source) && foreignMediaUrl(source);
}

export async function captureCard(request: CaptureRequest) {
  const root = request.element;
  const layer = waveLayer(root, request.slot);
  await mediaReady(layer);
  const frames = new Map(
    [...(layer?.querySelectorAll("video") ?? [])].flatMap((video) => {
      const frame = videoFrame(video);
      return frame ? [frame] : [];
    }),
  );
  const rootStyle = flatRoot(request.width, request.height);
  const picture = await snapshot(root, {
    width: request.width,
    height: request.height,
    scale: request.scale,
    background: request.background,
    skip: (element) => request.ignore(element) || foreignPicture(element),
    force: (element) => {
      const borders = hiddenZeroBorders(element);
      if (element === root) return { ...rootStyle, ...borders };
      if (element === layer) return { ...VISIBLE_LAYER, ...borders };
      if (element instanceof HTMLVideoElement) return { ...borders, ...HIDDEN_VIDEO };
      return { ...borders, ...frames.get(element) };
    },
  });
  return picture.canvas;
}

export interface WavePicture {
  canvas: HTMLCanvasElement;
  height: number;
}

export function cropPicture(picture: WavePicture, height: number, into: HTMLCanvasElement) {
  const width = picture.canvas.width;
  const rows = Math.max(
    1,
    Math.min(picture.canvas.height, Math.round((picture.canvas.height * height) / picture.height)),
  );
  if (into.width !== width) into.width = width;
  if (into.height !== rows) into.height = rows;
  const context = into.getContext("2d");
  if (context) {
    context.globalCompositeOperation = "copy";
    context.drawImage(picture.canvas, 0, 0, width, rows, 0, 0, width, rows);
  }
  return into;
}
