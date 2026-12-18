import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { Effect } from "effect";
import { ModelCatalog } from "../src/backend/agent/model-catalog";

const OUT = resolve(import.meta.dirname, "../.openbot-build/model-catalog-copy-e2e");
const READS = 2_000;

const catalog = new ModelCatalog({
  client: () => undefined,
  isSignedOut: () => false,
  requestTimeoutMs: 1_000,
  recordProviderError: () => {},
  startSettingsChanged: () => Effect.void,
});

const first = catalog.list();
assert.ok(first.length > 0, "The catalog lists the fallback models.");
const expected = structuredClone(first);
assert.deepEqual(catalog.list(), expected, "Each read gives the same models.");

for (const model of first) {
  model.name = "changed";
  model.supportedReasoningEfforts.push("high");
  model.supportedReasoningEfforts.length = 0;
  model.inputs?.splice(0);
}
first.length = 0;
assert.deepEqual(catalog.list(), expected, "A caller that changes its copy does not change the catalog.");

const timed = (read: () => unknown): number => {
  const started = performance.now();
  for (let index = 0; index < READS; index++) read();
  return Math.round((performance.now() - started) * 100) / 100;
};
const listMs = timed(() => catalog.list());
const structuredCloneMs = timed(() => structuredClone(expected));

const report = { passed: true, models: expected.length, reads: READS, listMs, structuredCloneMs };
mkdirSync(OUT, { recursive: true });
writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
process.stdout.write(
  `models=${expected.length} reads=${READS} list=${listMs} ms structuredClone=${structuredCloneMs} ms\npassed: true, report: ${join(OUT, "report.json")}\n`,
);
