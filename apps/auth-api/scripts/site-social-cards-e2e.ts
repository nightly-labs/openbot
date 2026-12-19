import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { AgentTemplateDetail } from "@openbot/contracts/ipc";
import { translateFor } from "@openbot/i18n";
import { marketplaceAgentText } from "../src/components/marketplace/marketplace-page-text";
import { agentTemplateHead } from "../src/lib/agent-template-head";
import { CONTENT_COLLECTIONS } from "../src/lib/content";
import { articleOgImageUrl } from "../src/lib/content-collection";
import { articleHead, pluginHead } from "../src/lib/content-metadata";
import type { MarketplaceAgentView } from "../src/lib/marketplace";
import { SITE_PLUGINS } from "../src/lib/plugins";
import { type PageSocialImage, pageSocialImageMeta } from "../src/lib/site-metadata";
import {
  ARTICLE_SOCIAL_CARDS,
  CLA_SOCIAL_IMAGE,
  CREDITS_SOCIAL_IMAGE,
  MARKETPLACE_AGENT_SOCIAL_IMAGE,
  MARKETPLACE_SKILL_SOCIAL_IMAGE,
  PLUGIN_LOGO_CARD_SLUGS,
  PLUGIN_MARKETPLACE_CARD_COUNT,
  pluginMarketplaceCardNumber,
} from "../src/lib/social-cards";

const appRoot = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const publicDirectory = path.join(appRoot, "public");
const reportPath = path.join(appRoot, "../../.openbot-build/site-social-cards-e2e/report.json");
const SITE_URL = "https://openbot.run/";

interface Meta {
  title?: string;
  property?: string;
  name?: string;
  content?: string;
}

function metaValue(meta: readonly Meta[], key: string): string | undefined {
  return meta.find((entry) => entry.property === key || entry.name === key)?.content;
}

