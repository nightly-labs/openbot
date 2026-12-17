import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { BotEngine, dotPulse, EXPRESSION_BY_ID, SHAPE_BY_ID } from "@norbert_bodziony/bloub";
import { PLUSH_SHAPES, PlushBot, type PlushShapeId, tintRamp } from "@norbert_bodziony/bloub/plush";
import { avatarStyleForSeed, bloubAvatarProfile } from "@openbot/brand/bloub-avatar";
import type { AgentSummary } from "@openbot/contracts/ipc";
import { renderToString } from "@solidjs/web";
import { Effect } from "effect";
import type { WebContents } from "electron";
import type { AgentStore } from "../agent-store";
import { browserCall, browserFailure } from "../browser-effects";
import { AVATAR_FPS, type FlatFrame, type MeetAvatar, type PlushEye } from "../meet-avatar-stream";
import { loadAvatarFile } from "./avatar-file";

const AVATAR_WORLD = 1_022;
const IDLE_START = 0.8;
const IDLE_FRAMES = 12 * AVATAR_FPS;
const THINKING_START = 3;
const THINKING_FRAMES = 3 * AVATAR_FPS;
const FLAT_EYE = "#f9f9f9";
const BALL_X = 0.62;
const BALL_Y = -1.3;
const BALL_SCALE = 0.6;
const BALL_FILL = 0.8;
const BALL_OFFSETS = [-0.557, -0.013, 0.532];
const BALL_RADIUS = 0.165;
const BALL_PEAK = 1.25;

type Matrix = readonly [number, number, number, number, number, number];

const IDENTITY: Matrix = [1, 0, 0, 1, 0, 0];

interface Picture {
  source: string;
  size: number;
  round: boolean;
  ramp?: number[];
}

async function drawPicture(picture: Picture) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = picture.size;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Missing canvas context");
  const bytes = Uint8Array.from(atob(picture.source), (char) => char.charCodeAt(0));
  const image = await createImageBitmap(new Blob([bytes]));
  const side = Math.min(image.width, image.height);
  const half = picture.size / 2;
  if (picture.round) {
    context.beginPath();
    context.arc(half, half, half, 0, Math.PI * 2);
    context.clip();
  }
  context.drawImage(
    image,
    (image.width - side) / 2,
    (image.height - side) / 2,
    side,
    side,
    0,
    0,
    picture.size,
    picture.size,
  );
  image.close();
  if (picture.ramp) {
    const pixels = context.getImageData(0, 0, picture.size, picture.size);
    const data = pixels.data;
    for (let i = 0; i < data.length; i += 4) {
      const offset = (data[i] ?? 0) * 3;
      for (let channel = 0; channel < 3; channel++) data[i + channel] = picture.ramp[offset + channel] ?? 0;
    }
    context.putImageData(pixels, 0, 0);
  }
  return canvas.toDataURL();
}

function renderPicture(page: WebContents, picture: Picture) {
  return browserCall(async () => {
    const code = `(${drawPicture})(${JSON.stringify(picture)})`;
    const image = await page.executeJavaScriptInIsolatedWorld(AVATAR_WORLD, [{ code }]);
    if (typeof image !== "string" || !image.startsWith("data:image/png;base64,")) throw new Error("Invalid avatar");
    return image.slice("data:image/png;base64,".length);
  }).pipe(Effect.timeout(5000), Effect.mapError(browserFailure));
}

function round(value: number) {
  return Math.round(value * 1000) / 1000;
}

function compact(path: string) {
  return path.replace(/-?\d+\.\d+/gu, (value) => String(Math.round(Number(value) * 10) / 10));
}

function circle(x: number, y: number, r: number) {
  const [left, right] = [compact(String(x - r)), compact(String(x + r))];
  const [cy, radius] = [compact(String(y)), compact(String(r))];
  return `M${left} ${cy}A${radius} ${radius} 0 1 0 ${right} ${cy}A${radius} ${radius} 0 1 0 ${left} ${cy}Z`;
}

