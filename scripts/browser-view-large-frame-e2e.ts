import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { withoutElectronRuntimeFlags } from "./electron-spawn-env";

const root = resolve(import.meta.dirname, "..");
const output = join(root, ".openbot-build/browser-view-large-frame-e2e");
await mkdir(output, { recursive: true });
const entry = join(output, "browser-view-large-frame.mjs");
const report = join(output, "report.json");
const options = { cwd: root, stdio: "inherit", env: withoutElectronRuntimeFlags(process.env) } as const;
execFileSync(
  process.execPath,
  [
    "build",
    "scripts/browser-view-large-frame-electron.ts",
    "--target=node",
    "--format=esm",
    "--external=electron",
    "--external=quickjs-emscripten-core",
    "--external=@jitl/quickjs-wasmfile-release-sync",
    "--outfile",
    entry,
  ],
  options,
);
execFileSync(
  process.execPath,
  [
    "build",
    "src/main/browser-view-frame-worker.ts",
    "--target=node",
    "--format=esm",
    "--packages=external",
    "--outfile",
    join(output, "browser-view-frame-worker.js"),
  ],
  options,
);
const profile = await mkdtemp(join(tmpdir(), "openbot-browser-frame-"));
try {
  execFileSync(
    join(root, "node_modules/.bin/electron"),
    [...(process.platform === "linux" ? ["--no-sandbox"] : []), entry, profile, report],
    { ...options, timeout: 90_000 },
  );
  const result = JSON.parse(await readFile(report, "utf8"));
  assert.equal(result.run, profile);
  assert.equal(result.status, "passed");
  process.stdout.write(`Passed. See ${report}\n`);
} finally {
  await rm(profile, { recursive: true, force: true });
}
