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

import type { Front } from "./wave-front";
import {
  BLUR_FRAGMENT_SHADER,
  COPY_FRAGMENT_SHADER,
  DOT_FRAGMENT_SHADER,
  DOT_VERTEX_SHADER,
  QUAD_VERTEX_SHADER,
  WAVE_FRAGMENT_SHADER,
} from "./wave-shaders";
import type { RGB, WaveStyle } from "./wave-style";

export type ScreenSlot = "content" | "revealed";

export interface DotBuffer {
  data: Float32Array;
  count: number;
}

export interface FrameOptions {
  floor?: number;
  gain?: number;
  round?: boolean;
  same?: boolean;
}

export interface RendererOptions {
  alpha?: boolean;
}

interface Program {
  program: WebGLProgram;
  uniform(name: string): WebGLUniformLocation | null;
}

interface Target {
  tex: WebGLTexture | null;
  fb: WebGLFramebuffer | null;
  w: number;
  h: number;
}

interface Screen {
  sharp: WebGLTexture | null;
  near: Target;
  far: Target;
  w: number;
  h: number;
}

const SCREEN_SAMPLERS = ["uC0", "uC1", "uC2", "uR0", "uR1", "uR2"];
const NEAR_BLUR = 7;
const FIELD_SIZE = 19;
const MAX_PALETTE_COLORS = 9;

function compileShader(gl: WebGL2RenderingContext, type: GLenum, source: string): WebGLShader {
  const kind = type === gl.VERTEX_SHADER ? "vertex" : "fragment";
  const shader = gl.createShader(type);
  if (!shader) throw new Error(`${kind} shader: context lost`);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    throw new Error(`${kind} shader: ${gl.isContextLost() ? "context lost" : gl.getShaderInfoLog(shader)}`);
  }
  return shader;
}

function linkProgram(gl: WebGL2RenderingContext, vertexSource: string, fragmentSource: string): Program {
  const program = gl.createProgram();
  if (!program) throw new Error("link");
  gl.attachShader(program, compileShader(gl, gl.VERTEX_SHADER, vertexSource));
  gl.attachShader(program, compileShader(gl, gl.FRAGMENT_SHADER, fragmentSource));
  gl.bindAttribLocation(program, 0, "aPos");
  gl.bindAttribLocation(program, 0, "aDot");
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) || "link");
  const locations = new Map<string, WebGLUniformLocation | null>();
  return {
    program,
    uniform(name) {
      if (!locations.has(name)) locations.set(name, gl.getUniformLocation(program, name));
      return locations.get(name) ?? null;
    },
  };
}

function sourceSize(source: TexImageSource): { w: number; h: number } {
  if ("naturalWidth" in source) {
    return { w: source.naturalWidth || source.width || 1, h: source.naturalHeight || source.height || 1 };
  }
  if ("videoWidth" in source) {
    return { w: source.videoWidth || source.width || 1, h: source.videoHeight || source.height || 1 };
  }
  if ("displayWidth" in source) return { w: source.displayWidth || 1, h: source.displayHeight || 1 };
  return { w: source.width || 1, h: source.height || 1 };
}