function multiply(m: Matrix, n: Matrix): Matrix {
  return [
    m[0] * n[0] + m[2] * n[1],
    m[1] * n[0] + m[3] * n[1],
    m[0] * n[2] + m[2] * n[3],
    m[1] * n[2] + m[3] * n[3],
    m[0] * n[4] + m[2] * n[5] + m[4],
    m[1] * n[4] + m[3] * n[5] + m[5],
  ];
}

function operation(name: string, values: number[]): Matrix {
  const [a = 0, b, c = 0, d = 0, e = 0, f = 0] = values;
  if (name === "translate") return [1, 0, 0, 1, a, b ?? 0];
  if (name === "scale") return [a, 0, 0, b ?? a, 0, 0];
  if (name === "matrix") return [a, b ?? 0, c, d, e, f];
  if (name === "rotate") {
    const angle = (a * Math.PI) / 180;
    const turn: Matrix = [Math.cos(angle), Math.sin(angle), -Math.sin(angle), Math.cos(angle), 0, 0];
    return multiply(multiply([1, 0, 0, 1, b ?? 0, c], turn), [1, 0, 0, 1, -(b ?? 0), -c]);
  }
  return IDENTITY;
}

function transform(list: string | undefined): Matrix {
  let matrix = IDENTITY;
  for (const [, name = "", args = ""] of (list ?? "").matchAll(/(\w+)\(([^)]*)\)/gu))
    matrix = multiply(
      matrix,
      operation(
        name,
        args
          .split(/[\s,]+/u)
          .filter(Boolean)
          .map(Number),
      ),
    );
  return matrix;
}

