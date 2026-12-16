import type { ScreenAskImage, ScreenAskRect } from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { paintMarks, type ScreenMark } from "./screen-markup";
import { screenTargets } from "./screen-targets";

function context(canvas: HTMLCanvasElement) {
  const drawing = canvas.getContext("2d", { alpha: false });
  if (!drawing) throw new Error(sourceText("error.agent.screenCaptureFailed"));
  return drawing;
}

export function showScreenImage(canvas: HTMLCanvasElement, { bgra, width, height }: ScreenAskImage) {
  const frame = new VideoFrame(bgra, { format: "BGRA", codedWidth: width, codedHeight: height, timestamp: 0 });
  try {
    canvas.width = width;
    canvas.height = height;
    context(canvas).drawImage(frame, 0, 0);
  } finally {
    frame.close();
  }
  const view = { width: window.innerWidth, height: window.innerHeight };
  const sample = document.createElement("canvas");
  const scale = Math.min(1, Math.sqrt(1_600_000 / (view.width * view.height)));
  sample.width = Math.max(1, Math.round(view.width * scale));
  sample.height = Math.max(1, Math.round(view.height * scale));
  const drawing = context(sample);
  drawing.drawImage(canvas, 0, 0, sample.width, sample.height);
  const targets = screenTargets(drawing.getImageData(0, 0, sample.width, sample.height), view);
  sample.width = 0;
  return { targets, view };
}

export function selectionPixels(
  canvas: HTMLCanvasElement,
  rect: ScreenAskRect,
  view: { width: number; height: number },
): ScreenAskRect {
  const scaleX = canvas.width / view.width;
  const scaleY = canvas.height / view.height;
  const x = Math.ceil(rect.x * scaleX);
  const y = Math.ceil(rect.y * scaleY);
  return {
    x,
    y,
    width: Math.max(1, Math.floor((rect.x + rect.width) * scaleX) - x),
    height: Math.max(1, Math.floor((rect.y + rect.height) * scaleY) - y),
  };
}

export function drawSelection(
  canvas: HTMLCanvasElement,
  crop: HTMLCanvasElement,
  area: ScreenAskRect,
  marks: readonly ScreenMark[],
): void {
  const { x, y, width, height } = area;
  if (crop.width !== width) crop.width = width;
  if (crop.height !== height) crop.height = height;
  const drawing = context(crop);
  drawing.drawImage(canvas, x, y, width, height, 0, 0, width, height);
  paintMarks(drawing, area, marks);
}

export async function selectedImage(
  canvas: HTMLCanvasElement,
  rect: ScreenAskRect,
  view: { width: number; height: number },
  marks: readonly ScreenMark[] = [],
): Promise<{ blob: Blob; thumbnail: string }> {
  const crop = document.createElement("canvas");
  drawSelection(canvas, crop, selectionPixels(canvas, rect, view), marks);
  const preview = document.createElement("canvas");
  const scale = Math.min(1, 352 / crop.width, 192 / crop.height);
  preview.width = Math.max(1, Math.round(crop.width * scale));
  preview.height = Math.max(1, Math.round(crop.height * scale));
  context(preview).drawImage(crop, 0, 0, preview.width, preview.height);
  const thumbnail = preview.toDataURL("image/png");
  return new Promise((resolve, reject) => {
    crop.toBlob((blob) => {
      crop.width = 0;
      if (blob) resolve({ blob, thumbnail });
      else reject(new Error(sourceText("error.agent.screenCaptureFailed")));
    }, "image/png");
  });
}
