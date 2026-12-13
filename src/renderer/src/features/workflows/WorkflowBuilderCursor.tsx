import { TypingDots } from "@openbot/ui/components/TypingDots";
import { prefersReducedMotion } from "@openbot/ui/utils";
import { type JSX, Portal } from "@solidjs/web";
import { createEffect, createSignal, onSettled, Show, untrack } from "solid-js";
import {
  agentCursorPointAt,
  type CursorMove,
  type CursorPoint,
  planAgentCursorMove,
} from "../computer-use/agent-cursor-motion";
import type { BuilderChangeItem } from "./workflow-builder-changes";
import { type BuilderCursorRun, builderItemName, type WorkflowBuilderSessionApi } from "./workflow-builder-session";

const CURSOR_PACE = 1.35;
const CURSOR_EDGE = 14;
const LABEL_OFFSET = 18;
const CURSOR_SPOT_FRAMES = 90;
const CREW_SIZE = 3;
const LANE_CLICKS = 2;
const LAND_FORK_GAP = 140;
const EDIT_REACH = 260;
const FORK_SCALE = 0.35;
const MERGE_PAUSE = 600;
const CLICK_SCALE = "0.8";
const HEADING_REST = -45;
const HEADING_MIN_STEP = 1.2;
const HEADING_EASE = 0.22;
const WANDER_TRIES = 14;
const WANDER_MIN_HOP = 28;
const WANDER_MAX_HOP = 380;
const WANDER_TURN_LIMIT = -0.35;
const WANDER_MEMORY = 4;
const WANDER_MEMORY_RADIUS = 44;
const WANDER_STAY_SHARE = 0.45;
const WANDER_AHEAD_SHARE = 0.4;
const WANDER_HOP_COST = 600;
const WANDER_FREE_TURN_HOP = 70;
const WANDER_LONG_REST_SHARE = 0.2;
const WANDER_TOP = 64;
const WANDER_BOTTOM = 84;
const DRIFT_RADIUS = 2.2;
const DRIFT_EASE = 0.035;
const PEBBLE_ARROW =
  "M10.91 5.75Q12 3.5 13.09 5.75L17.97 15.85Q19.5 19 16.18 17.89L13.9 17.13Q12 16.5 10.1 17.13L7.82 17.89Q4.5 19 6.03 15.85Z";

type Spot = () => CursorPoint | undefined;

interface Glide {
  move: CursorMove;
  started: number;
  duration: number;
  to: Spot;
  planned: CursorPoint;
  done: () => void;
}

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

const randomBetween = (low: number, high: number) => low + Math.random() * (high - low);

const nextFrame = () => new Promise<number>((resolve) => requestAnimationFrame(resolve));

interface FrameRects {
  at: CSSNumberish | null;
  rects: Map<Element, DOMRect>;
}

const frameRects: FrameRects = { at: null, rects: new Map() };

function frameRect(element: Element) {
  const at = document.timeline.currentTime;
  if (at === null) return element.getBoundingClientRect();
  if (frameRects.at !== at) {
    frameRects.at = at;
    frameRects.rects.clear();
  }
  const cached = frameRects.rects.get(element);
  if (cached) return cached;
  const measured = element.getBoundingClientRect();
  frameRects.rects.set(element, measured);
  return measured;
}

function relativeBox(stage: HTMLElement, element: Element): Box {
  const view = frameRect(stage);
  const box = frameRect(element);
  return { x: box.left - view.left, y: box.top - view.top, width: box.width, height: box.height };
}

function findNode(stage: HTMLElement, id: string) {
  return stage.querySelector<HTMLElement>(`.wfn-node[data-node-id="${CSS.escape(id)}"]`);
}

function nodeBox(stage: HTMLElement, id: string) {
  const element = findNode(stage, id);
  return element ? relativeBox(stage, element) : undefined;
}

function clampToStage(stage: HTMLElement, point: CursorPoint): CursorPoint {
  return {
    x: Math.min(Math.max(point.x, CURSOR_EDGE), stage.clientWidth - CURSOR_EDGE),
    y: Math.min(Math.max(point.y, CURSOR_EDGE), stage.clientHeight - CURSOR_EDGE),
  };
}

