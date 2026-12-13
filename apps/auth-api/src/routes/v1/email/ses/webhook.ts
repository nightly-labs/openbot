import { env } from "cloudflare:workers";
import { createFileRoute } from "@tanstack/solid-router";
import { Effect } from "effect";
import { runApiResponse } from "../../../../server/effect-runtime";
import { JsonBodyError, readRequestBytes } from "../../../../server/json-body";
import { mailAddressHasherFor } from "../../../../server/mail-guard";
import { apiError, authErrorResponse, json } from "../../../../server/request-auth";
import { handleSesWebhook, SesWebhookError } from "../../../../server/ses-webhook";
import { requireWorkerBindings } from "../../../../server/types";

const SNS_MESSAGE_LIMIT = 320 * 1024;

export const Route = createFileRoute("/v1/email/ses/webhook")({
  server: {
    handlers: {
      POST: ({ request }) =>
        runApiResponse(
          Effect.gen(function* () {
            const bindings = requireWorkerBindings(env);
            const topicArn = bindings.SES_EVENTS_TOPIC_ARN?.trim();
            const addressHash = mailAddressHasherFor(bindings);
            if (!topicArn || !addressHash) {
              return apiError(503, "webhook_unavailable", "The email webhook is not configured.");
            }
            const payload = new TextDecoder().decode(yield* readRequestBytes(request, SNS_MESSAGE_LIMIT));
            const outcome = yield* handleSesWebhook(
              {
                database: bindings.DB,
                topicArn,
                addressHash,
                now: Date.now,
                fetch: (input, init) => fetch(input, init),
              },
              payload,
            );
            return json({ received: true, outcome });
          }),
          (error) => {
            if (error instanceof SesWebhookError) return apiError(error.status, error.code, error.message);
            if (error instanceof JsonBodyError) return authErrorResponse(error);
            console.error("email: SES webhook failed", error instanceof Error ? error.name : "unknown");
            return apiError(500, "internal_error", "The webhook could not be applied.");
          },
        ),
    },
  },
});