function srgbToOklab(color: RGB): RGB {
  const linear = (channel: number) => {
    const value = channel / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  const red = linear(color[0]);
  const green = linear(color[1]);
  const blue = linear(color[2]);
  const long = Math.cbrt(0.4122214708 * red + 0.5363325363 * green + 0.0514459929 * blue);
  const medium = Math.cbrt(0.2119034982 * red + 0.6806995451 * green + 0.1073969566 * blue);
  const short = Math.cbrt(0.0883024619 * red + 0.2817188376 * green + 0.6299787005 * blue);
  return [
    0.2104542553 * long + 0.793617785 * medium - 0.0040720468 * short,
    1.9779984951 * long - 2.428592205 * medium + 0.4505937099 * short,
    0.0259040371 * long + 0.7827717662 * medium - 0.808675766 * short,
  ];
}

class GlRenderer {
  private readonly quad: WebGLBuffer | null;
  private readonly dots: WebGLBuffer | null;
  private readonly main: Program;
  private readonly blur: Program;
  private readonly copy: Program;
  private readonly dot: Program;
  private screens: Record<ScreenSlot, Screen | null> = { content: null, revealed: null };
  private blank: WebGLTexture | null = null;
  private readonly sizePt = { w: 1, h: 1 };
  private farBlur = -1;
  private readonly field = new Float32Array(FIELD_SIZE);
  private dotsSize = 0;
  private readonly palette = new Float32Array(MAX_PALETTE_COLORS * 3);
  private paletteKey: WaveStyle["palette"] | null = null;
  private readonly ahead = new Float32Array(3);
  private readonly behind = new Float32Array(3);
  private readonly scratches = new Map<string, Target>();

  constructor(
    readonly gl: WebGL2RenderingContext,
    private readonly canvas: HTMLCanvasElement,
    private readonly alpha: boolean,
  ) {
    this.main = linkProgram(gl, QUAD_VERTEX_SHADER, WAVE_FRAGMENT_SHADER);
    this.blur = linkProgram(gl, QUAD_VERTEX_SHADER, BLUR_FRAGMENT_SHADER);
    this.copy = linkProgram(gl, QUAD_VERTEX_SHADER, COPY_FRAGMENT_SHADER);
    this.dot = linkProgram(gl, DOT_VERTEX_SHADER, DOT_FRAGMENT_SHADER);
    this.quad = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    this.dots = gl.createBuffer();
  }

  has(slot: ScreenSlot): boolean {
    return Boolean(this.screens[slot]);
  }

  private texture(width: number, height: number, source: TexImageSource | null, mipmap: boolean) {
    const gl = this.gl;
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    if (source) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mipmap ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (mipmap) gl.generateMipmap(gl.TEXTURE_2D);
    return texture;
  }

  private target(width: number, height: number): Target {
    const gl = this.gl;
    const texture = this.texture(width, height, null, false);
    const framebuffer = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    return { tex: texture, fb: framebuffer, w: width, h: height };
  }

  private drop(target: Target | null) {
    if (!target) return;
    this.gl.deleteTexture(target.tex);
    this.gl.deleteFramebuffer(target.fb);
  }

  private drawQuad(program: Program) {
    const gl = this.gl;
    gl.useProgram(program.program);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  private blurred(
    sharp: WebGLTexture | null,
    width: number,
    height: number,
    sigmaPt: number,
    into: Target | null,
  ): Target {
    const gl = this.gl;
    const pixelsPerPoint = width / this.sizePt.w;
    const sigma = sigmaPt * pixelsPerPoint;
    const factor = Math.max(1, Math.round(sigma / 5));
    const smallWidth = Math.max(1, Math.round(width / factor));
    const smallHeight = Math.max(1, Math.round(height / factor));
    let target = into;
    if (!target || target.w !== smallWidth || target.h !== smallHeight) {
      this.drop(target);
      target = this.target(smallWidth, smallHeight);
    }
    const scratch = this.scratch(smallWidth, smallHeight);
    gl.viewport(0, 0, smallWidth, smallHeight);
    gl.bindFramebuffer(gl.FRAMEBUFFER, target.fb);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, sharp);
    gl.useProgram(this.copy.program);
    gl.uniform1i(this.copy.uniform("uTex"), 0);
    gl.uniform1f(this.copy.uniform("uLod"), Math.log2(factor));
    this.drawQuad(this.copy);
    const smallSigma = sigma / factor;
    gl.useProgram(this.blur.program);
    gl.uniform1i(this.blur.uniform("uTex"), 0);
    gl.uniform1f(this.blur.uniform("uSigma"), Math.max(smallSigma, 0.01));
    gl.bindFramebuffer(gl.FRAMEBUFFER, scratch.fb);
    gl.bindTexture(gl.TEXTURE_2D, target.tex);
    gl.uniform2f(this.blur.uniform("uStep"), 1 / smallWidth, 0);
    this.drawQuad(this.blur);
    gl.bindFramebuffer(gl.FRAMEBUFFER, target.fb);
    gl.bindTexture(gl.TEXTURE_2D, scratch.tex);
    gl.uniform2f(this.blur.uniform("uStep"), 0, 1 / smallHeight);
    this.drawQuad(this.blur);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return target;
  }

  private scratch(width: number, height: number): Target {
    const key = `${width}x${height}`;
    let target = this.scratches.get(key);
    if (!target) {
      target = this.target(width, height);
      this.scratches.set(key, target);
    }
    return target;
  }

  setScreen(source: TexImageSource, widthPt: number, heightPt: number, blurPt: number, slot: ScreenSlot) {
    const gl = this.gl;
    const { w, h } = sourceSize(source);
    this.sizePt.w = widthPt;
    this.sizePt.h = heightPt;
    let screen = this.screens[slot];
    if (screen && (screen.w !== w || screen.h !== h)) {
      this.dropScreen(screen);
      screen = null;
    }
    let sharp: WebGLTexture | null;
    if (screen) {
      sharp = screen.sharp;
      gl.bindTexture(gl.TEXTURE_2D, sharp);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
      gl.generateMipmap(gl.TEXTURE_2D);
    } else {
      sharp = this.texture(w, h, source, true);
    }
    const near = this.blurred(sharp, w, h, NEAR_BLUR, screen?.near ?? null);
    const far = this.blurred(sharp, w, h, Math.max(blurPt, NEAR_BLUR), screen?.far ?? null);
    this.screens[slot] = { sharp, near, far, w, h };
    this.farBlur = blurPt;
  }

  setSize(widthPt: number, heightPt: number) {
    this.sizePt.w = Math.max(widthPt, 1);
    this.sizePt.h = Math.max(heightPt, 1);
  }

  private dropScreen(screen: Screen | null) {
    if (!screen) return;
    this.gl.deleteTexture(screen.sharp);
    this.drop(screen.near);
    this.drop(screen.far);
  }

  setBlur(blurPt: number) {
    if (blurPt === this.farBlur) return;
    this.farBlur = blurPt;
    for (const screen of [this.screens.content, this.screens.revealed]) {
      if (screen) screen.far = this.blurred(screen.sharp, screen.w, screen.h, Math.max(blurPt, NEAR_BLUR), screen.far);
    }
  }

  clear() {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
  }

  private blankTexture(): WebGLTexture | null {
    if (!this.blank) {
      const gl = this.gl;
      this.blank = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, this.blank);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    }
    return this.blank;
  }

  private bindScreens(content: Screen | null, revealed: Screen | null) {
    const gl = this.gl;
    const fallback = content ? null : this.blankTexture();
    for (const [unit, name] of SCREEN_SAMPLERS.entries()) {
      const screen = unit < 3 ? content : revealed;
      const level = unit % 3;
      const texture = screen ? (level === 0 ? screen.sharp : level === 1 ? screen.near.tex : screen.far.tex) : fallback;
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.uniform1i(this.main.uniform(name), unit);
    }
  }

  private fillField(front: Front, energy: number, gravity: number) {
    const field = this.field;
    field[0] = front.ox;
    field[1] = front.oy;
    field[2] = front.spine;
    field[3] = front.radius;
    field[4] = front.squash;
    field[5] = front.time;
    field[6] = energy;
    field[7] = front.swell;
    field[8] = front.width;
    field[9] = front.height;
    field[10] = gravity;
    field[11] = front.glow;
    field[12] = front.clearRadius;
    field[13] = front.rim;
    field[14] = front.tilt;
    field[15] = front.ring ? 1 : 0;
    field[16] = front.hold;
    field[17] = front.launched ? 1 : 0;
    field[18] = front.hairClearRadius;
    return field;
  }

  private updatePalette(palette: WaveStyle["palette"]) {
    const count = Math.min(palette.colors.length, MAX_PALETTE_COLORS);
    if (this.paletteKey !== palette) {
      this.paletteKey = palette;
      for (const [index, color] of palette.colors.slice(0, count).entries()) {
        this.palette.set(srgbToOklab(color), index * 3);
      }
      this.ahead.set(srgbToOklab(palette.ahead));
      this.behind.set(srgbToOklab(palette.behind));
    }
    return count;
  }

  render(front: Front | null, style: WaveStyle, lumps: Float32Array, dots: DotBuffer | null, options: FrameOptions) {
    const content = this.screens.content;
    if (!content && !this.alpha) return;
    if (!front && this.alpha) {
      this.clear();
      return;
    }
    const revealed = options.same ? content : (this.screens.revealed ?? content);
    const gl = this.gl;
    const width = this.canvas.width;
    const height = this.canvas.height;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, width, height);
    gl.disable(gl.BLEND);
    const main = this.main;
    gl.useProgram(main.program);
    this.bindScreens(content, revealed);
    gl.uniform2f(main.uniform("uSize"), this.sizePt.w, this.sizePt.h);
    gl.uniform2f(main.uniform("uPx"), width, height);
    gl.uniform1i(main.uniform("uLive"), front ? 1 : 0);
    if (!front) {
      gl.uniform1i(main.uniform("uRevealed"), 0);
      this.drawQuad(main);
      return;
    }
    const gain = content ? Math.min(Math.max(options.gain ?? 1, 0), 1) : 0;
    const energy = front.energy * gain;
    const gravity = front.gravity * gain;
    gl.uniform1fv(main.uniform("uF"), this.fillField(front, energy, gravity));
    const bending = energy > 0;
    gl.uniform1i(main.uniform("uContent"), front.hasCleared ? 0 : 1);
    gl.uniform1i(main.uniform("uRevealed"), front.launched ? 1 : 0);
    gl.uniform1i(main.uniform("uLens"), bending || gravity > 0 ? 1 : 0);
    gl.uniform1i(main.uniform("uSame"), options.same || revealed === content ? 1 : 0);
    gl.uniform1i(main.uniform("uRound"), options.round ? 1 : 0);
    gl.uniform1f(main.uniform("uFloor"), Math.min(Math.max(options.floor ?? (this.alpha ? 0 : 1), 0), 1));
    gl.uniform1f(main.uniform("uAmplitude"), style.amplitude);
    gl.uniform1f(main.uniform("uLensWidth"), style.lensWidth);
    gl.uniform1f(main.uniform("uAberration"), style.aberration);
    gl.uniform1f(main.uniform("uBlur"), bending ? Math.max(style.blur, NEAR_BLUR) : 0);
    gl.uniform1f(main.uniform("uBlurAhead"), style.blurAhead);
    gl.uniform1f(main.uniform("uBlurBehind"), style.blurBehind);
    gl.uniform1f(main.uniform("uNear"), NEAR_BLUR);
    const colorCount = this.updatePalette(style.palette);
    gl.uniform3fv(main.uniform("uPal"), this.palette);
    gl.uniform1i(main.uniform("uPalCount"), Math.max(colorCount, 1));
    gl.uniform3fv(main.uniform("uAhead"), this.ahead);
    gl.uniform3fv(main.uniform("uBehind"), this.behind);
    gl.uniform1f(main.uniform("uLead"), style.lead);
    gl.uniform1f(main.uniform("uTail"), style.tail);
    gl.uniform1f(main.uniform("uStrength"), style.strength);
    gl.uniform1f(main.uniform("uRimWidth"), style.rimWidth);
    gl.uniform1f(main.uniform("uRimSoftness"), style.rimSoftness);
    gl.uniform1f(main.uniform("uCorner"), style.cornerRadius);
    gl.uniform1f(main.uniform("uUneven"), style.rimUnevenness);
    gl.uniform1f(main.uniform("uPulse"), style.rimPulse);
    gl.uniform1f(main.uniform("uHairW"), style.hairlineWidth);
    gl.uniform1f(main.uniform("uHairO"), style.hairlineOpacity);
    gl.uniform1f(main.uniform("uHairWhite"), style.hairlineWhite);
    gl.uniform3fv(main.uniform("uLumps"), lumps);
    this.drawQuad(main);
    if (dots && dots.count > 0) this.drawDots(style, dots);
  }

  private drawDots(style: WaveStyle, dots: DotBuffer) {
    const gl = this.gl;
    const dot = this.dot;
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(dot.program);
    gl.uniform2f(dot.uniform("uSize"), this.sizePt.w, this.sizePt.h);
    const scale = this.canvas.width / this.sizePt.w;
    gl.uniform1f(dot.uniform("uScale"), scale);
    gl.uniform1f(dot.uniform("uPoint"), Math.ceil((style.particleSize + 1) * scale) + 2);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.dots);
    if (this.dotsSize < dots.data.length) {
      gl.bufferData(gl.ARRAY_BUFFER, dots.data.byteLength, gl.DYNAMIC_DRAW);
      this.dotsSize = dots.data.length;
    }
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, dots.data, 0, dots.count * 3);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.POINTS, 0, dots.count);
    gl.disable(gl.BLEND);
  }

  prime(front: Front, style: WaveStyle, lumps: Float32Array, dots: DotBuffer | null, options: FrameOptions) {
    const gl = this.gl;
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(0, 0, 1, 1);
    this.render(front, style, lumps, dots, options);
    gl.disable(gl.SCISSOR_TEST);
    this.clear();
  }

  dispose() {
    const gl = this.gl;
    this.dropScreen(this.screens.content);
    this.dropScreen(this.screens.revealed);
    this.screens = { content: null, revealed: null };
    if (this.blank) gl.deleteTexture(this.blank);
    this.blank = null;
    for (const target of this.scratches.values()) this.drop(target);
    this.scratches.clear();
    for (const program of [this.main, this.blur, this.copy, this.dot]) gl.deleteProgram(program.program);
    gl.deleteBuffer(this.quad);
    gl.deleteBuffer(this.dots);
  }
}

