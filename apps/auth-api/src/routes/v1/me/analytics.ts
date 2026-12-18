import { createFileRoute } from "@tanstack/solid-router";
import { Effect } from "effect";
import { analyticsRegionDefault, readAnalyticsAnswer } from "../../../server/auth-service";
import { runApiResponse } from "../../../server/effect-runtime";
import { readJsonObject } from "../../../server/json-body";
import { apiError, authErrorResponse, bearerCredential, json, requestAuthService } from "../../../server/request-auth";

export const Route = createFileRoute("/v1/me/analytics")({
  server: {
    handlers: {
      GET: ({ request }) =>
        runApiResponse(
          Effect.gen(function* () {
            const token = bearerCredential(request);
            if (!token) return apiError(401, "unauthorized", "Sign in is required.");
            return json(yield* requestAuthService().readAnalytics(token));
          }),
          authErrorResponse,
        ),
      POST: ({ request }) =>
        runApiResponse(
          Effect.gen(function* () {
            const token = bearerCredential(request);
            if (!token) return apiError(401, "unauthorized", "Sign in is required.");
            const body = yield* readJsonObject(request);
            return json(
              yield* requestAuthService().recordAnalyticsRegion(token, analyticsRegionDefault(request, body)),
            );
          }),
          authErrorResponse,
        ),
      PUT: ({ request }) =>
        runApiResponse(
          Effect.gen(function* () {
            const token = bearerCredential(request);
            if (!token) return apiError(401, "unauthorized", "Sign in is required.");
            const answer = readAnalyticsAnswer(yield* readJsonObject(request));
            if (!answer) return apiError(400, "invalid_analytics_preference", "The analytics setting is not valid.");
            return json(yield* requestAuthService().updateAnalytics(token, answer));
          }),
          authErrorResponse,
        ),
    },
  },
});
