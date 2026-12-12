import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { SKILL_CATEGORIES, type SkillCategory } from "@openbot/contracts/ipc";
import { isDynamicRecord, isString } from "@openbot/contracts/runtime-values";
import { unzipSync, zipSync } from "fflate";

interface SkillmdDetail {
  slug: string;
  title: string;
  description: string;
  verified: boolean;
  category: string | null;
  license: string | null;
  source_repo: string | null;
  commit_sha: string | null;
  bundle_url: string;
  files: Array<{ path: string; size_bytes: number; is_script: number }>;
}

interface ExportedSkill {
  slug: string;
  name: string;
  description: string;
  category: SkillCategory;
  license: string;
  sourceRepo: string;
  commitSha: string;
  bundle: string;
  bundleSha256: string;
  files: string[];
  sizeBytes: number;
  recommended: boolean;
  recommendedRank: number | null;
}

const API = "https://api.skillmd.com";
const ALLOWED_LICENSES = /^(apache-2\.0|mit|bsd-2-clause|bsd-3-clause|mpl-2\.0|cc0-1\.0|unlicense)$/iu;
const RECOMMENDED_COUNT = 100;
const PAGE_SIZE = 100;

function parseArguments(argv: readonly string[]): {
  limit: number;
  manifest: string;
  bundles: string;
  dryRun: boolean;
} {
  let limit = RECOMMENDED_COUNT;
  let manifest = resolve(import.meta.dirname, "../marketplace/production-catalog/skillmd.json");
  let bundles = resolve(import.meta.dirname, "../.openbot-build/skillmd-bundles");
  let dryRun = false;
  for (const argument of argv) {
    const [flag, value = ""] = argument.split(/=(.*)/s, 2);
    if (flag === "--limit") limit = Number(value);
    else if (flag === "--manifest") manifest = resolve(value);
    else if (flag === "--bundles") bundles = resolve(value);
    else if (flag === "--dry-run") dryRun = true;
    else throw new Error(`Unknown argument ${argument}.`);
  }
  if (!Number.isInteger(limit) || limit < 1 || limit > 500) throw new Error("--limit must be 1..500.");
  return { limit, manifest, bundles, dryRun };
}

function categoryOf(value: string): SkillCategory {
  const category = value.trim().toLowerCase();
  if (category === "docs" || category.includes("writing") || category.includes("document")) return "documents";
  if (category === "design" || category.includes("design")) return "design";
  if (category === "research" || category.includes("research")) return "research";
  if (category === "data" || category.includes("analytic")) return "data-analytics";
  if (category.includes("automat")) return "automation";
  if (category === "coding" || category.includes("develop") || category.includes("engineer")) return "coding";
  if (category.includes("productiv")) return "productivity";
  return "other";
}

function licenseAllowed(value: string): boolean {
  return ALLOWED_LICENSES.test(value.trim());
}

async function request<T>(url: string, decode: (value: unknown) => T, attempt = 0): Promise<T> {
  const response = await fetch(url, {
    headers: { accept: "application/json" },
    signal: AbortSignal.timeout(60_000),
  });
  if (response.status === 429 && attempt < 6) {
    const retry = Number(response.headers.get("retry-after") ?? "2");
    await new Promise((resolveDelay) => setTimeout(resolveDelay, Math.max(2_000, retry * 1_000)));
    return request(url, decode, attempt + 1);
  }
  if (!response.ok) throw new Error(`GET ${url} failed with ${response.status}.`);
  return decode(await response.json());
}

function isListPage(value: unknown): value is { items: Array<{ slug: string; verified: boolean }> } {
  return (
    isDynamicRecord(value) &&
    Array.isArray(value.items) &&
    value.items.every((item) => isDynamicRecord(item) && isString(item.slug) && typeof item.verified === "boolean")
  );
}

function isSkillmdDetail(value: unknown): value is SkillmdDetail {
  return (
    isDynamicRecord(value) &&
    isString(value.title) &&
    isString(value.description) &&
    typeof value.verified === "boolean" &&
    isString(value.bundle_url) &&
    (value.category === null || isString(value.category)) &&
    (value.license === null || isString(value.license)) &&
    (value.source_repo === null || isString(value.source_repo)) &&
    (value.commit_sha === null || isString(value.commit_sha))
  );
}

async function listSlugs(limit: number): Promise<string[]> {
  const slugs: string[] = [];
  for (let offset = 0; slugs.length < limit && offset <= 1_000; offset += PAGE_SIZE) {
    let page: { items: Array<{ slug: string; verified: boolean }> };
    try {
      page = await request(`${API}/v1/skills?limit=${PAGE_SIZE}&offset=${offset}`, (value) => {
        if (!isListPage(value)) throw new Error("Invalid SkillMD list.");
        return value;
      });
    } catch {
      break;
    }
    if (page.items.length === 0) break;
    for (const item of page.items) if (item.verified) slugs.push(item.slug);
  }
  return slugs;
}

