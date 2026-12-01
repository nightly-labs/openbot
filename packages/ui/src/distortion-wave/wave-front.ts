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

import { duration, easeInOut, smooth, styleEase, type WaveStyle } from "./wave-style";

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Point {
  x: number;
  y: number;
}

export interface Front {
  ox: number;
  oy: number;
  tilt: number;
  spine: number;
  radius: number;
  moved: number;
  squash: number;
  time: number;
  energy: number;
  swell: number;
  width: number;
  height: number;
  gravity: number;
  glow: number;
  clearRadius: number;
  hairClearRadius: number;
  rim: number;
  sparkle: number;
  flying: number;
  launched: boolean;
  hasCleared: boolean;
  ring: boolean;
  sideways: boolean;
  hold: number;
}

export function newFront(): Front {
  return {
    ox: 0,
    oy: 0,
    tilt: 0,
    spine: 0,
    radius: 0,
    moved: 0,
    squash: 1,
    time: 0,
    energy: 0,
    swell: 0,
    width: 0,
    height: 0,
    gravity: 0,
    glow: 0,
    clearRadius: 0,
    hairClearRadius: 0,
    rim: 0,
    sparkle: 0,
    flying: 0,
    launched: false,
    hasCleared: false,
    ring: false,
    sideways: false,
    hold: 0,
  };
}

const COVER_ZONE = 60;
const LINEAR_STRETCH = 1.4;
const GRAVITY_RELEASE = 0.22;
const GLOW_PER_GATHER = 0.5;
const CLEAR_MARGIN = 100;
const LEAN_ANGLE = 0.45;
const FADE_START = 0.2;
const FADE_END = 0.55;

function leanToward(focus: Point | null | undefined, source: Rect, style: WaveStyle): number {
  if (style.type === "center" || !focus) return 0;
  const sideways = style.type === "horizontal";
  const span = sideways ? source.h : source.w;
  const offset = sideways ? focus.y - (source.y + source.h / 2) : focus.x - (source.x + source.w / 2);
  return Math.min(Math.max(offset / Math.max(span / 2, 1), -1), 1);
}

