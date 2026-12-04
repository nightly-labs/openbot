import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import type { AvatarImageInput } from "@openbot/contracts/ipc";
import { type Browser, chromium } from "playwright-core";

declare global {
  interface Window {
    avatarImage: { normalizeAvatarFile: (file: File) => Promise<AvatarImageInput> };
  }
}

interface SampleSpec {
  name: string;
  width: number;
  height: number;
  frames: number;
  damage: "none" | "truncated" | "trailing" | "frame";
}

interface SampleResult {
  name: string;
  width: number;
  height: number;
  sourceBytes: number;
  outcome: "kept" | "reencoded" | "refused";
  storedBytes: number | null;
  storedMimeType: string | null;
  error: string | null;
}

const ROOT = resolve(import.meta.dirname, "..");
const OUT = resolve(ROOT, ".openbot-build", "avatar-animated-webp");
const ORIGIN = "https://avatar-animated-webp.test";
const SAMPLES: SampleSpec[] = [
  { name: "optimized-square", width: 360, height: 360, frames: 40, damage: "none" },
  { name: "optimized-wide", width: 480, height: 270, frames: 40, damage: "none" },
  { name: "optimized-large-square", width: 640, height: 640, frames: 6, damage: "none" },
  { name: "truncated-square", width: 360, height: 360, frames: 40, damage: "truncated" },
  { name: "trailing-bytes-square", width: 360, height: 360, frames: 40, damage: "trailing" },
  { name: "damaged-frame-square", width: 360, height: 360, frames: 40, damage: "frame" },
];

async function bundle(): Promise<string> {
  const result = await Bun.build({
    entrypoints: [resolve(ROOT, "packages/ui/src/avatar-image.ts")],
    target: "browser",
    format: "esm",
  });
  const [output] = result.outputs;
  assert.ok(result.success && output, "Bundling packages/ui/src/avatar-image.ts failed.");
  return output.text();
}

