import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { sourceText } from "@openbot/i18n/source";
import { isUnreadableContentDiagnostic } from "../src/backend/agent/provider-diagnostics";
import { refusedSessionFailure } from "../src/backend/agent/thread-items";
import type { AgentClient } from "../src/backend/agent-client";
import type { AgentCliInfo } from "../src/backend/cli";
import { getString, isRecord } from "../src/backend/protocol";
import { NO_PROVIDER_CREDENTIALS, requireProviderDriver } from "../src/backend/provider-drivers";
import { installFakeAgent, readJsonl, runTurn, startThread, stopClients } from "./provider-fakes/host";

const OUT = resolve(import.meta.dirname, "../.openbot-build/opencode-image-refusal-e2e");

const REFUSALS = [
  "ERNIE 5.5 is a text-only model and does not support image, audio, or video input.",
  "This model does not support image input.",
  "The selected model route accepts text only.",
  "Model doesn't support image and video input",
];
const NOT_REFUSALS = [
  "Image too large: the maximum is 5 MB.",
  "Internal server error",
  "The model does not support tool calls.",
  "Local Llama is a text-only model and does not support tool calls.",
];

interface Report {
  passed: boolean;
  patterns?: { refusals: Record<string, boolean>; notRefusals: Record<string, boolean> };
  turn?: {
    status: string | null;
    error: string | null;
    shownError: string | null;
    retriesBeforeStop: number;
    cancelled: boolean;
    gaveUp: boolean;
    progress: string[];
  };
}

const root = await mkdtemp(join(tmpdir(), "openbot-opencode-image-refusal-e2e-"));
const report: Report = { passed: false };
const clients: AgentClient[] = [];

try {
  const patterns = {
    refusals: Object.fromEntries(REFUSALS.map((text) => [text, isUnreadableContentDiagnostic(text)])),
    notRefusals: Object.fromEntries(NOT_REFUSALS.map((text) => [text, isUnreadableContentDiagnostic(text)])),
  };
  report.patterns = patterns;
  for (const [text, matched] of Object.entries(patterns.refusals))
    assert.ok(matched, `An image refusal is recognized: ${text}`);
  for (const [text, matched] of Object.entries(patterns.notRefusals))
    assert.ok(!matched, `Another failure is not an image refusal: ${text}`);

  const workspace = join(root, "workspace");
  await mkdir(workspace);
  const log = join(root, "fake.jsonl");
  const executable = join(root, "opencode", "bin", "opencode");
  await installFakeAgent(executable, "opencode-image-refusal", { FAKE_LOG: log });
  const cli: AgentCliInfo = { executable, version: "2.2.0", source: "managed" };
  const client = requireProviderDriver("opencode").createClient(cli, 10_000, NO_PROVIDER_CREDENTIALS);
  clients.push(client);
  client.start();
  const progress: string[] = [];
  client.on("notification", (notification) => {
    if (notification.method !== "openbot/turn-progress" || !isRecord(notification.params)) return;
    progress.push(getString(notification.params, "detail") ?? "");
  });
  const thread = await startThread(client, { cwd: workspace });
  const { status, error } = await runTurn(client, thread, { timeoutMs: 30_000 });
  const entries = await readJsonl<{ event: string }>(log);
  const cancelAt = entries.findIndex((entry) => entry.event === "cancel");
  const shownError = error === null ? null : refusedSessionFailure("opencode", error);
  report.turn = {
    status,
    error,
    shownError,
    retriesBeforeStop: entries.slice(0, cancelAt === -1 ? entries.length : cancelAt).filter((e) => e.event === "retry")
      .length,
    cancelled: cancelAt !== -1,
    gaveUp: entries.some((entry) => entry.event === "gave-up"),
    progress,
  };
  assert.equal(status, "failed", "The refused turn fails.");
  assert.equal(error, REFUSALS[0], "The turn fails with the server's own words.");
  assert.equal(
    shownError,
    sourceText("error.provider.opencodeUnreadableContent"),
    "The failure starts the recovery for content that the model cannot read.",
  );
  assert.ok(report.turn.cancelled, "OpenBot cancels the OpenCode request.");
  assert.equal(report.turn.retriesBeforeStop, 1, "OpenBot stops at the first refused retry.");
  assert.ok(!report.turn.gaveUp, "OpenBot does not wait until OpenCode gives up.");
  assert.deepEqual(progress, [], "The chat does not say that the provider is busy.");
  report.passed = true;
} finally {
  await stopClients(clients);
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
}
process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