export function waveFront(
  progress: number,
  source: Rect,
  width: number,
  height: number,
  style: WaveStyle,
  focus?: Point | null,
  out?: Front,
): Front {
  const total = duration(style);
  const time = Math.min(Math.max(progress, 0), 1) * total;
  const flight = time - style.anticipation;
  const gather = smooth(0, Math.max(style.anticipation, 1e-3), time);
  const travelled = Math.min(Math.max(flight / style.travel, 0), 1);
  const moved = styleEase(style)(travelled);
  const ring = style.type === "center";
  const sideways = style.type === "horizontal";
  const stretch = ring ? 1 : LINEAR_STRETCH;
  const centerX = source.x + source.w / 2;
  const centerY = source.y + source.h / 2;
  const sourceRadius = Math.min(source.w, source.h) / 2;
  const span = sideways ? source.h : source.w;
  const spine = ring ? 0 : Math.max(0, span / 2 - sourceRadius);
  const baseTilt = sideways ? Math.PI / 2 : 0;
  const baseCos = Math.cos(baseTilt);
  const baseSin = Math.sin(baseTilt);
  const lean = leanToward(focus, source, style);
  const shift = ((lean * span) / 2) * style.orientation;
  const leanAngle = lean * style.orientation * LEAN_ANGLE;
  const tilt = baseTilt + leanAngle;
  const spineShrink = smooth(0, 0.45, moved);
  const tiltCos = Math.cos(tilt);
  const tiltSin = Math.sin(tilt);
  let farthest = 0;
  for (let corner = 0; corner < 4; corner++) {
    const dx = (corner & 1 ? width : 0) - centerX - shift * baseCos;
    const dy = (corner & 2 ? height : 0) - centerY - shift * baseSin;
    farthest = Math.max(farthest, Math.hypot((tiltCos * dx + tiltSin * dy) * stretch, -tiltSin * dx + tiltCos * dy));
  }
  const coverRadius = farthest + (style.swell + COVER_ZONE) * stretch;
  const fade = 1 - smooth(FADE_START, FADE_END, travelled);
  const startRadius = sourceRadius + Math.max(style.launchGap, 0);
  const radius =
    flight < 0
      ? startRadius + style.inhale * (1 - gather)
      : startRadius + (coverRadius + CLEAR_MARGIN - startRadius) * moved;
  const gatherGlow = Math.min(GLOW_PER_GATHER * Math.max(style.gatherGlow, 0), 1);
  const clearStart = sourceRadius - style.rimSoftness;
  const clearEnd = farthest + (style.rimSoftness + style.swell) * stretch;
  const front = out ?? newFront();
  const settle = smooth(0, 0.1, moved);
  front.ox = centerX + shift * settle * baseCos;
  front.oy = centerY + shift * settle * baseSin;
  front.tilt = baseTilt + leanAngle * settle;
  front.spine = spine * (1 - spineShrink);
  front.radius = radius;
  front.moved = moved;
  front.squash = 1 + (stretch - 1) * smooth(0, 0.5, moved);
  front.time = time;
  front.energy = smooth(0, 0.05, travelled) * fade;
  front.swell = style.swell * smooth(0, 0.3, moved);
  front.width = width;
  front.height = height;
  front.gravity = style.pull * gather * (1 - smooth(0, GRAVITY_RELEASE, flight));
  front.glow = flight < 0 ? gatherGlow * gather : (gatherGlow + (1 - gatherGlow) * smooth(0, 0.07, travelled)) * fade;
  front.clearRadius =
    clearStart + (clearEnd - clearStart) * easeInOut((flight - style.linger) / Math.max(style.rimFade, 0.01));
  front.hairClearRadius =
    clearStart +
    (clearEnd - clearStart) *
      easeInOut((flight - style.linger - style.hairlineLinger) / Math.max(style.hairlineFade, 0.01));
  front.rim = style.rimStrength * smooth(0, 0.1, travelled) * (1 - smooth(0.9, 1, time / total));
  front.sparkle = smooth(0, Math.max(style.anticipation, 1e-3) * 0.35, time);
  front.flying = Math.max(flight, 0);
  front.launched = flight > 0;
  front.hasCleared = radius > coverRadius;
  front.ring = ring;
  front.sideways = sideways;
  front.hold = ring ? sourceRadius : 0;
  return front;
}

export const LUMPS = 7;

const lumpBuffer = new Float32Array(LUMPS * 3);

const lumpHash = (index: number, scale: number, offset: number) => {
  const value = Math.sin(index * scale + offset) * 43758.5453;
  return value - Math.floor(value);
};

export function rimLumps(
  time: number,
  width: number,
  height: number,
  cornerRadius: number,
  pulse: number,
): Float32Array {
  const halfWidth = Math.max(width / 2 - cornerRadius, 0);
  const halfHeight = Math.max(height / 2 - cornerRadius, 0);
  const perimeter = 4 * (halfWidth + halfHeight + 0.5 * Math.PI * cornerRadius);
  for (let lump = 0; lump < LUMPS; lump++) {
    const first = lumpHash(lump, 12.9898, 1.3);
    const second = lumpHash(lump, 78.233, 4.1);
    const third = lumpHash(lump, 39.425, 2.7);
    const position = (perimeter * (lump + 0.35 * first)) / LUMPS + time * (-22 + 44 * second) * (1 + 2 * pulse);
    const size = (perimeter / LUMPS) * (0.2 + 0.25 * third);
    const beat = (0.25 + 0.3 * pulse) * Math.sin(time * (1.1 + 1.2 * first) * (1 + pulse) + lump * 2.4);
    lumpBuffer[lump * 3] = position;
    lumpBuffer[lump * 3 + 1] = size;
    lumpBuffer[lump * 3 + 2] = (0.2 + 2.6 * second) * (1 + beat);
  }
  return lumpBuffer;
}