function createGlRenderer(gl: WebGL2RenderingContext, canvas: HTMLCanvasElement, alpha: boolean) {
  try {
    return new GlRenderer(gl, canvas, alpha);
  } catch {
    return null;
  }
}

export class WaveRenderer {
  readonly ok: boolean;
  private readonly inner: GlRenderer | null;

  constructor(canvas: HTMLCanvasElement, options: RendererOptions = {}) {
    const alpha = Boolean(options.alpha);
    const gl = canvas.getContext("webgl2", {
      antialias: false,
      premultipliedAlpha: true,
      alpha,
      depth: false,
      stencil: false,
      preserveDrawingBuffer: false,
    });
    this.inner = gl ? createGlRenderer(gl, canvas, alpha) : null;
    this.ok = Boolean(this.inner);
  }

  get lost(): boolean {
    return !this.inner || this.inner.gl.isContextLost();
  }

  get maxTextureSize(): number {
    if (!this.inner) return 0;
    return Number(this.inner.gl.getParameter(this.inner.gl.MAX_TEXTURE_SIZE));
  }

  has(slot: ScreenSlot): boolean {
    return this.inner?.has(slot) ?? false;
  }

  setScreen(
    source: TexImageSource,
    widthPt: number,
    heightPt: number,
    blurPt: number,
    slot: ScreenSlot = "content",
  ): void {
    this.inner?.setScreen(source, widthPt, heightPt, blurPt, slot);
  }

  setSize(widthPt: number, heightPt: number): void {
    this.inner?.setSize(widthPt, heightPt);
  }

  setBlur(blurPt: number): void {
    this.inner?.setBlur(blurPt);
  }

  clear(): void {
    this.inner?.clear();
  }

  render(
    front: Front | null,
    style: WaveStyle,
    lumps: Float32Array,
    dots: DotBuffer | null,
    options: FrameOptions = {},
  ): void {
    this.inner?.render(front, style, lumps, dots, options);
  }

  prime(front: Front, style: WaveStyle, lumps: Float32Array, dots: DotBuffer | null, options: FrameOptions = {}): void {
    this.inner?.prime(front, style, lumps, dots, options);
  }

  dispose(): void {
    this.inner?.dispose();
  }
}
