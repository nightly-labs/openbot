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

import type { Front, Rect } from "./wave-front";
import { smooth, type WaveStyle } from "./wave-style";

export interface Particle {
  index: number;
  column: number;
  heading: number;
  pace: number;
  drift: number;
  sway: number;
  swayRate: number;
  twinkleRate: number;
  phase: number;
  life: number;
  size: number;
  brightness: number;
  hop: number;
  hopOffset: number;
}

export interface Spot {
  x: number;
  y: number;
  a: number;
}

const WIDEN = 0.22;
const COLUMN_BEND = 0.3;

const particleHash = (index: number, hop: number, salt: number) => {
  const value = Math.sin(index * 12.9898 + hop * 78.233 + salt * 37.719) * 43758.5453;
  return value - Math.floor(value);
};

export function makeParticles(style: WaveStyle): Particle[] {
  const particles: Particle[] = [];
  for (let position = 0; position < Math.round(style.particleCount); position++) {
    const index = position + 1;
    const sequence = (ratio: number) => (index * ratio) % 1;
    const sizeSeed = sequence(0.5497004779);
    particles.push({
      index,
      column: (sequence(0.7548776662) * 2 - 1) * 0.92,
      heading: sequence(0.7548776662) * 2 * Math.PI,
      pace: 0.35 + 0.72 * Math.sqrt(sequence(0.8191725134)),
      drift: 15 + 50 * sequence(0.6710436067),
      sway: 3 + 11 * sequence(0.4142135624),
      swayRate: 2.5 + 3.5 * sequence(0.7320508076),
      twinkleRate: 8 + 12 * sequence(0.2360679775),
      phase: sequence(0.6180339887) * 2 * Math.PI,
      life: style.particleLife * (0.4 + 0.6 * sequence(0.6457513111)),
      size: style.particleSize * (0.55 + 0.45 * sizeSeed * sizeSeed),
      brightness: 0.3 + 0.7 * sequence(0.6055512755),
      hop: 0.16 + 0.14 * sequence(0.1231056256),
      hopOffset: sequence(0.472135955),
    });
  }
  return particles;
}

function gatheringSpot(
  particle: Particle,
  front: Front,
  source: Rect,
  style: WaveStyle,
  brightness: number,
  out: Spot,
): Spot {
  const centerX = source.x + source.w / 2;
  const centerY = source.y + source.h / 2;
  const hopTime = front.time / particle.hop + particle.hopOffset;
  const hop = Math.floor(hopTime);
  const hopProgress = hopTime - hop;
  const blink = smooth(0, 0.25, hopProgress) * (1 - smooth(0.55, 1, hopProgress));
  const leave = 1 - smooth(style.anticipation * 0.75, style.anticipation, front.time);
  const alpha = front.sparkle * blink * leave * brightness * style.gatherDots;
  if (front.ring) {
    const angle = particleHash(particle.index, hop, 1) * 2 * Math.PI;
    const nearest = Math.min(source.w, source.h) / 2 + style.particleGap + style.particleFlight;
    const distance =
      nearest +
      Math.max(style.particleReach - nearest, 0) * particleHash(particle.index, hop, 2) -
      style.particleFlight * hopProgress * hopProgress;
    out.x = centerX + Math.cos(angle) * distance;
    out.y = centerY + Math.sin(angle) * distance;
    out.a = alpha;
    return out;
  }
  const halfSpan = (front.sideways ? source.h : source.w) / 2;
  const halfDepth = (front.sideways ? source.w : source.h) / 2;
  const along = (particleHash(particle.index, hop, 1) * 2 - 1) * (halfSpan + 24);
  const nearest = style.particleGap + style.particleFlight;
  const reach = nearest + Math.max(style.particleReach - nearest, 0) * particleHash(particle.index, hop, 2);
  const sourceRadius = Math.min(source.w, source.h) / 2;
  const away = halfDepth + reach;
  const target = Math.min(Math.max(along, -halfSpan + sourceRadius), halfSpan - sourceRadius);
  const startX = front.sideways ? centerX + away : centerX + along;
  const startY = front.sideways ? centerY + along : centerY - away;
  const towardX = (front.sideways ? centerX + halfDepth : centerX + target) - startX;
  const towardY = (front.sideways ? centerY + target : centerY - halfDepth) - startY;
  const length = Math.max(Math.hypot(towardX, towardY), 1);
  const travelled = style.particleFlight * hopProgress * hopProgress;
  out.x = startX + (towardX / length) * travelled;
  out.y = startY + (towardY / length) * travelled;
  out.a = alpha;
  return out;
}

export function particleAt(
  particle: Particle,
  front: Front,
  source: Rect,
  style: WaveStyle,
  out: Spot = { x: 0, y: 0, a: 0 },
): Spot {
  const twinkle = 0.5 + 0.5 * Math.sin(front.time * particle.twinkleRate + particle.phase);
  const brightness = particle.brightness * (0.7 + 0.3 * twinkle);
  const spread = Math.min(Math.max(style.particleSpread, 0), 1);
  if (!front.launched) return gatheringSpot(particle, front, source, style, brightness, out);
  const alpha = (1 - smooth(particle.life * 0.55, particle.life, front.flying)) * brightness;
  const sway =
    particle.sway * Math.sin(particle.swayRate * front.flying + particle.phase) * Math.min(front.flying / 0.25, 1);
  if (front.ring) {
    const sourceRadius = Math.min(source.w, source.h) / 2;
    const distance =
      sourceRadius + ((front.radius - sourceRadius) * particle.pace + particle.drift * front.flying) * spread;
    const headingCos = Math.cos(particle.heading);
    const headingSin = Math.sin(particle.heading);
    out.x = front.ox + headingCos * distance - headingSin * sway;
    out.y = front.oy + headingSin * distance + headingCos * sway;
    out.a = alpha;
    return out;
  }
  const sourceRadius = Math.min(source.w, source.h) / 2;
  const widen = 1 + WIDEN * front.moved * particle.pace * spread;
  const across = ((particle.column * (front.sideways ? source.h : source.w)) / 2) * widen + sway;
  const ahead =
    (sourceRadius + (front.radius - sourceRadius) * particle.pace * spread) *
      (1 - COLUMN_BEND * particle.column * particle.column) +
    particle.drift * front.flying * spread;
  const tiltCos = Math.cos(front.tilt);
  const tiltSin = Math.sin(front.tilt);
  out.x = front.ox + tiltCos * across + tiltSin * ahead;
  out.y = front.oy + tiltSin * across - tiltCos * ahead;
  out.a = alpha;
  return out;
}