function nodeSpot(stage: HTMLElement, id: string, fx: number, fy: number): Spot {
  let element: HTMLElement | null = null;
  return () => {
    if (!element?.isConnected) element = findNode(stage, id);
    if (!element) return undefined;
    const box = relativeBox(stage, element);
    return clampToStage(stage, { x: box.x + box.width * fx, y: box.y + box.height * fy });
  };
}

interface WanderArea {
  right: number;
  top: number;
  bottom: number;
}

interface WanderPick {
  spot: Spot;
  node: string | undefined;
}

const distance = (a: CursorPoint, b: CursorPoint) => Math.hypot(b.x - a.x, b.y - a.y);

const pickOne = <T,>(items: readonly T[]) => items[Math.floor(Math.random() * items.length)];

function wanderArea(stage: HTMLElement): WanderArea {
  return {
    right: labelRoom(stage) - CURSOR_EDGE * 2,
    top: WANDER_TOP,
    bottom: stage.clientHeight - WANDER_BOTTOM,
  };
}

function inArea(area: WanderArea, point: CursorPoint) {
  return point.x >= CURSOR_EDGE && point.x <= area.right && point.y >= area.top && point.y <= area.bottom;
}

function visibleNodes(stage: HTMLElement, area: WanderArea) {
  return [...stage.querySelectorAll<HTMLElement>(".wfn-node[data-node-id]")]
    .map((element) => ({ id: element.dataset.nodeId ?? "", box: relativeBox(stage, element) }))
    .filter(
      ({ id, box }) =>
        id !== "" &&
        box.x + box.width > CURSOR_EDGE &&
        box.x < area.right &&
        box.y + box.height > area.top &&
        box.y < area.bottom,
    )
    .sort((a, b) => a.box.x - b.box.x || a.box.y - b.box.y)
    .map(({ id }) => id);
}

function freeSpot(stage: HTMLElement, area: WanderArea): Spot {
  const point = clampToStage(stage, {
    x: randomBetween(area.right * 0.2, area.right * 0.85),
    y: randomBetween(area.top + (area.bottom - area.top) * 0.2, area.bottom - (area.bottom - area.top) * 0.2),
  });
  return () => point;
}

function routeAhead(order: readonly string[], current: string | undefined, sweep: number) {
  const index = current === undefined ? -1 : order.indexOf(current);
  if (index < 0) return { ahead: pickOne(order), sweep };
  const forward = order[index + sweep];
  if (forward !== undefined) return { ahead: forward, sweep };
  return { ahead: order[index - sweep], sweep: -sweep };
}

function wanderNode(
  order: readonly string[],
  visible: readonly string[],
  current: string | undefined,
  ahead: string | undefined,
) {
  const roll = Math.random();
  if (current !== undefined && order.includes(current) && roll < WANDER_STAY_SHARE) return current;
  if (ahead !== undefined && roll < WANDER_STAY_SHARE + WANDER_AHEAD_SHARE) return ahead;
  return pickOne(visible) ?? pickOne(order);
}

function createWander(stage: HTMLElement, focus: readonly string[], strict: () => boolean) {
  const recent: CursorPoint[] = [];
  let travel: CursorPoint | undefined;
  let current: string | undefined;
  let sweep = 1;
  const next = (from: CursorPoint): WanderPick | undefined => {
    const area = wanderArea(stage);
    const visible = visibleNodes(stage, area);
    const focused = visible.filter((id) => focus.includes(id));
    const order = focused.length > 0 ? focused : visible;
    const roam = focused.length > 0 && strict() ? focused : visible;
    const route = routeAhead(order, current, sweep);
    let best: (WanderPick & { point: CursorPoint; way: CursorPoint; score: number }) | undefined;
    for (let attempt = 0; attempt < WANDER_TRIES; attempt += 1) {
      const node = wanderNode(order, roam, current, route.ahead);
      const spot =
        node === undefined
          ? freeSpot(stage, area)
          : nodeSpot(stage, node, randomBetween(0.12, 0.88), randomBetween(0.15, 0.85));
      const point = spot();
      if (!point) continue;
      const hop = distance(from, point);
      if (hop < WANDER_MIN_HOP) continue;
      const way = { x: (point.x - from.x) / hop, y: (point.y - from.y) / hop };
      let score = Math.random() - hop / WANDER_HOP_COST;
      if (hop > WANDER_MAX_HOP) score -= 1;
      if (!inArea(area, point)) score -= 3;
      const reverses = travel !== undefined && travel.x * way.x + travel.y * way.y < WANDER_TURN_LIMIT;
      if (reverses && hop > WANDER_FREE_TURN_HOP) score -= 2;
      if (recent.some((seen) => distance(seen, point) < WANDER_MEMORY_RADIUS)) score -= 1.5;
      if (!best || score > best.score) best = { spot, node, point, way, score };
    }
    if (!best) return undefined;
    recent.push(best.point);
    if (recent.length > WANDER_MEMORY) recent.shift();
    travel = best.way;
    if (best.node !== undefined && best.node === route.ahead) sweep = route.sweep;
    current = best.node;
    return { spot: best.spot, node: best.node };
  };
  const rest = () => (Math.random() < WANDER_LONG_REST_SHARE ? randomBetween(900, 1600) : randomBetween(220, 700));
  return { next, rest };
}

