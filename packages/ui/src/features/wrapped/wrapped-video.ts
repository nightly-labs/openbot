import { type Mp4Sample, writeMp4 } from "./wrapped-mp4";

export interface WrappedVideoText {
  kicker: string;
  messagesLabel: string;
  weeks: string;
  revealKicker: string;
  title: string;
  line: string;
  facts: readonly string[];
  site: string;
}

interface WrappedVideoLook {
  start: string;
  middle: string;
  end: string;
  ink: string;
  font: string;
  direction: CanvasDirection;
}

export interface WrappedVideoInput {
  text: WrappedVideoText;
  messages: number;
  formatCount: (value: number) => string;
  daily: readonly number[];
  weeks: readonly boolean[];
  look: WrappedVideoLook;
}

export interface WrappedVideoFormat {
  mimeType: string;
  extension: "mp4" | "webm";
}

interface Scene {
  start: number;
  end: number;
}

interface RecordOptions {
  onProgress: (progress: number) => void;
  signal: AbortSignal;
}

const WIDTH = 1080;
const HEIGHT = 1920;
const CENTER = WIDTH / 2;
const TEXT_WIDTH = 900;
const FRAMES_PER_SECOND = 30;
const BITS_PER_SECOND = 10_000_000;
const DURATION = 15;
const FRAME_COUNT = DURATION * FRAMES_PER_SECOND;
const KEY_FRAME_INTERVAL = FRAMES_PER_SECOND * 2;
const ENCODER_QUEUE = 2;
const ENCODER_CODECS = ["avc1.640028", "avc1.4d0028", "avc1.420028"];
const FADE_IN = 0.45;
const FADE_OUT = 0.35;

const SCENES = {
  intro: { start: 0, end: 2.6 },
  messages: { start: 2.6, end: 6 },
  weeks: { start: 6, end: 9 },
  reveal: { start: 9, end: 11.8 },
  end: { start: 11.8, end: DURATION },
} as const satisfies Record<string, Scene>;

const VIDEO_FORMATS: readonly WrappedVideoFormat[] = [
  { mimeType: "video/mp4;codecs=avc1.640028", extension: "mp4" },
  { mimeType: "video/mp4;codecs=avc1", extension: "mp4" },
  { mimeType: "video/mp4", extension: "mp4" },
  { mimeType: "video/webm;codecs=vp9", extension: "webm" },
  { mimeType: "video/webm", extension: "webm" },
];

export function wrappedVideoFormat(): WrappedVideoFormat | null {
  if (typeof MediaRecorder === "undefined" || typeof HTMLCanvasElement.prototype.captureStream !== "function") {
    return null;
  }
  return VIDEO_FORMATS.find((format) => MediaRecorder.isTypeSupported(format.mimeType)) ?? null;
}

