import { FEEDBACK_REPOSITORY } from "@openbot/contracts/feedback";
import { createFileRoute } from "@tanstack/solid-router";
import { Effect } from "effect";
import { runApiResponse } from "../../../server/effect-runtime";
import { readJsonObject } from "../../../server/json-body";
import {
  apiError,
  enforceFeedbackSearchRateLimit,
  githubInstallationTokensErrorResponse,
  json,
  requestFeedbackOwner,
  requestGitHubInstallationTokens,
  requestUser,
} from "../../../server/request-auth";

export const Route = createFileRoute("/v1/feedback/follow-up")({
  server: {
    handlers: {
      POST: ({ request }) =>
        runApiResponse(
          Effect.gen(function* () {
            const user = yield* requestUser(request);
            if (!user) return apiError(401, "unauthorized", "Sign in is required.");
            const { number } = yield* readJsonObject(request);
            if (typeof number !== "number" || !Number.isSafeInteger(number) || number < 1)
              return apiError(400, "invalid_feedback", "The issue number is invalid.");
            yield* enforceFeedbackSearchRateLimit(user.id, "follow-up");
            const owner = yield* requestFeedbackOwner(user.id);
            const followUp = yield* requestGitHubInstallationTokens().feedbackFollowUp(
              FEEDBACK_REPOSITORY,
              number,
              owner.sentBy,
            );
            return json({ followUp });
          }),
          githubInstallationTokensErrorResponse,
        ),
    },
  },
});
