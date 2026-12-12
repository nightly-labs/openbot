import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { isDynamicRecord, isNumber, isString } from "@openbot/contracts/runtime-values";
import { createOpenBotLogger, toLogValue } from "@openbot/logging";
import { APPS_D1_DATABASE, readAppsD1Truth } from "./apps-d1-truth";
import { buildProductionCatalog } from "./build-production-catalog";
import { cloudflareAccessHeaders } from "./cloudflare-access-headers";

const logger = createOpenBotLogger("publish-production-catalog");

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const authApiRoot = join(projectRoot, "apps", "auth-api");
const executableSuffix = process.platform === "win32" ? ".exe" : "";
const wrangler = join(projectRoot, "node_modules", ".bin", `wrangler${executableSuffix}`);
const productionApiUrl = "https://api.openbot.run";
const productionDatabase = "openbot-auth";
const productionBucket = "openbot-skills";
const owner = {
  id: "openbot-production-catalog",
  identityKey: "openbot-production-catalog",
  email: "catalog@openbot.run",
  name: "OpenBot",
  avatarUrl: "https://openbot.run/icon-192x192.png",
} as const;

interface PublishedSkill {
  featured: boolean;
  id: string;
  versionId: string;
  icon: string;
  slug: string;
  name: string;
  description: string;
  category: string;
  version: number;
  bundle: string;
  bundleSha256: string;
  files: string[];
  license: string;
  source: { provider: string; repository?: string; commit?: string; url?: string };
  recommended: boolean;
  recommendedRank: number | null;
  tags: string[];
}

interface PublishedAgent {
  featured: boolean;
  category: string;
  id: string;
  versionId: string;
  name: string;
  title: string;
  description: string;
  avatarSeed: string;
  avatarHue: number;
  version: number;
  skills: unknown[];
  routines: unknown[];
}

export interface Publication {
  catalogVersion: string;
  skills: PublishedSkill[];
  agents: PublishedAgent[];
  retiredAgents: string[];
}

function ownerSql(publishedAt: number): string {
  return `INSERT INTO users(id, identity_key, email, name, avatar_url, created_at, updated_at) VALUES (${sql(owner.id)}, ${sql(owner.identityKey)}, ${sql(owner.email)}, ${sql(owner.name)}, ${sql(owner.avatarUrl)}, ${publishedAt}, ${publishedAt}) ON CONFLICT(id) DO UPDATE SET identity_key = excluded.identity_key, email = excluded.email, name = excluded.name, avatar_url = excluded.avatar_url, updated_at = excluded.updated_at;`;
}

function ownerProfileSql(): string {
  return `INSERT INTO apps_user_profiles(user_id, name, avatar_url) VALUES (${sql(owner.id)}, ${sql(owner.name)}, ${sql(owner.avatarUrl)}) ON CONFLICT(user_id) DO UPDATE SET name = excluded.name, avatar_url = excluded.avatar_url;`;
}

export function createPublicationSql(publication: Publication, publishedAt: number): string {
  return `${["PRAGMA foreign_keys = ON;", ownerSql(publishedAt), ...catalogStatements(publication, publishedAt)].join("\n")}\n`;
}

export function createSplitPublicationSql(
  publication: Publication,
  publishedAt: number,
): { main: string; apps: string } {
  return {
    main: `${["PRAGMA foreign_keys = ON;", ownerSql(publishedAt)].join("\n")}\n`,
    apps: `${[ownerProfileSql(), ...catalogStatements(publication, publishedAt)].join("\n")}\n`,
  };
}

