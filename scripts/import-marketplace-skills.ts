import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { isSkillCategory, SKILL_CATEGORIES, type SkillCategory } from "@openbot/contracts/ipc";
import { isDynamicRecord } from "@openbot/contracts/runtime-values";

interface SourceEntry {
  kind: "anthropic" | "skillmd";
  slug: string;
  name: string;
  description: string;
  category: SkillCategory;
  license: string;
  tags?: string[];
  audit?: "verified" | "unverified";
  scripts?: boolean;
  content?: string;
}

interface CatalogEntry extends SourceEntry {
  recommended: boolean;
  recommendedRank: number | null;
}

const RECOMMENDED_COUNT = 100;
const ALLOWED_LICENSES = /^(apache-2\.0|mit|bsd-2-clause|bsd-3-clause|mpl-2\.0|cc0-1\.0|unlicense)$/iu;
const SLUG = /^[a-z0-9][a-z0-9-]{0,63}$/u;

function parseArguments(argv: readonly string[]): {
  manifest: string | null;
  export: string | null;
  out: string;
  fixture: boolean;
  dryRun: boolean;
} {
  let manifest: string | null = null;
  let exportPath: string | null = null;
  let out = resolve(import.meta.dirname, "../.openbot-build/skills-catalog");
  let fixture = false;
  let dryRun = false;
  for (const argument of argv) {
    const [flag, value = ""] = argument.split(/=(.*)/s, 2);
    if (flag === "--manifest") manifest = resolve(value);
    else if (flag === "--export") exportPath = resolve(value);
    else if (flag === "--out") out = resolve(value);
    else if (flag === "--fixture") fixture = true;
    else if (flag === "--dry-run") dryRun = true;
    else throw new Error(`Unknown argument ${argument}.`);
  }
  return { manifest, export: exportPath, out, fixture, dryRun };
}

function readEntries(path: string): SourceEntry[] {
  const parsed = JSON.parse(readFileSync(path, "utf8"));
  if (!Array.isArray(parsed)) throw new Error(`${path} must hold an array.`);
  return parsed.filter(isSourceEntry);
}

function isSourceEntry(value: unknown): value is SourceEntry {
  if (!isDynamicRecord(value)) return false;
  const entry = value;
  return (
    (entry.kind === "anthropic" || entry.kind === "skillmd") &&
    typeof entry.slug === "string" &&
    typeof entry.name === "string" &&
    typeof entry.description === "string" &&
    typeof entry.category === "string" &&
    isSkillCategory(entry.category) &&
    typeof entry.license === "string" &&
    (entry.tags === undefined || (Array.isArray(entry.tags) && entry.tags.every((tag) => typeof tag === "string")))
  );
}

function validEntry(entry: SourceEntry): boolean {
  if (!SLUG.test(entry.slug)) return false;
  if (!ALLOWED_LICENSES.test(entry.license.trim())) return false;
  if (entry.kind === "skillmd" && entry.audit !== "verified") return false;
  if (entry.scripts === true && entry.audit !== "verified") return false;
  return true;
}

function fixtureEntries(): SourceEntry[] {
  return Array.from({ length: 120 }, (_, index) => ({
    kind: "skillmd",
    slug: `fixture-skill-${index + 1}`,
    name: `Fixture skill ${index + 1}`,
    description: `A fixture skill in ${SKILL_CATEGORIES[index % SKILL_CATEGORIES.length]}.`,
    category: SKILL_CATEGORIES[index % SKILL_CATEGORIES.length] ?? "other",
    license: "MIT",
    tags: [SKILL_CATEGORIES[index % SKILL_CATEGORIES.length] ?? "other", "fixture"],
    audit: "verified",
  }));
}

function selectRecommended(entries: readonly SourceEntry[], count: number): SourceEntry[] {
  const byCategory = new Map<SkillCategory, SourceEntry[]>();
  for (const entry of entries) {
    const list = byCategory.get(entry.category) ?? [];
    list.push(entry);
    byCategory.set(entry.category, list);
  }
  const selected: SourceEntry[] = [];
  let round = 0;
  while (selected.length < count) {
    let added = false;
    for (const category of SKILL_CATEGORIES) {
      const entry = byCategory.get(category)?.[round];
      if (!entry) continue;
      selected.push(entry);
      added = true;
      if (selected.length === count) break;
    }
    if (!added) break;
    round += 1;
  }
  return selected;
}

const arguments_ = parseArguments(process.argv.slice(2));
const source = [
  ...(arguments_.manifest ? readEntries(arguments_.manifest) : []),
  ...(arguments_.export ? readEntries(arguments_.export) : []),
  ...(arguments_.fixture ? fixtureEntries() : []),
];
if (source.length === 0) throw new Error("Pass --manifest, --export or --fixture.");

const seen = new Set<string>();
const entries = source.filter((entry) => {
  const key = `${entry.kind}:${entry.slug}`;
  if (seen.has(key) || !validEntry(entry)) return false;
  seen.add(key);
  return true;
});
if (entries.length === 0) throw new Error("No valid skill entry was found.");

const recommended = selectRecommended(entries, RECOMMENDED_COUNT);
const rank = new Map(recommended.map((entry, index) => [`${entry.kind}:${entry.slug}`, index + 1]));
const catalog: CatalogEntry[] = entries.map((entry) => {
  const position = rank.get(`${entry.kind}:${entry.slug}`);
  return { ...entry, recommended: position !== undefined, recommendedRank: position ?? null };
});
const counts = Object.fromEntries(
  SKILL_CATEGORIES.map((category) => [category, catalog.filter((entry) => entry.category === category).length]),
);

if (!arguments_.dryRun) {
  mkdirSync(arguments_.out, { recursive: true });
  writeFileSync(resolve(arguments_.out, "catalog.json"), `${JSON.stringify(catalog, null, 2)}\n`);
  writeFileSync(resolve(arguments_.out, "recommended.json"), `${JSON.stringify(recommended, null, 2)}\n`);
}
const report = {
  entries: catalog.length,
  recommended: recommended.length,
  categories: counts,
  out: arguments_.dryRun ? null : arguments_.out,
};
process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
