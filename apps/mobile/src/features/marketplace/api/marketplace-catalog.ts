import type { CommunityDraft } from "@openbot/contracts/community-marketplace";
import type {
  MarketplaceAgentDetail,
  MarketplaceAgentPage,
  MarketplaceAgentQuery,
  MarketplaceSkillDetail,
  MarketplaceSkillPage,
  MarketplaceSkillQuery,
} from "@openbot/contracts/ipc";
import type { PluginCatalog } from "@openbot/contracts/plugin-catalog";
import { containsSecret } from "@openbot/logging";
import { runTeamEffect } from "@openbot/team-client";
import {
  createCommunityAccount,
  createMarketplaceCatalog,
  type MarketplaceCatalog,
} from "@openbot/team-client/marketplace-catalog";
import { fetchMobileAccount } from "@/features/auth/api/account-fetch";
import type { MobileSession } from "@/features/auth/api/mobile-auth";
import { fetch } from "@/features/support/model/logged-fetch";

const CATALOG_REQUEST_TIMEOUT_MS = 10_000;

export const MARKETPLACE_PAGE_SIZE = 50;

function catalogFor(apiUrl: string): MarketplaceCatalog {
  return createMarketplaceCatalog(async (input, init) => {
    const controller = new AbortController();
    const abort = () => controller.abort();
    init?.signal?.addEventListener("abort", abort, { once: true });
    if (init?.signal?.aborted) controller.abort();
    const timeout = setTimeout(abort, CATALOG_REQUEST_TIMEOUT_MS);
    try {
      return await fetch(new URL(String(input), apiUrl).toString(), {
        headers: { accept: "application/json" },
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timeout);
      init?.signal?.removeEventListener("abort", abort);
    }
  });
}

export function catalogImageUrl(apiUrl: string, url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const resolved = new URL(url, apiUrl);
    return resolved.protocol === "https:" || resolved.origin === new URL(apiUrl).origin ? resolved.toString() : null;
  } catch {
    return null;
  }
}

export function pluginIconUrl(apiUrl: string, slug: string, appId: string): string {
  const url = new URL(`/plugins/icon/${encodeURIComponent(slug)}`, apiUrl);
  url.searchParams.set("app", appId);
  return url.toString();
}

export function listMarketplaceAgents(
  apiUrl: string,
  query: MarketplaceAgentQuery,
  signal?: AbortSignal,
): Promise<MarketplaceAgentPage> {
  return runTeamEffect(catalogFor(apiUrl).agents.list(query), signal);
}

export function listMarketplaceSkills(
  apiUrl: string,
  query: MarketplaceSkillQuery,
  signal?: AbortSignal,
): Promise<MarketplaceSkillPage> {
  return runTeamEffect(catalogFor(apiUrl).skills.list(query), signal);
}

export function loadMarketplaceAgent(
  apiUrl: string,
  listingId: string,
  signal?: AbortSignal,
): Promise<MarketplaceAgentDetail> {
  return runTeamEffect(catalogFor(apiUrl).agents.get(listingId), signal);
}

export function loadMarketplaceSkill(
  apiUrl: string,
  skillId: string,
  signal?: AbortSignal,
): Promise<MarketplaceSkillDetail> {
  return runTeamEffect(catalogFor(apiUrl).skills.get(skillId), signal);
}

export function loadPluginCatalog(apiUrl: string, signal?: AbortSignal): Promise<PluginCatalog> {
  return runTeamEffect(catalogFor(apiUrl).plugins.catalog(), signal);
}

export function listCommunityMarketplace(apiUrl: string, cursor?: string, signal?: AbortSignal) {
  return runTeamEffect(catalogFor(apiUrl).community.list(cursor), signal);
}

function communityAccount(session: MobileSession) {
  return createCommunityAccount(
    (path, init) =>
      fetchMobileAccount(session, String(path), {
        method: init?.method,
        headers: { accept: "application/json", ...(init?.body ? { "content-type": "application/json" } : {}) },
        ...(typeof init?.body === "string" ? { body: init.body } : {}),
        signal: init?.signal ?? undefined,
      }),
    containsSecret,
  );
}

export function myCommunitySubmissions(session: MobileSession, signal?: AbortSignal) {
  return runTeamEffect(communityAccount(session).mine(), signal);
}

export function submitToMarketplace(session: MobileSession, draft: CommunityDraft) {
  return runTeamEffect(communityAccount(session).submit(draft));
}
