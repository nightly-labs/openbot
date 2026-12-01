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

import { newFront, type Point, type Rect, rimLumps, waveFront } from "./wave-front";
import { makeParticles, type Particle, particleAt, type Spot } from "./wave-particles";
import { type DotBuffer, type FrameOptions, type ScreenSlot, WaveRenderer } from "./wave-renderer";
import { backgroundOf, forgetFontFaces, snapshot } from "./wave-snapshot";
import {
  bezierEase,
  defaultStyle,
  duration,
  hexToRgb,
  PALETTES,
  type Palette,
  type PaletteLike,
  type PaletteName,
  singlePalette,
  smooth,
  type WaveStyle,
  type WaveStyleInput,
  type WaveType,
} from "./wave-style";

export interface CaptureRequest {
  element: HTMLElement;
  slot: ScreenSlot;
  width: number;
  height: number;
  scale: number;
  background: string;
  ignore: (element: Element) => boolean;
}

export type CaptureFunction = (request: CaptureRequest) => TexImageSource | Promise<TexImageSource>;

export type SourceLike = Element | { current: Element | null } | Rect | null | undefined;

export interface PlayOptions {
  source?: SourceLike;
}

export interface WaveOptions {
  revealed?: boolean | undefined;
  type?: WaveType | undefined;
  source?: SourceLike;
  waveStyle?: WaveStyleInput | undefined;
  palette?: PaletteLike | undefined;
  scale?: number | "auto" | undefined;
  cornerRadius?: number | undefined;
  capture?: boolean | CaptureFunction | undefined;
  prewarm?: boolean | undefined;
  resolution?: number | undefined;
  reducedMotion?: "system" | "always" | "never" | undefined;
  onFinish?: ((revealed: boolean) => void) | undefined;
  beforeFrame?: ((controller: WaveController) => void) | undefined;
}

export interface WaveGeometry {
  width: number;
  height: number;
  boxWidth: number;
  boxHeight: number;
  borderLeft: number;
  borderTop: number;
  zoom: number;
  k: number;
  vw: number;
  vh: number;
  pixelScale: number;
  pixelWidth: number;
  pixelHeight: number;
  radius: number;
  radii: string;
}

interface SlotState {
  canvas: HTMLCanvasElement | null;
  ready: boolean;
  stale: boolean;
  busy: boolean;
  dirty: number;
  cost: number;
  last: number;
  broken: boolean;
}

interface Run {
  from: number;
  to: number;
  t0: number;
  duration: number;
  ease: (x: number) => number;
}

interface Press {
  element: Element | null;
  x: number;
  y: number;
  time: number;
}

interface ViewportRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

const REFERENCE_AREA = 393 * 852;
const RETURN_EASE = bezierEase(0.22, 1, 0.36, 1);
const linear = (x: number) => x;
const FLOOR_FADE_S = 0.12;
const LENS_RAMP_MS = 150;
const FADE_MS = 300;
const MAX_PIXELS = 9e6;
const RELEASE_MS = 30000;
const PRESS_VALID_MS = 2000;
const SOURCE_SELECTOR = "button, a[href], [role=button], input, select, textarea, summary, label, [data-wave-source]";
const ONE_SLOT: readonly ScreenSlot[] = ["content"];
const TWO_SLOTS: readonly ScreenSlot[] = ["content", "revealed"];

const clamp = (value: number, low: number, high: number) => Math.min(Math.max(value, low), high);
const pixels = (value: string) => Number.parseFloat(value) || 0;

function whenIdle(callback: () => void) {
  if (typeof window.requestIdleCallback === "function") window.requestIdleCallback(callback, { timeout: 600 });
  else window.setTimeout(callback, 1);
}

const hexPalettes = new Map<string, Palette>();

function isPaletteName(value: string): value is PaletteName {
  return Object.hasOwn(PALETTES, value);
}

