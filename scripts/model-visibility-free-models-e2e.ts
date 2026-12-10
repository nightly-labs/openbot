import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { AgentModelOption } from "@openbot/contracts/ipc";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { ModelReleaseCatalog, ModelVisibility } from "../src/main/model-visibility";

const OUT = resolve(import.meta.dirname, "../.openbot-build/model-visibility-free-models-e2e");

const FREE_IDS = [
  "commandcode/recursive/flint-v1.1:free",
  "commandcode/reflection/beam-contributor:free",
  "commandcode/stealth/glyph-cluster:free",
  "commandcode/stealth/tinsel-alpha:free",
  "commandcode/stealth/crux-alpha:free",
];
const NEWEST_ID = "commandcode/claude-newest";
const OLDER_ID = "commandcode/claude-older";
const FILLER_ID = "commandcode/filler-01";

function model(id: string): AgentModelOption {
  return {
    provider: "acp",
    id,
    name: id.slice(id.lastIndexOf("/") + 1),
    description: "",
    defaultReasoningEffort: "medium",
    supportedReasoningEfforts: ["medium"],
  };
}

interface CatalogRelease {
  release_date: string;
  family?: string;
  status: string;
  tool_call: boolean;
  modalities: { input: string[]; output: string[] };
}

function release(date: string, family?: string): CatalogRelease {
  return {
    release_date: date,
    ...(family ? { family } : {}),
    status: "active",
    tool_call: true,
    modalities: { input: ["text"], output: ["text"] },
  };
}

function catalogEntry(): { commandcode: { models: Record<string, CatalogRelease> } } {
  const models: Record<string, CatalogRelease> = {
    "claude-newest": release("2026-12-01", "claude"),
    "claude-older": release("2026-11-01", "claude"),
    "stealth/glyph-cluster:free": release("2026-10-07"),
  };
  for (let index = 1; index <= 10; index += 1) {
    const name = `filler-${String(index).padStart(2, "0")}`;
    models[name] = release("2026-01-15", name);
  }
  return { commandcode: { models } };
}

interface Report {
  passed: boolean;
  listings?: Record<string, string | null>;
  failure?: string;
}

const root = await mkdtemp(join(tmpdir(), "openbot-model-visibility-free-e2e-"));
const report: Report = { passed: false };

try {
  const cache = join(root, "cache");
  await mkdir(join(cache, "opencode"), { recursive: true });
  await writeFile(join(cache, "opencode", "models.json"), `${JSON.stringify(catalogEntry())}\n`);

  const fillerIds = Array.from({ length: 10 }, (_, index) =>
    model(`commandcode/filler-${String(index + 1).padStart(2, "0")}`),
  );
  const models = [NEWEST_ID, OLDER_ID, ...FREE_IDS, ...fillerIds.map((entry) => entry.id)].map(model);

  const visibility = new ModelVisibility({
    path: join(root, "model-visibility.json"),
    catalog: new ModelReleaseCatalog({ XDG_CACHE_HOME: cache }, root),
    listModels: () => models,
    listAgents: () => [],
    customEndpoints: () => [],
    modelsChanged: () => {},
  });
  await runCauseEffect(visibility.load());
  const picked = await runCauseEffect(visibility.picker(models));
  report.listings = Object.fromEntries(picked.map((entry) => [entry.id, entry.listing ?? null]));

  for (const id of FREE_IDS) {
    assert.notEqual(report.listings[id], "older", `${id} must not be folded into older models.`);
  }
  assert.notEqual(report.listings[NEWEST_ID], "older", "The newest family model stays listed.");
  assert.equal(report.listings[OLDER_ID], "older", "A non-newest family member still folds to older.");
  assert.equal(report.listings[FILLER_ID], "older", "An old unrelated family still folds to older.");
  report.passed = true;
} catch (error) {
  report.failure = error instanceof Error ? (error.stack ?? error.message) : String(error);
} finally {
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await rm(root, { recursive: true, force: true });
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  if (!report.passed) process.exitCode = 1;
}