function catalogStatements(publication: Publication, publishedAt: number): string[] {
  const statements: string[] = [];

  for (const skill of publication.skills) {
    const bundleKey = remoteBundleKey(skill);
    const sourceJson = JSON.stringify({
      kind: skill.source.provider,
      license: skill.license,
      ...(skill.source.repository ? { repository: skill.source.repository } : {}),
      ...(skill.source.commit ? { commit: skill.source.commit } : {}),
      ...(skill.source.url ? { url: skill.source.url } : {}),
    });
    const tagsJson = JSON.stringify(skill.tags);
    statements.push(
      `INSERT INTO marketplace_skills(id, slug, owner_user_id, approved_version_id, installs, featured, show_creator_avatar, source_json, recommended, recommended_rank, tags_json, audit_source, audited_at, created_at, updated_at) VALUES (${sql(skill.id)}, ${sql(skill.slug)}, ${sql(owner.id)}, NULL, 0, ${skill.featured ? 1 : 0}, 1, ${sql(sourceJson)}, ${skill.recommended ? 1 : 0}, ${skill.recommendedRank ?? "NULL"}, ${sql(tagsJson)}, NULL, NULL, ${publishedAt}, ${publishedAt}) ON CONFLICT(id) DO UPDATE SET slug = excluded.slug, owner_user_id = excluded.owner_user_id, show_creator_avatar = excluded.show_creator_avatar, source_json = excluded.source_json, recommended = excluded.recommended, recommended_rank = excluded.recommended_rank, tags_json = excluded.tags_json, updated_at = excluded.updated_at;`,
      `INSERT INTO marketplace_skill_versions(id, skill_id, version, name, description, category, status, rejection_note, bundle_key, bundle_sha256, files_json, icon_key, created_at, reviewed_at) VALUES (${sql(skill.versionId)}, ${sql(skill.id)}, ${skill.version}, ${sql(skill.name)}, ${sql(skill.description)}, ${sql(skill.category)}, 'approved', NULL, ${sql(bundleKey)}, ${sql(skill.bundleSha256)}, ${sql(JSON.stringify(skill.files))}, ${sql(remoteIconKey(skill))}, ${publishedAt}, ${publishedAt}) ON CONFLICT(id) DO NOTHING;`,
      `UPDATE marketplace_skill_versions SET icon_key = ${sql(remoteIconKey(skill))} WHERE id = ${sql(skill.versionId)};`,
      `UPDATE marketplace_skills SET approved_version_id = ${sql(skill.versionId)}, updated_at = ${publishedAt} WHERE id = ${sql(skill.id)} AND NOT EXISTS (SELECT 1 FROM marketplace_skill_versions current WHERE current.id = marketplace_skills.approved_version_id AND current.version > ${skill.version});`,
    );
  }

  for (const agent of publication.agents) {
    statements.push(
      `INSERT INTO marketplace_agents(id, owner_user_id, approved_version_id, installs, featured, show_creator_avatar, created_at, updated_at) VALUES (${sql(agent.id)}, ${sql(owner.id)}, NULL, 0, ${agent.featured ? 1 : 0}, 1, ${publishedAt}, ${publishedAt}) ON CONFLICT(id) DO UPDATE SET owner_user_id = excluded.owner_user_id, show_creator_avatar = excluded.show_creator_avatar, updated_at = excluded.updated_at;`,
      `INSERT INTO marketplace_agent_versions(id, agent_id, version, name, title, description, avatar_seed, avatar_hue, avatar_key, skills_json, routines_json, category, status, rejection_note, created_at, reviewed_at) VALUES (${sql(agent.versionId)}, ${sql(agent.id)}, ${agent.version}, ${sql(agent.name)}, ${sql(agent.title)}, ${sql(agent.description)}, ${sql(agent.avatarSeed)}, ${agent.avatarHue}, NULL, ${sql(JSON.stringify(agent.skills))}, ${sql(JSON.stringify(agent.routines))}, ${sql(agent.category)}, 'approved', NULL, ${publishedAt}, ${publishedAt}) ON CONFLICT(id) DO NOTHING;`,
      `UPDATE marketplace_agents SET approved_version_id = ${sql(agent.versionId)}, updated_at = ${publishedAt} WHERE id = ${sql(agent.id)} AND NOT EXISTS (SELECT 1 FROM marketplace_agent_versions current WHERE current.id = marketplace_agents.approved_version_id AND current.version > ${agent.version});`,
    );
  }

  for (const slug of publication.retiredAgents) {
    statements.push(
      `UPDATE marketplace_agents SET approved_version_id = NULL, featured = 0, updated_at = ${publishedAt} WHERE id = ${sql(`openbot-curated-agent-${slug}`)} AND owner_user_id = ${sql(owner.id)};`,
    );
  }

  return statements;
}

