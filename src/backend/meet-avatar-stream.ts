export const AVATAR_FPS = 30;

export interface FlatFrame {
  body: string;
  eyes: (readonly [path: string, matrix: string, alpha: number])[];
  dots: (readonly [path: string, alpha: number])[];
}

export interface PlushEye {
  alpha: number;
  pieces: number[][];
  mask: number[][] | null;
}

interface AvatarBase {
  fps: number;
  color: string;
}

export type MeetAvatar =
  | (AvatarBase & { kind: "photo"; image: string })
  | (AvatarBase & { kind: "flat"; eye: string; idle: FlatFrame[]; thinking: FlatFrame[] })
  | (AvatarBase & {
      kind: "plush";
      body: string;
      ball: string;
      pads: string[];
      idle: PlushEye[][];
      thinking: number[][][];
    });

export interface AvatarSignal {
  level: number;
  thinking: boolean;
}

export async function createAvatarStream(avatar: MeetAvatar, signal: AvatarSignal) {
  const width = 960;
  const height = 540;
  const tick = 1000 / avatar.fps;
  const canvas = (size: number) => {
    const element = document.createElement("canvas");
    element.width = element.height = size;
    const context = element.getContext("2d");
    if (!context) throw new DOMException("Device unavailable", "NotAllowedError");
    return { element, context };
  };
  const display = document.createElement("canvas");
  display.width = 640;
  display.height = 360;
  const context = display.getContext("2d");
  if (!context) throw new DOMException("Device unavailable", "NotAllowedError");
  const layer = canvas(632);
  const eyeLayer = canvas(632);
  const maskLayer = canvas(632);
  const paint = layer.context;
  const decode = (source: string, type: string) =>
    createImageBitmap(new Blob([Uint8Array.from(atob(source), (char) => char.charCodeAt(0))], { type }));
  const bitmaps: ImageBitmap[] = [];
  const bitmap = async (source: string, type = "image/png") => {
    const image = await decode(source, type);
    bitmaps.push(image);
    return image;
  };
  const picture =
    avatar.kind === "photo" ? await bitmap(avatar.image) : avatar.kind === "plush" ? await bitmap(avatar.body) : null;
  const ball = avatar.kind === "plush" ? await bitmap(avatar.ball) : null;
  const pads = avatar.kind === "plush" ? await Promise.all(avatar.pads.map((pad) => bitmap(pad, "image/webp"))) : [];
  const prepare = (frames: FlatFrame[]) =>
    frames.map((frame) => ({
      body: new Path2D(frame.body),
      eyes: frame.eyes.map(([path, matrix, alpha]) => ({
        path: new Path2D(path),
        matrix: new DOMMatrix(matrix),
        alpha,
      })),
      dots: frame.dots.map(([path, alpha]) => ({ path: new Path2D(path), alpha })),
    }));
  const flatIdle = avatar.kind === "flat" ? prepare(avatar.idle) : [];
  const flatThinking = avatar.kind === "flat" ? prepare(avatar.thinking) : [];
  const idleCount = avatar.kind === "photo" ? 0 : avatar.idle.length;
  const thinkingCount = avatar.kind === "photo" ? 0 : avatar.thinking.length;
  const hex = /^#([\da-f]{2})([\da-f]{2})([\da-f]{2})$/iu.exec(avatar.color);
  const rgb = hex
    ? hex
        .slice(1)
        .map((part) => Number.parseInt(part, 16))
        .join(",")
    : "120,130,255";
  const tint = (alpha: number) => `rgba(${rgb},${Math.max(0, Math.min(1, alpha)).toFixed(3)})`;
  let level = 0;
  let transition = 0;
  let time = 0;
  let last = performance.now();

  function clear(target: CanvasRenderingContext2D) {
    target.globalCompositeOperation = "source-over";
    target.globalAlpha = 1;
    target.setTransform(1, 0, 0, 1, 0, 0);
    target.clearRect(0, 0, 632, 632);
  }

  function place(target: CanvasRenderingContext2D, values: number[], offset: number) {
    target.setTransform(2, 0, 0, 2, 316, 316);
    target.transform(
      values[offset] ?? 1,
      values[offset + 1] ?? 0,
      values[offset + 2] ?? 0,
      values[offset + 3] ?? 1,
      values[offset + 4] ?? 0,
      values[offset + 5] ?? 0,
    );
  }

  function plushEye(eye: PlushEye) {
    const target = eyeLayer.context;
    clear(target);
    target.globalCompositeOperation = "lighter";
    for (const piece of eye.pieces) {
      const pad = pads[piece[0] ?? 0];
      if (!pad) continue;
      const [x = 0, y = 0, w = 0, h = 0, sx = 0, sy = 0, sw = 1, sh = 1] = piece.slice(7);
      place(target, piece, 1);
      target.drawImage(pad, sx * pad.width, sy * pad.height, sw * pad.width, sh * pad.height, x, y, w, h);
    }
    if (eye.mask) {
      const mask = maskLayer.context;
      clear(mask);
      mask.fillStyle = "#fff";
      for (const band of eye.mask) {
        const [x = 0, y = 0, w = 0, h = 0, r = 0, alpha = 1] = band.slice(6);
        place(mask, band, 0);
        mask.globalAlpha = alpha;
        mask.beginPath();
        mask.roundRect(x, y, w, h, { x: Math.min(r, w / 2), y: Math.min(r, h / 2) });
        mask.fill();
      }
      target.globalCompositeOperation = "destination-in";
      target.setTransform(1, 0, 0, 1, 0, 0);
      target.drawImage(maskLayer.element, 0, 0);
    }
    paint.setTransform(1, 0, 0, 1, 0, 0);
    paint.globalAlpha = eye.alpha;
    paint.drawImage(eyeLayer.element, 0, 0);
  }

  function plush(index: number, frameIndex: number, thinking: number) {
    if (avatar.kind !== "plush") return;
    clear(paint);
    paint.setTransform(2, 0, 0, 2, 0, 0);
    if (picture) paint.drawImage(picture, 0, 0, 316, 316);
    for (const eye of avatar.idle[index] ?? []) plushEye(eye);
    if (!ball || thinking <= 0) return;
    const frame = avatar.thinking[frameIndex];
    paint.setTransform(2, 0, 0, 2, 316, 316);
    for (const [x = 0, y = 0, size = 0, alpha = 0] of frame ?? []) {
      const grow = 0.5 + 0.5 * thinking;
      const center = size / 2;
      paint.globalAlpha = alpha * thinking;
      paint.drawImage(ball, x + center * (1 - grow), y + center * (1 - grow), size * grow, size * grow);
    }
  }

  function flat(frames: ReturnType<typeof prepare>, index: number) {
    if (avatar.kind !== "flat") return;
    clear(paint);
    const frame = frames[index];
    if (!frame) return;
    paint.setTransform(2, 0, 0, 2, 316, 316);
    paint.fillStyle = avatar.color;
    paint.fill(frame.body);
    paint.save();
    paint.clip(frame.body);
    paint.fillStyle = avatar.eye;
    for (const eye of frame.eyes) {
      paint.save();
      paint.transform(eye.matrix.a, eye.matrix.b, eye.matrix.c, eye.matrix.d, eye.matrix.e, eye.matrix.f);
      paint.globalAlpha = eye.alpha;
      paint.fill(eye.path);
      paint.restore();
    }
    paint.restore();
    paint.fillStyle = avatar.color;
    for (const dot of frame.dots) {
      paint.globalAlpha = dot.alpha;
      paint.fill(dot.path);
    }
  }

  function photo() {
    clear(paint);
    paint.setTransform(2, 0, 0, 2, 0, 0);
    if (picture) paint.drawImage(picture, 0, 0, 316, 316);
  }

  function draw(now: number) {
    if (!context) return;
    const elapsed = Math.max(0, Math.min(2 * tick, now - last));
    last = now;
    time += elapsed;
    const response = signal.level > level ? 280 : 720;
    level += (signal.level - level) * (1 - Math.exp(-elapsed / response));
    signal.level = 0;
    transition = Math.max(0, Math.min(1, transition + ((signal.thinking ? 1 : -1) * elapsed) / 400));
    const mood = transition * transition * (3 - 2 * transition);
    const seconds = time / 1000;
    const cx = width / 2;
    const cy = height / 2 - 6;

    context.setTransform(display.width / width, 0, 0, display.height / height, 0, 0);
    context.globalAlpha = 1;
    context.globalCompositeOperation = "source-over";
    context.fillStyle = "#0b0d12";
    context.fillRect(0, 0, width, height);
    const drift = [
      [cx + Math.sin(seconds / 6.1) * 150, cy + Math.cos(seconds / 7.3) * 70, 430, 0.34],
      [cx - Math.cos(seconds / 8.7) * 260, cy + Math.sin(seconds / 5.9) * 120, 320, 0.16],
      [cx + Math.cos(seconds / 9.4) * 280, cy - Math.sin(seconds / 6.8) * 110, 280, 0.12],
    ] as const;
    for (const [x, y, radius, alpha] of drift) {
      const glow = context.createRadialGradient(x, y, 0, x, y, radius);
      glow.addColorStop(0, tint(alpha));
      glow.addColorStop(1, tint(0));
      context.fillStyle = glow;
      context.fillRect(0, 0, width, height);
    }
    const vignette = context.createRadialGradient(cx, cy, height * 0.35, cx, cy, width * 0.62);
    vignette.addColorStop(0, "rgba(0,0,0,0)");
    vignette.addColorStop(1, "rgba(0,0,0,0.6)");
    context.fillStyle = vignette;
    context.fillRect(0, 0, width, height);

    const shadow = context.createRadialGradient(cx, cy + 172, 0, cx, cy + 172, 120);
    shadow.addColorStop(0, "rgba(0,0,0,0.45)");
    shadow.addColorStop(1, "rgba(0,0,0,0)");
    context.save();
    context.translate(cx, cy + 172);
    context.scale(1, 0.14);
    context.translate(-cx, -(cy + 172));
    context.fillStyle = shadow;
    context.fillRect(cx - 140, cy + 32, 280, 280);
    context.restore();

    const ring = 176;
    const aura = context.createRadialGradient(cx, cy, ring - 24, cx, cy, ring + 70);
    const pulse = 0.5 + 0.5 * Math.sin((seconds * Math.PI * 2) / 1.5);
    aura.addColorStop(0, tint(0.1 + level * 0.24 + mood * pulse * 0.16));
    aura.addColorStop(1, tint(0));
    context.fillStyle = aura;
    context.fillRect(0, 0, width, height);
    context.lineCap = "round";
    context.lineWidth = 3;
    context.strokeStyle = tint(0.14 + level * 0.52);
    context.beginPath();
    context.arc(cx, cy, ring, 0, Math.PI * 2);
    context.stroke();
    if (mood > 0) {
      const turn = seconds * Math.PI;
      context.lineWidth = 4;
      context.strokeStyle = `rgba(255,255,255,${(0.75 * mood).toFixed(3)})`;
      context.beginPath();
      context.arc(cx, cy, ring, turn, turn + Math.PI * 0.55);
      context.stroke();
    }

    const frame = Math.round(time / tick);
    const span = Math.max(1, idleCount * 2 - 2);
    const bounce = frame % span;
    const index = bounce < idleCount ? bounce : span - bounce;
    const unit = avatar.kind === "photo" ? 150 / 158 : avatar.kind === "plush" ? 1.25 : 1.5;
    const scale = unit / 2;
    context.save();
    context.translate(cx, cy);
    context.scale(scale, scale);
    if (avatar.kind === "plush") {
      plush(index, frame % thinkingCount, mood);
      context.drawImage(layer.element, -316, -316);
    } else if (avatar.kind === "flat") {
      if (mood < 1) {
        flat(flatIdle, index);
        context.globalAlpha = 1 - mood;
        context.drawImage(layer.element, -316, -316);
      }
      if (mood > 0 && thinkingCount) {
        flat(flatThinking, frame % thinkingCount);
        context.globalAlpha = mood;
        context.drawImage(layer.element, -316, -316);
      }
    } else {
      photo();
      context.drawImage(layer.element, -316, -316);
    }
    context.restore();
  }

  draw(last);
  const stream = display.captureStream();
  let next = last + tick;
  let timer = window.setTimeout(render, tick);
  function render() {
    const now = performance.now();
    draw(now);
    next += tick;
    if (next <= now) next = now + tick;
    timer = window.setTimeout(render, next - performance.now());
  }
  return {
    stream,
    stop: () => {
      window.clearTimeout(timer);
      for (const track of stream.getTracks()) track.stop();
      for (const image of bitmaps) image.close();
    },
  };
}
