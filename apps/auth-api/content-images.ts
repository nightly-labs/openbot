import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { isDynamicRecord } from "@openbot/contracts/runtime-values";
import type { Plugin } from "vite";
import type { RivalMarkName } from "./src/components/compare/rival-mark-shapes";
import { COMPARISONS } from "./src/content/compare";
import { articleGradient } from "./src/lib/article-gradient";
import { CONTENT_COLLECTIONS } from "./src/lib/content";
import {
  articleArtPath,
  CONTENT_ART_SHAPES,
  type CollectionArticle,
  type ContentCollection,
  type ContentImageHeadline,
} from "./src/lib/content-collection";
import {
  PLUGIN_INDEX_SHARE_IMAGE_PATH,
  PLUGIN_SHARE_IMAGES,
  type PluginShareImage,
  type PluginShareTile,
  pluginShareImagePath,
} from "./src/lib/plugin-share-images";

const require = createRequire(import.meta.url);
const appRoot = path.dirname(fileURLToPath(import.meta.url));

export const CONTENT_ART_DIRECTORY = path.join(appRoot, "content-art");
export const CONTENT_BACKGROUND_DIRECTORY = path.join(appRoot, "content-backgrounds");
export const CONTENT_ART_MANIFEST = path.join(CONTENT_ART_DIRECTORY, "manifest.json");

const GENERATOR_VERSION = 1;

const OG_WIDTH = 1200;
const OG_HEIGHT = 630;
const CARD_SIZES = {
  featured: { width: 1216, height: 640 },
  card: { width: 1200, height: 600 },
  article: { width: 1260, height: 540 },
} as const;

export interface ContentImageJob {
  fileName: string;
  slug: string;
  title: string;
  eyebrow: string;
  background?: string | undefined;
  layout?: "centered" | "headline" | undefined;
  headline?: ContentImageHeadline | undefined;
  width: number;
  height: number;
  withTitle: boolean;
  lockup?: ContentImageLockup | undefined;
  markRow?: readonly ContentImageMark[] | undefined;
  appBadge?: ContentImageAppBadge | undefined;
  labelBadge?: ContentImageLabelBadge | undefined;
}

export interface ContentImageLabelBadge {
  icon: string;
  label: string;
}

export interface ContentImageAppBadge {
  icon: string;
  tile: PluginShareTile;
  hue: number;
}

export interface ContentImageRenderJob extends ContentImageJob {
  backgroundUrl?: string | undefined;
  iconUrl?: string | undefined;
}

export type ContentImageMark = RivalMarkName | "openbot";

export interface ContentImageLockup {
  rivalMark: RivalMarkName;
  rivalName: string;
  left?: { mark: RivalMarkName; name: string } | undefined;
}

export type ContentArtManifest = Record<string, string>;

export function contentImages(): Plugin {
  return {
    name: "openbot-content-images",
    apply: "build",
    async generateBundle() {
      if (this.environment.name !== "client") return;

      const problems = await contentArtProblems();
      if (problems.length > 0) {
        throw new Error(
          `The committed article artwork does not match the articles:\n${problems.map((problem) => `  - ${problem}`).join("\n")}\nRun \`bun run api:images\` and commit apps/auth-api/content-art.`,
        );
      }

      for (const job of contentImageJobs()) {
        const source = await readFile(path.join(CONTENT_ART_DIRECTORY, job.fileName));
        this.emitFile({ type: "asset", fileName: job.fileName, source });
      }
    },
  };
}

export function contentImageJobs(): ContentImageJob[] {
  return [
    ...CONTENT_COLLECTIONS.flatMap(collectionJobs),
    ...PLUGIN_SHARE_IMAGES.map(pluginShareJob),
    pluginIndexShareJob(),
  ];
}

function pluginIndexShareJob(): ContentImageJob {
  return {
    fileName: PLUGIN_INDEX_SHARE_IMAGE_PATH.slice(1),
    slug: "plugins",
    title: "Plugins",
    eyebrow: "",
    background: "compare/best-ai-agent-apps.jpg",
    layout: "centered",
    width: OG_WIDTH,
    height: OG_HEIGHT,
    withTitle: false,
    labelBadge: { icon: "brand/openbot-felt-icon.png", label: "Plugins" },
  };
}

const PLUGIN_SHARE_CLOTHS: readonly { cloth: string; hue: number }[] = [
  { cloth: "best-ai-agent-apps", hue: 0 },
  { cloth: "chatgpt-dots", hue: 0 },
  { cloth: "claude-code-vs-antigravity", hue: 0 },
  { cloth: "claude-cowork", hue: 0 },
  { cloth: "codex-vs-claude-code", hue: 0 },
  { cloth: "cursor-vs-claude-code", hue: 0 },
  { cloth: "devin", hue: 0 },
  { cloth: "grok-bot", hue: 0 },
  { cloth: "hermes-agent", hue: 0 },
  { cloth: "instinct", hue: 0 },
  { cloth: "instinct", hue: 60 },
  { cloth: "manus", hue: 0 },
  { cloth: "muse", hue: 0 },
  { cloth: "openclaw", hue: 0 },
  { cloth: "openclaw", hue: 320 },
  { cloth: "paperclip", hue: 0 },
  { cloth: "paperclip", hue: 60 },
  { cloth: "viktor", hue: 0 },
  { cloth: "viktor", hue: 310 },
];