export async function publishProductionCatalog(
  apply: boolean,
  target: "local" | "production" = "production",
): Promise<void> {
  const mode = target === "local" ? "--local" : "--remote";
  const bucket = target === "local" ? "openbot-skills-test" : productionBucket;
  const temporaryRoot = await mkdtemp(join(tmpdir(), "openbot-production-publish-"));
  try {
    const artifactRoot = join(temporaryRoot, "artifacts");
    await buildProductionCatalog(artifactRoot);
    const publication = await readPublication(artifactRoot);
    if (!apply) {
      process.stdout.write(
        `Dry run: ${publication.skills.length} skills and ${publication.agents.length} agents from ${publication.catalogVersion} are ready for ${target} under owner ${owner.name}.\n`,
      );
      if (publication.retiredAgents.length > 0) {
        process.stdout.write(`Retired agents to unlist: ${publication.retiredAgents.join(", ")}.\n`);
      }
      process.stdout.write(
        `No resources were changed. Add ${target === "local" ? "--local --apply" : "--apply --confirm-production"} to publish.\n`,
      );
      return;
    }

    if (target === "production") {
      const token = process.env.SKILLS_ADMIN_TOKEN;
      if (!token) throw new Error("SKILLS_ADMIN_TOKEN is required for production publication.");
      await verifyProductionAdmin(token);
    }

    for (const skill of publication.skills) {
      await run(wrangler, [
        "r2",
        "object",
        "put",
        `${bucket}/${remoteBundleKey(skill)}`,
        mode,
        "--file",
        join(artifactRoot, skill.bundle),
        "--content-type",
        "application/zip",
        "--force",
      ]);
      await run(wrangler, [
        "r2",
        "object",
        "put",
        `${bucket}/${remoteIconKey(skill)}`,
        mode,
        "--file",
        join(artifactRoot, skill.icon),
        "--content-type",
        "image/svg+xml",
        "--force",
      ]);
    }

    const publishedAt = Date.now();
    const sqlPath = join(temporaryRoot, "publish.sql");
    if (readAppsD1Truth({ wrangler, cwd: authApiRoot, location: mode }) === "apps") {
      const split = createSplitPublicationSql(publication, publishedAt);
      const appsSqlPath = join(temporaryRoot, "publish-apps.sql");
      await writeFile(sqlPath, split.main);
      await writeFile(appsSqlPath, split.apps);
      await run(wrangler, ["d1", "execute", productionDatabase, mode, "--file", sqlPath, "--yes"]);
      await run(wrangler, ["d1", "execute", APPS_D1_DATABASE, mode, "--file", appsSqlPath, "--yes"]);
    } else {
      await writeFile(sqlPath, createPublicationSql(publication, publishedAt));
      await run(wrangler, ["d1", "execute", productionDatabase, mode, "--file", sqlPath, "--yes"]);
    }
    process.stdout.write(
      `Published ${publication.skills.length} skills and ${publication.agents.length} agents to ${target} under owner ${owner.name}, and unlisted ${publication.retiredAgents.length} retired agents.\n`,
    );
  } finally {
    await rm(temporaryRoot, { recursive: true, force: true });
  }
}

interface CatalogListing {
  label: string;
  path: string;
  version: number;
}

