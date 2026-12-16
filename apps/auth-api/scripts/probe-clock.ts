const LONG_TIMER_MS = 30_000;

export const PROBE_CLOCK_SOURCE = `
const probeRealSetTimeout = globalThis.setTimeout;
const probeRealClearTimeout = globalThis.clearTimeout;
const ProbeRealDate = Date;
const probeHeldTimers = new Set();
const probeHeldHandles = new WeakSet();
let probeClockOffset = 0;
let probeHoldLongTimers = false;
const probeNow = () => ProbeRealDate.now() + probeClockOffset;
globalThis.Date = new Proxy(ProbeRealDate, {
  construct: (target, args, newTarget) => Reflect.construct(target, args.length > 0 ? args : [probeNow()], newTarget),
  get: (target, property, receiver) => (property === "now" ? probeNow : Reflect.get(target, property, receiver)),
});
globalThis.setTimeout = (callback, ms, ...args) => {
  if (!probeHoldLongTimers || !(ms >= ${LONG_TIMER_MS})) return probeRealSetTimeout(callback, ms, ...args);
  const held = { at: probeNow() + ms, realAt: ProbeRealDate.now() + ms, due: false, poll: null };
  const check = () => {
    if (!held.due && ProbeRealDate.now() < held.realAt) {
      held.poll = probeRealSetTimeout(check, 25);
      return;
    }
    probeHeldTimers.delete(held);
    callback(...args);
  };
  held.poll = probeRealSetTimeout(check, 25);
  probeHeldTimers.add(held);
  probeHeldHandles.add(held);
  return held;
};
globalThis.clearTimeout = (handle) => {
  if (!probeHeldHandles.has(handle)) return probeRealClearTimeout(handle);
  probeHeldTimers.delete(handle);
  probeRealClearTimeout(handle.poll);
};

async function probeClock(request, path) {
  if (new URL(request.url).pathname !== path) return null;
  const body = await request.json();
  if (body.op === "hold") probeHoldLongTimers = body.on;
  const waiting = () => [...probeHeldTimers].filter((held) => !held.due);
  let fired = 0;
  if (body.op === "fire" && waiting().length > 0) {
    const next = Math.min(...waiting().map((held) => held.at));
    probeClockOffset += Math.max(0, next - probeNow());
    for (const held of waiting()) {
      if (held.at > probeNow()) continue;
      held.due = true;
      fired += 1;
    }
  }
  return Response.json({ held: waiting().length, fired, offsetMs: probeClockOffset });
}
`;

interface ClockState {
  readonly held: number;
  readonly fired: number;
  readonly offsetMs: number;
}

async function clock(url: string, body: { op: "hold"; on: boolean } | { op: "fire" } | { op: "state" }) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`The probe clock answered ${response.status}: ${await response.text()}`);
  const state: ClockState = await response.json();
  return state;
}

export async function holdLongTimers(url: string, on: boolean): Promise<void> {
  await clock(url, { op: "hold", on });
}

export async function passHeldTimers(url: string, done: Promise<unknown>): Promise<number> {
  let finished = false;
  const settled = done.then(
    () => {
      finished = true;
    },
    () => {
      finished = true;
    },
  );
  let fired = 0;
  while (!finished) {
    const { held } = await clock(url, { op: "state" });
    if (held > 0) fired += (await clock(url, { op: "fire" })).fired;
    await Promise.race([settled, new Promise((resolveWait) => setTimeout(resolveWait, 50))]);
  }
  return fired;
}
