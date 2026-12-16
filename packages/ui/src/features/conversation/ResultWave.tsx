import type { JSX } from "@solidjs/web";
import { type Accessor, createEffect, createSignal, For, onCleanup, onSettled, Show, untrack } from "solid-js";
import { type CaptureRequest, type Rect, WaveController, type WaveOptions } from "../../distortion-wave";
import { prefersReducedMotion } from "../../utils";
import { MEDIA_STAGE, type ResultWaveTransition } from "./result-waves";
import { captureCard, cropPicture, mediaReady, type WaveLayer, type WavePicture, waveLayer } from "./wave-capture";
import { wavePalette } from "./wave-tones";

const EDGE_BAND = 40;
const MEDIA_GATE_MS = 1500;
const GLIDE_MS = 360;
const GLIDE_EASING = "cubic-bezier(0.2, 0, 0, 1)";
const RESIZE_SHARE = 0.45;
const RESIZE_MAX_MS = 760;
const START_WAIT_MS = 1500;
const LAYERS: readonly WaveLayer[] = ["content", "revealed"];
const HIDDEN_LAYER: JSX.CSSProperties = { opacity: "0", "pointer-events": "none" };

let mediaWaveAt = Number.NEGATIVE_INFINITY;

function mediaWaveAllowed() {
  const now = performance.now();
  if (now - mediaWaveAt < MEDIA_GATE_MS) return false;
  mediaWaveAt = now;
  return true;
}

function motionAllowed() {
  return document.visibilityState === "visible" && !prefersReducedMotion();
}

function scrollArea(element: Element) {
  for (let parent = element.parentElement; parent; parent = parent.parentElement) {
    const { overflowY } = getComputedStyle(parent);
    if (overflowY === "auto" || overflowY === "scroll") return parent.getBoundingClientRect();
  }
  return null;
}

function onScreen(element: Element | undefined) {
  if (!element) return false;
  const box = element.getBoundingClientRect();
  const area = scrollArea(element);
  const top = Math.max(0, area?.top ?? 0);
  const bottom = Math.min(window.innerHeight, area?.bottom ?? window.innerHeight);
  return box.width > 0 && box.bottom > top && box.top < bottom;
}

function edgeSource(element: () => HTMLElement | undefined): Rect {
  return {
    x: 0,
    y: -EDGE_BAND / 2,
    get w() {
      return element()?.clientWidth ?? 0;
    },
    h: EDGE_BAND,
  };
}

interface Sizes {
  width: number;
  shape: number;
  layout: number;
}

function layerSizes(root: HTMLElement, slot: WaveLayer, media: boolean): Sizes | null {
  const layer = waveLayer(root, slot);
  const card = layer?.firstElementChild;
  if (!(card instanceof HTMLElement)) return null;
  const stage = media ? card.querySelector(MEDIA_STAGE) : null;
  const shape = stage instanceof HTMLElement ? stage : card;
  return { width: shape.offsetWidth, shape: shape.offsetHeight, layout: card.offsetHeight };
}

function bottomInset(peak: number, shape: number, radius: string) {
  return `inset(0 0 ${Math.max(0, peak - shape)}px 0 round ${radius})`;
}

function settled(animation: Animation) {
  return animation.finished.then(
    () => undefined,
    () => undefined,
  );
}

function waveShare(controller: WaveController) {
  const span = Math.max(controller.clearAt - controller.launchAt, 0.01);
  const share = Math.min(1, Math.max(0, (controller.progress - controller.launchAt) / span));
  return share * share * (3 - 2 * share);
}

function between(from: number, to: number, share: number) {
  return from + (to - from) * share;
}

function waveStart(controller: WaveController) {
  const began = performance.now();
  return new Promise<number>((resolve) => {
    const check = () => {
      if (controller.running) resolve(controller.geometry ? controller.duration * 1000 : 0);
      else if (performance.now() - began > START_WAIT_MS) resolve(0);
      else requestAnimationFrame(check);
    };
    requestAnimationFrame(check);
  });
}

interface WaveMove<S> {
  next: S;
  transition: ResultWaveTransition;
}

interface SurfaceProps<S extends string> {
  media: boolean;
  shown: Accessor<S>;
  move: WaveMove<S> | null;
  covered: boolean;
  render: (step: () => S) => JSX.Element;
  onFinish: () => void;
  onReady: () => void;
}

