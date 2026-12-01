/**
 * Port of distortion-waves 0.1.0 (https://libraries.dev/waves).
 *
 * MIT License. Copyright (c) 2026 Jakub Antalik. Permission is hereby granted, free of charge, to
 * any person obtaining a copy of this software and associated documentation files (the "Software"),
 * to deal in the Software without restriction, including without limitation the rights to use,
 * copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to
 * permit persons to whom the Software is furnished to do so, subject to the following conditions:
 * The above copyright notice and this permission notice shall be included in all copies or
 * substantial portions of the Software. THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY
 * KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS
 * FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS
 * BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR
 * OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
 * THE SOFTWARE.
 */

export type RGB = [number, number, number];

export interface Palette {
  colors: RGB[];
  ahead: RGB;
  behind: RGB;
}

export type PaletteName = "colorful" | "green" | "ocean" | "sunset" | "mono";

export type PaletteLike = PaletteName | Palette | (string & {});

export type WaveType = "vertical" | "horizontal" | "center";

export interface WaveStyle {
  type: WaveType;
  anticipation: number;
  travel: number;
  launchGap: number;
  linger: number;
  rimFade: number;
  returnSpeed: number;
  easeX1?: number;
  easeY1?: number;
  easeX2?: number;
  easeY2?: number;
  pull: number;
  inhale: number;
  gatherGlow: number;
  gatherDots: number;
  amplitude: number;
  lensWidth: number;
  aberration: number;
  swell: number;
  blur: number;
  blurAhead: number;
  blurBehind: number;
  lead: number;
  tail: number;
  strength: number;
  rimWidth: number;
  rimUnevenness: number;
  rimStrength: number;
  rimSoftness: number;
  cornerRadius: number;
  rimPulse: number;
  hairlineWidth: number;
  hairlineOpacity: number;
  hairlineWhite: number;
  hairlineLinger: number;
  hairlineFade: number;
  orientation: number;
  particleCount: number;
  particleSize: number;
  particleReach: number;
  particleFlight: number;
  particleGap: number;
  particleLife: number;
  particleSpread: number;
  palette: Palette;
}

export type WaveStyleInput = Partial<Omit<WaveStyle, "type" | "palette" | "cornerRadius">> & {
  palette?: PaletteLike;
};

export const PALETTES: Record<PaletteName, Palette> = {
  colorful: {
    colors: [
      [255, 201, 21],
      [126, 196, 255],
      [180, 40, 230],
      [235, 100, 160],
      [255, 176, 122],
      [154, 160, 255],
      [127, 217, 238],
    ],
    ahead: [255, 122, 182],
    behind: [90, 190, 255],
  },
  green: {
    colors: [
      [53, 186, 0],
      [140, 235, 90],
      [0, 196, 110],
      [190, 250, 130],
      [40, 160, 60],
      [110, 225, 160],
      [90, 210, 40],
    ],
    ahead: [196, 255, 120],
    behind: [0, 150, 70],
  },
  ocean: {
    colors: [
      [40, 120, 255],
      [90, 200, 255],
      [20, 80, 200],
      [120, 230, 240],
      [60, 150, 255],
      [150, 180, 255],
      [0, 180, 220],
    ],
    ahead: [150, 230, 255],
    behind: [30, 70, 220],
  },
  sunset: {
    colors: [
      [255, 140, 60],
      [255, 90, 120],
      [255, 200, 80],
      [240, 70, 90],
      [255, 170, 120],
      [220, 90, 200],
      [255, 120, 80],
    ],
    ahead: [255, 220, 120],
    behind: [200, 60, 160],
  },
  mono: {
    colors: [
      [240, 240, 245],
      [200, 205, 215],
      [255, 255, 255],
      [170, 175, 190],
      [225, 228, 235],
      [190, 195, 205],
      [245, 245, 250],
    ],
    ahead: [255, 255, 255],
    behind: [160, 165, 180],
  },
};

const WHITE: RGB = [255, 255, 255];
const BLACK: RGB = [0, 0, 0];

function mixRgb(from: RGB, to: RGB, amount: number): RGB {
  return [
    from[0] + (to[0] - from[0]) * amount,
    from[1] + (to[1] - from[1]) * amount,
    from[2] + (to[2] - from[2]) * amount,
  ];
}

export function singlePalette(color: RGB): Palette {
  return {
    colors: [color, mixRgb(color, WHITE, 0.25), color, mixRgb(color, BLACK, 0.15)],
    ahead: mixRgb(color, WHITE, 0.45),
    behind: mixRgb(color, BLACK, 0.3),
  };
}

