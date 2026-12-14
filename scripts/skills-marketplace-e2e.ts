import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import {
  decodeMarketplaceSkillPage,
  type MarketplaceSkillSummary,
  marketplaceQueryParams,
} from "@openbot/contracts/ipc";
import { isDynamicRecord } from "@openbot/contracts/runtime-values";

const importer = resolve(import.meta.dirname, "import-marketplace-skills.ts");
const output = execFileSync("bun", [importer, "--fixture", "--dry-run"], { encoding: "utf8" });
const planned = JSON.parse(output);
if (
  !isDynamicRecord(planned) ||
  typeof planned.entries !== "number" ||
  typeof planned.recommended !== "number" ||
  !isDynamicRecord(planned.categories)
)
  throw new Error("The importer wrote an invalid plan.");
assert.equal(planned.entries, 120);
assert.equal(planned.recommended, 100);
assert.ok(Object.keys(planned.categories).length >= 8);

const summary: MarketplaceSkillSummary = {
  id: "skill-1",
  slug: "fixture-skill-1",
  name: "Fixture skill",
  description: "A fixture.",
  category: "documents",
  creatorName: "Ada",
  version: 1,
  installs: 4,
  featured: false,
  verified: true,
  recommended: true,
  source: "skillmd",
  license: "MIT",
  tags: ["documents", "fixture"],
  iconUrl: null,
  updatedAt: "2026-12-12T00:00:00.000Z",
};
const page = decodeMarketplaceSkillPage({ skills: [summary], nextCursor: null });
assert.equal(page.skills[0]?.recommended, true);
assert.deepEqual(page.skills[0]?.tags, ["documents", "fixture"]);
const params = marketplaceQueryParams({ recommended: true, tag: "fixture", category: "documents" });
assert.equal(params.get("recommended"), "true");
assert.equal(params.get("tag"), "fixture");

const report = { planned, decoded: page.skills[0], params: params.toString() };
const out = resolve(import.meta.dirname, "../.openbot-build/skills-marketplace-e2e/report.json");
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, `${JSON.stringify(report, null, 2)}\n`);
process.stdout.write(`${JSON.stringify(report)}\n`);
