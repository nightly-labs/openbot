import { createFileRoute } from "@tanstack/solid-router";
import { Effect } from "effect";
import { COMMUNITY_BODY_LIMIT } from "../../../server/community-marketplace";
import { runApiResponse } from "../../../server/effect-runtime";
import { readJsonObject } from "../../../server/json-body";
import {
  apiError,
  enforceMarketplaceMutationRateLimit,
  json,
  marketplaceErrorResponse,
  publicMarketplaceJson,
  requestCommunityMarketplace,
  requestUser,
} from "../../../server/request-auth";

export const Route = createFileRoute("/v1/marketplace/community")({
  server: {
    handlers: {
      GET: ({ request }) =>
        runApiResponse(
          Effect.gen(function* () {
            const params = new URL(request.url).searchParams;
            const cursor = params.get("cursor");
            const limit = params.get("limit");
            const page = yield* requestCommunityMarketplace().list({
              ...(cursor !== null ? { cursor } : {}),
              ...(limit !== null ? { limit: Number(limit) } : {}),
            });
            return publicMarketplaceJson(page);
          }),
          marketplaceErrorResponse,
        ),
      POST: ({ request }) =>
        runApiResponse(
          Effect.gen(function* () {
            const user = yield* requestUser(request);
            if (!user) return apiError(401, "unauthorized", "Sign in is required.");
            yield* enforceMarketplaceMutationRateLimit("upload", user.id);
            const draft = yield* readJsonObject(request, COMMUNITY_BODY_LIMIT);
            return json(yield* requestCommunityMarketplace().submit(user, draft), 201);
          }),
          marketplaceErrorResponse,
        ),
    },
  },
});
