import { createFileRoute } from "@tanstack/solid-router";
import { Effect } from "effect";
import type { AccountDeletion } from "../../../server/account-deletion";
import { runApiResponse } from "../../../server/effect-runtime";
import { apiError, authErrorResponse, json, requestAccountDeletion, requestUser } from "../../../server/request-auth";

type DeletionAction = "status" | "schedule" | "cancel";

function deletionResponse(request: Request, action: DeletionAction) {
  return runApiResponse(
    Effect.gen(function* () {
      const user = yield* requestUser(request);
      if (!user) return apiError(401, "unauthorized", "Sign in is required.");
      const deletion: AccountDeletion = requestAccountDeletion();
      return json(yield* deletion[action](user.id));
    }),
    authErrorResponse,
  );
}

export const Route = createFileRoute("/v1/me/deletion")({
  server: {
    handlers: {
      GET: ({ request }) => deletionResponse(request, "status"),
      POST: ({ request }) => deletionResponse(request, "schedule"),
      DELETE: ({ request }) => deletionResponse(request, "cancel"),
    },
  },
});