function dockSpot(stage: HTMLElement): CursorPoint {
  const dock = stage.querySelector<HTMLElement>(".wfb-panel");
  if (!dock) return { x: stage.clientWidth - CURSOR_EDGE, y: stage.clientHeight / 2 };
  const box = relativeBox(stage, dock);
  return clampToStage(stage, { x: box.x - 4, y: box.y + box.height * 0.5 });
}

function labelRoom(stage: HTMLElement) {
  const dock = stage.querySelector<HTMLElement>(".wfb-panel:not([data-minimized])");
  return dock ? relativeBox(stage, dock).x : stage.clientWidth;
}

interface FrameRoom {
  stage: HTMLElement | undefined;
  at: number;
  right: number;
}

const frameRoom: FrameRoom = { stage: undefined, at: -1, right: 0 };

function labelRoomAt(stage: HTMLElement, now: number) {
  if (frameRoom.stage !== stage || frameRoom.at !== now) {
    frameRoom.stage = stage;
    frameRoom.at = now;
    frameRoom.right = labelRoom(stage);
  }
  return frameRoom.right;
}

type FrameWrite = () => void;

interface FrameJob {
  read: (now: number) => FrameWrite | undefined;
}

const frameJobs = new Set<FrameJob>();
let frameLoop = 0;

function runFrame(now: number) {
  frameLoop = 0;
  const writes = [...frameJobs].map((job) => job.read(now));
  for (const write of writes) write?.();
  if (frameJobs.size > 0) frameLoop = requestAnimationFrame(runFrame);
}

function joinFrames(job: FrameJob) {
  frameJobs.add(job);
  if (!frameLoop) frameLoop = requestAnimationFrame(runFrame);
}

function leaveFrames(job: FrameJob) {
  frameJobs.delete(job);
  if (frameJobs.size === 0 && frameLoop) {
    cancelAnimationFrame(frameLoop);
    frameLoop = 0;
  }
}

function createHeading(root: HTMLElement) {
  let heading = HEADING_REST;
  let last: CursorPoint | undefined;
  const paint = () => root.style.setProperty("--wfb-heading", `${heading}deg`);
  paint();
  return {
    steer(point: CursorPoint) {
      const previous = last;
      last = point;
      if (!previous) return;
      const dx = point.x - previous.x;
      const dy = point.y - previous.y;
      if (Math.hypot(dx, dy) < HEADING_MIN_STEP) return;
      const aim = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
      const turn = ((((aim - heading) % 360) + 540) % 360) - 180;
      heading += turn * HEADING_EASE;
      paint();
    },
    reset() {
      last = undefined;
    },
  };
}

function stepName(stage: HTMLElement, id: string) {
  const node = findNode(stage, id);
  if (!node) return undefined;
  const typed = node.querySelector<HTMLInputElement>("input.wfn-step-name")?.value.trim();
  return typed || node.getAttribute("aria-label") || undefined;
}

interface CursorNote {
  text: string | undefined;
  busy: boolean;
}

