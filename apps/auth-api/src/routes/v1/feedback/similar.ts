import { FEEDBACK_LIMITS, FEEDBACK_REPOSITORY, feedbackSearchTerms } from "@openbot/contracts/feedback";
import { isString } from "@openbot/contracts/runtime-values";
import { createFileRoute } from "@tanstack/solid-router";
import { Effect } from "effect";
import { runApiResponse } from "../../../server/effect-runtime";
import { readJsonObject } from "../../../server/json-body";
import {
  apiError,
  enforceFeedbackSearchRateLimit,
  githubInstallationTokensErrorResponse,
  json,
  requestGitHubInstallationTokens,
  requestUser,
} from "../../../server/request-auth";

export const Route = createFileRoute("/v1/feedback/similar")({
  server: {
    handlers: {
      POST: ({ request }) =>
        runApiResponse(
          Effect.gen(function* () {
            const user = yield* requestUser(request);
            if (!user) return apiError(401, "unauthorized", "Sign in is required.");
            const { title, includeClosed } = yield* readJsonObject(request);
            if (!isString(title) || !title.trim() || title.length > FEEDBACK_LIMITS.title)
              return apiError(400, "invalid_feedback", "The title is invalid.");
            yield* enforceFeedbackSearchRateLimit(user.id);
            const issues = yield* requestGitHubInstallationTokens().searchIssues(
              FEEDBACK_REPOSITORY,
              feedbackSearchTerms(title),
              includeClosed === true,
            );
            return json({ issues });
          }),
          githubInstallationTokensErrorResponse,
        ),
    },
  },
});
