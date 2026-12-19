import {
  type CommunityDraft,
  type CommunityPage,
  decodeCommunityPage,
  decodeCommunitySubmission,
  decodeCommunitySubmissions,
} from "@openbot/contracts/community-marketplace";
import {
  type AgentTemplateDetail,
  decodeAgentTemplateDetail,
  decodeMarketplaceAgentDetail,
  decodeMarketplaceAgentPage,
  decodeMarketplaceSkillDetail,
  decodeMarketplaceSkillPage,
  type MarketplaceAgentDetail,
  type MarketplaceAgentPage,
  type MarketplaceAgentQuery,
  type MarketplaceSkillDetail,
  type MarketplaceSkillPage,
  type MarketplaceSkillQuery,
  marketplaceQueryParams,
} from "@openbot/contracts/ipc";
import { decodePluginCatalog, PLUGIN_CATALOG_PATH, type PluginCatalog } from "@openbot/contracts/plugin-catalog";
import { isDynamicRecord, isString } from "@openbot/contracts/runtime-values";
import { sourceText } from "@openbot/i18n/source";
import { Effect, Schema } from "effect";

class MarketplaceCatalogError extends Schema.TaggedError<MarketplaceCatalogError>()("MarketplaceCatalogError", {
  message: Schema.String,
}) {}

export interface MarketplaceCatalog {
  community: { list: (cursor?: string) => Effect.Effect<CommunityPage, MarketplaceCatalogError> };
  skills: {
    list: (query?: MarketplaceSkillQuery) => Effect.Effect<MarketplaceSkillPage, MarketplaceCatalogError>;
    get: (skillId: string) => Effect.Effect<MarketplaceSkillDetail, MarketplaceCatalogError>;
    getBySlug: (slug: string) => Effect.Effect<MarketplaceSkillDetail, MarketplaceCatalogError>;
  };
  agents: {
    list: (query?: MarketplaceAgentQuery) => Effect.Effect<MarketplaceAgentPage, MarketplaceCatalogError>;
    get: (listingId: string) => Effect.Effect<MarketplaceAgentDetail, MarketplaceCatalogError>;
    getListing: (agentId: string) => Effect.Effect<MarketplaceAgentDetail, MarketplaceCatalogError>;
  };
  templates: { get: (templateId: string) => Effect.Effect<AgentTemplateDetail, MarketplaceCatalogError> };
  plugins: { catalog: () => Effect.Effect<PluginCatalog, MarketplaceCatalogError> };
}

export function createMarketplaceCatalog(request: typeof fetch): MarketplaceCatalog {
  const read = Effect.fn("MarketplaceCatalog.read")(function* <T>(
    path: string,
    decode: (value: unknown) => T,
    failure = sourceText("error.marketplace.catalogLoadFailed"),
  ) {
    const response = yield* Effect.tryPromise({
      try: (signal) => request(path, { headers: { accept: "application/json" }, signal }),
      catch: (error) => new MarketplaceCatalogError({ message: error instanceof Error ? error.message : failure }),
    });
    if (!response.ok) return yield* new MarketplaceCatalogError({ message: failure });
    const value = yield* Effect.tryPromise({
      try: () => response.json(),
      catch: (error) => new MarketplaceCatalogError({ message: error instanceof Error ? error.message : failure }),
    });
    return yield* Effect.try({
      try: () => decode(value),
      catch: (error) => new MarketplaceCatalogError({ message: error instanceof Error ? error.message : failure }),
    });
  });
  return {
    community: {
      list: (cursor) => read(communityCatalogPath(cursor), decodeCommunityPage),
    },
    skills: {
      list: (query = {}) => read(`/v1/skills/?${marketplaceQueryParams(query)}`, decodeMarketplaceSkillPage),
      get: (skillId) => read(`/v1/skills/${encodeURIComponent(skillId)}`, decodeMarketplaceSkillDetail),
      getBySlug: (slug) => read(`/v1/skills/slug/${encodeURIComponent(slug)}`, decodeMarketplaceSkillDetail),
    },
    agents: {
      list: (query = {}) =>
        read(`/v1/marketplace/agents/?${marketplaceQueryParams(query)}`, decodeMarketplaceAgentPage),
      get: (listingId) => read(`/v1/marketplace/agents/${encodeURIComponent(listingId)}`, decodeMarketplaceAgentDetail),
      getListing: (agentId) =>
        read(`/v1/marketplace/agents/${encodeURIComponent(agentId)}/listing`, decodeMarketplaceAgentDetail),
    },
    plugins: { catalog: () => read(PLUGIN_CATALOG_PATH, decodePluginCatalog) },
    templates: {
      get: (templateId) =>
        read(
          `/v1/agent-templates/${encodeURIComponent(templateId)}`,
          decodeAgentTemplateDetail,
          sourceText("error.marketplace.templateUnreadable"),
        ),
    },
  };
}