function createCursorPilot(root: HTMLElement, stage: HTMLElement) {
  const reduced = prefersReducedMotion();
  const heading = reduced ? undefined : createHeading(root);
  let position: CursorPoint = dockSpot(stage);
  let glide: Glide | undefined;
  let resting: Spot | undefined;
  const pointer = () => root.querySelector<SVGSVGElement>(".wfb-pointer");
  const body = () => root.querySelector<HTMLElement>(".wfb-heading");
  let drift: CursorPoint = { x: 0, y: 0 };
  let driftTo: CursorPoint = { x: 0, y: 0 };

  const settleDrift = () => {
    if (distance(drift, driftTo) < 0.15) {
      const angle = randomBetween(0, Math.PI * 2);
      const reach = randomBetween(0.4, 1) * DRIFT_RADIUS;
      driftTo = { x: Math.cos(angle) * reach, y: Math.sin(angle) * reach };
    }
    drift = { x: drift.x + (driftTo.x - drift.x) * DRIFT_EASE, y: drift.y + (driftTo.y - drift.y) * DRIFT_EASE };
  };

  const clearDrift = () => {
    drift = { x: 0, y: 0 };
    driftTo = { x: 0, y: 0 };
  };

  let labelWidth = 0;
  const labelSizer = new ResizeObserver(([entry]) => {
    labelWidth = entry?.borderBoxSize[0]?.inlineSize ?? labelWidth;
  });
  const label = root.querySelector<HTMLElement>(".wfb-cursor-label");
  if (label) labelSizer.observe(label);
  const flippedAt = (point: CursorPoint, now: number) =>
    point.x + LABEL_OFFSET + labelWidth + CURSOR_EDGE > labelRoomAt(stage, now);

  const paint = (point: CursorPoint, flipped: boolean) => {
    position = point;
    root.style.translate = `${point.x}px ${point.y}px`;
    if (flipped !== root.hasAttribute("data-flipped")) root.toggleAttribute("data-flipped", flipped);
    heading?.steer(point);
  };

  const draw = (point: CursorPoint) => paint(point, flippedAt(point, performance.now()));

  const framePoint = (now: number): CursorPoint | undefined => {
    if (glide) {
      const elapsed = (now - glide.started) / CURSOR_PACE;
      const progress = Math.min(1, elapsed / glide.duration);
      const sample = agentCursorPointAt(glide.move, elapsed) ?? glide.planned;
      const target = glide.to() ?? glide.planned;
      const point = {
        x: sample.x + (target.x - glide.planned.x) * progress,
        y: sample.y + (target.y - glide.planned.y) * progress,
      };
      if (progress >= 1) {
        const finished = glide;
        glide = undefined;
        resting = finished.to;
        finished.done();
      }
      return point;
    }
    const anchor = resting?.();
    if (!anchor) return undefined;
    if (!reduced) settleDrift();
    return { x: anchor.x + drift.x, y: anchor.y + drift.y };
  };

  const shown = () => root.hasAttribute("data-shown");

  const frame: FrameJob = {
    read(now) {
      if (!shown()) {
        leaveFrames(frame);
        return undefined;
      }
      const point = framePoint(now);
      if (!point) return undefined;
      const flipped = flippedAt(point, now);
      return () => paint(point, flipped);
    },
  };

  const loop = () => joinFrames(frame);

  const stopGlide = () => {
    glide?.done();
    glide = undefined;
    resting = undefined;
  };

  const appear = (from: CursorPoint, forked: boolean) => {
    if (!shown()) {
      stopGlide();
      heading?.reset();
      draw(from);
      root.setAttribute("data-shown", "");
      if (forked && !reduced)
        body()?.animate([{ scale: `${FORK_SCALE}` }, { scale: "1" }], {
          duration: 420,
          easing: "cubic-bezier(0.34, 1.56, 0.64, 1)",
        });
    }
    loop();
  };

  const vanish = (merged: boolean) => {
    if (!shown()) return;
    stopGlide();
    if (merged && !reduced)
      body()
        ?.animate([{ scale: "1" }, { scale: `${FORK_SCALE}` }], { duration: 200, easing: "ease-in", fill: "forwards" })
        .finished.then((animation) => animation.cancel())
        .catch(() => undefined);
    root.removeAttribute("data-shown");
  };

  const glideTo = (spot: Spot) =>
    new Promise<void>((done) => {
      const planned = spot();
      glide?.done();
      glide = undefined;
      clearDrift();
      if (!planned) {
        done();
        return;
      }
      const move = reduced ? [] : planAgentCursorMove(position, planned);
      const duration = move.at(-1)?.t ?? 0;
      if (duration <= 0) {
        resting = spot;
        draw(planned);
        done();
        return;
      }
      resting = undefined;
      glide = { move, started: performance.now(), duration, to: spot, planned, done };
      loop();
    });

  const ripple = () => {
    const ring = document.createElement("span");
    ring.className = "wfb-cursor-ripple";
    ring.addEventListener("animationend", () => ring.remove(), { once: true });
    root.prepend(ring);
  };

  const click = () => {
    if (reduced) return;
    pointer()?.animate(
      ["1", CLICK_SCALE, "1"].map((scale) => ({ scale })),
      { duration: 280, easing: "cubic-bezier(0.2, 0, 0, 1)" },
    );
    ripple();
  };

  return {
    position: () => position,
    shown,
    appear,
    vanish,
    glideTo,
    ripple,
    click,
    dispose() {
      vanish(false);
      labelSizer.disconnect();
      leaveFrames(frame);
    },
  };
}

