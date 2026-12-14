import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { sourceText } from "@openbot/i18n/source";
import { Effect } from "effect";
import { type CaptureImage, ScreenCapturer } from "../src/main/screen-capture";

interface Size {
  width: number;
  height: number;
}

interface Display {
  id: number;
  label: string;
  bounds: { x: number; y: number; width: number; height: number };
  scaleFactor: number;
}

function image(size: Size): CaptureImage {
  const captured: CaptureImage = {
    isEmpty: () => size.width === 0 || size.height === 0,
    getSize: () => size,
    crop: () => captured,
    resize: () => captured,
    toPNG: () => new Uint8Array([1]),
  };
  return captured;
}

function display(id: number, x: number, width: number, height: number): Display {
  return { id, label: `Display ${id}`, bounds: { x, y: 0, width, height }, scaleFactor: 1 };
}

const wide = [display(1, 0, 2560, 1440), display(2, 2560, 1920, 1200), display(3, 4480, 1080, 1920)];
const same = [display(1, 0, 1920, 1080), display(2, 1920, 2560, 1440)];

interface Case {
  name: string;
  displays: Display[];
  target: number;
  displayId: string;
  thumbnail: Size;
  waylandSession: boolean;
  output: "attachment" | "selection";
  expected: "captured" | "monitor" | "failed";
}

const cases: Case[] = [
  {
    name: "one display, empty display id",
    displays: [display(1, 0, 1920, 1080)],
    target: 1,
    displayId: "",
    thumbnail: { width: 1920, height: 1080 },
    waylandSession: true,
    output: "selection",
    expected: "captured",
  },
  {
    name: "unique shape under the pointer",
    displays: wide,
    target: 2,
    displayId: "",
    thumbnail: { width: 1920, height: 1200 },
    waylandSession: true,
    output: "selection",
    expected: "captured",
  },
  {
    name: "unique shape with rounding",
    displays: wide,
    target: 1,
    displayId: "",
    thumbnail: { width: 2559, height: 1440 },
    waylandSession: true,
    output: "selection",
    expected: "captured",
  },
  {
    name: "another monitor picked",
    displays: wide,
    target: 1,
    displayId: "",
    thumbnail: { width: 1080, height: 1920 },
    waylandSession: true,
    output: "selection",
    expected: "monitor",
  },
  {
    name: "monitors of the same shape",
    displays: same,
    target: 1,
    displayId: "",
    thumbnail: { width: 1920, height: 1080 },
    waylandSession: true,
    output: "selection",
    expected: "monitor",
  },
  {
    name: "agent capture keeps the old rule",
    displays: wide,
    target: 2,
    displayId: "",
    thumbnail: { width: 1920, height: 1200 },
    waylandSession: true,
    output: "attachment",
    expected: "failed",
  },
  {
    name: "X11 session keeps the old rule",
    displays: wide,
    target: 2,
    displayId: "",
    thumbnail: { width: 1920, height: 1200 },
    waylandSession: false,
    output: "selection",
    expected: "failed",
  },
  {
    name: "empty image",
    displays: wide,
    target: 2,
    displayId: "",
    thumbnail: { width: 0, height: 0 },
    waylandSession: true,
    output: "selection",
    expected: "failed",
  },
  {
    name: "matching display id",
    displays: same,
    target: 2,
    displayId: "2",
    thumbnail: { width: 2560, height: 1440 },
    waylandSession: true,
    output: "attachment",
    expected: "captured",
  },
];

async function run(test: Case): Promise<Case["expected"]> {
  const capturer = new ScreenCapturer({
    platform: "linux",
    screenAccess: () => "granted",
    displays: () => test.displays,
    primaryDisplayId: () => 1,
    waylandSession: test.waylandSession,
    getSources: async () => [
      { id: "screen:1:0", name: "Screen", display_id: test.displayId, thumbnail: image(test.thumbnail) },
    ],
  });
  const result = await Effect.runPromise(
    Effect.result(capturer.capture({ target: "screen", displayId: String(test.target) }, test.output)),
  );
  if (result._tag === "Success") return "captured";
  return result.failure.reason === sourceText("error.agent.screenCaptureMonitorUnknown") ? "monitor" : "failed";
}

const results = [];
for (const test of cases) results.push({ name: test.name, expected: test.expected, actual: await run(test) });
const out = resolve(import.meta.dirname, "../.openbot-build/screen-capture-portal-e2e");
mkdirSync(out, { recursive: true });
const passed = results.every(({ expected, actual }) => expected === actual);
writeFileSync(resolve(out, "report.json"), `${JSON.stringify({ passed, results }, null, 2)}\n`);
for (const { name, expected, actual } of results)
  process.stdout.write(`${expected === actual ? "ok" : "FAIL"} ${name}: ${actual}\n`);
assert.ok(passed, `See ${out}/report.json`);
