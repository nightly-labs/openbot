import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import { reportsWindowsModuleBlock } from "../src/backend/cli";

const OUT = resolve(import.meta.dirname, "../.openbot-build/windows-module-block-e2e");
const execFileAsync = promisify(execFile);

const BLOCKED_STDERR = [
  "node:internal/modules/cjs/loader:1920",
  "Error: \\\\?\\C:\\cursor\\tree_sitter_runtime_binding.node is not loaded. An Application Control policy has blocked this file.",
  "    at Module._extensions..node (node:internal/modules/cjs/loader:1920:18) {",
  "  code: 'ERR_DLOPEN_FAILED'",
  "}",
].join("\n");
const SIGNATURE_STDERR = BLOCKED_STDERR.replace(
  "An Application Control policy has blocked this file.",
  "Windows cannot verify the digital signature for this file.",
);
const MISSING_DLL_STDERR = BLOCKED_STDERR.replace(
  "An Application Control policy has blocked this file.",
  "The specified module could not be found.",
);

interface Report {
  passed: boolean;
  matcher?: Record<string, boolean>;
  error?: string;
}

const root = await mkdtemp(join(tmpdir(), "openbot-windows-module-block-e2e-"));
const report: Report = { passed: false };

async function namesWindowsBlock(args: string[]): Promise<boolean> {
  const error = await execFileAsync(process.execPath, args).then(
    () => null,
    (cause: unknown) => cause,
  );
  assert.ok(error !== null, "the program fails");
  return reportsWindowsModuleBlock(error);
}

async function versionCheckThatPrints(stderr: string): Promise<boolean> {
  const program = join(root, `cli-${Math.random().toString(36).slice(2)}.mjs`);
  await writeFile(program, `process.stderr.write(${JSON.stringify(stderr)});process.exitCode=1;`);
  return namesWindowsBlock([program, "--version"]);
}

async function realBrokenModule(): Promise<boolean> {
  const addon = join(root, "broken.node");
  await writeFile(addon, "not a native module");
  return namesWindowsBlock(["-e", `require(${JSON.stringify(addon)})`]);
}

try {
  report.matcher = {
    applicationControl: await versionCheckThatPrints(BLOCKED_STDERR),
    signatureCheck: await versionCheckThatPrints(SIGNATURE_STDERR),
    missingDll: await versionCheckThatPrints(MISSING_DLL_STDERR),
    realBrokenModule: await realBrokenModule(),
  };
  assert.deepEqual(
    report.matcher,
    { applicationControl: true, signatureCheck: true, missingDll: false, realBrokenModule: false },
    "only a native module that Windows blocks counts as a Windows block",
  );
  report.passed = true;
} catch (error) {
  report.error = error instanceof Error ? error.message : String(error);
  process.exitCode = 1;
} finally {
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
}
process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