type CursorPilot = ReturnType<typeof createCursorPilot>;

interface CrewMember {
  pilot: CursorPilot;
  note: (note: CursorNote | undefined) => void;
}

function laneCenter(stage: HTMLElement, ids: readonly string[]): CursorPoint | undefined {
  const boxes = ids.flatMap((id) => nodeBox(stage, id) ?? []);
  if (boxes.length === 0) return undefined;
  const sum = boxes.reduce(
    (total, box) => ({ x: total.x + box.x + box.width / 2, y: total.y + box.y + box.height / 2 }),
    {
      x: 0,
      y: 0,
    },
  );
  return { x: sum.x / boxes.length, y: sum.y / boxes.length };
}

function splitLanes(stage: HTMLElement, ids: readonly string[], count: number): string[][] {
  const placed = ids.map((id) => ({ id, center: laneCenter(stage, [id]) }));
  const known = placed.flatMap((entry) => (entry.center ? [{ id: entry.id, center: entry.center }] : []));
  const unknown = placed.filter((entry) => !entry.center).map((entry) => entry.id);
  known.sort((a, b) => a.center.x - b.center.x || a.center.y - b.center.y);
  const lanes = Math.min(count, Math.max(1, known.length));
  const cuts = known
    .slice(1)
    .map((entry, index) => ({ at: index + 1, gap: distance(known[index]?.center ?? entry.center, entry.center) }))
    .sort((a, b) => b.gap - a.gap)
    .slice(0, lanes - 1)
    .map((cut) => cut.at)
    .sort((a, b) => a - b);
  const groups: string[][] = [];
  let start = 0;
  for (const cut of [...cuts, known.length]) {
    groups.push(known.slice(start, cut).map((entry) => entry.id));
    start = cut;
  }
  const last = groups.at(-1);
  if (last) last.push(...unknown);
  else groups.push(unknown);
  return groups.filter((group) => group.length > 0);
}

function matchLanes(stage: HTMLElement, lanes: readonly string[][], starts: readonly CursorPoint[]) {
  const matched: string[][] = starts.map(() => []);
  const pairs = starts.flatMap((start, member) =>
    lanes.map((lane, index) => {
      const center = laneCenter(stage, lane);
      return { member, index, far: center ? distance(start, center) : Number.POSITIVE_INFINITY };
    }),
  );
  pairs.sort((a, b) => a.far - b.far);
  const takenMembers = new Set<number>();
  const takenLanes = new Set<number>();
  for (const pair of pairs) {
    if (takenMembers.has(pair.member) || takenLanes.has(pair.index)) continue;
    takenMembers.add(pair.member);
    takenLanes.add(pair.index);
    matched[pair.member] = lanes[pair.index] ?? [];
  }
  return matched;
}

function nearestMember(members: readonly CrewMember[], point: CursorPoint) {
  let best: CrewMember | undefined;
  let far = Number.POSITIVE_INFINITY;
  for (const member of members) {
    const gap = distance(member.pilot.position(), point);
    if (gap < far) {
      best = member;
      far = gap;
    }
  }
  return best && { member: best, far };
}

