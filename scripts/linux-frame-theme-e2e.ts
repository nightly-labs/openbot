import assert from "node:assert/strict";
import { type ChildProcess, spawn, spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createInterface } from "node:readline";
import { APP_THEME_PALETTE_COLORS } from "@openbot/contracts/app-appearance";
import { Schema } from "effect";
import { withoutElectronRuntimeFlags } from "./electron-spawn-env";

const ROOT = resolve(import.meta.dirname, "..");
const OUT = join(ROOT, ".openbot-build", "linux-frame-theme-e2e");
const PREFERENCE_FILE = "openbot-appearance-preference-v1.json";
const RUN_TIMEOUT_MS = 60_000;

interface SavedPreference {
  version: 1;
  appearance: "light" | "dark";
  palette: string | null;
  themeChosen: boolean;
}

const CaseReport = Schema.Struct({
  x11Windows: Schema.Boolean,
  steps: Schema.Array(
    Schema.Struct({
      name: Schema.String,
      expected: Schema.NullOr(Schema.String),
      actual: Schema.NullOr(Schema.String),
    }),
  ),
  passed: Schema.Boolean,
});
const decodeCaseReport = Schema.decodeUnknownSync(Schema.fromJsonString(CaseReport));

interface Case {
  name: string;
  preference: SavedPreference;
  darkPalette: boolean;
  expectStart: "dark" | "none";
}

const CASES: Case[] = [
  {
    name: "saved-light",
    preference: { version: 1, appearance: "light", palette: null, themeChosen: true },
    darkPalette: false,
    expectStart: "none",
  },
  {
    name: "saved-dark",
    preference: { version: 1, appearance: "dark", palette: null, themeChosen: true },
    darkPalette: false,
    expectStart: "dark",
  },
  {
    name: "saved-light-with-dark-palette",
    preference: { version: 1, appearance: "light", palette: "night", themeChosen: true },
    darkPalette: true,
    expectStart: "dark",
  },
];

function exited(child: ChildProcess): Promise<number | null> {
  return new Promise((done) => {
    if (child.exitCode !== null || child.signalCode !== null) return done(child.exitCode);
    child.once("exit", (code) => done(code));
  });
}

async function startXvfb(): Promise<{ display: string; server: ChildProcess }> {
  const server = spawn("Xvfb", ["-displayfd", "1", "-screen", "0", "1280x800x24", "-nolisten", "tcp"], {
    stdio: ["ignore", "pipe", "ignore"],
  });
  const output = server.stdout;
  assert.ok(output, "Xvfb has a stdout pipe");
  const display = await new Promise<string>((done, fail) => {
    const timer = setTimeout(() => fail(new Error("Xvfb did not report a display.")), RUN_TIMEOUT_MS);
    createInterface({ input: output }).once("line", (line) => {
      clearTimeout(timer);
      done(`:${line.trim()}`);
    });
    server.once("error", fail);
  });
  return { display, server };
}

function buildHarness(): string {
  const bundle = join(OUT, "harness", "harness.cjs");
  const build = spawnSync(process.execPath, [
    "build",
    join(ROOT, "scripts", "linux-frame-theme-electron.ts"),
    "--target=node",
    "--format=cjs",
    "--external=electron",
    "--external=koffi",
    `--outfile=${bundle}`,
  ]);
  assert.equal(build.status, 0, `bun build failed: ${build.stderr.toString()}`);
  return bundle;
}

async function runCase(
  entry: Case,
  bundle: string,
  display: string,
  root: string,
): Promise<typeof CaseReport.Type & { case: string }> {
  const userData = join(root, entry.name);
  await mkdir(join(userData, "themes"), { recursive: true });
  const preferenceFile = join(userData, PREFERENCE_FILE);
  await writeFile(preferenceFile, JSON.stringify(entry.preference));
  if (entry.darkPalette) {
    const colors = Object.fromEntries(APP_THEME_PALETTE_COLORS.map((key) => [key, "#101010"]));
    await writeFile(
      join(userData, "themes", "night.json"),
      JSON.stringify({ name: "Night", appearance: "dark", colors }),
    );
  }
  const report = join(OUT, `${entry.name}.json`);
  const environment: NodeJS.ProcessEnv = {
    ...withoutElectronRuntimeFlags(process.env),
    DISPLAY: display,
    XDG_SESSION_TYPE: "x11",
  };
  delete environment.WAYLAND_DISPLAY;
  const electron = join(
    ROOT,
    "node_modules",
    "electron",
    "dist",
    readFileSync(join(ROOT, "node_modules", "electron", "path.txt"), "utf8").trim(),
  );
  const child = spawn(
    electron,
    [
      bundle,
      "--no-sandbox",
      "--ozone-platform=x11",
      `--user-data=${userData}`,
      `--preference-file=${preferenceFile}`,
      `--expect-start=${entry.expectStart}`,
      `--report=${report}`,
    ],
    { env: environment, stdio: "ignore" },
  );
  const timer = setTimeout(() => child.kill("SIGKILL"), RUN_TIMEOUT_MS);
  const code = await exited(child);
  clearTimeout(timer);
  assert.ok(existsSync(report), `${entry.name}: Electron wrote no report (exit ${code}).`);
  return { case: entry.name, ...decodeCaseReport(readFileSync(report, "utf8")) };
}

async function main(): Promise<void> {
  if (process.platform !== "linux") {
    process.stdout.write("SKIP: Linux only\n");
    return;
  }
  await rm(OUT, { recursive: true, force: true });
  await mkdir(OUT, { recursive: true });
  const root = await mkdtemp(join(tmpdir(), "openbot-frame-theme-"));
  const { display, server } = await startXvfb();
  try {
    const bundle = buildHarness();
    const results = [];
    for (const entry of CASES) results.push(await runCase(entry, bundle, display, root));
    const passed = results.every((result) => result.passed);
    await writeFile(join(OUT, "report.json"), `${JSON.stringify({ display, passed, results }, null, 2)}\n`);
    assert.ok(passed, `The title bar theme did not follow the app theme: see ${join(OUT, "report.json")}`);
    process.stdout.write(`PASS: ${join(OUT, "report.json")}\n`);
  } finally {
    server.kill("SIGTERM");
    await exited(server);
    await rm(root, { recursive: true, force: true });
  }
}

await main();
