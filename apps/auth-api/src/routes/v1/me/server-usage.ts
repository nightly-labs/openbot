import { env } from "cloudflare:workers";
import { createFileRoute } from "@tanstack/solid-router";
import { Effect } from "effect";
import { runApiResponse } from "../../../server/effect-runtime";
import { hostD1DisplayReads } from "../../../server/host-d1";
import { readJsonObject } from "../../../server/json-body";
import { apiError, authErrorResponse, json, requestAccountAnalytics, requestUser } from "../../../server/request-auth";
import { readServerUsageReport, recordServerUsage } from "../../../server/server-usage";
import { requireWorkerBindings } from "../../../server/types";

export const Route = createFileRoute("/v1/me/server-usage")({
  server: {
    handlers: {
      POST: ({ request }) =>
        runApiResponse(
          Effect.gen(function* () {
            const user = yield* requestUser(request);
            if (!user) return apiError(401, "unauthorized", "Sign in is required.");
            const report = readServerUsageReport(yield* readJsonObject(request), Date.now());
            if (!report) return apiError(400, "invalid_server_usage", "The server usage report is not valid.");
            const bindings = requireWorkerBindings(env);
            return json(
              yield* recordServerUsage(
                { database: bindings.DB, hosts: hostD1DisplayReads(bindings) },
                requestAccountAnalytics(),
                user.id,
                report,
              ),
            );
          }),
          authErrorResponse,
        ),
    },
  },
});
