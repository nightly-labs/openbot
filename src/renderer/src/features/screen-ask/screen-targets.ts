import type { ScreenAskRect } from "@openbot/contracts/ipc";

const MIN_AREA_WIDTH = 28;
const MIN_AREA_HEIGHT = 13;

export interface ScreenPoint {
  x: number;
  y: number;
}

export function selectionBetween(start: ScreenPoint, end: ScreenPoint): ScreenAskRect {
  return {
    x: Math.min(start.x, end.x),
    y: Math.min(start.y, end.y),
    width: Math.abs(end.x - start.x),
    height: Math.abs(end.y - start.y),
  };
}

function solidBounds(pixels: Uint32Array, stride: number, area: ScreenAskRect): ScreenAskRect {
  if (pixels.length === area.width * area.height) return area;
  const insetX = Math.floor(area.width / 10);
  const insetY = Math.floor(area.height / 10);
  let left = area.x + area.width;
  let top = area.y + area.height;
  let right = area.x;
  let bottom = area.y;
  for (const pixel of pixels) {
    const x = pixel % stride;
    const y = Math.floor(pixel / stride);
    if (x >= area.x + insetX && x < area.x + area.width - insetX) {
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
    if (y >= area.y + insetY && y < area.y + area.height - insetY) {
      left = Math.min(left, x);
      right = Math.max(right, x);
    }
  }
  return { x: left, y: top, width: right - left + 1, height: bottom - top + 1 };
}

function solidAreas({ width, height, data }: ImageData): ScreenAskRect[] {
  const colors = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const size = width * height;
  const seen = new Uint8Array(size);
  const pixels = new Uint32Array(size);
  const areas: ScreenAskRect[] = [];
  for (let first = 0; first < size; first++) {
    if (seen[first]) continue;
    const red = colors.getUint8(first * 4);
    const green = colors.getUint8(first * 4 + 1);
    const blue = colors.getUint8(first * 4 + 2);
    let left = first % width;
    let right = left;
    const top = Math.floor(first / width);
    let bottom = top;
    let count = 1;
    seen[first] = 1;
    pixels[0] = first;
    const add = (index: number) => {
      if (seen[index]) return;
      const offset = index * 4;
      if (
        Math.abs(colors.getUint8(offset) - red) +
          Math.abs(colors.getUint8(offset + 1) - green) +
          Math.abs(colors.getUint8(offset + 2) - blue) >
        12
      )
        return;
      seen[index] = 1;
      pixels[count++] = index;
    };
    for (let i = 0; i < count; i++) {
      const current = pixels[i];
      if (current === undefined) break;
      const x = current % width;
      const y = Math.floor(current / width);
      left = Math.min(left, x);
      right = Math.max(right, x);
      bottom = Math.max(bottom, y);
      if (x > 0) add(current - 1);
      if (x + 1 < width) add(current + 1);
      if (y > top) add(current - width);
      if (y + 1 < height) add(current + width);
    }
    const w = right - left + 1;
    const h = bottom - top + 1;
    if (w < MIN_AREA_WIDTH || h < MIN_AREA_HEIGHT || w > width * 0.94 || h > Math.min(320, height * 0.5)) continue;
    if (count < w * h * 0.52 || w * h > size * 0.17) continue;
    const bounds = solidBounds(pixels.subarray(0, count), width, { x: left, y: top, width: w, height: h });
    if (bounds.width >= MIN_AREA_WIDTH && bounds.height >= MIN_AREA_HEIGHT) areas.push(bounds);
  }
  return areas.sort((a, b) => a.width * a.height - b.width * b.height);
}

function textLine({ width, height, data }: ImageData, point: ScreenPoint): ScreenAskRect | null {
  const colors = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const edge = (x: number, y: number) => {
    const offset = (y * width + x) * 4;
    return (
      Math.abs(colors.getUint8(offset) - colors.getUint8(offset + 4)) +
        Math.abs(colors.getUint8(offset + 1) - colors.getUint8(offset + 5)) +
        Math.abs(colors.getUint8(offset + 2) - colors.getUint8(offset + 6)) >
      104
    );
  };
  const row = (y: number) => {
    let count = 0;
    for (let x = Math.max(0, point.x - 26); x < Math.min(width - 1, point.x + 26); x++) {
      if (edge(x, y) && ++count >= 4) return true;
    }
    return false;
  };
  let line = -1;
  for (let d = 0; d <= 12; d++) {
    if (point.y + d < height && row(point.y + d)) line = point.y + d;
    else if (point.y >= d && row(point.y - d)) line = point.y - d;
    if (line >= 0) break;
  }
  if (line < 0) return null;
  let top = line;
  let bottom = line;
  while (top > 0 && line - top < 36 && row(top - 1)) top--;
  while (bottom + 1 < height && bottom - line < 36 && row(bottom + 1)) bottom++;
  if (bottom - top < 3 || bottom - top > 40) return null;
  const column = (x: number) => {
    for (let y = top; y <= bottom; y++) if (edge(x, y)) return true;
    return false;
  };
  const limit = (step: number) => {
    let last = point.x;
    for (let x = point.x; x >= 0 && x < width - 1 && Math.abs(last - x) <= 23; x += step) {
      if (column(x)) last = x;
    }
    return last;
  };
  const left = limit(-1);
  const right = limit(1);
  if (right - left < 16 || right - left > width * 0.93) return null;
  const pad = Math.max(5, Math.round((bottom - top) / 2));
  return selectionBetween(
    { x: Math.max(0, left - pad), y: Math.max(0, top - pad) },
    { x: Math.min(width, right + pad + 2), y: Math.min(height, bottom + pad + 1) },
  );
}

export function screenTargets(image: ImageData, view: { width: number; height: number }) {
  const scaleX = image.width / view.width;
  const scaleY = image.height / view.height;
  const areas = solidAreas(image);
  return (point: ScreenPoint): ScreenAskRect | null => {
    const x = Math.min(image.width - 1, Math.floor(point.x * scaleX));
    const y = Math.min(image.height - 1, Math.floor(point.y * scaleY));
    const area = areas.find(
      (rect) => rect.x <= x && x < rect.x + rect.width && rect.y <= y && y < rect.y + rect.height,
    );
    const target = area ?? textLine(image, { x, y });
    if (!target) return null;
    return selectionBetween(
      { x: Math.floor(target.x / scaleX), y: Math.floor(target.y / scaleY) },
      {
        x: Math.min(view.width, Math.ceil((target.x + target.width) / scaleX)),
        y: Math.min(view.height, Math.ceil((target.y + target.height) / scaleY)),
      },
    );
  };
}