function Surface<S extends string>(props: SurfaceProps<S>) {
  const media = untrack(() => props.media);
  let frame: HTMLDivElement | undefined;
  let root: HTMLDivElement | undefined;
  let controller: WaveController | null = null;
  let live = true;
  let started = false;
  let pictureHeight = 0;
  let release = () => {};
  let frameHook: ((wave: WaveController) => void) | null = null;
  const pictures: Partial<Record<WaveLayer, WavePicture>> = {};
  const animations: Animation[] = [];
  const [moving, setMoving] = createSignal(false);
  const [playing, setPlaying] = createSignal(false);
  const nextStep = () => props.move?.next ?? props.shown();

  onCleanup(() => {
    live = false;
    frameHook = null;
    for (const animation of animations) animation.cancel();
    controller?.destroy();
    controller = null;
  });

  onSettled(() => {
    void mediaReady(waveLayer(root, "content")).then(() => {
      if (live) requestAnimationFrame(() => live && untrack(() => props.onReady)());
    });
  });

  const capture = async (request: CaptureRequest) => {
    const canvas = await captureCard(request);
    if (Math.abs(request.height - pictureHeight) < 1) pictures[request.slot] = { canvas, height: request.height };
    return canvas;
  };

  const track = (animation: Animation) => {
    animations.push(animation);
    return settled(animation);
  };

  const clipResize = (element: HTMLElement, from: Sizes, to: Sizes, peak: number, total: number) => {
    const radius = getComputedStyle(element).borderTopLeftRadius;
    const clipFrom = bottomInset(peak, from.shape, radius);
    const clipTo = bottomInset(peak, to.shape, radius);
    const timing = {
      duration: Math.min(RESIZE_MAX_MS, Math.max(GLIDE_MS, total * RESIZE_SHARE)),
      easing: GLIDE_EASING,
    };
    element.style.clipPath = clipTo;
    const clip = track(element.animate([{ clipPath: clipFrom }, { clipPath: clipTo }], timing));
    if (!media || !frame) return clip;
    frame.style.height = `${to.layout}px`;
    const height = track(frame.animate([{ height: `${from.layout}px` }, { height: `${to.layout}px` }], timing));
    return Promise.all([clip, height]).then(() => undefined);
  };

  const followWave = (element: HTMLElement, wave: WaveController, from: Sizes, to: Sizes) =>
    new Promise<void>((resolve) => {
      const crops: Record<WaveLayer, HTMLCanvasElement> = {
        content: document.createElement("canvas"),
        revealed: document.createElement("canvas"),
      };
      let begun = false;
      let shown = -1;
      let finished = false;
      const ready = () => wave.screensReady && LAYERS.every((slot) => pictures[slot]);
      const caption = () => frame?.querySelector<HTMLElement>(":scope > .result-wave-caption[data-next]") ?? null;
      const apply = (shape: number, layout: number) => {
        element.style.height = `${shape}px`;
        if (media && frame) frame.style.height = `${layout}px`;
        const next = caption();
        if (next) next.style.translate = `0 ${shape - to.shape}px`;
        wave.measure();
        for (const slot of LAYERS) {
          const picture = pictures[slot];
          if (picture && !wave.setScreen(cropPicture(picture, shape, crops[slot]), slot)) return;
        }
      };
      const finish = () => {
        if (finished) return;
        finished = true;
        frameHook = null;
        element.style.clipPath = "";
        element.style.height = `${to.shape}px`;
        if (media && frame) frame.style.height = `${to.layout}px`;
        const next = caption();
        if (next) next.style.translate = "";
        resolve();
      };
      release = finish;
      frameHook = () => {
        if (!begun && ready()) {
          begun = true;
          wave.lockScale();
          element.style.clipPath = "";
        }
        if (!begun || finished) return;
        const share = waveShare(wave);
        const shape = between(from.shape, to.shape, share);
        if (Math.abs(shape - shown) >= 0.5 || share >= 1) {
          shown = shape;
          apply(shape, shape + to.layout - to.shape);
        }
        if (share >= 1) finish();
      };
    });

  const resize = (element: HTMLElement, wave: WaveController, from: Sizes, to: Sizes): Promise<void> => {
    const peak = Math.max(from.shape, to.shape);
    pictureHeight = peak;
    if (Math.abs(to.shape - from.shape) < 1 && Math.abs(to.layout - from.layout) < 1) return Promise.resolve();
    element.style.height = `${peak}px`;
    element.style.clipPath = bottomInset(peak, from.shape, getComputedStyle(element).borderTopLeftRadius);
    return waveStart(wave).then((total): Promise<void> => {
      if (!live) return Promise.resolve();
      if (total <= 0) return clipResize(element, from, to, peak, total);
      return followWave(element, wave, from, to);
    });
  };

  const play = (move: WaveMove<S>, from: Sizes, to: Sizes) => {
    const element = root;
    const content = waveLayer(element, "content");
    const revealed = waveLayer(element, "revealed");
    if (!live) return;
    if (!element || !content || !revealed) {
      untrack(() => props.onFinish)();
      return;
    }
    const { transition } = move;
    const palette = wavePalette(element, transition.tone);
    const wave = new WaveController(element, content, revealed);
    controller = wave;
    let resized: Promise<void> = Promise.resolve();
    const options: WaveOptions = {
      type: transition.sweep === "top" ? "vertical" : "center",
      source: transition.sweep === "top" ? edgeSource(() => root) : centerSource(transition.source),
      palette,
      waveStyle: transition.waveStyle,
      capture,
      prewarm: false,
      beforeFrame: (current) => frameHook?.(current),
      onFinish: (shown) => {
        if (!shown) return;
        release();
        void resized.then(() => {
          if (live) untrack(() => props.onFinish)();
        });
      },
    };
    wave.update({ ...options, revealed: false });
    resized = resize(element, wave, from, to);
    wave.update({ ...options, revealed: true });
    setPlaying(true);
  };

  const centerSource = (selector: string) => ({
    get current() {
      return root?.querySelector(`:scope > [data-wave-layer="content"] ${selector}`) ?? null;
    },
  });

  const begin = (move: WaveMove<S>) => {
    const element = root;
    const from = element ? layerSizes(element, "content", media) : null;
    const to = element ? layerSizes(element, "revealed", media) : null;
    if (!element || !frame || !from || !to) {
      untrack(() => props.onFinish)();
      return;
    }
    element.style.width = `${from.width}px`;
    element.style.height = `${from.shape}px`;
    if (media) frame.style.height = `${from.layout}px`;
    setMoving(true);
    requestAnimationFrame(() => play(move, from, to));
  };

  createEffect(
    () => props.move,
    (move) => {
      if (!move || started) return;
      started = true;
      begin(move);
    },
  );

  const covered = () => props.covered;
  const coveredFlag = () => (covered() ? "" : undefined);
  const movingFlag = () => (moving() ? "" : undefined);
  const hiddenFlag = () => (covered() ? "true" : undefined);
  const mediaFlag = media ? "" : undefined;
  const captions = () => media && moving();

  return (
    <div
      class="result-wave"
      data-media={mediaFlag}
      data-moving={movingFlag()}
      data-covered={coveredFlag()}
      aria-hidden={hiddenFlag()}
      inert={covered()}
      ref={(element) => (frame = element)}
    >
      <Show when={captions()}>
        <div class="result-wave-caption" aria-hidden="true" inert>
          {props.render(props.shown)}
        </div>
        <Show when={playing()}>
          <div class="result-wave-caption" data-next="" aria-hidden="true" inert>
            {props.render(nextStep)}
          </div>
        </Show>
      </Show>
      <div class="result-wave-card" ref={(element) => (root = element)}>
        <div data-wave-layer="content">{props.render(props.shown)}</div>
        <Show when={props.move}>
          <div data-wave-layer="revealed" style={HIDDEN_LAYER} aria-hidden="true" inert>
            {props.render(nextStep)}
          </div>
        </Show>
      </div>
    </div>
  );
}