export async function unpublishedCatalogEntries(): Promise<string[]> {
  const temporaryRoot = await mkdtemp(join(tmpdir(), "openbot-production-catalog-check-"));
  try {
    const artifactRoot = join(temporaryRoot, "artifacts");
    await buildProductionCatalog(artifactRoot);
    const publication = await readPublication(artifactRoot);
    const listings: CatalogListing[] = [
      ...publication.skills.map((skill) => ({
        label: `skill ${skill.slug}`,
        path: `/v1/skills/${encodeURIComponent(skill.id)}`,
        version: skill.version,
      })),
      ...publication.agents.map((agent) => ({
        label: `agent ${agent.id.replace("openbot-curated-agent-", "")}`,
        path: `/v1/marketplace/agents/${encodeURIComponent(agent.id)}`,
        version: agent.version,
      })),
    ];
    const [live, retired] = await Promise.all([
      Promise.all(listings.map(async (listing) => ({ ...listing, liveVersion: await fetchLiveVersion(listing.path) }))),
      Promise.all(
        publication.retiredAgents.map(async (slug) => ({
          slug,
          liveVersion: await fetchLiveVersion(`/v1/marketplace/agents/openbot-curated-agent-${slug}`),
        })),
      ),
    ]);
    return [
      ...live.filter(({ liveVersion }) => liveVersion === null).map(({ label }) => `${label} (missing)`),
      ...retired
        .filter(({ liveVersion }) => liveVersion !== null)
        .map(({ slug }) => `retired agent ${slug} (still listed)`),
      ...live
        .filter(({ liveVersion, version }) => liveVersion !== null && liveVersion < version)
        .map(({ label }) => label),
    ];
  } finally {
    await rm(temporaryRoot, { recursive: true, force: true });
  }
}

async function fetchLiveVersion(path: string): Promise<number | null> {
  const response = await fetch(new URL(path, productionApiUrl));
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`The live Marketplace answered ${path} with HTTP ${response.status}.`);
  const value = await response.json();
  if (!isDynamicRecord(value) || !isNumber(value.version)) {
    throw new Error(`The live Marketplace sent an invalid listing for ${path}.`);
  }
  return value.version;
}

async function verifyProductionAdmin(token: string): Promise<void> {
  const response = await fetch(new URL("/v1/skills/admin/submissions", productionApiUrl), {
    headers: { ...cloudflareAccessHeaders(productionApiUrl), authorization: `Bearer ${token}` },
  });
  if (!response.ok) {
    throw new Error(`Production admin verification failed with HTTP ${response.status}.`);
  }
}

async function readPublication(root: string): Promise<Publication> {
  const [catalogText, agentText] = await Promise.all([
    readFile(join(root, "catalog.json"), "utf8"),
    readFile(join(root, "agents.json"), "utf8"),
  ]);
  const catalogValue = JSON.parse(catalogText);
  const agentValue = JSON.parse(agentText);
  if (!isDynamicRecord(catalogValue) || !isString(catalogValue.catalogVersion) || !Array.isArray(catalogValue.skills)) {
    throw new Error("Generated production skill catalog is invalid.");
  }
  if (
    !isDynamicRecord(agentValue) ||
    agentValue.catalogVersion !== catalogValue.catalogVersion ||
    !Array.isArray(agentValue.agents)
  ) {
    throw new Error("Generated production agent catalog is invalid.");
  }
  return {
    catalogVersion: catalogValue.catalogVersion,
    skills: catalogValue.skills.map(parseSkill),
    agents: agentValue.agents.map(parseAgent),
    retiredAgents: parseRetiredAgents(agentValue.retired),
  };
}

function parseRetiredAgents(value: unknown): string[] {
  if (value === undefined) return [];
  if (!isDynamicRecord(value) || !Array.isArray(value.agents) || !value.agents.every(isString)) {
    throw new Error("Generated production agent catalog has an invalid retired list.");
  }
  return value.agents;
}