export function hexToRgb(hex: string): RGB {
  const value = Number.parseInt(hex.replace("#", ""), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

export function defaultStyle(type: WaveType): WaveStyle {
  const base: WaveStyle = {
    type,
    anticipation: 0.5,
    travel: 2.28,
    launchGap: 0,
    linger: -0.35,
    rimFade: 3.03,
    returnSpeed: 1.45,
    pull: 24,
    inhale: 56,
    gatherGlow: 0.33,
    gatherDots: 1,
    amplitude: 34,
    lensWidth: 150,
    aberration: 0.78,
    swell: 22,
    blur: 18,
    blurAhead: 90,
    blurBehind: 240,
    lead: 130,
    tail: 300,
    strength: 0.92,
    rimWidth: 14,
    rimUnevenness: 1,
    rimStrength: 0.82,
    rimSoftness: 343,
    cornerRadius: 62,
    rimPulse: 0.6,
    hairlineWidth: 1.5,
    hairlineOpacity: 0.9,
    hairlineWhite: 0.95,
    hairlineLinger: 0.47,
    hairlineFade: 3,
    orientation: 0.5,
    particleCount: 64,
    particleSize: 1.8,
    particleReach: 150,
    particleFlight: 30,
    particleGap: 24,
    particleLife: 2.19,
    particleSpread: 1,
    palette: PALETTES.colorful,
  };
  if (type !== "center") return base;
  return {
    ...base,
    anticipation: 0.25,
    travel: 3.43,
    rimFade: 2.51,
    hairlineLinger: 0.96,
    strength: 0.6,
    rimStrength: 0.6,
    aberration: 0,
    gatherGlow: 0,
    gatherDots: 0,
    particleCount: 89,
    particleLife: 3.93,
    particleSpread: 0.64,
    palette: PALETTES.green,
    cornerRadius: 48,
    pull: 14.4,
    inhale: 33.6,
    amplitude: 20.4,
    lensWidth: 90,
    swell: 13.2,
    blur: 10.8,
    blurAhead: 54,
    blurBehind: 144,
    lead: 78,
    tail: 180,
    rimSoftness: 205.8,
    particleReach: 90,
    particleFlight: 18,
    particleGap: 11,
  };
}

export function duration(style: WaveStyle): number {
  return (
    style.anticipation +
    Math.max(
      style.travel * 0.6,
      style.linger + style.rimFade,
      style.linger + style.hairlineLinger + style.hairlineFade,
      style.particleLife,
    )
  );
}

export function bezierEase(x1: number, y1: number, x2: number, y2: number): (x: number) => number {
  const bezier = (t: number, first: number, second: number) => {
    const rest = 1 - t;
    return 3 * rest * rest * t * first + 3 * rest * t * t * second + t * t * t;
  };
  return (x) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let low = 0;
    let high = 1;
    for (let step = 0; step < 24; step++) {
      const middle = (low + high) / 2;
      if (bezier(middle, x1, x2) < x) low = middle;
      else high = middle;
    }
    return bezier((low + high) / 2, y1, y2);
  };
}

const defaultEase = bezierEase(0.22, 1, 0.36, 1);
let cachedEasePoints = [0.22, 1, 0.36, 1];
let cachedEase = defaultEase;

const clampUnit = (value: number) => Math.min(Math.max(value, 0), 1);

export function styleEase(style: WaveStyle): (x: number) => number {
  const x1 = style.easeX1 ?? 0.22;
  const y1 = style.easeY1 ?? 1;
  const x2 = style.easeX2 ?? 0.36;
  const y2 = style.easeY2 ?? 1;
  if (x1 === 0.22 && y1 === 1 && x2 === 0.36 && y2 === 1) return defaultEase;
  const [cachedX1, cachedY1, cachedX2, cachedY2] = cachedEasePoints;
  if (x1 !== cachedX1 || y1 !== cachedY1 || x2 !== cachedX2 || y2 !== cachedY2) {
    cachedEasePoints = [x1, y1, x2, y2];
    cachedEase = bezierEase(clampUnit(x1), y1, clampUnit(x2), y2);
  }
  return cachedEase;
}

export const easeInOut = bezierEase(0.42, 0, 0.58, 1);

export const smooth = (edge0: number, edge1: number, x: number): number => {
  const t = Math.min(Math.max((x - edge0) / (edge1 - edge0), 0), 1);
  return t * t * (3 - 2 * t);
};
