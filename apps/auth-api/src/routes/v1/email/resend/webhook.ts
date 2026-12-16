import { env } from "cloudflare:workers";
import { createFileRoute } from "@tanstack/solid-router";
import { Effect } from "effect";
import { runApiResponse } from "../../../../server/effect-runtime";
import { JSON_BODY_LIMIT, JsonBodyError, readRequestBytes } from "../../../../server/json-body";
import { mailAddressHasherFor } from "../../../../server/mail-guard";
import { apiError, authErrorResponse, json } from "../../../../server/request-auth";
import { handleResendWebhook, ResendWebhookError } from "../../../../server/resend-webhook";
import { requireWorkerBindings } from "../../../../server/types";

const RESEND_EVENT_LIMIT = 4 * JSON_BODY_LIMIT;

export const Route = createFileRoute("/v1/email/resend/webhook")({
  server: {
    handlers: {
      POST: ({ request }) =>
        runApiResponse(
          Effect.gen(function* () {
            const bindings = requireWorkerBindings(env);
            const secret = bindings.RESEND_WEBHOOK_SECRET?.trim();
            const addressHash = mailAddressHasherFor(bindings);
            if (!secret || !addressHash) {
              return apiError(503, "webhook_unavailable", "The email webhook is not configured.");
            }
            const payload = new TextDecoder().decode(yield* readRequestBytes(request, RESEND_EVENT_LIMIT));
            const outcome = yield* handleResendWebhook(
              { database: bindings.DB, secret, addressHash, now: Date.now },
              {
                id: request.headers.get("svix-id"),
                timestamp: request.headers.get("svix-timestamp"),
                signature: request.headers.get("svix-signature"),
              },
              payload,
            );
            return json({ received: true, outcome });
          }),
          (error) => {
            if (error instanceof ResendWebhookError) return apiError(error.status, error.code, error.message);
            if (error instanceof JsonBodyError) return authErrorResponse(error);
            console.error("email: webhook failed", error instanceof Error ? error.name : "unknown");
            return apiError(500, "internal_error", "The webhook could not be applied.");
          },
        ),
    },
  },
});