function parseSkill(value: unknown): PublishedSkill {
  if (
    !isDynamicRecord(value) ||
    typeof value.featured !== "boolean" ||
    !isString(value.id) ||
    !isString(value.versionId) ||
    !isString(value.slug) ||
    !isString(value.name) ||
    !isString(value.description) ||
    !isString(value.category) ||
    !isNumber(value.version) ||
    !isString(value.bundle) ||
    !isString(value.icon) ||
    !isString(value.bundleSha256) ||
    !Array.isArray(value.files) ||
    !value.files.every(isString) ||
    !isString(value.license) ||
    !isDynamicRecord(value.source) ||
    !isString(value.source.provider) ||
    (value.source.repository !== undefined && !isString(value.source.repository)) ||
    (value.source.commit !== undefined && !isString(value.source.commit)) ||
    (value.source.url !== undefined && !isString(value.source.url)) ||
    typeof value.recommended !== "boolean" ||
    (value.recommendedRank !== null && !isNumber(value.recommendedRank)) ||
    !Array.isArray(value.tags) ||
    !value.tags.every(isString)
  ) {
    throw new Error("Generated production catalog contains an invalid skill.");
  }
  return {
    featured: value.featured,
    id: value.id,
    versionId: value.versionId,
    slug: value.slug,
    name: value.name,
    description: value.description,
    category: value.category,
    version: value.version,
    bundle: value.bundle,
    icon: value.icon,
    bundleSha256: value.bundleSha256,
    files: value.files,
    license: value.license,
    source: {
      provider: value.source.provider,
      ...(isString(value.source.repository) ? { repository: value.source.repository } : {}),
      ...(isString(value.source.commit) ? { commit: value.source.commit } : {}),
      ...(isString(value.source.url) ? { url: value.source.url } : {}),
    },
    recommended: value.recommended,
    recommendedRank: isNumber(value.recommendedRank) ? value.recommendedRank : null,
    tags: value.tags,
  };
}

function parseAgent(value: unknown): PublishedAgent {
  if (
    !isDynamicRecord(value) ||
    typeof value.featured !== "boolean" ||
    !isString(value.id) ||
    !isString(value.versionId) ||
    !isString(value.name) ||
    !isString(value.title) ||
    !isString(value.category) ||
    !isString(value.description) ||
    !isString(value.avatarSeed) ||
    !isNumber(value.avatarHue) ||
    !isNumber(value.version) ||
    !Array.isArray(value.skills) ||
    !Array.isArray(value.routines)
  ) {
    throw new Error("Generated production catalog contains an invalid agent.");
  }
  return {
    featured: value.featured,
    id: value.id,
    versionId: value.versionId,
    name: value.name,
    title: value.title,
    category: value.category,
    description: value.description,
    avatarSeed: value.avatarSeed,
    avatarHue: value.avatarHue,
    version: value.version,
    skills: value.skills,
    routines: value.routines,
  };
}

function remoteBundleKey(skill: PublishedSkill): string {
  return `skills/${skill.id}/versions/${skill.versionId}.zip`;
}

function remoteIconKey(skill: PublishedSkill): string {
  return `skills/${skill.id}/versions/${skill.versionId}.icon`;
}

function sql(value: string): string {
  return `'${value.replaceAll("'", "''")}'`;
}

async function run(command: string, args: string[]): Promise<void> {
  await new Promise<void>((resolvePromise, reject) => {
    const child = spawn(command, args, { cwd: authApiRoot, stdio: "inherit" });
    child.once("error", reject);
    child.once("exit", (code, signal) => {
      if (code === 0) resolvePromise();
      else
        reject(
          new Error(`${command} failed${signal ? ` with signal ${signal}` : ` with exit code ${code ?? "unknown"}`}.`),
        );
    });
  });
}

export function parsePublicationArguments(args: string[]): { apply: boolean; target: "local" | "production" } {
  if (args.length === 0) return { apply: false, target: "production" };
  if (args.length === 1 && args[0] === "--local") return { apply: false, target: "local" };
  if (args.length === 2 && args.includes("--local") && args.includes("--apply"))
    return { apply: true, target: "local" };
  if (args.length === 2 && args.includes("--apply") && args.includes("--confirm-production"))
    return { apply: true, target: "production" };
  throw new Error("Use --local --apply for dev, or both --apply and --confirm-production for production.");
}

if (import.meta.main) {
  if (process.argv.includes("--help")) {
    process.stdout.write(
      "Usage: bun run marketplace:publish:production -- [--local] [--apply] [--confirm-production]\nLocal seed: bun run marketplace:seed:local\nProduction requires --apply --confirm-production and SKILLS_ADMIN_TOKEN. No flags performs an offline dry run.\n",
    );
    process.exit(0);
  }
  const options = parsePublicationArguments(process.argv.slice(2));
  publishProductionCatalog(options.apply, options.target).catch((error) => {
    logger.error("Production catalog publication failed.", toLogValue(error));
    process.exitCode = 1;
  });
}