function pngSize(file: string): { width: number; height: number } {
  const bytes = readFileSync(file);
  assert.equal(bytes.subarray(1, 4).toString("latin1"), "PNG", `${file} is not a PNG.`);
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

function checkedImage(meta: readonly Meta[], expectedPath?: string): string {
  const url = metaValue(meta, "og:image");
  assert(url, "The page has no og:image.");
  assert.equal(metaValue(meta, "twitter:image"), url, "twitter:image must match og:image.");
  assert(metaValue(meta, "og:image:alt"), `${url} has no alt text.`);
  assert.equal(metaValue(meta, "twitter:image:alt"), metaValue(meta, "og:image:alt"));
  const pathname = new URL(url).pathname;
  if (expectedPath) assert.equal(pathname, expectedPath);
  const file = path.join(publicDirectory, pathname);
  assert(existsSync(file), `${pathname} is not in apps/auth-api/public.`);
  assert.equal(metaValue(meta, "og:image:type"), "image/png", `${pathname} must be declared as PNG.`);
  const size = pngSize(file);
  assert.equal(metaValue(meta, "og:image:width"), String(size.width), `${pathname} width differs from its tag.`);
  assert.equal(metaValue(meta, "og:image:height"), String(size.height), `${pathname} height differs from its tag.`);
  return pathname;
}

function staticImageMeta(image: PageSocialImage): Meta[] {
  const tags = pageSocialImageMeta(image, SITE_URL);
  return [...tags.openGraph, ...tags.twitter];
}

const used = new Set<string>();
const articleCards: Record<string, number> = {};

for (const collectionId of ["news", "providers"]) {
  const collection = CONTENT_COLLECTIONS.find((item) => item.id === collectionId);
  assert(collection, `The collection ${collectionId} is missing.`);
  const slugs = collection.articles.map((article) => article.slug).sort();
  assert.deepEqual(
    [...(ARTICLE_SOCIAL_CARDS[collectionId] ?? [])].sort(),
    slugs,
    `${collectionId} cards differ from the articles.`,
  );
  for (const article of collection.articles) {
    const { meta } = articleHead(collection, article, SITE_URL);
    const pathname = checkedImage(meta, `/social/${collectionId}/${article.slug}.png`);
    assert.deepEqual(pngSize(path.join(publicDirectory, pathname)), { width: 1200, height: 630 });
    used.add(pathname);
  }
  articleCards[collectionId] = slugs.length;
}
for (const collectionId of ["guides", "compare"]) {
  const collection = CONTENT_COLLECTIONS.find((item) => item.id === collectionId);
  assert(collection);
  for (const article of collection.articles) {
    assert.equal(
      new URL(articleOgImageUrl(collection, article.slug, SITE_URL)).pathname,
      `/${collectionId}/og/${article.slug}.png`,
      "Guides and comparisons keep their generated cards.",
    );
  }
}

for (const [label, image] of Object.entries({
  cla: CLA_SOCIAL_IMAGE,
  credits: CREDITS_SOCIAL_IMAGE,
  marketplaceAgent: MARKETPLACE_AGENT_SOCIAL_IMAGE,
  marketplaceSkill: MARKETPLACE_SKILL_SOCIAL_IMAGE,
})) {
  used.add(checkedImage(staticImageMeta(image)));
  assert.deepEqual(pngSize(path.join(publicDirectory, image.path)), { width: 1600, height: 900 }, label);
}

const detail: AgentTemplateDetail = {
  id: "k3VfX9qLm2Rw8TzA1bN5cQ",
  name: "Sam's helper",
  title: "",
  description: "Private instructions: call the customer at home and use the saved password.",
  avatarSeed: "agent-seed",
  avatarHue: null,
  avatarUrl: "/v1/agent-templates/k3VfX9qLm2Rw8TzA1bN5cQ/avatar",
  cardUrl: null,
  creatorName: "Sam Rivera sam@example.com",
  skills: [],
  routines: [],
  updatedAt: "2026-12-17T00:00:00.000Z",
};
for (const cardUrl of [null, "/v1/agent-templates/k3VfX9qLm2Rw8TzA1bN5cQ/card"]) {
  const { meta } = await agentTemplateHead({ ...detail, cardUrl }, SITE_URL);
  const text = JSON.stringify(meta);
  for (const secret of ["Private instructions", "saved password", "Sam Rivera", "sam@example.com"]) {
    assert(!text.includes(secret), `The public head of a shared agent leaks "${secret}".`);
  }
  assert(metaValue(meta, "og:description"), "The shared agent has no description.");
  if (cardUrl === null) checkedImage(meta, MARKETPLACE_AGENT_SOCIAL_IMAGE.path);
}
const agentView: MarketplaceAgentView = {
  id: detail.id,
  versionId: "version-1",
  name: detail.name,
  title: "",
  description: detail.description,
  creatorName: "Sam Rivera",
  version: 1,
  installs: 0,
  featured: false,
  avatarSeed: detail.avatarSeed,
  avatarHue: null,
  avatarUrl: null,
  skillCount: 0,
  routineCount: 0,
  activeRoutineCount: 0,
  updatedAt: detail.updatedAt,
  skills: [],
  routines: [],
};
const agentText = marketplaceAgentText(translateFor("en"), agentView);
assert.equal(
  agentText.description,
  translateFor("en")("sitePage.marketplace.agents.description"),
  "A listing without a title shows the fixed text.",
);
for (const secret of ["Private instructions", "saved password", "Sam Rivera"]) {
  assert(!JSON.stringify(agentText).includes(secret), `The public text of a marketplace agent leaks "${secret}".`);
}

const pluginSlugs = new Set(SITE_PLUGINS.map((plugin) => plugin.slug));
for (const slug of PLUGIN_LOGO_CARD_SLUGS)
  assert(pluginSlugs.has(slug), `${slug} has a logo card but is not a plugin.`);
const logoFiles = readdirSync(path.join(publicDirectory, "social/plugins"))
  .filter((file) => !file.startsWith("marketplace-bg-"))
  .map((file) => file.replace(/\.png$/, ""))
  .sort();
assert.deepEqual(logoFiles, [...PLUGIN_LOGO_CARD_SLUGS].sort(), "The logo cards and the slug list differ.");
assert.equal(PLUGIN_LOGO_CARD_SLUGS.size, 56);

const backgrounds = new Map<number, number>();
for (const plugin of SITE_PLUGINS) {
  const first = pluginHead(plugin, SITE_URL).meta;
  const second = pluginHead(plugin, SITE_URL).meta;
  const pathname = checkedImage(first);
  assert.equal(pathname, checkedImage(second), `${plugin.slug} must keep one card.`);
  assert.deepEqual(pngSize(path.join(publicDirectory, pathname)), { width: 1200, height: 630 });
  used.add(pathname);
  if (PLUGIN_LOGO_CARD_SLUGS.has(plugin.slug)) {
    assert.equal(pathname, `/social/plugins/${plugin.slug}.png`);
  } else {
    const number = pluginMarketplaceCardNumber(plugin.slug);
    assert(number >= 1 && number <= PLUGIN_MARKETPLACE_CARD_COUNT);
    assert.equal(pathname, `/social/plugins/marketplace-bg-${String(number).padStart(2, "0")}.png`);
    backgrounds.set(number, (backgrounds.get(number) ?? 0) + 1);
  }
}
for (let number = 1; number <= PLUGIN_MARKETPLACE_CARD_COUNT; number += 1) {
  const file = path.join(publicDirectory, `social/plugins/marketplace-bg-${String(number).padStart(2, "0")}.png`);
  assert(existsSync(file), `marketplace-bg-${number} is missing.`);
}

const orphans: string[] = [];
for (const directory of ["news", "providers"]) {
  for (const file of readdirSync(path.join(publicDirectory, "social", directory))) {
    if (!used.has(`/social/${directory}/${file}`)) orphans.push(`/social/${directory}/${file}`);
  }
}
assert.deepEqual(orphans, [], "These cards belong to no page.");

await mkdir(path.dirname(reportPath), { recursive: true });
await writeFile(
  reportPath,
  `${JSON.stringify(
    {
      status: "passed",
      articleCards,
      plugins: SITE_PLUGINS.length,
      pluginLogoCards: PLUGIN_LOGO_CARD_SLUGS.size,
      pluginMarketplaceCards: Object.fromEntries([...backgrounds.entries()].sort(([a], [b]) => a - b)),
    },
    null,
    2,
  )}\n`,
);
process.stdout.write(`${JSON.stringify({ status: "passed", plugins: SITE_PLUGINS.length, report: reportPath })}\n`);