async function runSample(browser: Browser, script: string, spec: SampleSpec): Promise<SampleResult> {
  const page = await browser.newPage();
  try {
    await page.route(`${ORIGIN}/avatar-image.js`, (route) =>
      route.fulfill({ contentType: "text/javascript", body: script }),
    );
    await page.route(`${ORIGIN}/`, (route) =>
      route.fulfill({
        contentType: "text/html",
        body: '<!doctype html><html><body><script type="module">import * as avatarImage from "/avatar-image.js"; window.avatarImage = avatarImage;</script></body></html>',
      }),
    );
    await page.goto(`${ORIGIN}/`);
    await page.waitForFunction(() => typeof window.avatarImage?.normalizeAvatarFile === "function");
    return await page.evaluate(async (sample) => {
      const littleEndian = (value: number, length: number) =>
        Array.from({ length }, (_, index) => (value >>> (8 * index)) & 0xff);
      const chunk = (fourCC: string, payload: Blob | Uint8Array<ArrayBuffer>) => {
        const size = payload instanceof Blob ? payload.size : payload.byteLength;
        return new Blob([fourCC, Uint8Array.from(littleEndian(size, 4)), payload, new Uint8Array(size % 2)]);
      };
      const encode = (canvas: HTMLCanvasElement) =>
        new Promise<Blob>((done, fail) =>
          canvas.toBlob((blob) => (blob ? done(blob) : fail(new Error("toBlob failed"))), "image/webp", 0.8),
        );
      const bitstream = async (still: Blob) => {
        const bytes = new Uint8Array(await still.arrayBuffer());
        const view = new DataView(bytes.buffer);
        const parts: Blob[] = [];
        for (let offset = 12; offset + 8 <= bytes.byteLength; ) {
          const size = view.getUint32(offset + 4, true);
          const next = offset + 8 + size + (size % 2);
          const fourCC = String.fromCharCode(...bytes.subarray(offset, offset + 4));
          if (fourCC === "ALPH" || fourCC === "VP8 " || fourCC === "VP8L") parts.push(still.slice(offset, next));
          offset = next;
        }
        return new Blob(parts);
      };
      const base = document.createElement("canvas");
      base.width = sample.width;
      base.height = sample.height;
      const baseContext = base.getContext("2d");
      if (!baseContext) throw new Error("No 2D context.");
      for (let index = 0; index < 400; index++) {
        baseContext.fillStyle = `hsl(${(index * 37) % 360} 70% ${30 + (index % 40)}%)`;
        baseContext.beginPath();
        baseContext.arc((index * 97) % sample.width, (index * 61) % sample.height, 6 + (index % 23), 0, 7);
        baseContext.fill();
      }
      const patch = 96;
      const patchX = Math.floor((sample.width - patch) / 4) * 2;
      const patchY = Math.floor((sample.height - patch) / 4) * 2;
      const frames = [
        { x: 0, y: 0, width: sample.width, height: sample.height, data: await bitstream(await encode(base)) },
      ];
      for (let frame = 1; frame < sample.frames; frame++) {
        const canvas = document.createElement("canvas");
        canvas.width = patch;
        canvas.height = patch;
        const context = canvas.getContext("2d");
        if (!context) throw new Error("No 2D context.");
        context.drawImage(base, patchX, patchY, patch, patch, 0, 0, patch, patch);
        context.fillStyle = `hsl(${frame * 9} 90% 55%)`;
        context.beginPath();
        context.arc(patch / 2 + 30 * Math.cos(frame / 3), patch / 2 + 30 * Math.sin(frame / 3), 14, 0, 7);
        context.fill();
        frames.push({ x: patchX, y: patchY, width: patch, height: patch, data: await bitstream(await encode(canvas)) });
      }
      const canvasExtent = [...littleEndian(sample.width - 1, 3), ...littleEndian(sample.height - 1, 3)];
      const body = new Blob([
        chunk("VP8X", Uint8Array.of(0x02, 0, 0, 0, ...canvasExtent)),
        chunk("ANIM", new Uint8Array(6)),
        ...frames.map((frame) =>
          chunk(
            "ANMF",
            new Blob([
              Uint8Array.from([
                ...littleEndian(frame.x / 2, 3),
                ...littleEndian(frame.y / 2, 3),
                ...littleEndian(frame.width - 1, 3),
                ...littleEndian(frame.height - 1, 3),
                ...littleEndian(80, 3),
                0,
              ]),
              frame.data,
            ]),
          ),
        ),
      ]);
      const complete = new Uint8Array(
        await new Blob(["RIFF", Uint8Array.from(littleEndian(body.size + 4, 4)), "WEBP", body]).arrayBuffer(),
      );
      const damageFrame = (bytes: Uint8Array) => {
        const damaged = bytes.slice();
        const header = new TextDecoder("latin1").decode(damaged);
        const frameStart = header.lastIndexOf("VP8 ") + 8;
        damaged.fill(0, frameStart, frameStart + 10);
        return damaged;
      };
      const source =
        sample.damage === "truncated"
          ? complete.slice(0, complete.byteLength - 1024)
          : sample.damage === "trailing"
            ? Uint8Array.from([...complete, ...new Uint8Array(1024)])
            : sample.damage === "frame"
              ? damageFrame(complete)
              : complete;
      const file = new File([source], `${sample.name}.webp`, { type: "image/webp" });
      try {
        const stored = await window.avatarImage.normalizeAvatarFile(file);
        const kept =
          stored.bytes.byteLength === source.byteLength &&
          stored.bytes.every((value, index) => value === source[index]);
        return {
          name: sample.name,
          width: sample.width,
          height: sample.height,
          sourceBytes: source.byteLength,
          outcome: kept ? ("kept" as const) : ("reencoded" as const),
          storedBytes: stored.bytes.byteLength,
          storedMimeType: stored.mimeType,
          error: null,
        };
      } catch (error) {
        return {
          name: sample.name,
          width: sample.width,
          height: sample.height,
          sourceBytes: source.byteLength,
          outcome: "refused" as const,
          storedBytes: null,
          storedMimeType: null,
          error: error instanceof Error ? error.message : String(error),
        };
      }
    }, spec);
  } finally {
    await page.close();
  }
}

async function main(): Promise<void> {
  mkdirSync(OUT, { recursive: true });
  const script = await bundle();
  const browser = await chromium.launch({ headless: true, timeout: 30_000 });
  const results: SampleResult[] = [];
  try {
    for (const spec of SAMPLES) results.push(await runSample(browser, script, spec));
  } finally {
    await browser.close();
  }
  const reportPath = resolve(OUT, "report.json");
  writeFileSync(reportPath, `${JSON.stringify({ createdAt: new Date().toISOString(), results }, null, 2)}\n`);
  const byName = new Map(results.map((result) => [result.name, result]));
  const square = byName.get("optimized-square");
  assert.equal(square?.outcome, "kept", "A square animated WebP within the limits must be stored as it is.");
  assert.equal(square?.storedMimeType, "image/webp");
  assert.ok((square?.sourceBytes ?? 0) <= 512 * 1024, "The square sample must be within 512 KB.");
  for (const name of [
    "optimized-wide",
    "optimized-large-square",
    "truncated-square",
    "trailing-bytes-square",
    "damaged-frame-square",
  ]) {
    assert.notEqual(byName.get(name)?.outcome, "kept", `${name} must not skip the normal processing.`);
  }
  process.stdout.write(`${JSON.stringify(results, null, 2)}\nReport: ${reportPath}\n`);
}

await main();
