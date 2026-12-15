const LONG_TIMER_MS = 30_000;

export const PROBE_CLOCK_SOURCE = `
const probeRealSetTimeout = globalThis.setTimeout;
const probeRealClearTimeout = globalThis.clearTimeout;
const probeRealNow = Date.now.bind(Date);
const probeHeldTimers = new Set();
let probeClockOffset = 0;
let probeHoldLongTimers = false;
Date.now = () => probeRealNow() + probeClockOffset;
globalThis.setTimeout = (callback, ms, ...args) => {
  if (!probeHoldLongTimers || !(ms >= ${LONG_TIMER_MS})) return probeRealSetTimeout(callback, ms, ...args);
  const held = { at: Date.now() + ms, due: false, poll: null };
  const check = () => {
    if (!held.due) {
      held.poll = probeRealSetTimeout(check, 25);
      return;
    }
    probeHeldTimers.delete(held);
    callback(...args);
  };
  held.poll = probeRealSetTimeout(check, 25);
  probeHeldTimers.add(held);
  return held;
};
globalThis.clearTimeout = (handle) => {
  if (!probeHeldTimers.delete(handle)) return probeRealClearTimeout(handle);
  probeRealClearTimeout(handle.poll);
};

async function probeClock(request, path) {
  if (new URL(request.url).pathname !== path) return null;
  const body = await request.json();
  if (body.op === "hold") probeHoldLongTimers = body.on;
  const waiting = () => [...probeHeldTimers].filter((held) => !held.due);
  if (body.op === "fire") {
    const due = waiting();
    probeClockOffset += Math.max(0, ...due.map((held) => held.at - Date.now()));
    for (const held of due) held.due = true;
  }
  return Response.json({ held: waiting().length, offsetMs: probeClockOffset });
}
`;

interface ClockState {
  readonly held: number;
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
    if (held > 0) {
      await clock(url, { op: "fire" });
      fired += held;
    }
    await Promise.race([settled, new Promise((resolveWait) => setTimeout(resolveWait, 50))]);
  }
  return fired;
}
