export interface CursorPoint {
  x: number;
  y: number;
}

interface CursorSample extends CursorPoint {
  t: number;
}

export type CursorMove = readonly CursorSample[];

const SAMPLE_MS = 1000 / 120;
const TARGET_POINTS = 24;
const BOW = 0.05;
const MAX_BOW_POINTS = 48;
const MAX_CARRY = 1.875;

const distance = (a: CursorPoint, b: CursorPoint) => Math.hypot(b.x - a.x, b.y - a.y);

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export const agentCursorMoveMs = (d: number) =>
  Math.min(950, Math.max(160, 60 + 130 * Math.log2(d / TARGET_POINTS + 1)));

function carriedVelocity(velocity: CursorPoint | undefined, d: number, durationMs: number): CursorPoint {
  if (!velocity) return { x: 0, y: 0 };
  const reach = Math.hypot(velocity.x, velocity.y) * durationMs;
  const limit = MAX_CARRY * Math.max(d, TARGET_POINTS);
  const scale = reach > limit ? limit / reach : 1;
  return { x: velocity.x * durationMs * scale, y: velocity.y * durationMs * scale };
}

function quintic(p0: number, p1: number, carry: number) {
  const rest = p1 - p0 - carry;
  const a3 = 10 * rest + 4 * carry;
  const a4 = -15 * rest - 7 * carry;
  const a5 = 6 * rest + 3 * carry;
  return (t: number) => p0 + t * (carry + t * t * (a3 + t * (a4 + t * a5)));
}

export function planAgentCursorMove(from: CursorPoint, to: CursorPoint, velocity?: CursorPoint): CursorMove {
  const d = distance(from, to);
  const moving = velocity ? Math.hypot(velocity.x, velocity.y) > 0.01 : false;
  if (d < 0.5 && !moving) return [];
  const durationMs = agentCursorMoveMs(d);
  const carry = carriedVelocity(velocity, d, durationMs);
  const x = quintic(from.x, to.x, carry.x);
  const y = quintic(from.y, to.y, carry.y);
  const side = to.x >= from.x ? -1 : 1;
  const bow = Math.min(BOW * d, MAX_BOW_POINTS) * side;
  const normal = d > 0 ? { x: -(to.y - from.y) / d, y: (to.x - from.x) / d } : { x: 0, y: 0 };
  const steps = Math.max(2, Math.ceil(durationMs / SAMPLE_MS));
  const samples: CursorSample[] = [];
  for (let step = 0; step <= steps; step += 1) {
    const t = step / steps;
    const lift = bow * 16 * t * t * (1 - t) * (1 - t);
    samples.push({ t: t * durationMs, x: x(t) + normal.x * lift, y: y(t) + normal.y * lift });
  }
  samples[0] = { t: 0, ...from };
  samples[steps] = { t: durationMs, ...to };
  return samples;
}

export function agentCursorPointAt(move: CursorMove, elapsedMs: number): CursorPoint | null {
  const first = move[0];
  const last = move[move.length - 1];
  if (!first || !last) return null;
  if (elapsedMs <= first.t) return { x: first.x, y: first.y };
  if (elapsedMs >= last.t) return { x: last.x, y: last.y };
  let index = 1;
  while ((move[index]?.t ?? Number.POSITIVE_INFINITY) <= elapsedMs) index += 1;
  const a = move[index - 1] ?? first;
  const b = move[index] ?? last;
  const f = (elapsedMs - a.t) / (b.t - a.t || 1);
  return { x: lerp(a.x, b.x, f), y: lerp(a.y, b.y, f) };
}

export function agentCursorVelocityAt(move: CursorMove, elapsedMs: number): CursorPoint {
  const last = move[move.length - 1];
  if (!last || elapsedMs >= last.t) return { x: 0, y: 0 };
  const a = agentCursorPointAt(move, elapsedMs - SAMPLE_MS / 2);
  const b = agentCursorPointAt(move, elapsedMs + SAMPLE_MS / 2);
  if (!a || !b) return { x: 0, y: 0 };
  return { x: (b.x - a.x) / SAMPLE_MS, y: (b.y - a.y) / SAMPLE_MS };
}