function resolvePalette(value: PaletteLike | undefined, fallback: Palette): Palette {
  if (!value) return fallback;
  if (typeof value !== "string") return value;
  if (isPaletteName(value)) return PALETTES[value];
  if (!/^#?[0-9a-f]{6}$/i.test(value)) return fallback;
  const hex = value.replace("#", "").toLowerCase();
  let palette = hexPalettes.get(hex);
  if (!palette) {
    palette = singlePalette(hexToRgb(hex));
    hexPalettes.set(hex, palette);
  }
  return palette;
}

function sameStyleInput(left: WaveStyleInput | undefined, right: WaveStyleInput | undefined): boolean {
  if (left === right) return true;
  if (!left || !right) return false;
  const leftEntries = Object.entries(left);
  const rightValues = new Map(Object.entries(right));
  if (leftEntries.length !== rightValues.size) return false;
  return leftEntries.every(([key, value]) => rightValues.get(key) === value);
}

function numericOverrides(input: WaveStyleInput) {
  return Object.fromEntries(
    Object.entries(input).filter(
      ([key, value]) =>
        key !== "palette" &&
        key !== "type" &&
        key !== "cornerRadius" &&
        typeof value === "number" &&
        Number.isFinite(value),
    ),
  );
}

const newSlot = (): SlotState => ({
  canvas: null,
  ready: false,
  stale: true,
  busy: false,
  dirty: 0,
  cost: 0,
  last: 0,
  broken: false,
});

function setLayerVisibility(element: HTMLElement, opacity: number, interactive: boolean) {
  element.style.opacity = opacity >= 1 ? "" : String(Math.max(opacity, 0));
  element.style.pointerEvents = interactive ? "" : "none";
  element.toggleAttribute("inert", !interactive);
  if (interactive) element.removeAttribute("aria-hidden");
  else element.setAttribute("aria-hidden", "true");
}

function isElement(node: Node): node is Element {
  return node.nodeType === 1;
}

function nodeOf(target: EventTarget | null): Node | null {
  return target instanceof Node ? target : null;
}

export class WaveController {
  readonly root: HTMLElement;
  private readonly content: HTMLElement;
  private revealedLayer: HTMLElement | null;
  private opts: WaveOptions = {};
  private first = true;
  private destroyed = false;
  private canvas: HTMLCanvasElement | null = null;
  private renderer: WaveRenderer | null = null;
  private failed = false;
  private positioned = false;
  private geom: WaveGeometry | null = null;
  private geomDirty = true;
  private epoch = 0;
  private lockedScale: number | null = null;
  private style: WaveStyle = defaultStyle("vertical");
  private styleDirty = true;
  private total = duration(this.style);
  private particles: Particle[] = [];
  private particlesKey = "";
  private dots: DotBuffer = { data: new Float32Array(0), count: 0 };
  private readonly front = newFront();
  private readonly probe = newFront();
  private readonly spot: Spot = { x: 0, y: 0, a: 0 };
  private readonly frame: Required<FrameOptions> = { floor: 0, gain: 0, round: true, same: true };
  private primed = false;
  private slots: Record<ScreenSlot, SlotState> = { content: newSlot(), revealed: newSlot() };
  private readonly waiting: Record<ScreenSlot, boolean> = { content: false, revealed: false };
  private p = 0;
  private run: Run | null = null;
  private runAt = 0;
  private raf = 0;
  private fading = false;
  private mode: "lens" | "plain" | null = null;
  private lensAt: number | null = null;
  private lastProp: boolean | undefined = undefined;
  private shown = Number.NaN;
  private sourceElement: Element | null = null;
  private sourceCss: Rect = { x: 0, y: 0, w: 1, h: 1 };
  private focusCss: Point | null = null;
  private source: Rect = { x: 0, y: 0, w: 1, h: 1 };
  private focus: Point | null = null;
  private held = false;
  private playOpts: PlayOptions | null = null;
  private launchPoint = 0;
  private clearPoint = 1;
  private press: Press | null = null;
  private pointerInside = false;
  private focusInside = false;
  private refreshTimer = 0;
  private releaseTimer = 0;
  private readonly abort = new AbortController();
  private readonly still: MediaQueryList | null;
  private readonly observer: MutationObserver;
  private readonly resizer: ResizeObserver;

  constructor(root: HTMLElement, content: HTMLElement, revealed: HTMLElement | null = null) {
    this.root = root;
    this.content = content;
    this.revealedLayer = revealed;
    if (getComputedStyle(root).position === "static") {
      root.style.position = "relative";
      this.positioned = true;
    }
    this.still = typeof matchMedia === "function" ? matchMedia("(prefers-reduced-motion: reduce)") : null;
    this.observer = new MutationObserver((records) => this.onMutations(records));
    this.observer.observe(root, { subtree: true, childList: true, attributes: true, characterData: true });
    this.resizer = new ResizeObserver(() => this.onResize());
    this.resizer.observe(root);
    this.listen();
  }

  get progress(): number {
    return this.p;
  }

  get launchAt(): number {
    return this.launchPoint;
  }

  get clearAt(): number {
    return this.clearPoint;
  }

  get running(): boolean {
    return this.run !== null;
  }

  get duration(): number {
    return this.total;
  }

  get geometry(): Readonly<WaveGeometry> | null {
    return this.geom;
  }

  get screensReady(): boolean {
    const renderer = this.renderer;
    if (!renderer || renderer.lost || !this.geom) return false;
    return this.needed().every((slot) => this.slots[slot].ready && !this.waiting[slot]);
  }

  update(next: WaveOptions): void {
    if (this.destroyed) return;
    const previous = this.opts;
    this.opts = next;
    const first = this.first;
    this.first = false;
    if (
      first ||
      previous.type !== next.type ||
      previous.palette !== next.palette ||
      !sameStyleInput(previous.waveStyle, next.waveStyle)
    ) {
      this.styleDirty = true;
    }
    if (
      first ||
      previous.scale !== next.scale ||
      previous.resolution !== next.resolution ||
      previous.cornerRadius !== next.cornerRadius
    ) {
      this.geomDirty = true;
    }
    const revealed = next.revealed;
    const changed = revealed !== undefined && revealed !== this.lastProp;
    if (revealed !== undefined) this.lastProp = revealed;
    if (first) {
      this.p = revealed ? 1 : 0;
      this.held = false;
      this.show(this.p);
      if (next.prewarm !== false) this.warm();
      return;
    }
    if (changed) {
      this.go(revealed ? 1 : 0);
      return;
    }
    if ((this.styleDirty || this.geomDirty) && !this.run && this.p > 0 && this.p < 1) this.invalidate();
  }

  setRevealedLayer(element: HTMLElement | null): void {
    if (element === this.revealedLayer) return;
    this.revealedLayer = element;
    this.slots.revealed = newSlot();
    this.renderer?.clearScreen("revealed");
    this.shown = Number.NaN;
    if (!this.run) this.show(this.p >= 1 ? 1 : 0);
  }

  play(options?: PlayOptions): void {
    if (this.destroyed) return;
    this.halt();
    this.p = 0;
    this.held = false;
    this.show(0);
    this.playOpts = options ?? null;
    this.go(1);
  }

  reverse(): void {
    if (this.destroyed) return;
    this.go(0);
  }

  reset(): void {
    if (this.destroyed) return;
    this.halt();
    this.p = 0;
    this.held = false;
    this.mode = null;
    this.unlockScale();
    this.renderer?.clear();
    if (this.canvas) this.canvas.style.display = "none";
    this.show(0);
    this.rest();
  }

  async prepare(): Promise<void> {
    if (this.destroyed || this.opts.capture === false || this.motionless() || !this.ensureRenderer()) return;
    this.flush();
    await Promise.all(this.needed().map((slot) => (this.fresh(slot) ? undefined : this.capture(slot))));
  }

  setScreen(picture: HTMLCanvasElement, slot: ScreenSlot): boolean {
    const renderer = this.renderer;
    const geometry = this.geom;
    if (!renderer || renderer.lost || !geometry) return false;
    renderer.setScreen(picture, geometry.vw, geometry.vh, this.style.blur, slot);
    return true;
  }

  lockScale(): void {
    if (this.geom) this.lockedScale = this.geom.k;
  }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.halt();
    clearTimeout(this.refreshTimer);
    clearTimeout(this.releaseTimer);
    this.abort.abort();
    this.observer.disconnect();
    this.resizer.disconnect();
    this.dropRenderer();
    if (this.positioned) this.root.style.position = "";
  }

  measure(): void {
    this.geomDirty = false;
    const root = this.root;
    const bounds = root.getBoundingClientRect();
    const computed = getComputedStyle(root);
    const offsetWidth = root.offsetWidth;
    let zoom = offsetWidth > 0 && bounds.width > 0 ? bounds.width / offsetWidth : 1;
    if (!(zoom > 0) || Math.abs(zoom - 1) < 0.01) zoom = 1;
    const borderLeft = pixels(computed.borderLeftWidth);
    const borderTop = pixels(computed.borderTopWidth);
    const borderRight = pixels(computed.borderRightWidth);
    const borderBottom = pixels(computed.borderBottomWidth);
    const boxWidth = bounds.width / zoom;
    const boxHeight = bounds.height / zoom;
    const width = Math.max(boxWidth - borderLeft - borderRight, 1);
    const height = Math.max(boxHeight - borderTop - borderBottom, 1);
    const maxRadius = Math.min(boxWidth, boxHeight) / 2;
    const innerRadius = (value: string, border: number) => {
      const first = value.split(" ")[0] ?? "";
      const amount = Number.parseFloat(first) || 0;
      return Math.max(Math.min(first.endsWith("%") ? (amount / 100) * boxWidth : amount, maxRadius) - border, 0);
    };
    const topLeft = innerRadius(computed.borderTopLeftRadius, borderLeft);
    const topRight = innerRadius(computed.borderTopRightRadius, borderRight);
    const bottomRight = innerRadius(computed.borderBottomRightRadius, borderRight);
    const bottomLeft = innerRadius(computed.borderBottomLeftRadius, borderLeft);
    const corner = this.opts.cornerRadius;
    const fixedCorner = corner != null && corner >= 0;
    const radius = fixedCorner ? corner : Math.max(topLeft, topRight, bottomRight, bottomLeft);
    const radii =
      fixedCorner && topLeft + topRight + bottomRight + bottomLeft === 0
        ? `${corner}px`
        : `${topLeft}px ${topRight}px ${bottomRight}px ${bottomLeft}px`;
    const scaleOption = this.lockedScale ?? this.opts.scale ?? "auto";
    const k =
      typeof scaleOption === "number" && scaleOption > 0
        ? scaleOption
        : clamp(Math.sqrt((width * height) / REFERENCE_AREA), 0.6, 2.2);
    const maxTexture = this.renderer?.maxTextureSize || 4096;
    const resolution =
      this.opts.resolution && this.opts.resolution > 0 ? this.opts.resolution : (window.devicePixelRatio || 1) * zoom;
    const pixelScale = Math.min(
      resolution,
      Math.sqrt(MAX_PIXELS / (width * height)),
      maxTexture / width,
      maxTexture / height,
    );
    const pixelWidth = Math.max(1, Math.round(width * pixelScale));
    const pixelHeight = Math.max(1, Math.round(height * pixelScale));
    const old = this.geom;
    const resized =
      !old ||
      old.pixelWidth !== pixelWidth ||
      old.pixelHeight !== pixelHeight ||
      old.width !== width ||
      old.height !== height ||
      old.borderLeft !== borderLeft ||
      old.borderTop !== borderTop;
    const rescaled = !old || old.k !== k || old.radius !== radius;
    const geometry: WaveGeometry = {
      width,
      height,
      boxWidth,
      boxHeight,
      borderLeft,
      borderTop,
      zoom,
      k,
      vw: width / k,
      vh: height / k,
      pixelScale,
      pixelWidth,
      pixelHeight,
      radius,
      radii,
    };
    this.geom = geometry;
    const canvas = this.canvas;
    if (canvas) {
      if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
        canvas.width = pixelWidth;
        canvas.height = pixelHeight;
      }
      if (canvas.style.borderRadius !== radii) canvas.style.borderRadius = radii;
    }
    if (resized) {
      this.epoch++;
      this.slots.content.stale = true;
      this.slots.revealed.stale = true;
    }
    if (!resized && !rescaled && !this.styleDirty) return;
    this.restyle();
    if (!this.run) return;
    if (this.sourceElement?.isConnected) {
      const rect = this.sourceElement.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) this.sourceCss = this.local(rect, geometry);
    }
    this.retime();
  }

  private local(rect: ViewportRect, geometry: WaveGeometry): Rect {
    const bounds = this.root.getBoundingClientRect();
    return {
      x: (rect.left - bounds.left) / geometry.zoom - geometry.borderLeft,
      y: (rect.top - bounds.top) / geometry.zoom - geometry.borderTop,
      w: rect.width / geometry.zoom,
      h: rect.height / geometry.zoom,
    };
  }

  private unlockScale() {
    if (this.lockedScale === null) return;
    this.lockedScale = null;
    this.geomDirty = true;
  }

  private restyle() {
    const geometry = this.geom;
    if (!geometry) return;
    this.styleDirty = false;
    const options = this.opts;
    const style = defaultStyle(options.type ?? "vertical");
    const input = options.waveStyle;
    if (input) Object.assign(style, numericOverrides(input));
    style.palette = resolvePalette(options.palette ?? input?.palette, style.palette);
    style.cornerRadius = geometry.radius / geometry.k;
    const shrink = Math.sqrt(geometry.k);
    style.hairlineWidth /= shrink;
    style.particleSize /= shrink;
    this.style = style;
    this.total = duration(style);
    const key = `${Math.round(style.particleCount)}|${style.particleSize}|${style.particleLife}`;
    if (key === this.particlesKey) return;
    this.particlesKey = key;
    this.particles = makeParticles(style);
    if (this.dots.data.length < this.particles.length * 3) {
      this.dots = { data: new Float32Array(this.particles.length * 3), count: 0 };
    }
  }

  private aim(to: number) {
    const options = this.opts;
    const source = this.playOpts?.source ?? options.source;
    if (to === 0 && this.held && source == null) return;
    const geometry = this.geom;
    if (!geometry) return;
    const now = performance.now();
    const press = this.press && now - this.press.time < PRESS_VALID_MS ? this.press : null;
    let element: Element | null = null;
    let rect: Rect | null = null;
    if (source && "getBoundingClientRect" in source) element = source;
    else if (source && "current" in source) element = source.current;
    else if (source) rect = source;
    if (!element && !rect) {
      if (press?.element?.isConnected) element = press.element;
      else if (!press) {
        const active = document.activeElement;
        if (active && active !== this.root && this.root.contains(active)) element = active;
      }
    }
    if (element) {
      const bounds = element.getBoundingClientRect();
      if (bounds.width > 0 && bounds.height > 0) rect = this.local(bounds, geometry);
      else element = null;
    }
    const type = options.type ?? "vertical";
    const pressPoint = press ? this.local({ left: press.x, top: press.y, width: 0, height: 0 }, geometry) : null;
    const focus = pressPoint && (!element || element === press?.element) ? { x: pressPoint.x, y: pressPoint.y } : null;
    if (!rect) {
      const k = geometry.k;
      if (type === "center") {
        const center = pressPoint ?? { x: geometry.width / 2, y: geometry.height / 2 };
        rect = { x: center.x - 29 * k, y: center.y - 29 * k, w: 58 * k, h: 58 * k };
      } else if (type === "horizontal") {
        const span = Math.min(geometry.height * 0.5, 240 * k);
        rect = { x: -20 * k, y: (geometry.height - span) / 2, w: 40 * k, h: span };
      } else {
        const span = Math.min(geometry.width - 48 * k, 345 * k);
        rect = { x: (geometry.width - span) / 2, y: geometry.height - 82 * k, w: span, h: 58 * k };
      }
    }
    this.sourceElement = element;
    this.sourceCss = rect;
    this.focusCss = focus;
  }

  private retime() {
    const geometry = this.geom;
    if (!geometry) return;
    const style = this.style;
    const k = geometry.k;
    const css = this.sourceCss;
    this.source = { x: css.x / k, y: css.y / k, w: css.w / k, h: css.h / k };
    this.focus = this.focusCss ? { x: this.focusCss.x / k, y: this.focusCss.y / k } : null;
    this.total = duration(style);
    this.launchPoint = style.anticipation / this.total;
    const cleared = (progress: number) =>
      waveFront(progress, this.source, geometry.vw, geometry.vh, style, this.focus, this.probe).hasCleared;
    if (!cleared(1)) {
      this.clearPoint = 1;
      return;
    }
    let low = this.launchPoint;
    let high = 1;
    for (let step = 0; step < 22; step++) {
      const middle = (low + high) / 2;
      if (cleared(middle)) high = middle;
      else low = middle;
    }
    this.clearPoint = high;
  }

  private motionless() {
    const setting = this.opts.reducedMotion ?? "system";
    return setting === "always" || (setting === "system" && Boolean(this.still?.matches));
  }

  private needed() {
    return this.revealedLayer ? TWO_SLOTS : ONE_SLOT;
  }

  private fresh(slot: ScreenSlot) {
    const state = this.slots[slot];
    return state.ready && !state.stale;
  }

  private halt() {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.run = null;
    this.fading = false;
    this.playOpts = null;
  }

  private go(to: number) {
    if (this.destroyed) return;
    clearTimeout(this.refreshTimer);
    clearTimeout(this.releaseTimer);
    this.flush();
    const atRest = !this.run && (this.p <= 0 || this.p >= 1);
    if (atRest && this.p === to) {
      this.playOpts = null;
      return;
    }
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    if (this.motionless() || !this.ensureRenderer()) {
      this.renderer?.clear();
      if (this.canvas) this.canvas.style.display = "none";
      this.fading = true;
      this.mode = null;
      this.run = { from: this.p, to, t0: -1, duration: FADE_MS * Math.abs(to - this.p), ease: linear };
      this.raf = requestAnimationFrame(this.tick);
      return;
    }
    this.fading = false;
    this.measure();
    if (atRest || this.geomDirty) {
      this.aim(to);
      this.mode = null;
    }
    this.retime();
    this.playOpts = null;
    const total = this.total;
    this.run = {
      from: this.p,
      to,
      t0: -1,
      duration: (to === 1 ? total : total / Math.max(this.style.returnSpeed, 0.05)) * 1000,
      ease: to === 1 ? linear : RETURN_EASE,
    };
    if (atRest) {
      const capturing = this.opts.capture !== false;
      this.runAt = performance.now();
      let allFresh = capturing;
      for (const slot of this.needed()) {
        const fresh = this.fresh(slot);
        this.waiting[slot] = capturing && !fresh;
        if (fresh) continue;
        allFresh = false;
        if (capturing && !this.slots[slot].busy) void this.capture(slot);
      }
      this.lensAt = allFresh ? Number.NEGATIVE_INFINITY : null;
    }
    if (this.canvas) this.canvas.style.display = "block";
    this.raf = requestAnimationFrame(this.tick);
  }

  private readonly tick = (time: number) => {
    this.raf = 0;
    const run = this.run;
    if (!run) return;
    if (run.t0 < 0) run.t0 = time;
    const share = run.duration > 0 ? (time - run.t0) / run.duration : 1;
    if (share >= 1) {
      this.finish();
      return;
    }
    this.p = run.from + (run.to - run.from) * run.ease(share);
    this.paint(time);
    this.raf = requestAnimationFrame(this.tick);
  };

  private paint(time: number) {
    this.opts.beforeFrame?.(this);
    const renderer = this.renderer;
    if (this.fading || !renderer || renderer.lost) {
      this.show(this.p);
      return;
    }
    this.draw(time, renderer);
  }

  private invalidate() {
    if (!this.raf && !this.destroyed) this.raf = requestAnimationFrame(this.tick);
  }

  private finish() {
    const run = this.run;
    if (!run) return;
    const to = run.to;
    this.run = null;
    this.p = to;
    this.fading = false;
    this.mode = null;
    this.lensAt = null;
    this.waiting.content = false;
    this.waiting.revealed = false;
    this.held = to === 1;
    this.unlockScale();
    if (this.renderer && !this.renderer.lost) this.renderer.clear();
    if (this.canvas) this.canvas.style.display = "none";
    this.show(to);
    this.rest();
    this.opts.onFinish?.(to === 1);
  }

  private draw(time: number, renderer: WaveRenderer) {
    if (this.geomDirty) this.measure();
    else if (this.styleDirty) {
      this.restyle();
      this.retime();
    }
    const geometry = this.geom;
    if (!geometry) return;
    const style = this.style;
    const progress = this.p;
    if (progress <= 0 || progress >= 1) {
      renderer.clear();
      this.show(progress >= 1 ? 1 : 0);
      return;
    }
    const twoLayers = Boolean(this.revealedLayer);
    const front = waveFront(progress, this.source, geometry.vw, geometry.vh, style, this.focus, this.front);
    const capturing = this.opts.capture !== false;
    const screensIn =
      capturing &&
      this.slots.content.ready &&
      !this.waiting.content &&
      (!twoLayers || (this.slots.revealed.ready && !this.waiting.revealed));
    let gain = 0;
    if (screensIn) {
      if (this.lensAt === null) this.lensAt = time;
      gain = this.lensAt === Number.NEGATIVE_INFINITY ? 1 : smooth(0, LENS_RAMP_MS, time - this.lensAt);
    }
    let floor = 0;
    let same = true;
    let lens = screensIn;
    const floorSpan = FLOOR_FADE_S / this.total;
    if (twoLayers) {
      if (this.mode === null && progress > this.launchPoint && progress < this.clearPoint + floorSpan) {
        this.mode = screensIn ? "lens" : "plain";
      }
      if (this.mode !== null) lens = this.mode === "lens";
      if (lens) {
        same = false;
        if (progress >= this.clearPoint) {
          this.show(1);
          floor = 1 - smooth(this.clearPoint, this.clearPoint + floorSpan, progress);
        } else this.show(0);
      } else {
        gain = 0;
        this.show(front.hasCleared ? 1 : front.launched ? smooth(0.08, 0.7, front.moved) : 0);
      }
    }
    renderer.setSize(geometry.vw, geometry.vh);
    renderer.setBlur(style.blur);
    const lumps = rimLumps(progress * this.total, geometry.vw, geometry.vh, style.cornerRadius, style.rimPulse);
    const dots = this.dots;
    let count = 0;
    if (front.time > 0) {
      const spot = this.spot;
      for (const particle of this.particles) {
        particleAt(particle, front, this.source, style, spot);
        if (spot.a <= 2e-3) continue;
        dots.data[count * 3] = spot.x;
        dots.data[count * 3 + 1] = spot.y;
        dots.data[count * 3 + 2] = Math.floor(particle.size * 10) + Math.min(spot.a, 0.999);
        count++;
      }
    }
    dots.count = count;
    const frame = this.frame;
    frame.floor = floor;
    frame.gain = gain;
    frame.same = same;
    renderer.render(front, style, lumps, dots, frame);
    if (capturing) this.chase();
  }

  private chase() {
    for (const slot of this.needed()) {
      const state = this.slots[slot];
      if (state.busy || state.broken) continue;
      if (this.waiting[slot] || !state.ready) void this.capture(slot);
    }
  }

  private show(progress: number) {
    if (progress === this.shown) return;
    this.shown = progress;
    const revealed = this.revealedLayer;
    if (!revealed) setLayerVisibility(this.content, 1, true);
    else {
      const second = progress > 0.5;
      setLayerVisibility(this.content, progress >= 1 ? 0 : 1, !second);
      setLayerVisibility(revealed, progress, second);
    }
    this.flush();
  }

  private ensureRenderer() {
    if (this.renderer) return this.renderer.lost ? null : this.renderer;
    if (this.failed || this.destroyed) return null;
    const canvas = document.createElement("canvas");
    canvas.setAttribute("data-dw-skip", "");
    canvas.setAttribute("aria-hidden", "true");
    const style = canvas.style;
    style.position = "absolute";
    style.left = "0";
    style.top = "0";
    style.width = "100%";
    style.height = "100%";
    style.pointerEvents = "none";
    style.zIndex = "1";
    style.display = "none";
    const renderer = new WaveRenderer(canvas, { alpha: true });
    if (!renderer.ok) {
      this.failed = true;
      return null;
    }
    const listener = { signal: this.abort.signal };
    canvas.addEventListener(
      "webglcontextlost",
      (event) => {
        event.preventDefault();
        this.slots.content.ready = false;
        this.slots.revealed.ready = false;
        if (this.run) this.finish();
      },
      listener,
    );
    canvas.addEventListener(
      "webglcontextrestored",
      () => {
        if (this.destroyed || this.canvas !== canvas) return;
        this.renderer = new WaveRenderer(canvas, { alpha: true });
        this.primed = false;
        this.slots.content.stale = true;
        this.slots.revealed.stale = true;
        this.scheduleRefresh(true);
      },
      listener,
    );
    this.root.appendChild(canvas);
    this.canvas = canvas;
    this.renderer = renderer;
    this.primed = false;
    this.slots.content.ready = false;
    this.slots.revealed.ready = false;
    this.geomDirty = true;
    this.flush();
    return renderer;
  }

  private dropRenderer() {
    const renderer = this.renderer;
    const canvas = this.canvas;
    this.renderer = null;
    this.canvas = null;
    for (const slot of TWO_SLOTS) {
      const state = this.slots[slot];
      state.ready = false;
      state.stale = true;
      state.canvas = null;
    }
    if (renderer?.ok) {
      renderer.dispose();
      canvas?.getContext("webgl2")?.getExtension("WEBGL_lose_context")?.loseContext();
    }
    canvas?.remove();
    if (!this.destroyed) this.flush();
  }

  private async capture(slot: ScreenSlot) {
    const state = this.slots[slot];
    const layer = slot === "content" ? this.content : this.revealedLayer;
    const renderer = this.renderer;
    if (state.busy || this.destroyed || !layer || !renderer || renderer.lost) return;
    this.flush();
    if (this.geomDirty || !this.geom) this.measure();
    const geometry = this.geom;
    if (!geometry) return;
    const root = this.root;
    const canvas = this.canvas;
    const other = slot === "content" ? this.revealedLayer : this.content;
    const dirty = state.dirty;
    const epoch = this.epoch;
    const began = performance.now();
    state.busy = true;
    let pictured = false;
    try {
      const ignore = (element: Element) =>
        element === canvas || element === other || element.hasAttribute("data-dw-skip");
      const background = backgroundOf(root);
      let picture: TexImageSource;
      const custom = this.opts.capture;
      if (typeof custom === "function") {
        picture = await custom({
          element: root,
          slot,
          width: geometry.width,
          height: geometry.height,
          scale: geometry.pixelScale,
          background,
          ignore,
        });
      } else {
        const flatRoot = {
          "border-radius": "0",
          position: "absolute",
          left: `${-geometry.borderLeft}px`,
          top: `${-geometry.borderTop}px`,
          right: "auto",
          bottom: "auto",
          margin: "0",
          transform: "none",
          translate: "none",
          rotate: "none",
          scale: "none",
          opacity: "1",
          visibility: "visible",
          width: `${geometry.boxWidth}px`,
          height: `${geometry.boxHeight}px`,
          "box-sizing": "border-box",
          "min-width": "0",
          "min-height": "0",
          "max-width": "none",
          "max-height": "none",
        };
        const visibleLayer = { opacity: "1", visibility: "visible" };
        const shot = await snapshot(root, {
          width: geometry.width,
          height: geometry.height,
          scale: geometry.pixelScale,
          background,
          skip: ignore,
          force: (element) => (element === root ? flatRoot : element === layer ? visibleLayer : undefined),
          into: state.canvas ?? undefined,
        });
        state.canvas = shot.canvas;
        picture = shot.canvas;
      }
      if (this.destroyed || this.renderer !== renderer || renderer.lost || epoch !== this.epoch) return;
      renderer.setScreen(picture, geometry.vw, geometry.vh, this.style.blur, slot);
      state.ready = true;
      state.stale = state.dirty !== dirty;
      state.broken = false;
      pictured = true;
    } catch {
      state.broken = true;
    } finally {
      state.busy = false;
      state.last = performance.now();
      state.cost = state.last - began;
    }
    if (this.destroyed) return;
    if ((pictured && (began >= this.runAt || !state.stale)) || state.broken) this.waiting[slot] = false;
    if (this.run) return;
    if (pictured) this.prime();
    this.scheduleRefresh();
  }

  private prime() {
    const renderer = this.renderer;
    const geometry = this.geom;
    if (this.primed || !renderer || renderer.lost || !geometry) return;
    if (!this.needed().every((slot) => this.slots[slot].ready)) return;
    this.primed = true;
    const style = this.style;
    const side = Math.min(geometry.vw, geometry.vh) / 4;
    const source = { x: (geometry.vw - side) / 2, y: (geometry.vh - side) / 2, w: side, h: side };
    const front = waveFront(
      (style.anticipation + style.travel * 0.1) / duration(style),
      source,
      geometry.vw,
      geometry.vh,
      style,
      null,
      this.probe,
    );
    const dots = this.dots.data.length >= 3 ? this.dots : null;
    if (dots) {
      dots.data[0] = geometry.vw / 2;
      dots.data[1] = geometry.vh / 2;
      dots.data[2] = 10.5;
      dots.count = 1;
    }
    renderer.setSize(geometry.vw, geometry.vh);
    renderer.setBlur(style.blur);
    renderer.prime(front, style, rimLumps(0, geometry.vw, geometry.vh, style.cornerRadius, style.rimPulse), dots, {
      floor: 0,
      gain: 1,
      round: true,
      same: !this.revealedLayer,
    });
    if (dots) dots.count = 0;
  }

  private warm() {
    if (this.opts.capture === false) return;
    whenIdle(() => {
      if (this.destroyed || this.run || this.motionless() || !this.ensureRenderer()) return;
      this.refresh();
      this.rest();
    });
  }

  private refresh() {
    if (this.destroyed || this.run || this.opts.capture === false || !this.renderer || this.renderer.lost) return;
    this.flush();
    for (const slot of this.needed()) {
      const state = this.slots[slot];
      if (!this.fresh(slot) && !state.busy && !state.broken) void this.capture(slot);
    }
  }

  private scheduleRefresh(eager = false) {
    if (
      this.destroyed ||
      this.run ||
      this.opts.capture === false ||
      !this.renderer ||
      this.renderer.lost ||
      (!eager && !this.pointerInside && !this.focusInside) ||
      (this.fresh("content") && (!this.revealedLayer || this.fresh("revealed")))
    ) {
      return;
    }
    clearTimeout(this.refreshTimer);
    const cost = Math.max(this.slots.content.cost, this.slots.revealed.cost);
    this.refreshTimer = window.setTimeout(() => whenIdle(() => this.refresh()), Math.max(140, cost * 8));
  }

  private rest() {
    if (this.destroyed) return;
    this.scheduleRefresh();
    clearTimeout(this.releaseTimer);
    if (this.pointerInside || this.focusInside || !this.renderer) return;
    this.releaseTimer = window.setTimeout(() => {
      if (!this.destroyed && !this.run && !this.pointerInside && !this.focusInside) this.dropRenderer();
    }, RELEASE_MS);
  }

  private mark(node: Node | null) {
    if (node && node !== this.root) {
      const element = isElement(node) ? node : node.parentElement;
      const skipped = element?.closest("[data-dw-skip]") ?? null;
      if (skipped && this.root.contains(skipped)) return false;
    }
    const inContent = Boolean(node && this.content.contains(node));
    const inRevealed = Boolean(node && this.revealedLayer?.contains(node));
    if (inContent || !inRevealed) {
      this.slots.content.dirty++;
      this.slots.content.stale = true;
      this.slots.content.broken = false;
    }
    if (!inContent) {
      this.slots.revealed.dirty++;
      this.slots.revealed.stale = true;
      this.slots.revealed.broken = false;
    }
    return true;
  }

  private onMutations(records: MutationRecord[]) {
    let changed = false;
    for (const record of records) {
      const target = record.target;
      if (target === this.canvas) continue;
      if (record.type === "attributes") {
        if (
          (target === this.content || target === this.revealedLayer) &&
          (record.attributeName === "style" ||
            record.attributeName === "inert" ||
            record.attributeName === "aria-hidden")
        ) {
          continue;
        }
      } else if (record.type === "childList" && target === this.root) {
        const onlySkipped = [...record.addedNodes, ...record.removedNodes].every(
          (node) => isElement(node) && node.hasAttribute("data-dw-skip"),
        );
        if (onlySkipped) continue;
      }
      if (this.mark(target)) changed = true;
    }
    if (changed) this.scheduleRefresh();
  }

  private flush() {
    const records = this.observer.takeRecords();
    if (records.length) this.onMutations(records);
  }

  private onResize() {
    this.geomDirty = true;
    if (this.geom && !this.run) this.scheduleRefresh(true);
  }

  private listen() {
    const root = this.root;
    const passive = { signal: this.abort.signal, passive: true };
    const capturing = { ...passive, capture: true };
    const markEvent = (event: Event) => {
      if (this.mark(nodeOf(event.target))) this.scheduleRefresh();
    };
    root.addEventListener(
      "pointerdown",
      (event) => {
        const target = event.target;
        const pressed = target instanceof Element ? target.closest(SOURCE_SELECTOR) : null;
        this.press = {
          element: pressed && root.contains(pressed) ? pressed : null,
          x: event.clientX,
          y: event.clientY,
          time: performance.now(),
        };
      },
      capturing,
    );
    root.addEventListener(
      "pointerenter",
      () => {
        this.pointerInside = true;
        clearTimeout(this.releaseTimer);
        if (!this.renderer && !this.run && this.opts.capture !== false) this.warm();
        else this.scheduleRefresh();
      },
      passive,
    );
    root.addEventListener(
      "pointerleave",
      () => {
        this.pointerInside = false;
        if (!this.run) this.rest();
      },
      passive,
    );
    root.addEventListener("pointerover", markEvent, passive);
    root.addEventListener("pointerout", markEvent, passive);
    root.addEventListener(
      "focusin",
      (event) => {
        this.focusInside = true;
        clearTimeout(this.releaseTimer);
        markEvent(event);
      },
      passive,
    );
    root.addEventListener(
      "focusout",
      (event) => {
        const next = nodeOf(event.relatedTarget);
        this.focusInside = Boolean(next && root.contains(next));
        markEvent(event);
        if (!this.focusInside && !this.run) this.rest();
      },
      passive,
    );
    for (const type of ["input", "change", "transitionend", "animationend"])
      root.addEventListener(type, markEvent, passive);
    root.addEventListener("scroll", markEvent, capturing);
    root.addEventListener(
      "load",
      (event) => {
        this.mark(nodeOf(event.target));
        this.scheduleRefresh(true);
      },
      capturing,
    );
    document.fonts?.addEventListener(
      "loadingdone",
      () => {
        forgetFontFaces();
        this.mark(null);
        this.scheduleRefresh(true);
      },
      passive,
    );
  }
}