function attributes(source: string) {
  return new Map(Array.from(source.matchAll(/([\w:-]+)="([^"]*)"/gu), ([, key = "", value = ""]) => [key, value]));
}

interface PlushNode {
  matrix: Matrix;
  alpha: number;
  mask: number[][] | null;
  eye: PlushEye | null;
  viewport: number[] | null;
  inMask: boolean;
}

function parsePlush(markup: string, pads: string[]) {
  const eyes: PlushEye[] = [];
  const stack: PlushNode[] = [];
  for (const [, closing, tag = "", source = "", selfClosing] of markup.matchAll(/<(\/?)([a-zA-Z]+)([^>]*?)(\/?)>/gu)) {
    if (closing) {
      stack.pop();
      continue;
    }
    const parent = stack.at(-1);
    const attrs = attributes(source);
    const node: PlushNode = {
      matrix: parent ? multiply(parent.matrix, transform(attrs.get("transform"))) : IDENTITY,
      alpha: (parent?.alpha ?? 1) * Number(attrs.get("opacity") ?? 1),
      mask: tag === "g" && attrs.has("mask") ? [] : (parent?.mask ?? null),
      eye: parent?.eye ?? null,
      viewport: parent?.viewport ?? null,
      inMask: tag === "mask" || (parent?.inMask ?? false),
    };
    if (tag === "rect" && node.inMask && node.mask) {
      const size = ["x", "y", "width", "height", "rx"].map((key) => Number(attrs.get(key) ?? 0));
      node.mask.push([...node.matrix, ...size, Number(attrs.get("fill-opacity") ?? 1)].map(round));
    } else if (tag === "g" && !node.inMask && attrs.get("style")?.includes("isolation")) {
      node.eye = { alpha: round(node.alpha), pieces: [], mask: node.mask };
      eyes.push(node.eye);
    } else if (tag === "svg" && node.eye) {
      const box = ["x", "y", "width", "height"].map((key) => Number(attrs.get(key) ?? 0));
      node.viewport = [...box, ...(attrs.get("viewBox") ?? "0 0 1 1").split(/[\s,]+/u).map(Number)];
    } else if (tag === "image" && node.eye && node.viewport) {
      const file = (attrs.get("href") ?? "").split("/").at(-1) ?? "";
      if (!pads.includes(file)) pads.push(file);
      node.eye.pieces.push([pads.indexOf(file), ...[...node.matrix, ...node.viewport].map(round)]);
    }
    if (!selfClosing) stack.push(node);
  }
  return eyes;
}

function flatFrames(engine: BotEngine, start: number, count: number): FlatFrame[] {
  return Array.from({ length: count }, (_, index) => {
    const frame = engine.sample(start + index / AVATAR_FPS);
    return {
      body: compact(frame.bodyPath),
      eyes: frame.eyes.map((eye) => [compact(eye.d), eye.matrix, eye.alpha] as const),
      dots: frame.dots.map((dot) => [circle(dot.x, dot.y, dot.r), dot.opacity] as const),
    };
  });
}

function thinkingBalls() {
  return Array.from({ length: THINKING_FRAMES }, (_, index) =>
    BALL_OFFSETS.map((offset, ball) => {
      const pulse = dotPulse(index / AVATAR_FPS, ball);
      const reach = (BALL_RADIUS * BALL_SCALE * (1 + (BALL_PEAK - 1) * pulse)) / BALL_FILL;
      const x = BALL_X + offset * BALL_SCALE;
      return [(x - reach) * 100, (BALL_Y - reach) * 100, reach * 200, 0.55 + 0.45 * pulse].map(round);
    }),
  );
}

function isPlushShape(shape: string): shape is PlushShapeId {
  return PLUSH_SHAPES.some((plush) => plush === shape);
}

export const meetAvatar = Effect.fn("Meet.avatar")(function* (
  page: WebContents,
  agent: AgentSummary,
  file: ReturnType<AgentStore["resolveAvatar"]>,
) {
  const face = bloubAvatarProfile(agent.avatarSeed, agent.avatarHue, agent.avatarColor);
  const base = { fps: AVATAR_FPS, color: face.color };
  if (file) {
    const photo = yield* loadAvatarFile(file.path, "", null).pipe(
      Effect.flatMap(({ bytes }) =>
        renderPicture(page, { source: Buffer.from(bytes).toString("base64"), size: 632, round: true }),
      ),
      Effect.catch(() => Effect.succeed(null)),
    );
    if (photo) return { ...base, kind: "photo", image: photo } satisfies MeetAvatar;
  }
  const shape = SHAPE_BY_ID.get(face.shape);
  const expression = EXPRESSION_BY_ID.get(face.expression);
  if (!shape || !expression) return yield* browserFailure("Missing avatar face");
  const plushShape = face.shape;
  if (avatarStyleForSeed(agent.avatarSeed) !== "plush" || !isPlushShape(plushShape)) {
    return {
      ...base,
      kind: "flat",
      eye: FLAT_EYE,
      idle: flatFrames(new BotEngine(100, "idle", shape.radii, expression), IDLE_START, IDLE_FRAMES),
      thinking: flatFrames(new BotEngine(100, "thinking", shape.radii, expression), THINKING_START, THINKING_FRAMES),
    } satisfies MeetAvatar;
  }
  const files: string[] = [];
  const idle = yield* browserCall(async () =>
    Array.from({ length: IDLE_FRAMES }, (_, index) =>
      parsePlush(
        renderToString(() =>
          PlushBot({
            size: 316,
            shape: plushShape,
            color: face.color,
            expression,
            frozenAt: IDLE_START + index / AVATAR_FPS,
            assetBase: "",
          }),
        ),
        files,
      ),
    ),
  );
  const assets = join(dirname(createRequire(import.meta.url).resolve("@norbert_bodziony/bloub/plush")), "assets");
  const [body, ball, ...pads] = yield* browserCall(() =>
    Promise.all(
      [`forme-${plushShape}.webp`, "boule.webp", ...files].map((name) => readFile(join(assets, name), "base64")),
    ),
  );
  if (!body || !ball) return yield* browserFailure("Missing avatar picture");
  const ramp = Array.from(tintRamp(face.color));
  const tintedBody = yield* renderPicture(page, { source: body, size: 632, round: false, ramp });
  const tintedBall = yield* renderPicture(page, { source: ball, size: 128, round: false, ramp });
  return {
    ...base,
    kind: "plush",
    body: tintedBody,
    ball: tintedBall,
    pads,
    idle,
    thinking: thinkingBalls(),
  } satisfies MeetAvatar;
});