function clamp(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function easeOutCubic(progress: number): number {
  return 1 - (1 - clamp(progress)) ** 3;
}

function easeOutBack(progress: number): number {
  const value = clamp(progress) - 1;
  return 1 + 2.7 * value ** 3 + 1.7 * value ** 2;
}

function progressIn(scene: Scene, time: number, delay = 0, length = 0.8): number {
  return clamp((time - scene.start - delay) / length);
}

function sceneAlpha(scene: Scene, time: number, holds: boolean): number {
  const enter = clamp((time - scene.start) / FADE_IN);
  const exit = holds ? 1 : clamp((scene.end - time) / FADE_OUT);
  return Math.min(enter, exit);
}

function wrapLines(context: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const lines: string[] = [];
  let line = "";
  const push = (piece: string, separator: string) => {
    const candidate = line ? `${line}${separator}${piece}` : piece;
    if (!line || context.measureText(candidate).width <= maxWidth) {
      line = candidate;
      return;
    }
    lines.push(line);
    line = piece;
  };
  for (const word of text.split(" ")) {
    if (context.measureText(word).width <= maxWidth) {
      push(word, " ");
      continue;
    }
    for (const [index, character] of Array.from(word).entries()) push(character, index === 0 ? " " : "");
  }
  if (line) lines.push(line);
  return lines;
}

function font(look: WrappedVideoLook, weight: number, size: number): string {
  return `${weight} ${size}px ${look.font}`;
}

function drawRising(
  context: CanvasRenderingContext2D,
  lines: readonly string[],
  top: number,
  lineHeight: number,
  progress: (index: number) => number,
) {
  for (const [index, line] of lines.entries()) {
    const step = progress(index);
    context.save();
    context.globalAlpha *= clamp(step * 1.4);
    context.translate(0, (1 - easeOutCubic(step)) * 80);
    context.fillText(line, CENTER, top + index * lineHeight);
    context.restore();
  }
}

function drawBackground(context: CanvasRenderingContext2D, look: WrappedVideoLook, time: number) {
  const angle = time * 0.18;
  const reach = Math.hypot(WIDTH, HEIGHT) / 2;
  const dx = Math.cos(angle) * reach;
  const dy = Math.sin(angle) * reach;
  const gradient = context.createLinearGradient(CENTER - dx, HEIGHT / 2 - dy, CENTER + dx, HEIGHT / 2 + dy);
  gradient.addColorStop(0, look.start);
  gradient.addColorStop(0.55, look.middle);
  gradient.addColorStop(1, look.end);
  context.fillStyle = gradient;
  context.fillRect(0, 0, WIDTH, HEIGHT);
  const glows = [
    { x: 0.2 + 0.12 * Math.sin(time * 0.7), y: 0.22 + 0.08 * Math.cos(time * 0.5), radius: 620 },
    { x: 0.85 + 0.1 * Math.cos(time * 0.6), y: 0.78 + 0.1 * Math.sin(time * 0.8), radius: 720 },
  ];
  for (const glow of glows) {
    const x = glow.x * WIDTH;
    const y = glow.y * HEIGHT;
    const light = context.createRadialGradient(x, y, 0, x, y, glow.radius);
    light.addColorStop(0, "rgb(255 255 255 / 0.28)");
    light.addColorStop(1, "rgb(255 255 255 / 0)");
    context.fillStyle = light;
    context.fillRect(0, 0, WIDTH, HEIGHT);
  }
}

function drawFooter(context: CanvasRenderingContext2D, input: WrappedVideoInput, time: number) {
  context.save();
  context.globalAlpha = 0.85 * clamp(time / FADE_IN);
  context.font = font(input.look, 700, 44);
  context.fillText(input.text.site, CENTER, HEIGHT - 120);
  context.restore();
}

function drawIntro(context: CanvasRenderingContext2D, input: WrappedVideoInput, time: number) {
  const scene = SCENES.intro;
  context.globalAlpha = sceneAlpha(scene, time, false);
  const pulse = easeOutCubic(progressIn(scene, time, 0, 1.6));
  context.save();
  context.globalAlpha *= 0.35 * (1 - pulse);
  context.lineWidth = 10;
  context.strokeStyle = input.look.ink;
  context.beginPath();
  context.arc(CENTER, HEIGHT / 2, 160 + pulse * 520, 0, Math.PI * 2);
  context.stroke();
  context.restore();
  context.font = font(input.look, 800, 132);
  const lines = wrapLines(context, input.text.kicker, TEXT_WIDTH);
  const lineHeight = 150;
  const top = HEIGHT / 2 - ((lines.length - 1) * lineHeight) / 2 + 44;
  drawRising(context, lines, top, lineHeight, (index) => progressIn(scene, time, 0.2 + index * 0.18, 0.9));
}

function drawMessages(context: CanvasRenderingContext2D, input: WrappedVideoInput, time: number) {
  const scene = SCENES.messages;
  context.globalAlpha = sceneAlpha(scene, time, false);
  const count = easeOutCubic(progressIn(scene, time, 0.1, 2));
  const pop = easeOutBack(progressIn(scene, time, 0, 0.7));
  context.save();
  context.translate(CENTER, 760);
  context.scale(0.6 + 0.4 * pop, 0.6 + 0.4 * pop);
  context.font = font(input.look, 800, 250);
  context.fillText(input.formatCount(Math.round(input.messages * count)), 0, 0, TEXT_WIDTH);
  context.restore();
  context.save();
  context.globalAlpha *= progressIn(scene, time, 0.4, 0.6);
  context.font = font(input.look, 700, 72);
  context.fillText(input.text.messagesLabel, CENTER, 880, TEXT_WIDTH);
  context.restore();
  const days = input.daily.length;
  if (days === 0) return;
  const peak = Math.max(1, ...input.daily);
  const slot = TEXT_WIDTH / days;
  const barWidth = Math.max(2, slot * 0.7);
  const baseline = 1560;
  const height = 460;
  context.save();
  context.fillStyle = input.look.ink;
  for (const [index, value] of input.daily.entries()) {
    const grow = easeOutCubic(progressIn(scene, time, 0.5 + (index / days) * 1.4, 0.5));
    const barHeight = Math.max(6, (value / peak) * height) * grow;
    context.globalAlpha = sceneAlpha(scene, time, false) * (value > 0 ? 0.9 : 0.25);
    context.beginPath();
    context.roundRect(CENTER - TEXT_WIDTH / 2 + index * slot, baseline - barHeight, barWidth, barHeight, barWidth / 2);
    context.fill();
  }
  context.restore();
}

function drawWeeks(context: CanvasRenderingContext2D, input: WrappedVideoInput, time: number) {
  const scene = SCENES.weeks;
  context.globalAlpha = sceneAlpha(scene, time, false);
  context.font = font(input.look, 800, 104);
  const lines = wrapLines(context, input.text.weeks, TEXT_WIDTH);
  drawRising(context, lines, 640, 120, (index) => progressIn(scene, time, index * 0.15, 0.8));
  const columns = 6;
  const cell = TEXT_WIDTH / columns;
  const radius = cell * 0.34;
  const top = 640 + lines.length * 120 + 60;
  const count = input.weeks.length;
  context.save();
  context.strokeStyle = input.look.ink;
  context.fillStyle = input.look.ink;
  context.lineWidth = 6;
  for (const [index, active] of input.weeks.entries()) {
    const pop = easeOutBack(progressIn(scene, time, 0.5 + (index / Math.max(1, count)) * 1.3, 0.45));
    if (pop <= 0) continue;
    const x = CENTER - TEXT_WIDTH / 2 + (index % columns) * cell + cell / 2;
    const y = top + Math.floor(index / columns) * cell + cell / 2;
    context.globalAlpha = sceneAlpha(scene, time, false) * (active ? 0.95 : 0.3);
    context.beginPath();
    context.arc(x, y, radius * pop, 0, Math.PI * 2);
    if (active) context.fill();
    else context.stroke();
  }
  context.restore();
}

function drawReveal(context: CanvasRenderingContext2D, input: WrappedVideoInput, time: number) {
  const scene = SCENES.reveal;
  context.globalAlpha = sceneAlpha(scene, time, false);
  context.save();
  context.globalAlpha *= progressIn(scene, time, 0, 0.5);
  context.font = font(input.look, 700, 64);
  context.fillText(input.text.revealKicker, CENTER, 700, TEXT_WIDTH);
  context.restore();
  context.font = font(input.look, 800, 136);
  const titleLines = wrapLines(context, input.text.title, TEXT_WIDTH);
  for (const [index, line] of titleLines.entries()) {
    const pop = easeOutBack(progressIn(scene, time, 0.45 + index * 0.2, 0.7));
    context.save();
    context.globalAlpha *= clamp(pop);
    context.translate(CENTER, 880 + index * 150);
    context.scale(0.5 + 0.5 * pop, 0.5 + 0.5 * pop);
    context.fillText(line, 0, 0);
    context.restore();
  }
  context.font = font(input.look, 600, 54);
  const lineTop = 880 + titleLines.length * 150 + 40;
  drawRising(context, wrapLines(context, input.text.line, TEXT_WIDTH), lineTop, 70, (index) =>
    progressIn(scene, time, 1.2 + index * 0.12, 0.7),
  );
}

function drawEnd(context: CanvasRenderingContext2D, input: WrappedVideoInput, time: number) {
  const scene = SCENES.end;
  context.globalAlpha = sceneAlpha(scene, time, true);
  context.font = font(input.look, 700, 56);
  drawRising(context, [input.text.kicker], 520, 0, () => progressIn(scene, time, 0, 0.7));
  context.font = font(input.look, 800, 124);
  const titleLines = wrapLines(context, input.text.title, TEXT_WIDTH);
  drawRising(context, titleLines, 700, 140, (index) => progressIn(scene, time, 0.2 + index * 0.15, 0.8));
  context.font = font(input.look, 700, 50);
  const factTop = 700 + titleLines.length * 140 + 80;
  for (const [index, fact] of input.text.facts.entries()) {
    const step = progressIn(scene, time, 0.6 + index * 0.2, 0.7);
    const width = Math.min(TEXT_WIDTH, context.measureText(fact).width + 96);
    const y = factTop + index * 130;
    context.save();
    context.globalAlpha *= clamp(step * 1.4);
    context.translate(0, (1 - easeOutCubic(step)) * 60);
    context.save();
    context.globalAlpha *= 0.14;
    context.fillStyle = input.look.ink;
    context.beginPath();
    context.roundRect(CENTER - width / 2, y - 66, width, 100, 50);
    context.fill();
    context.restore();
    context.fillText(fact, CENTER, y, TEXT_WIDTH - 96);
    context.restore();
  }
}

function drawWrappedVideoFrame(context: CanvasRenderingContext2D, input: WrappedVideoInput, time: number) {
  context.save();
  drawBackground(context, input.look, time);
  context.fillStyle = input.look.ink;
  context.textAlign = "center";
  context.textBaseline = "alphabetic";
  context.direction = input.look.direction;
  const scenes = [
    [SCENES.intro, drawIntro],
    [SCENES.messages, drawMessages],
    [SCENES.weeks, drawWeeks],
    [SCENES.reveal, drawReveal],
    [SCENES.end, drawEnd],
  ] as const;
  for (const [scene, draw] of scenes) {
    if (time < scene.start || time > scene.end) continue;
    context.save();
    draw(context, input, time);
    context.restore();
  }
  drawFooter(context, input, time);
  context.restore();
}

async function supportedEncoderConfig(): Promise<VideoEncoderConfig | null> {
  if (typeof VideoEncoder === "undefined" || typeof VideoFrame === "undefined") return null;
  for (const codec of ENCODER_CODECS) {
    const config: VideoEncoderConfig = {
      codec,
      width: WIDTH,
      height: HEIGHT,
      bitrate: BITS_PER_SECOND,
      framerate: FRAMES_PER_SECOND,
      avc: { format: "avc" },
    };
    const support = await VideoEncoder.isConfigSupported(config).catch(() => null);
    if (support?.supported) return config;
  }
  return null;
}

function copyBytes(source: AllowSharedBufferSource): Uint8Array<ArrayBuffer> {
  if (ArrayBuffer.isView(source)) return new Uint8Array(source.buffer, source.byteOffset, source.byteLength).slice();
  return new Uint8Array(source).slice();
}

async function encodeWrappedVideo(input: WrappedVideoInput, options: RecordOptions): Promise<Blob | null> {
  const config = await supportedEncoderConfig();
  if (!config) return null;
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const context = canvas.getContext("2d");
  if (!context) return null;
  const samples: Mp4Sample[] = [];
  let decoderConfig: Uint8Array<ArrayBuffer> | null = null;
  let lastTimestamp = -1;
  let failure: unknown = null;
  let wake = () => {};
  const encoder = new VideoEncoder({
    output: (chunk, metadata) => {
      const description = metadata?.decoderConfig?.description;
      if (description && !decoderConfig) decoderConfig = copyBytes(description);
      if (chunk.timestamp <= lastTimestamp) failure ??= new Error("Video frames are out of order");
      lastTimestamp = chunk.timestamp;
      const data = new Uint8Array(chunk.byteLength);
      chunk.copyTo(data);
      samples.push({ data, key: chunk.type === "key" });
      wake();
    },
    error: (error) => {
      failure ??= error;
      wake();
    },
  });
  encoder.addEventListener("dequeue", () => wake());
  options.signal.addEventListener("abort", () => wake(), { once: true });
  try {
    encoder.configure(config);
    for (let frame = 0; frame < FRAME_COUNT; frame++) {
      options.signal.throwIfAborted();
      if (failure) throw failure;
      drawWrappedVideoFrame(context, input, frame / FRAMES_PER_SECOND);
      const videoFrame = new VideoFrame(canvas, {
        timestamp: Math.round((frame * 1_000_000) / FRAMES_PER_SECOND),
        duration: Math.round(1_000_000 / FRAMES_PER_SECOND),
      });
      encoder.encode(videoFrame, { keyFrame: frame % KEY_FRAME_INTERVAL === 0 });
      videoFrame.close();
      options.onProgress((frame + 1) / FRAME_COUNT);
      while (encoder.state === "configured" && encoder.encodeQueueSize > ENCODER_QUEUE && !options.signal.aborted) {
        await new Promise<void>((resolve) => {
          wake = resolve;
        });
      }
    }
    await encoder.flush();
    options.signal.throwIfAborted();
    if (failure) throw failure;
    if (!decoderConfig || samples.length !== FRAME_COUNT) throw new Error("Video encoding failed");
    return writeMp4({ width: WIDTH, height: HEIGHT, framesPerSecond: FRAMES_PER_SECOND, decoderConfig, samples });
  } finally {
    if (encoder.state !== "closed") encoder.close();
  }
}

export async function recordWrappedVideo(
  input: WrappedVideoInput,
  format: WrappedVideoFormat,
  options: RecordOptions,
): Promise<Blob> {
  if (format.extension === "mp4") {
    const encoded = await encodeWrappedVideo(input, options).catch((error: unknown) => {
      if (options.signal.aborted) throw error;
      return null;
    });
    if (encoded) return encoded;
  }
  options.signal.throwIfAborted();
  return recordInRealTime(input, format, options);
}

function recordInRealTime(input: WrappedVideoInput, format: WrappedVideoFormat, options: RecordOptions): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const canvas = document.createElement("canvas");
    canvas.width = WIDTH;
    canvas.height = HEIGHT;
    const context = canvas.getContext("2d");
    if (!context) {
      reject(new Error("Canvas is not available"));
      return;
    }
    drawWrappedVideoFrame(context, input, 0);
    const stream = canvas.captureStream(FRAMES_PER_SECOND);
    const recorder = new MediaRecorder(stream, { mimeType: format.mimeType, videoBitsPerSecond: BITS_PER_SECOND });
    const chunks: Blob[] = [];
    let failure: Error | null = null;
    const stop = (reason: Error | null) => {
      failure ??= reason;
      if (recorder.state !== "inactive") recorder.stop();
    };
    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) chunks.push(event.data);
    };
    recorder.onerror = () => stop(new Error("Video recording failed"));
    recorder.onstop = () => {
      for (const track of stream.getTracks()) track.stop();
      if (failure) reject(failure);
      else resolve(new Blob(chunks, { type: format.mimeType.split(";")[0] ?? format.mimeType }));
    };
    options.signal.addEventListener("abort", () => stop(new DOMException("Video recording stopped", "AbortError")), {
      once: true,
    });
    recorder.start(1_000);
    const started = performance.now();
    const tick = () => {
      if (recorder.state === "inactive" || failure) return;
      const time = Math.min(DURATION, (performance.now() - started) / 1_000);
      drawWrappedVideoFrame(context, input, time);
      options.onProgress(time / DURATION);
      if (time >= DURATION) stop(null);
      else requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

export function saveWrappedVideo(blob: Blob, format: WrappedVideoFormat) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `openbot-year.${format.extension}`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
