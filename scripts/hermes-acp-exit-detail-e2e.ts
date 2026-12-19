import assert from "node:assert/strict";
import { chmod, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { isDynamicRecord } from "@openbot/contracts/runtime-values";
import { Effect } from "effect";
import { AgentProcessExitError } from "../src/backend/agent-client";
import { requireProviderDriver } from "../src/backend/provider-drivers";

const out = resolve(import.meta.dirname, "../.openbot-build/hermes-acp-exit-detail-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-hermes-exit-"));

const MISSING_PACKAGES = [
  "The ACP server can't start: its protocol packages are missing from this install.",
  "From the Hermes environment, run: hermes pm install --extra acp",
  "Then restart Hermes.",
  "Details: No module named 'pydantic_core._pydantic_core'",
];

const cases = [
  {
    name: "missing-acp-packages",
    stderr: MISSING_PACKAGES,
    shows: "From the Hermes environment, run: hermes pm install --extra acp",
  },
  {
    name: "no-repair-line",
    stderr: ["Traceback (most recent call last):", "RuntimeError: config.yaml could not be read"],
    shows: "RuntimeError: config.yaml could not be read",
  },
  {
    name: "crash-before-repair-line",
    stderr: ["Fatal Python error: Segmentation fault", ...MISSING_PACKAGES],
    shows: "Fatal Python error: Segmentation fault",
  },
];

interface CaseReport {
  name: string;
  shown: string | null;
  expected: string;
  passed: boolean;
}

const report: { passed: boolean; cases: CaseReport[]; errors: string[] } = { passed: false, cases: [], errors: [] };

function exitError(failure: unknown): AgentProcessExitError | null {
  let cause = failure;
  for (let depth = 0; depth < 10 && cause; depth += 1) {
    if (cause instanceof AgentProcessExitError) return cause;
    cause = isDynamicRecord(cause) ? cause.cause : null;
  }
  return null;
}

async function shownExit(executable: string): Promise<string | null> {
  const client = requireProviderDriver("hermes").createClient(
    { executable, version: "0.23.5", source: "system" },
    20_000,
    { apiKey: () => null, customProviders: () => [], mcpServers: () => [] },
    undefined,
  );
  try {
    client.start();
    const result = await Effect.runPromise(Effect.result(client.request("model/list", {}, (value) => value, 20_000)));
    if (result._tag === "Success") return null;
    return exitError(result.failure)?.withDetail((text) => text).message ?? null;
  } finally {
    await Effect.runPromise(Effect.result(client.stop()));
  }
}

try {
  process.env.HERMES_HOME = join(root, "home");
  for (const item of cases) {
    const folder = join(root, item.name);
    await mkdir(folder);
    const command = join(folder, "hermes");
    const lines = item.stderr.map((line) => `echo ${JSON.stringify(line)} >&2`).join("\n");
    await writeFile(command, `#!/bin/sh\n${lines}\nexit 1\n`);
    await chmod(command, 0o700);
    const shown = await shownExit(command);
    const passed = shown?.endsWith(` ${item.shows}`) === true;
    report.cases.push({ name: item.name, shown, expected: item.shows, passed });
  }
  for (const item of report.cases) assert.ok(item.passed, `${item.name}: ${item.shown}`);
  report.passed = true;
} catch (error) {
  report.errors.push(error instanceof Error ? error.message : String(error));
} finally {
  await mkdir(out, { recursive: true });
  await writeFile(join(out, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
}

process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
process.exit(report.passed ? 0 : 1);
