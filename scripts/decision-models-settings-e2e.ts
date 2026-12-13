import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import type { HostDecisionSettings } from "@openbot/contracts/ipc";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { openCodeGoCredentials } from "../src/backend/opencode-usage";
import { ServerDecisionPreferenceStore } from "../src/main/server-decision-preference-store";

interface Report {
  wroteFirst: boolean;
  skippedRepeat: boolean;
  notifiedRepeat: boolean;
  wroteChange: boolean;
  keptListenerValue: boolean;
  usesCliCredential: boolean;
  prefersSavedKey: boolean;
  dedupesCredentials: boolean;
}

const path = join(mkdtempSync(join(tmpdir(), "openbot-decision-")), "decision.json");
const store = new ServerDecisionPreferenceStore(path);
await runCauseEffect(store.load());

let notifications = 0;
let lastEnabled: boolean | null = null;
store.onChange((settings) => {
  notifications += 1;
  lastEnabled = settings.enabled;
});

const enabled: HostDecisionSettings = {
  version: 1,
  enabled: true,
  provider: "opencode-go",
  model: "jev-1.14",
  threshold: 0.5,
  timeoutMs: 20_000,
  fallback: "fail",
};

const mtimeNs = (): bigint => statSync(path, { bigint: true }).mtimeNs;

await runCauseEffect(store.set(enabled));
const firstMtime = mtimeNs();
const firstNotifications = notifications;

await runCauseEffect(store.set({ ...enabled }));
const report: Report = {
  wroteFirst: firstNotifications === 1,
  skippedRepeat: mtimeNs() === firstMtime,
  notifiedRepeat: notifications !== firstNotifications,
  wroteChange: false,
  keptListenerValue: lastEnabled === true,
  usesCliCredential: false,
  prefersSavedKey: false,
  dedupesCredentials: false,
};

await runCauseEffect(store.set({ ...enabled, threshold: 0.75 }));
report.wroteChange = mtimeNs() !== firstMtime && notifications === 2 && store.get().threshold === 0.75;

const previousAuth = process.env.OPENCODE_AUTH_CONTENT;
process.env.OPENCODE_AUTH_CONTENT = JSON.stringify({ "opencode-go": { type: "api", key: "cli-key" } });
const cliOnly = await runCauseEffect(openCodeGoCredentials(null));
const withSaved = await runCauseEffect(openCodeGoCredentials("saved-key"));
const duplicate = await runCauseEffect(openCodeGoCredentials("cli-key"));
if (previousAuth === undefined) delete process.env.OPENCODE_AUTH_CONTENT;
else process.env.OPENCODE_AUTH_CONTENT = previousAuth;

report.usesCliCredential = cliOnly.length === 1 && cliOnly[0]?.token === "cli-key";
report.prefersSavedKey = withSaved.length === 2 && withSaved[0]?.token === "saved-key";
report.dedupesCredentials = duplicate.length === 1 && duplicate[0]?.token === "cli-key";

assert.equal(report.wroteFirst, true);
assert.equal(report.skippedRepeat, true);
assert.equal(report.notifiedRepeat, false);
assert.equal(report.wroteChange, true);
assert.equal(report.keptListenerValue, true);
assert.equal(report.usesCliCredential, true);
assert.equal(report.prefersSavedKey, true);
assert.equal(report.dedupesCredentials, true);

const out = resolve(import.meta.dirname, "../.openbot-build/decision-models-settings-e2e/report.json");
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, `${JSON.stringify(report, null, 2)}\n`);
process.stdout.write(`${JSON.stringify(report)}\n`);
