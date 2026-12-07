import type { Palette, PaletteName, RGB } from "../../distortion-wave";

export type WaveTone = "accent" | "success" | "danger" | "muted";

interface ToneSource {
  base: string;
  partner: string;
  fallback: PaletteName;
}

const TONES: Record<WaveTone, ToneSource> = {
  accent: { base: "--openbot-accent", partner: "--openbot-accent-text", fallback: "ocean" },
  success: { base: "--openbot-success", partner: "--openbot-accent", fallback: "green" },
  danger: { base: "--openbot-danger", partner: "--openbot-warning", fallback: "sunset" },
  muted: { base: "--openbot-text-muted", partner: "--openbot-text-primary", fallback: "mono" },
};

const WHITE: RGB = [255, 255, 255];
const BLACK: RGB = [0, 0, 0];

function blend(from: RGB, to: RGB, amount: number): RGB {
  return [
    from[0] + (to[0] - from[0]) * amount,
    from[1] + (to[1] - from[1]) * amount,
    from[2] + (to[2] - from[2]) * amount,
  ];
}

function tonePalette(base: RGB, partner: RGB): Palette {
  return {
    colors: [
      base,
      blend(base, WHITE, 0.3),
      blend(base, partner, 0.4),
      blend(base, BLACK, 0.12),
      blend(base, partner, 0.7),
      blend(base, WHITE, 0.15),
      base,
    ],
    ahead: blend(base, WHITE, 0.5),
    behind: blend(blend(base, partner, 0.5), BLACK, 0.2),
  };
}

let probe: CanvasRenderingContext2D | null | undefined;

function pixelProbe(): CanvasRenderingContext2D | null {
  if (probe !== undefined) return probe;
  const canvas = document.createElement("canvas");
  canvas.width = 1;
  canvas.height = 1;
  probe = canvas.getContext("2d", { willReadFrequently: true });
  return probe;
}

function tokenColor(element: HTMLElement, token: string): RGB | null {
  const context = pixelProbe();
  if (!context) return null;
  const swatch = document.createElement("span");
  swatch.style.color = `var(${token})`;
  swatch.style.display = "none";
  element.append(swatch);
  const color = getComputedStyle(swatch).color;
  swatch.remove();
  if (!color) return null;
  context.clearRect(0, 0, 1, 1);
  context.fillStyle = "#000";
  context.fillStyle = color;
  context.fillRect(0, 0, 1, 1);
  const [red = 0, green = 0, blue = 0, alpha = 0] = context.getImageData(0, 0, 1, 1).data;
  if (alpha === 0) return null;
  return [red, green, blue];
}

export function wavePalette(element: HTMLElement, tone: WaveTone): Palette | PaletteName {
  const source = TONES[tone];
  const base = tokenColor(element, source.base);
  const partner = tokenColor(element, source.partner);
  if (!base || !partner) return source.fallback;
  return tonePalette(base, partner);
}