function bundleFiles(archive: Uint8Array): { files: string[]; zip: Uint8Array } | null {
  const entries = unzipSync(archive);
  const paths = Object.keys(entries);
  const roots = new Set(paths.map((path) => path.split("/")[0]).filter((part): part is string => part !== undefined));
  const root = roots.size === 1 ? [...roots][0] : undefined;
  const files: Record<string, Uint8Array> = {};
  for (const path of paths) {
    const relative = root && path.startsWith(`${root}/`) ? path.slice(root.length + 1) : path;
    const bytes = entries[path];
    if (relative.length > 0 && bytes) files[relative] = bytes;
  }
  if (!files["SKILL.md"]) return null;
  return { files: Object.keys(files).sort(), zip: zipSync(files, { level: 9 }) };
}

function selectRecommended(skills: ExportedSkill[]): void {
  const byCategory = new Map<SkillCategory, ExportedSkill[]>();
  for (const skill of skills) {
    const list = byCategory.get(skill.category) ?? [];
    list.push(skill);
    byCategory.set(skill.category, list);
  }
  let rank = 0;
  for (let round = 0; rank < RECOMMENDED_COUNT; round += 1) {
    let added = false;
    for (const category of SKILL_CATEGORIES) {
      const skill = byCategory.get(category)?.[round];
      if (!skill) continue;
      skill.recommended = true;
      skill.recommendedRank = ++rank;
      added = true;
      if (rank === RECOMMENDED_COUNT) break;
    }
    if (!added) break;
  }
}

const arguments_ = parseArguments(process.argv.slice(2));
const slugs = await listSlugs(arguments_.limit * 4);
const exported: ExportedSkill[] = [];
const skipped: string[] = [];
if (!arguments_.dryRun) mkdirSync(arguments_.bundles, { recursive: true });

for (const slug of slugs) {
  if (exported.length >= arguments_.limit) break;
  let detail: SkillmdDetail;
  try {
    detail = await request(`${API}/v1/skills/${slug}`, (value) => {
      if (!isSkillmdDetail(value)) throw new Error("Invalid SkillMD detail.");
      return value;
    });
  } catch {
    skipped.push(slug);
    continue;
  }
  await new Promise((resolveDelay) => setTimeout(resolveDelay, 250));
  if (
    !detail.verified ||
    !isString(detail.license) ||
    !licenseAllowed(detail.license) ||
    !isString(detail.bundle_url)
  ) {
    skipped.push(slug);
    continue;
  }
  let bundle: { files: string[]; zip: Uint8Array } | null;
  try {
    const response = await fetch(detail.bundle_url, { signal: AbortSignal.timeout(120_000) });
    if (!response.ok) {
      skipped.push(slug);
      continue;
    }
    bundle = bundleFiles(new Uint8Array(await response.arrayBuffer()));
  } catch {
    skipped.push(slug);
    continue;
  }
  if (!bundle) {
    skipped.push(slug);
    continue;
  }
  const file = `${slug.replace("/", "-")}.zip`;
  const sha256 = createHash("sha256").update(bundle.zip).digest("hex");
  if (!arguments_.dryRun) writeFileSync(join(arguments_.bundles, file), bundle.zip);
  exported.push({
    slug,
    name: detail.title,
    description: detail.description,
    category: categoryOf(isString(detail.category) ? detail.category : "other"),
    license: detail.license,
    sourceRepo: isString(detail.source_repo) ? detail.source_repo : "",
    commitSha: isString(detail.commit_sha) ? detail.commit_sha : "",
    bundle: file,
    bundleSha256: sha256,
    files: bundle.files,
    sizeBytes: bundle.zip.byteLength,
    recommended: false,
    recommendedRank: null,
  });
}

selectRecommended(exported);
if (!arguments_.dryRun) {
  mkdirSync(resolve(arguments_.manifest, ".."), { recursive: true });
  writeFileSync(arguments_.manifest, `${JSON.stringify(exported, null, 2)}\n`);
}
const categories = Object.fromEntries(
  SKILL_CATEGORIES.map((category) => [category, exported.filter((skill) => skill.category === category).length]),
);
const report = {
  exported: exported.length,
  recommended: exported.filter((skill) => skill.recommended).length,
  skipped: skipped.length,
  categories,
  manifest: arguments_.dryRun ? null : arguments_.manifest,
  bundles: arguments_.dryRun ? null : arguments_.bundles,
};
process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
