import type { SkillCategory, SkillmdSkillPage, SkillmdSkillQuery, SkillmdSkillSummary } from "@openbot/contracts/ipc";
import { isDynamicRecord, isString } from "@openbot/contracts/runtime-values";
import { sourceText } from "@openbot/i18n/source";
import { MAX_BYTES } from "./skill-package";

const API_ORIGIN = "https://api.skillmd.com";
const DEFAULT_LIMIT = 30;
const MAX_LIMIT = 100;
const MAX_QUERY_LENGTH = 200;
const MAX_OFFSET = 10_000;
const REQUEST_TIMEOUT_MS = 20_000;
const BUNDLE_TIMEOUT_MS = 60_000;
const SLUG_PATTERN = /^[a-z0-9][a-z0-9._-]*\/[a-z0-9][a-z0-9._-]*$/iu;
const SLUG_MAX_LENGTH = 200;

export interface SkillmdSkillDetail {
  slug: string;
  name: string;
  verified: boolean;
  bundleUrl: string;
  category: string;
  license: string | null;
}

interface SkillmdRawSkill {
  slug: string;
  title: string;
  description: string;
  category: string;
  verified: boolean;
}

interface SkillmdListResponse {
  items: Array<SkillmdRawSkill | null>;
  count: number;
}

interface SkillmdDetailResponse {
  title: string;
  verified: boolean;
  bundleUrl: string;
  category: string;
  license: string | null;
}

export async function searchSkillmd(query: SkillmdSkillQuery): Promise<SkillmdSkillPage> {
  const limit = clampInteger(query.limit ?? DEFAULT_LIMIT, 1, MAX_LIMIT);
  const offset = clampInteger(query.offset ?? 0, 0, MAX_OFFSET);
  const text = (query.query ?? "").trim().slice(0, MAX_QUERY_LENGTH);
  const url = text
    ? `${API_ORIGIN}/v1/search?q=${encodeURIComponent(text)}&limit=${limit}&offset=${offset}`
    : `${API_ORIGIN}/v1/skills?limit=${limit}&offset=${offset}`;
  const page = await requestJson(url, decodeListResponse);
  const skills: SkillmdSkillSummary[] = [];
  for (const item of page.items) {
    if (item?.verified !== true) continue;
    skills.push({
      slug: item.slug,
      name: item.title,
      description: item.description,
      category: item.category,
      verified: true,
    });
  }
  return {
    skills,
    nextOffset: page.count === limit ? offset + limit : null,
  };
}

export async function fetchSkillmdDetail(slug: string): Promise<SkillmdSkillDetail> {
  const path = requireSlug(slug)
    .split("/")
    .map((part) => encodeURIComponent(part))
    .join("/");
  const detail = await requestJson(`${API_ORIGIN}/v1/skills/${path}`, decodeDetailResponse);
  return {
    slug,
    name: detail.title,
    verified: detail.verified,
    bundleUrl: detail.bundleUrl,
    category: detail.category,
    license: detail.license,
  };
}

export async function downloadSkillmdBundle(bundleUrl: string): Promise<Uint8Array> {
  const url = requireBundleUrl(bundleUrl);
  const response = await fetchWithTimeout(url, BUNDLE_TIMEOUT_MS);
  if (!response.ok) throw new Error(sourceText("error.skill.skillmdUnavailable"));
  if (new URL(response.url).origin !== API_ORIGIN) throw new Error(sourceText("error.skill.skillmdBadResponse"));
  const declared = Number(response.headers.get("content-length") ?? "0");
  if (declared > MAX_BYTES) throw new Error(sourceText("error.skill.packageTooLarge"));
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (bytes.byteLength > MAX_BYTES) throw new Error(sourceText("error.skill.packageTooLarge"));
  return bytes;
}

function decodeListResponse(value: unknown): SkillmdListResponse {
  if (!isDynamicRecord(value) || !Array.isArray(value.items))
    throw new Error(sourceText("error.skill.skillmdBadResponse"));
  return { items: value.items.map(decodeRawSkill), count: value.items.length };
}

function decodeRawSkill(value: unknown): SkillmdRawSkill | null {
  if (
    !isDynamicRecord(value) ||
    !isString(value.slug) ||
    !isString(value.title) ||
    !isString(value.description) ||
    !SLUG_PATTERN.test(value.slug)
  )
    return null;
  return {
    slug: value.slug,
    title: value.title,
    description: value.description,
    category: isString(value.category) ? value.category : "",
    verified: value.verified === true,
  };
}

function decodeDetailResponse(value: unknown): SkillmdDetailResponse {
  if (!isDynamicRecord(value) || !isString(value.title) || !isString(value.bundle_url))
    throw new Error(sourceText("error.skill.skillmdBadResponse"));
  return {
    title: value.title,
    verified: value.verified === true,
    bundleUrl: requireBundleUrl(value.bundle_url),
    category: isString(value.category) ? value.category : "",
    license: isString(value.license) ? value.license : null,
  };
}

function requireSlug(value: string): string {
  const slug = value.trim();
  if (slug.length > SLUG_MAX_LENGTH || !SLUG_PATTERN.test(slug)) throw new Error(sourceText("error.skill.notFound"));
  return slug;
}

function requireBundleUrl(value: string): string {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error(sourceText("error.skill.skillmdBadResponse"));
  }
  if (url.origin !== API_ORIGIN || !url.pathname.startsWith("/api/skills/"))
    throw new Error(sourceText("error.skill.skillmdBadResponse"));
  return url.toString();
}

async function requestJson<T>(url: string, decode: (value: unknown) => T): Promise<T> {
  const response = await fetchWithTimeout(url, REQUEST_TIMEOUT_MS, {
    accept: "application/json",
  });
  if (response.status === 404) throw new Error(sourceText("error.skill.notFound"));
  if (!response.ok) throw new Error(sourceText("error.skill.skillmdUnavailable"));
  let value: unknown;
  try {
    value = await response.json();
  } catch {
    throw new Error(sourceText("error.skill.skillmdBadResponse"));
  }
  return decode(value);
}

async function fetchWithTimeout(url: string, timeout: number, headers: Record<string, string> = {}): Promise<Response> {
  try {
    return await fetch(url, {
      headers,
      redirect: "follow",
      signal: AbortSignal.timeout(timeout),
    });
  } catch {
    throw new Error(sourceText("error.skill.skillmdUnavailable"));
  }
}

function clampInteger(value: number, minimum: number, maximum: number): number {
  return Number.isFinite(value) ? Math.min(Math.max(Math.trunc(value), minimum), maximum) : minimum;
}

export function skillmdCategory(value: string): SkillCategory {
  const category = value.trim().toLowerCase();
  if (category === "docs" || category.includes("writing") || category.includes("document")) return "documents";
  if (category === "design" || category.includes("design")) return "design";
  if (category === "research" || category.includes("research")) return "research";
  if (category === "data" || category.includes("analytic")) return "data-analytics";
  if (category.includes("automat") || category === "integrations" || category === "devops") return "automation";
  if (category === "coding" || category.includes("develop") || category.includes("engineer") || category === "web")
    return "coding";
  if (category.includes("productiv") || category === "product" || category === "marketing" || category === "finance")
    return "productivity";
  return "other";
}

export function skillmdSlug(name: string): string {
  const value = name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9]+/gu, "-")
    .replace(/^-|-$/gu, "")
    .slice(0, 64);
  return value || "skill";
}
