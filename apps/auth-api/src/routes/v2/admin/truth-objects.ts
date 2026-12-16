import { env } from "cloudflare:workers";
import { createFileRoute } from "@tanstack/solid-router";
import { Effect, Option } from "effect";
import { runApiResponse } from "../../../server/effect-runtime";
import { readJsonObject } from "../../../server/json-body";
import { apiError, authErrorResponse, json, requireOperationsAdmin } from "../../../server/request-auth";
import {
  decodeTruthObjectRestoreRequest,
  TruthObjectRestoreError,
  truthObjectRestore,
  truthObjectRestoreOn,
} from "../../../server/truth-object-restore";
import { requireWorkerBindings } from "../../../server/types";

const RESTORE_ERRORS = {
  invalid_time: [400, "Use a time in the last 30 days, or a bookmark."],
  object_unavailable: [503, "This object is not bound in this Worker."],
  object_call_failed: [502, "The object call failed."],
} as const;

function restoreErrorResponse(error: unknown): Response {
  if (!(error instanceof TruthObjectRestoreError)) return authErrorResponse(error);
  const [status, message] = RESTORE_ERRORS[error.code];
  return apiError(status, error.code, message);
}

export const Route = createFileRoute("/v2/admin/truth-objects")({
  server: {
    handlers: {
      POST: ({ request }) =>
        runApiResponse(
          Effect.gen(function* () {
            const bindings = requireWorkerBindings(env);
            if (!truthObjectRestoreOn(bindings)) return apiError(404, "not_found", "Not found.");
            if (!(yield* requireOperationsAdmin(request)))
              return apiError(401, "unauthorized", "Admin access is required.");
            const body = decodeTruthObjectRestoreRequest(yield* readJsonObject(request));
            if (Option.isNone(body)) return apiError(400, "invalid_request", "Check the restore request.");
            return json(yield* truthObjectRestore(bindings, body.value, Date.now()));
          }),
          restoreErrorResponse,
        ),
    },
  },
});