function createCursorCrew(stage: HTMLElement, members: readonly CrewMember[]) {
  const reduced = prefersReducedMotion();
  const crew = reduced ? members.slice(0, 1) : members;
  let script = 0;
  let lastKey = "";
  let handled = 0;
  const queues = new Map<CrewMember, BuilderChangeItem[]>();
  const busy = new Set<CrewMember>();
  const wakers = new Map<CrewMember, () => void>();
  const clicked = new Set<string>();

  const alive = (token: number) => token === script;

  const pause = (token: number, ms: number) =>
    new Promise<boolean>((resolve) => window.setTimeout(() => resolve(alive(token)), ms));

  const rest = (token: number, member: CrewMember, ms: number) =>
    new Promise<boolean>((resolve) => {
      const wake = () => {
        window.clearTimeout(timer);
        if (wakers.get(member) === wake) wakers.delete(member);
        resolve(alive(token));
      };
      const timer = window.setTimeout(wake, ms);
      wakers.set(member, wake);
    });

  const wakeAll = () => {
    for (const wake of [...wakers.values()]) wake();
  };

  const spotReady = async (token: number, spot: Spot) => {
    for (let frames = 0; frames < CURSOR_SPOT_FRAMES; frames += 1) {
      if (!alive(token)) return false;
      if (spot()) return true;
      await nextFrame();
    }
    return false;
  };

  const nodesReady = async (token: number, ids: readonly string[]) => {
    for (let frames = 0; frames < CURSOR_SPOT_FRAMES; frames += 1) {
      if (!alive(token)) return false;
      if (ids.every((id) => nodeBox(stage, id))) return true;
      await nextFrame();
    }
    return alive(token);
  };

  const lead = () => crew[0];

  const shownCrew = () => crew.filter((member) => member.pilot.shown());

  const spread = () => shownCrew().length > 1;

  const startsOf = (count: number) => {
    const from = lead()?.pilot.position() ?? { x: 0, y: 0 };
    return crew.slice(0, count).map((member) => (member.pilot.shown() ? member.pilot.position() : from));
  };

  const split = (member: CrewMember) => {
    const main = lead();
    if (!main || member === main || member.pilot.shown()) return;
    main.pilot.ripple();
    member.pilot.appear(main.pilot.position(), true);
  };

  const fork = async (token: number, member: CrewMember, gap: number) => {
    if (!(await pause(token, gap))) return false;
    split(member);
    return true;
  };

  const merge = async (token: number, member: CrewMember) => {
    const main = lead();
    if (!main || member === main || !member.pilot.shown()) return;
    member.note(undefined);
    await member.pilot.glideTo(() => main.pilot.position());
    if (alive(token)) member.pilot.vanish(true);
  };

  const mergeRest = (token: number, keep: number) =>
    Promise.all(crew.slice(keep).map((member) => merge(token, member)));

  const takeEdit = async (token: number, member: CrewMember, lane: string[]) => {
    const item = queues.get(member)?.shift();
    if (!item) return false;
    if (clicked.has(item.id)) return true;
    const spot = nodeSpot(stage, item.id, 0.5, 0.42);
    if (!(await spotReady(token, spot))) return true;
    if (member !== lead() && !lane.includes(item.id)) lane.push(item.id);
    member.note({ text: builderItemName(item), busy: false });
    await member.pilot.glideTo(spot);
    if (!(await pause(token, 100))) return false;
    member.pilot.click();
    clicked.add(item.id);
    if (!(await pause(token, 420))) return false;
    if (member === lead()) member.note(undefined);
    return true;
  };

  const wander = async (token: number, member: CrewMember, lane: string[], helper: boolean) => {
    busy.add(member);
    const route = createWander(stage, lane, spread);
    if (helper) member.note({ text: lane[0] ? stepName(stage, lane[0]) : undefined, busy: true });
    try {
      while (alive(token)) {
        if (await takeEdit(token, member, lane)) continue;
        if (!alive(token)) return;
        if (reduced) {
          const pick = route.next(member.pilot.position());
          if (pick) await member.pilot.glideTo(pick.spot);
          return;
        }
        const pick = route.next(member.pilot.position());
        if (!pick) return;
        if (helper && pick.node) member.note({ text: stepName(stage, pick.node), busy: true });
        await member.pilot.glideTo(pick.spot);
        if (!(await rest(token, member, route.rest()))) return;
      }
    } finally {
      busy.delete(member);
    }
  };

  const drain = async (token: number, member: CrewMember) => {
    busy.add(member);
    try {
      let more = true;
      while (more) more = alive(token) && (await takeEdit(token, member, []));
    } finally {
      busy.delete(member);
    }
  };

  const enqueue = (token: number, member: CrewMember, item: BuilderChangeItem) => {
    queues.set(member, [...(queues.get(member) ?? []), item]);
    const wake = wakers.get(member);
    if (wake) wake();
    else if (!busy.has(member)) void drain(token, member);
  };

  const dispatch = async (token: number, items: readonly BuilderChangeItem[]) => {
    const fresh = items.filter((item) => !clicked.has(item.id));
    if (
      fresh.length === 0 ||
      !(await nodesReady(
        token,
        fresh.map((item) => item.id),
      ))
    )
      return;
    for (const item of fresh) {
      const main = lead();
      if (!main) return;
      const center = laneCenter(stage, [item.id]);
      const nearest = center ? nearestMember(shownCrew(), center) : undefined;
      const free = crew.slice(1).find((member) => !member.pilot.shown());
      if (center && free && (!nearest || nearest.far > EDIT_REACH)) {
        split(free);
        queues.set(free, [item]);
        void wander(token, free, [], true);
        continue;
      }
      enqueue(token, nearest?.member ?? main, item);
    }
  };

  const work = async (token: number, focus: readonly string[], edits: readonly BuilderChangeItem[]) => {
    const main = lead();
    if (!main) return;
    main.note(undefined);
    main.pilot.appear(dockSpot(stage), false);
    const lanes =
      focus.length > 1
        ? matchLanes(
            stage,
            splitLanes(stage, focus, Math.min(crew.length, focus.length)),
            startsOf(Math.min(crew.length, focus.length)),
          )
        : [[...focus]];
    void mergeRest(token, Math.max(1, lanes.filter((lane) => lane.length > 0).length));
    if (edits.length > 0) void dispatch(token, edits);
    await Promise.all(
      crew.slice(0, Math.max(1, lanes.length)).map(async (member, index) => {
        if (index > 0 && !(await fork(token, member, LAND_FORK_GAP * index))) return;
        await wander(token, member, lanes[index] ?? [], index > 0);
      }),
    );
  };

  const runLane = async (token: number, member: CrewMember, items: readonly BuilderChangeItem[]) => {
    for (const item of items.slice(0, LANE_CLICKS)) {
      const spot = nodeSpot(stage, item.id, 0.5, 0.42);
      if (!(await spotReady(token, spot))) continue;
      member.note({ text: builderItemName(item), busy: false });
      await member.pilot.glideTo(spot);
      if (!(await pause(token, 100))) return;
      member.pilot.click();
      if (!(await pause(token, 420))) return;
    }
  };

  const vanishAll = async (token: number) => {
    await mergeRest(token, 1);
    if (await pause(token, MERGE_PAUSE)) lead()?.pilot.vanish(false);
  };

  const land = async (token: number, items: readonly BuilderChangeItem[]) => {
    const main = lead();
    if (!main) return;
    main.pilot.appear(dockSpot(stage), false);
    const pending = items.filter((item) => !clicked.has(item.id));
    if (
      pending.length === 0 ||
      !(await nodesReady(
        token,
        pending.map((item) => item.id),
      ))
    ) {
      await vanishAll(token);
      return;
    }
    const byId = new Map(pending.map((item) => [item.id, item]));
    const count = Math.min(crew.length, pending.length);
    const lanes = matchLanes(stage, splitLanes(stage, [...byId.keys()], count), startsOf(count)).map((lane) =>
      lane.flatMap((id) => byId.get(id) ?? []),
    );
    void mergeRest(token, Math.max(1, lanes.length));
    await Promise.all(
      crew.slice(0, Math.max(1, lanes.length)).map(async (member, index) => {
        if (index > 0 && !(await fork(token, member, LAND_FORK_GAP * index))) return;
        await runLane(token, member, lanes[index] ?? []);
      }),
    );
    if (alive(token)) await vanishAll(token);
  };

  const stop = async (token: number) => {
    await mergeRest(token, 1);
    if (alive(token)) lead()?.pilot.vanish(false);
  };

  const restart = (run: BuilderCursorRun) => {
    const sameRun = lastKey.startsWith(`${run.id}:`);
    lastKey = `${run.id}:${run.state}:${run.focus.join(",")}`;
    script += 1;
    wakeAll();
    queues.clear();
    if (!sameRun) clicked.clear();
    handled = run.edits.length;
    return script;
  };

  return {
    play(run: BuilderCursorRun) {
      const key = `${run.id}:${run.state}:${run.focus.join(",")}`;
      if (key === lastKey) {
        if (run.state !== "working" || run.edits.length <= handled) return;
        const fresh = run.edits.slice(handled);
        handled = run.edits.length;
        void dispatch(script, fresh);
        return;
      }
      const token = restart(run);
      if (run.state === "working") void work(token, run.focus, run.edits);
      else if (run.state === "applied") void land(token, run.items);
      else void stop(token);
    },
    dispose() {
      script += 1;
      wakeAll();
      for (const member of members) member.pilot.dispose();
    },
  };
}