function pluginShareJob(image: PluginShareImage): ContentImageJob {
  const path = pluginShareImagePath(image.slug);
  if (!path) throw new Error(`${image.slug} has no share image path.`);
  const digest = createHash("sha256").update(image.slug).digest();
  const felt = PLUGIN_SHARE_CLOTHS[digest.readUInt32BE(0) % PLUGIN_SHARE_CLOTHS.length] ?? PLUGIN_SHARE_CLOTHS[0];
  if (!felt) throw new Error("No felt cloth for plugin share images.");
  return {
    fileName: path.slice(1),
    slug: image.slug,
    title: image.slug,
    eyebrow: "",
    background: `compare/${felt.cloth}.jpg`,
    layout: "centered",
    width: OG_WIDTH,
    height: OG_HEIGHT,
    withTitle: false,
    appBadge: { icon: `plugins/${image.icon}`, tile: image.tile, hue: felt.hue },
  };
}

function collectionJobs(collection: ContentCollection): ContentImageJob[] {
  return collection.articles.flatMap((article) => {
    if (collection.imageLayout === "headline" && !article.imageHeadline) {
      throw new Error(`${collection.id}/${article.slug} needs an imageHeadline for its social card.`);
    }
    return articleJobs(collection, article);
  });
}

function articleJobs(collection: ContentCollection, article: CollectionArticle): ContentImageJob[] {
  return [
    {
      fileName: `${collection.id}/og/${article.slug}.png`,
      slug: article.slug,
      title: article.title,
      eyebrow: collection.imageEyebrow,
      background: collection.imageBackgrounds && `${collection.id}/${article.slug}.jpg`,
      layout: collection.imageLayout,
      headline: article.imageHeadline,
      width: OG_WIDTH,
      height: OG_HEIGHT,
      withTitle: true,
      lockup: comparisonLockup(collection, article.slug),
      markRow: roundupMarkRow(collection, article.slug),
    },
    ...CONTENT_ART_SHAPES.map((shape) => ({
      fileName: articleArtPath(collection, article.slug, shape).slice(1),
      slug: article.slug,
      title: article.title,
      eyebrow: collection.imageEyebrow,
      width: CARD_SIZES[shape].width,
      height: CARD_SIZES[shape].height,
      withTitle: false,
    })),
  ];
}

function comparisonLockup(collection: ContentCollection, slug: string): ContentImageLockup | undefined {
  const page = collection.id === "compare" ? COMPARISONS[slug] : undefined;
  switch (page?.kind) {
    case undefined:
    case "openbot":
      return page && { rivalMark: page.rival.mark, rivalName: page.rival.name };
    case "matchup": {
      const [a, b] = page.products;
      return { rivalMark: b.mark, rivalName: b.name, left: { mark: a.mark, name: a.name } };
    }
    case "roundup":
      return undefined;
  }
}

function roundupMarkRow(collection: ContentCollection, slug: string): ContentImageMark[] | undefined {
  const page = collection.id === "compare" ? COMPARISONS[slug] : undefined;
  return page?.kind === "roundup" ? page.apps.map((app) => app.mark) : undefined;
}

export function contentImageKey(job: ContentImageJob): string {
  const gradient = articleGradient(job.title);
  const digest = createHash("sha256")
    .update(
      JSON.stringify({
        generator: GENERATOR_VERSION,
        shaders: shadersVersion(),
        job,
        gradient,
        background: job.background && backgroundDigest(job.background),
        icon: badgeIconDigest(job),
      }),
    )
    .digest("hex");
  return digest.slice(0, 32);
}

export function badgeIcon(job: ContentImageJob): string | undefined {
  return job.appBadge?.icon ?? job.labelBadge?.icon;
}

function badgeIconDigest(job: ContentImageJob): string | undefined {
  const icon = badgeIcon(job);
  return icon && backgroundDigest(icon);
}

function backgroundDigest(background: string): string {
  return createHash("sha256")
    .update(readFileSync(path.join(CONTENT_BACKGROUND_DIRECTORY, background)))
    .digest("hex");
}

function shadersVersion(): string {
  const manifest: { workspaces: { catalog: Record<string, string> } } = require("../../package.json");
  return manifest.workspaces.catalog["@paper-design/shaders"] ?? "unknown";
}

export async function contentArtProblems(): Promise<string[]> {
  const manifest = await readContentArtManifest();
  const jobs = contentImageJobs();
  const expected = new Set(jobs.map((job) => job.fileName));
  const present = new Set(await listContentArt());
  const problems: string[] = [];

  for (const job of jobs) {
    if (!present.has(job.fileName)) problems.push(`${job.fileName} is missing.`);
    else if (manifest[job.fileName] !== contentImageKey(job)) problems.push(`${job.fileName} is out of date.`);
  }
  for (const fileName of present) {
    if (!expected.has(fileName)) problems.push(`${fileName} belongs to no article or app.`);
  }
  return problems;
}

export async function readContentArtManifest(): Promise<ContentArtManifest> {
  let text: string;
  try {
    text = await readFile(CONTENT_ART_MANIFEST, "utf8");
  } catch {
    return {};
  }
  const value = JSON.parse(text);
  if (!isDynamicRecord(value)) throw new Error(`${CONTENT_ART_MANIFEST} must hold one object.`);
  const manifest: ContentArtManifest = {};
  for (const [fileName, key] of Object.entries(value)) {
    if (typeof key === "string") manifest[fileName] = key;
  }
  return manifest;
}

const CONTENT_ART_FILE = /\.(png|webp|jpg)$/;

export async function listContentArt(): Promise<string[]> {
  let entries: string[];
  try {
    entries = await readdir(CONTENT_ART_DIRECTORY, { recursive: true });
  } catch {
    return [];
  }
  return entries.filter((entry) => CONTENT_ART_FILE.test(entry)).map((entry) => entry.split(path.sep).join("/"));
}
