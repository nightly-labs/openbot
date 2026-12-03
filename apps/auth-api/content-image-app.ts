import { drawFeltPatchAt } from "./content-image-felt";
import { FONT_FAMILY, roundedRect } from "./content-image-marks";
import type { ContentImageAppBadge, ContentImageJob, ContentImageLabelBadge } from "./content-images";

const PATCH_SIZE = 280;
const PATCH_RADIUS = 40;
const PATCH_LIFT = 10;
const TILE_SIZE = 120;
const TILE_RADIUS = 28;
const LOGO_SIZE = 80;
const PROBE_SIZE = 512;
const INK_ALPHA = 16;
const LABEL_PATCH_HEIGHT = 230;
const LABEL_PADDING = 64;
const LABEL_ICON_SIZE = 136;
const LABEL_GAP = 40;
const LABEL_FONT_SIZE = 80;

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

export async function drawAppBadge(
  context: CanvasRenderingContext2D,
  job: ContentImageJob,
  badge: ContentImageAppBadge,
  iconUrl: string,
): Promise<void> {
  if (badge.hue !== 0) rotateHue(context, job, badge.hue);
  const unit = job.width / 1200;
  const patchSize = PATCH_SIZE * unit;
  const patch = { x: (job.width - patchSize) / 2, y: (job.height - patchSize) / 2 - PATCH_LIFT * unit };
  drawFeltPatchAt(context, job, { ...patch, width: patchSize, height: patchSize, radius: PATCH_RADIUS * unit });

  const icon = await probedIcon(iconUrl);
  const tileSize = TILE_SIZE * unit;
  const tile = {
    x: patch.x + (patchSize - tileSize) / 2,
    y: patch.y + (patchSize - tileSize) / 2,
    width: tileSize,
    height: tileSize,
  };

  switch (badge.tile.kind) {
    case "own":
      drawShadowed(context, unit, () => drawFitted(context, icon, tile));
      return;
    case "icon":
      drawShadowed(context, unit, () => {
        context.save();
        roundedRect(context, tile.x, tile.y, tile.width, tile.height, TILE_RADIUS * unit);
        context.clip();
        context.drawImage(
          icon.canvas,
          0,
          0,
          icon.canvas.width,
          icon.canvas.height,
          tile.x,
          tile.y,
          tile.width,
          tile.height,
        );
        context.restore();
      });
      return;
    case "white":
    case "colour": {
      const fill = badge.tile.kind === "white" ? "#ffffff" : badge.tile.colour;
      drawShadowed(context, unit, () => {
        roundedRect(context, tile.x, tile.y, tile.width, tile.height, TILE_RADIUS * unit);
        context.fillStyle = fill;
        context.fill();
      });
      const logoSize = LOGO_SIZE * unit;
      drawFitted(context, icon, {
        x: tile.x + (tileSize - logoSize) / 2,
        y: tile.y + (tileSize - logoSize) / 2,
        width: logoSize,
        height: logoSize,
      });
    }
  }
}

export async function drawLabelBadge(
  context: CanvasRenderingContext2D,
  job: ContentImageJob,
  badge: ContentImageLabelBadge,
  iconUrl: string,
): Promise<void> {
  const unit = job.width / 1200;
  const font = `800 ${LABEL_FONT_SIZE * unit}px ${FONT_FAMILY}`;
  context.save();
  context.font = font;
  context.letterSpacing = `${-2 * unit}px`;
  const textWidth = context.measureText(badge.label).width;
  context.restore();

  const iconSize = LABEL_ICON_SIZE * unit;
  const height = LABEL_PATCH_HEIGHT * unit;
  const width = LABEL_PADDING * 2 * unit + iconSize + LABEL_GAP * unit + textWidth;
  const patch = { x: (job.width - width) / 2, y: (job.height - height) / 2 - PATCH_LIFT * unit };
  drawFeltPatchAt(context, job, { ...patch, width, height, radius: PATCH_RADIUS * unit });

  const icon = await probedIcon(iconUrl);
  const iconBox = {
    x: patch.x + LABEL_PADDING * unit,
    y: patch.y + (height - iconSize) / 2,
    width: iconSize,
    height: iconSize,
  };
  drawShadowed(context, unit, () => drawFitted(context, icon, iconBox));

  context.save();
  context.font = font;
  context.letterSpacing = `${-2 * unit}px`;
  context.fillStyle = "#f6f1ea";
  context.textBaseline = "middle";
  context.shadowColor = "rgba(0, 0, 0, 0.6)";
  context.shadowBlur = 6 * unit;
  context.shadowOffsetY = 2 * unit;
  context.fillText(badge.label, iconBox.x + iconSize + LABEL_GAP * unit, patch.y + height / 2 + 3 * unit);
  context.restore();
}

function rotateHue(context: CanvasRenderingContext2D, job: ContentImageJob, hue: number): void {
  const copy = document.createElement("canvas");
  copy.width = job.width;
  copy.height = job.height;
  copy.getContext("2d")?.drawImage(context.canvas, 0, 0);
  context.save();
  context.filter = `hue-rotate(${hue}deg)`;
  context.drawImage(copy, 0, 0);
  context.restore();
}

function drawShadowed(context: CanvasRenderingContext2D, unit: number, draw: () => void): void {
  context.save();
  context.shadowColor = "rgba(0, 0, 0, 0.45)";
  context.shadowBlur = 16 * unit;
  context.shadowOffsetY = 5 * unit;
  draw();
  context.restore();
}

interface ProbedIcon {
  canvas: HTMLCanvasElement;
  ink: Box;
}

async function probedIcon(url: string): Promise<ProbedIcon> {
  const image = new Image();
  image.src = url;
  await image.decode();
  const naturalWidth = image.naturalWidth || PROBE_SIZE;
  const naturalHeight = image.naturalHeight || PROBE_SIZE;
  const scale = PROBE_SIZE / Math.max(naturalWidth, naturalHeight);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(naturalWidth * scale);
  canvas.height = Math.round(naturalHeight * scale);
  const probe = canvas.getContext("2d", { willReadFrequently: true });
  if (!probe) throw new Error("App badge: a 2D canvas context is not available.");
  probe.drawImage(image, 0, 0, canvas.width, canvas.height);
  return { canvas, ink: inkBox(probe, canvas.width, canvas.height) };
}

function inkBox(context: CanvasRenderingContext2D, width: number, height: number): Box {
  const data = context.getImageData(0, 0, width, height).data;
  let left = width;
  let top = height;
  let right = -1;
  let bottom = -1;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if ((data[(y * width + x) * 4 + 3] ?? 0) < INK_ALPHA) continue;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
  }
  if (right < 0) throw new Error("App badge: the icon has no visible pixels.");
  return { x: left, y: top, width: right - left + 1, height: bottom - top + 1 };
}

function drawFitted(context: CanvasRenderingContext2D, icon: ProbedIcon, target: Box): void {
  const { ink } = icon;
  const scale = Math.min(target.width / ink.width, target.height / ink.height);
  const width = ink.width * scale;
  const height = ink.height * scale;
  context.drawImage(
    icon.canvas,
    ink.x,
    ink.y,
    ink.width,
    ink.height,
    target.x + (target.width - width) / 2,
    target.y + (target.height - height) / 2,
    width,
    height,
  );
}
