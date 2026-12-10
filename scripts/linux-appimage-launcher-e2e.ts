import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { plugin } from "bun";
import { Effect } from "effect";

const OUT = resolve(import.meta.dirname, "../.openbot-build/linux-appimage-launcher-e2e");
const CHILD_ROOT = "OPENBOT_LAUNCHER_E2E_ROOT";

if (process.platform !== "linux") {
  process.stdout.write("Skipped: the AppImage launcher exists only on Linux.\n");
  process.exit(0);
}

const childRoot = process.env[CHILD_ROOT];
if (childRoot === undefined) {
  const root = await mkdtemp(join(tmpdir(), "openbot-launcher-e2e-"));
  const emptyPath = join(root, "no-tools");
  mkdirSync(emptyPath, { recursive: true });
  const child = spawnSync(process.execPath, [import.meta.path], {
    stdio: "inherit",
    env: {
      [CHILD_ROOT]: root,
      HOME: root,
      XDG_CONFIG_HOME: join(root, "config"),
      XDG_DATA_HOME: join(root, "share"),
      PATH: emptyPath,
    },
  });
  await rm(root, { recursive: true, force: true });
  process.exit(child.status ?? 1);
}

plugin({
  name: "linux-appimage-launcher-electron-boundary",
  setup(build) {
    build.module("electron", () => ({
      loader: "object",
      exports: { nativeImage: { createFromPath: () => ({ isEmpty: () => true }) } },
    }));
  },
});

const { installLinuxDesktopEntry } = await import("../src/main/linux-desktop-entry");
const { appImageLauncherFor, retargetAppImageLauncher } = await import("../src/main/linux-appimage-launcher");

const root = childRoot;
const dataDirectory = join(root, "share");
const applications = join(root, "Applications");
const entryPath = join(dataDirectory, "applications", "openbot.desktop");
const launcher = join(dataDirectory, "openbot", "OpenBot.AppImage");
mkdirSync(applications, { recursive: true });

function fakeAppImage(version: string): string {
  const path = join(applications, `OpenBot-${version}-x86_64.AppImage`);
  writeFileSync(path, `#!/bin/sh\necho ${version}\n`);
  chmodSync(path, 0o755);
  return path;
}

function environmentFor(appImage: string): NodeJS.ProcessEnv {
  return { APPIMAGE: appImage, XDG_DATA_HOME: dataDirectory, HOME: root };
}

async function install(appImage: string): Promise<string> {
  const path = await Effect.runPromise(
    installLinuxDesktopEntry({
      platform: "linux",
      environment: environmentFor(appImage),
      iconPath: join(root, "missing-icon.png"),
      isPackaged: true,
      executablePath: join(root, "unused-electron"),
    }).pipe(Effect.orDie),
  );
  assert.equal(path, entryPath);
  return readFileSync(entryPath, "utf8");
}

function execProgram(entry: string): string {
  const exec = /^Exec=(.*) %U$/mu.exec(entry)?.[1];
  assert.ok(exec, "The desktop entry has no Exec line.");
  return exec;
}

function launch(program: string): string {
  const result = spawnSync(program, [], { encoding: "utf8" });
  assert.equal(result.status, 0, `The launcher did not start: ${result.stderr}`);
  return result.stdout.trim();
}

const first = fakeAppImage("1.0.0");
const firstEntry = await install(first);
assert.equal(execProgram(firstEntry), launcher);
assert.equal(launch(execProgram(firstEntry)), "1.0.0");
assert.equal(appImageLauncherFor(environmentFor(first)), launcher);

unlinkSync(first);
const second = fakeAppImage("2.0.0");
retargetAppImageLauncher(second, environmentFor(first));
const launchedAfterUpdate = launch(execProgram(firstEntry));
assert.equal(launchedAfterUpdate, "2.0.0");

const secondEntry = await install(second);
assert.equal(secondEntry, firstEntry);
assert.equal(launch(execProgram(secondEntry)), "2.0.0");

unlinkSync(launcher);
writeFileSync(launcher, "not a link\n");
const fallbackEntry = await install(second);
assert.equal(execProgram(fallbackEntry), second);
assert.equal(readFileSync(launcher, "utf8"), "not a link\n");
assert.equal(appImageLauncherFor(environmentFor(second)), null);

mkdirSync(OUT, { recursive: true });
const report = {
  launcher,
  execBeforeUpdate: execProgram(firstEntry),
  execAfterRestart: execProgram(secondEntry),
  launchedAfterUpdate,
  entryUnchangedAcrossUpdate: secondEntry === firstEntry,
  fallbackExecWhenLauncherIsNotALink: execProgram(fallbackEntry),
};
writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
process.stdout.write(`Linux AppImage launcher E2E passed. Report: ${join(OUT, "report.json")}\n`);
