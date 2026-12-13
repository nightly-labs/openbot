import { isSkillCategory } from "@openbot/contracts/ipc";
import { isString } from "@openbot/contracts/runtime-values";
import { createFileRoute } from "@tanstack/solid-router";
import { Effect } from "effect";
import { runApiResponse } from "../../../../server/effect-runtime";
import { readMultipartFormData } from "../../../../server/json-body";
import { normalizeMarketplaceQuery, parseMarketplaceLimit } from "../../../../server/marketplace-pagination";
import {
  apiError,
  enforceMarketplaceMutationRateLimit,
  json,
  marketplaceErrorResponse,
  publicMarketplaceJson,
  requestAgentMarketplace,
  requestCopyCreatorProfile,
  requestUser,
} from "../../../../server/request-auth";

const AGENT_SUBMISSION_BODY_LIMIT = 8 * 1024 * 1024;

export const Route = createFileRoute("/v1/marketplace/agents/")({
  server: {
    handlers: {
      GET: ({ request }) =>
        runApiResponse(
          Effect.gen(function* () {
            const url = new URL(request.url);
            const category = url.searchParams.get("category") ?? undefined;
            if (category !== undefined && !isSkillCategory(category))
              return apiError(400, "invalid_category", "Unknown agent category.");
            const sort = url.searchParams.get("sort") ?? undefined;
            if (sort && sort !== "installs") return apiError(400, "invalid_sort", "Unknown agent sort order.");
            const verifiedParam = url.searchParams.get("verified");
            if (verifiedParam !== null && verifiedParam !== "true" && verifiedParam !== "false")
              return apiError(400, "invalid_verified", "The verified filter must be true or false.");
            return publicMarketplaceJson(
              yield* requestAgentMarketplace().list({
                ...(category ? { category } : {}),
                query: normalizeMarketplaceQuery(url.searchParams.get("query") ?? undefined),
                featured: url.searchParams.get("featured") === "true",
                verified: verifiedParam === null ? undefined : verifiedParam === "true",
                sort: sort === "installs" ? sort : undefined,
                cursor: url.searchParams.get("cursor") ?? undefined,
                limit: parseMarketplaceLimit(url.searchParams.get("limit")),
              }),
            );
          }),
          marketplaceErrorResponse,
        ),
      POST: ({ request }) =>
        runApiResponse(
          Effect.gen(function* () {
            const user = yield* requestUser(request);
            if (!user) return apiError(401, "unauthorized", "Sign in is required.");
            yield* enforceMarketplaceMutationRateLimit("upload", user.id);
            const form = yield* readMultipartFormData(request, AGENT_SUBMISSION_BODY_LIMIT);
            const showCreatorAvatar = form.get("showCreatorAvatar");
            if (showCreatorAvatar !== null && showCreatorAvatar !== "true" && showCreatorAvatar !== "false")
              return apiError(400, "invalid_consent", "Choose whether to show your creator photo.");
            const category = form.get("category");
            if (category !== null && !isSkillCategory(category))
              return apiError(400, "invalid_category", "Unknown agent category.");
            const snapshotText = form.get("snapshot");
            const avatar = form.get("avatar");
            const agentId = form.get("agentId");
            if (!isString(snapshotText)) return apiError(400, "invalid_submission", "An agent snapshot is required.");
            if (avatar !== null && !(avatar instanceof File))
              return apiError(400, "invalid_avatar", "The avatar is invalid.");
            yield* requestCopyCreatorProfile(user.id);
            return json(
              yield* requestAgentMarketplace().submit({
                user,
                ...(showCreatorAvatar !== null ? { showCreatorAvatar: showCreatorAvatar === "true" } : {}),
                snapshot: JSON.parse(snapshotText),
                ...(category ? { category } : {}),
                avatar:
                  avatar instanceof File
                    ? {
                        bytes: new Uint8Array(yield* Effect.promise(() => avatar.arrayBuffer())),
                        mimeType: avatar.type,
                      }
                    : null,
                ...(isString(agentId) && agentId ? { agentId } : {}),
              }),
              201,
            );
          }),
          marketplaceErrorResponse,
        ),
    },
  },
});