interface WaveRun<S> {
  shown: Accessor<S>;
  show: (step: S) => void;
}

function createRun<S extends string>(step: S): WaveRun<S> {
  const [state, setState] = createSignal({ step });
  return { shown: () => state().step, show: (next) => setState({ step: next }) };
}

export interface ResultWaveProps<S extends string> {
  step: S;
  transition: (from: S, to: S) => ResultWaveTransition | null;
  render: (step: () => S) => JSX.Element;
  media?: boolean | undefined;
  enterFrom?: S | undefined;
  onSettle?: ((shown: S, waved: boolean) => void) | undefined;
}

export function ResultWave<S extends string>(props: ResultWaveProps<S>) {
  const media = untrack(() => props.media === true);
  const [runs, setRuns] = createSignal<WaveRun<S>[]>([createRun(untrack(() => props.enterFrom ?? props.step))]);
  const [move, setMove] = createSignal<WaveMove<S> | null>(null);
  let stack: HTMLDivElement | undefined;
  let queued: S | null = null;
  let live = true;
  onCleanup(() => {
    live = false;
  });

  const active = () => runs()[0];
  const settle = (shown: S, waved: boolean) => untrack(() => props.onSettle)?.(shown, waved);

  const advance = (target: S) => {
    const current = untrack(active);
    if (!current || !live) return;
    if (untrack(move) !== null || untrack(runs).length > 1) {
      queued = target;
      return;
    }
    const from = untrack(current.shown);
    if (target === from) return;
    const planned = untrack(() => props.transition(from, target));
    const waves = planned !== null && motionAllowed() && onScreen(stack) && (!media || mediaWaveAllowed());
    if (!planned || !waves) {
      current.show(target);
      queueMicrotask(() => settle(target, false));
      return;
    }
    setMove({ next: target, transition: planned });
  };

  createEffect(
    () => props.step,
    (step) => {
      advance(step);
    },
  );

  const finish = (run: WaveRun<S>) => {
    const current = untrack(move);
    if (current === null || untrack(active) !== run) return;
    setRuns([run, createRun(current.next)]);
  };

  const ready = (run: WaveRun<S>) => {
    const list = untrack(runs);
    const done = untrack(move);
    if (list.length < 2 || list[1] !== run || done === null) return;
    setMove(null);
    setRuns([run]);
    settle(done.next, true);
    const target = queued;
    queued = null;
    if (target !== null) requestAnimationFrame(() => advance(target));
  };

  return (
    <div class="result-wave-stack" ref={(element) => (stack = element)}>
      <For each={runs()}>
        {(run) => {
          const isActive = () => active() === run;
          const surfaceMove = () => (isActive() ? move() : null);
          return (
            <Surface
              media={media}
              shown={run.shown}
              move={surfaceMove()}
              covered={!isActive()}
              render={props.render}
              onFinish={() => finish(run)}
              onReady={() => ready(run)}
            />
          );
        }}
      </For>
    </div>
  );
}