const COMMUNITY_PATH = "/v1/marketplace/community";

export function communityCatalogPath(cursor?: string) {
  return `${COMMUNITY_PATH}?limit=50${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`;
}

export function communitySubmissionError(code: string | null): string {
  switch (code) {
    case "sign_in_required":
    case "unauthorized":
      return sourceText("error.auth.signInFirst");
    case "invalid_version":
      return sourceText("error.marketplace.submissionVersion");
    case "submission_contains_secret":
      return sourceText("error.marketplace.submissionPrivate");
    case "invalid_submission":
    case "invalid_json":
    case "request_too_large":
      return sourceText("error.marketplace.submissionInvalid");
    case "submission_not_found":
    case "submission_conflict":
      return sourceText("error.marketplace.submissionConflict");
    case "listing_limit":
      return sourceText("error.marketplace.listingLimit");
    case "submission_limit":
    case "rate_limited":
      return sourceText("error.marketplace.submissionLimit");
    default:
      return sourceText("error.marketplace.submissionUnavailable");
  }
}

export function createCommunityAccount(
  request: typeof fetch,
  containsSecret: (text: string) => boolean,
  browser = false,
) {
  const path = browser ? `/api/browser${COMMUNITY_PATH}` : COMMUNITY_PATH;
  const call = Effect.fn("CommunityAccount.request")(function* <T>(
    decode: (value: unknown) => T,
    draft?: CommunityDraft,
  ) {
    const failure = () =>
      new MarketplaceCatalogError({
        message: draft ? communitySubmissionError(null) : sourceText("error.marketplace.catalogLoadFailed"),
      });
    const body = draft ? yield* Effect.try({ try: () => JSON.stringify(draft), catch: failure }) : undefined;
    if (body && containsSecret(body)) {
      return yield* new MarketplaceCatalogError({ message: communitySubmissionError("submission_contains_secret") });
    }
    const response = yield* Effect.tryPromise({
      try: (signal) =>
        request(draft ? path : `${path}/mine`, {
          method: draft ? "POST" : "GET",
          cache: "no-store",
          ...(browser ? { credentials: "same-origin" } : {}),
          headers: {
            accept: "application/json",
            ...(browser ? { "X-OpenBot-Browser": "1" } : {}),
            ...(draft ? { "content-type": "application/json" } : {}),
          },
          ...(body ? { body } : {}),
          signal,
        }),
      catch: failure,
    });
    const value = yield* Effect.tryPromise({ try: () => response.json(), catch: failure });
    if (!response.ok) {
      if (!draft) return yield* failure();
      const code =
        isDynamicRecord(value) && isDynamicRecord(value.error) && isString(value.error.code) ? value.error.code : null;
      return yield* new MarketplaceCatalogError({ message: communitySubmissionError(code) });
    }
    return yield* Effect.try({ try: () => decode(value), catch: failure });
  });
  return {
    mine: () =>
      call(decodeCommunitySubmissions).pipe(
        Effect.timeoutOrElse({
          duration: "15 seconds",
          orElse: () =>
            Effect.fail(new MarketplaceCatalogError({ message: sourceText("error.marketplace.catalogLoadFailed") })),
        }),
      ),
    submit: (draft: CommunityDraft) =>
      call(decodeCommunitySubmission, draft).pipe(
        Effect.timeoutOrElse({
          duration: "45 seconds",
          orElse: () => Effect.fail(new MarketplaceCatalogError({ message: communitySubmissionError(null) })),
        }),
      ),
  };
}
