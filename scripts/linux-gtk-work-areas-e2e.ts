import assert from "node:assert/strict";
import { type ChildProcess, spawn, spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { createInterface } from "node:readline";
import { Schema } from "effect";
import type * as Koffi from "koffi";
import { withoutElectronRuntimeFlags } from "./electron-spawn-env";
import { once, until } from "./linux-above-apps-e2e";

const ROOT = resolve(import.meta.dirname, "..");
const OUT = join(ROOT, ".openbot-build", "linux-gtk-work-areas");
const DISPLAY = ":96";
const SCREEN = { x: 0, y: 0, width: 1280, height: 800 };
const LOWER_PRIMARY = { x: 0, y: 800, width: 1280, height: 800 };
const TALL = { x: 1280, y: 0, width: 1280, height: 1600 };
const XA_ATOM = 4;
const XA_CARDINAL = 6;
const FORMAT_32 = 32;
const PROP_MODE_REPLACE = 0;

type Area = { x: number; y: number; width: number; height: number };

const Rectangle = Schema.Struct({ x: Schema.Number, y: Schema.Number, width: Schema.Number, height: Schema.Number });
const DisplayAreas = Schema.Struct({
  bounds: Rectangle,
  workArea: Rectangle,
  nativeOrigin: Schema.Struct({ x: Schema.Number, y: Schema.Number }),
  scaleFactor: Schema.Number,
});
type DisplayAreas = typeof DisplayAreas.Type;
const decodeAreas = Schema.decodeUnknownSync(
  Schema.fromJsonString(
    Schema.Struct({ electron: Schema.Array(DisplayAreas), overlay: Schema.optional(Schema.Array(DisplayAreas)) }),
  ),
);

interface FakeMutter {
  hints: (hints: { desktop: number; workAreas: readonly Area[]; screenWorkArea: Area; supported: boolean }) => void;
  close: () => void;
}

function openFakeMutter(): FakeMutter {
  const koffi: typeof Koffi = createRequire(import.meta.url)("koffi");
  const x11 = koffi.load("libX11.so.6");
  const openDisplay = x11.func("void *XOpenDisplay(const char *name)");
  const closeDisplay = x11.func("int XCloseDisplay(void *display)");
  const rootWindow = x11.func("unsigned long XDefaultRootWindow(void *display)");
  const internAtom = x11.func("unsigned long XInternAtom(void *display, const char *name, int only_if_exists)");
  const changeProperty = x11.func(
    "int XChangeProperty(void *display, unsigned long window, unsigned long property, unsigned long type, int format, int mode, const void *data, int count)",
  );
  const sync = x11.func("int XSync(void *display, int discard)");
  const display = openDisplay(DISPLAY);
  assert.ok(display, "the test opens the X display");
  const root = rootWindow(display);
  const atom = (name: string) => Number(internAtom(display, name, 0));
  const set = (name: string, type: number, values: readonly number[]) => {
    const data = Buffer.from(BigInt64Array.from(values.map((value) => BigInt(value))).buffer);
    changeProperty(display, root, atom(name), type, FORMAT_32, PROP_MODE_REPLACE, data, values.length);
  };
  const flat = (areas: readonly Area[]) => areas.flatMap(({ x, y, width, height }) => [x, y, width, height]);
  return {
    hints: ({ desktop, workAreas, screenWorkArea, supported }) => {
      const hints = supported ? ["_NET_WORKAREA", "_GTK_WORKAREAS", "_NET_CURRENT_DESKTOP"] : ["_NET_WORKAREA"];
      set("_NET_SUPPORTED", XA_ATOM, hints.map(atom));
      set("_NET_WORKAREA", XA_CARDINAL, flat([screenWorkArea]));
      set(`_GTK_WORKAREAS_D${desktop}`, XA_CARDINAL, flat(workAreas));
      set("_NET_CURRENT_DESKTOP", XA_CARDINAL, [desktop]);
      sync(display, 0);
    },
    close: () => closeDisplay(display),
  };
}

function belowBar(area: Area, bar: number): Area {
  return { ...area, y: area.y + bar, height: area.height - bar };
}

function electronPath(): string {
  return join(
    ROOT,
    "node_modules",
    "electron",
    "dist",
    readFileSync(join(ROOT, "node_modules", "electron", "path.txt"), "utf8").trim(),
  );
}

function buildHarness(): string {
  const bundle = join(OUT, "harness.cjs");
  const build = spawnSync(process.execPath, [
    "build",
    join(ROOT, "scripts", "linux-gtk-work-areas-harness.ts"),
    "--target=node",
    "--format=cjs",
    "--external=electron",
    "--external=koffi",
    `--outfile=${bundle}`,
  ]);
  assert.equal(build.status, 0, `bun build failed: ${build.stderr.toString()}`);
  return bundle;
}

interface Harness {
  child: ChildProcess;
  lines: string[];
  none: () => string | undefined;
}

function startHarness(
  bundle: string,
  environment: NodeJS.ProcessEnv,
  name: string,
  scale: number,
  layout?: readonly { bounds: Area; nativeOrigin: { x: number; y: number }; scaleFactor: number }[],
): Harness {
  const child = spawn(
    electronPath(),
    [
      bundle,
      `--user-data-dir=${join(OUT, `user-data-${name}`)}`,
      "--no-sandbox",
      "--ozone-platform=x11",
      `--force-device-scale-factor=${scale}`,
    ],
    {
      env: layout ? { ...environment, OPENBOT_E2E_LAYOUT: JSON.stringify(layout) } : environment,
      stdio: ["pipe", "pipe", "inherit"],
    },
  );
  const lines: string[] = [];
  let none: string | undefined;
  assert.ok(child.stdout, "the harness has a stdout pipe");
  createInterface({ input: child.stdout }).on("line", (line) => {
    if (line.startsWith("@@workareas ")) lines.push(line.slice(12));
    if (line.startsWith("@@none ")) none = line.slice(7);
  });
  return { child, lines, none: () => none };
}

async function stop(harness: Harness): Promise<void> {
  harness.child.stdin?.end();
  assert.equal(await once(harness.child), 0, "the harness exits cleanly");
}

function only(displays: readonly DisplayAreas[] | undefined, at: (display: DisplayAreas) => boolean): DisplayAreas {
  const found = displays?.filter(at) ?? [];
  assert.equal(found.length, 1, "exactly one display matches");
  const [display] = found;
  assert.ok(display);
  return display;
}

async function main(): Promise<void> {
  if (process.platform !== "linux") {
    process.stdout.write("SKIP: Linux only\n");
    return;
  }
  await rm(OUT, { recursive: true, force: true });
  await mkdir(OUT, { recursive: true });
  const children: ChildProcess[] = [];
  const environment: NodeJS.ProcessEnv = { ...withoutElectronRuntimeFlags(process.env), DISPLAY };
  delete environment.WAYLAND_DISPLAY;
  delete environment.HYPRLAND_INSTANCE_SIGNATURE;
  let fake: FakeMutter | undefined;
  try {
    const xvfb = spawn(
      "Xvfb",
      [DISPLAY, "-screen", "0", `${SCREEN.width}x${SCREEN.height}x24`, "-nolisten", "tcp", "-noreset"],
      { stdio: "ignore" },
    );
    children.push(xvfb);
    await until(() => existsSync(`/tmp/.X11-unix/X${DISPLAY.slice(1)}`), "the X server");
    fake = openFakeMutter();
    const bundle = buildHarness();

    fake.hints({ desktop: 0, workAreas: [belowBar(SCREEN, 32)], screenWorkArea: SCREEN, supported: true });
    const scaleOne = startHarness(bundle, environment, "scale-1", 1);
    children.push(scaleOne.child);
    const withBar = decodeAreas(await until(() => scaleOne.lines[0], "the work area with a GNOME top bar"));
    const [electronDisplay] = withBar.electron;
    assert.deepEqual(
      electronDisplay?.workArea,
      SCREEN,
      "Electron alone uses _NET_WORKAREA, which here keeps the top bar inside the work area",
    );
    assert.deepEqual(
      withBar.overlay?.[0]?.workArea,
      belowBar(SCREEN, 32),
      "the overlay work area starts below the top bar",
    );

    fake.hints({ desktop: 0, workAreas: [belowBar(SCREEN, 48)], screenWorkArea: SCREEN, supported: true });
    const tallerBar = decodeAreas(await until(() => scaleOne.lines[1], "the work area after the top bar changes"));
    assert.deepEqual(
      tallerBar.overlay?.[0]?.workArea,
      belowBar(SCREEN, 48),
      "a top bar change moves the work area without a display change",
    );

    fake.hints({ desktop: 1, workAreas: [belowBar(SCREEN, 64)], screenWorkArea: SCREEN, supported: true });
    const otherWorkspace = decodeAreas(await until(() => scaleOne.lines[2], "the work area on another workspace"));
    assert.deepEqual(
      otherWorkspace.overlay?.[0]?.workArea,
      belowBar(SCREEN, 64),
      "a workspace switch reads the work areas of that workspace",
    );
    await stop(scaleOne);

    fake.hints({ desktop: 0, workAreas: [belowBar(SCREEN, 32)], screenWorkArea: SCREEN, supported: true });
    const scaleTwo = startHarness(bundle, environment, "scale-2", 2);
    children.push(scaleTwo.child);
    const scaled = decodeAreas(await until(() => scaleTwo.lines[0], "the work area at scale 2"));
    assert.equal(scaled.overlay?.[0]?.scaleFactor, 2, "Electron runs at scale 2");
    assert.deepEqual(
      scaled.overlay?.[0]?.workArea,
      { x: 0, y: 16, width: 640, height: 384 },
      "at scale 2 the 32 px top bar takes 16 points",
    );
    await stop(scaleTwo);

    fake.hints({
      desktop: 0,
      workAreas: [belowBar(LOWER_PRIMARY, 32), TALL],
      screenWorkArea: TALL,
      supported: true,
    });
    const layouts = {
      scaleOne: [
        { bounds: LOWER_PRIMARY, nativeOrigin: { x: 0, y: 800 }, scaleFactor: 1 },
        { bounds: TALL, nativeOrigin: { x: 1280, y: 0 }, scaleFactor: 1 },
      ],
      scaleTwo: [
        { bounds: { x: 0, y: 400, width: 640, height: 400 }, nativeOrigin: { x: 0, y: 800 }, scaleFactor: 2 },
        { bounds: { x: 640, y: 0, width: 640, height: 800 }, nativeOrigin: { x: 1280, y: 0 }, scaleFactor: 2 },
      ],
    };
    const twoMonitors = startHarness(bundle, environment, "two-monitors", 1, layouts.scaleOne);
    children.push(twoMonitors.child);
    const lowerPrimary = decodeAreas(await until(() => twoMonitors.lines[0], "the work areas of two monitors"));
    assert.deepEqual(
      only(lowerPrimary.overlay, (display) => display.bounds.x === 0).workArea,
      belowBar(LOWER_PRIMARY, 32),
      "the lower primary monitor gets its own work area below the top bar",
    );
    assert.deepEqual(
      only(lowerPrimary.overlay, (display) => display.bounds.x > 0).workArea,
      TALL,
      "the monitor without a bar keeps its full area",
    );
    await stop(twoMonitors);

    const twoScaled = startHarness(bundle, environment, "two-monitors-scale-2", 2, layouts.scaleTwo);
    children.push(twoScaled.child);
    const lowerPrimaryScaled = decodeAreas(await until(() => twoScaled.lines[0], "two monitors at scale 2"));
    assert.deepEqual(
      only(lowerPrimaryScaled.overlay, (display) => display.bounds.x === 0).workArea,
      { x: 0, y: 416, width: 640, height: 384 },
      "the lower primary monitor at scale 2 matches by its pixel origin",
    );
    assert.deepEqual(
      only(lowerPrimaryScaled.overlay, (display) => display.bounds.x > 0).workArea,
      { x: 640, y: 0, width: 640, height: 800 },
      "the tall monitor at scale 2 keeps its full area",
    );
    await stop(twoScaled);

    fake.hints({ desktop: 0, workAreas: [belowBar(SCREEN, 32)], screenWorkArea: SCREEN, supported: false });
    const unsupported = startHarness(bundle, environment, "unsupported", 1);
    children.push(unsupported.child);
    const withoutHint = decodeAreas(await until(unsupported.none, "the harness without the GTK hint"));
    assert.equal(await once(unsupported.child), 0, "without the hint, OpenBot keeps the Electron work areas");

    const report = {
      singleMonitor: { withBar, tallerBar, otherWorkspace, scaled },
      twoMonitorLayout: { lowerPrimary, lowerPrimaryScaled },
      withoutHint,
      passed: true,
    };
    await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
    process.stdout.write(`PASS: ${join(OUT, "report.json")}\n`);
  } finally {
    fake?.close();
    for (const child of children.reverse()) {
      if (child.exitCode === null && child.signalCode === null) {
        child.kill("SIGTERM");
        await once(child);
      }
    }
  }
}

await main();