export function PebbleMark() {
  return (
    <svg class="wfb-mark" viewBox="0 0 24 24" aria-hidden="true">
      <path d={PEBBLE_ARROW} />
    </svg>
  );
}

function HeadingArrow() {
  return (
    <span class="wfb-heading">
      <span class="wfb-heading-pulse" />
      <svg class="wfb-pointer wfb-heading-arrow" viewBox="0 0 24 24" aria-hidden="true">
        <path d={PEBBLE_ARROW} />
      </svg>
    </span>
  );
}

const CREW_SLOTS = Array.from({ length: CREW_SIZE }, (_, index) => index);

function CursorFigure(props: {
  slot: number;
  text: string | undefined;
  busy: boolean;
  ref: (element: HTMLDivElement) => void;
}) {
  return (
    <div ref={props.ref} class="wfb-cursor" data-crew={props.slot} aria-hidden="true">
      <HeadingArrow />
      <span class="wfb-cursor-label" data-empty={props.text || props.busy ? undefined : ""}>
        <Show when={props.busy}>
          <TypingDots class="wfb-dots" />
        </Show>
        <Show when={props.text}>
          <span class="wfb-cursor-text">{props.text}</span>
        </Show>
      </span>
    </div>
  );
}

function CanvasAgentCursor(props: { session: WorkflowBuilderSessionApi; stage: HTMLElement }) {
  const roots: HTMLDivElement[] = [];
  let crew: ReturnType<typeof createCursorCrew> | undefined;
  const notes = CREW_SLOTS.map(() => createSignal<CursorNote | undefined>(undefined));
  const shownNote = (slot: number): CursorNote => {
    const current = notes[slot]?.[0]();
    if (current) return current;
    if (slot !== 0) return { text: undefined, busy: true };
    return props.session.working() ? { text: props.session.status(), busy: true } : { text: undefined, busy: false };
  };
  onSettled(() => {
    const members = CREW_SLOTS.flatMap((slot) => {
      const root = roots[slot];
      const note = notes[slot]?.[1];
      return root && note
        ? [{ pilot: createCursorPilot(root, props.stage), note: (next: CursorNote | undefined) => note(next) }]
        : [];
    });
    const current = createCursorCrew(props.stage, members);
    crew = current;
    const run = untrack(props.session.cursor);
    if (run?.state === "working") current.play(run);
    return () => {
      current.dispose();
      crew = undefined;
    };
  });
  createEffect(
    () => props.session.cursor(),
    (run) => {
      if (run) crew?.play(run);
    },
  );
  return (
    <>
      {CREW_SLOTS.map((slot) => (
        <CursorFigure
          slot={slot}
          text={shownNote(slot).text}
          busy={shownNote(slot).busy}
          ref={(element) => {
            roots[slot] = element;
          }}
        />
      ))}
    </>
  );
}

export function WorkflowBuilderOverlay(props: { session: WorkflowBuilderSessionApi; children: JSX.Element }) {
  let anchor: HTMLSpanElement | undefined;
  onSettled(() => {
    const pane = anchor?.parentElement;
    if (!pane) return;
    const sync = () => {
      if (untrack(props.session.stage)?.isConnected) return;
      const stage = pane.querySelector<HTMLElement>(".wfn-stage");
      if (stage === untrack(props.session.stage)) return;
      stage?.classList.add("wfb-stage");
      props.session.setStage(stage);
    };
    const observer = new MutationObserver(sync);
    observer.observe(pane, { childList: true, subtree: true });
    sync();
    return () => observer.disconnect();
  });
  return (
    <>
      <span ref={anchor} hidden />
      <Show when={props.session.stage()} keyed>
        {(stage) => (
          <Portal mount={stage}>
            <CanvasAgentCursor session={props.session} stage={stage} />
            {props.children}
          </Portal>
        )}
      </Show>
    </>
  );
}
