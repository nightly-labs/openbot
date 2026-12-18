import { isString } from "@openbot/contracts/runtime-values";
import {
  GITHUB_REPOSITORY_NAME_PATTERN,
  GITHUB_ROUTE_ACCOUNTS_LIMIT,
  GITHUB_ROUTE_REPOSITORIES_LIMIT,
} from "@openbot/contracts/signal-protocol/github-route";
import { createFileRoute } from "@tanstack/solid-router";
import { Effect } from "effect";
import { runApiResponse } from "../../../../../server/effect-runtime";
import type { GitHubRepositoryRoute } from "../../../../../server/github-installation-tokens";
import { readJsonObject } from "../../../../../server/json-body";
import {
  apiError,
  enforceGitHubTokenRateLimit,
  githubRouteErrorResponse,
  json,
  requestGitHubInstallationTokens,
  requestRemoteControlPlane,
} from "../../../../../server/request-auth";
import { requestSourceIp } from "../../../../../server/source-ip";

export const Route = createFileRoute("/v2/remote/hosts/$hostId/github-route")({
  server: {
    handlers: {
      POST: ({ request, params }) =>
        runApiResponse(
          Effect.gen(function* () {
            yield* enforceGitHubTokenRateLimit(requestSourceIp(request));
            const body = yield* readJsonObject(request);
            if (!isString(body.machineToken))
              return apiError(400, "invalid_remote_request", "The host credential is invalid.");
            if (!isString(body.githubToken) || body.githubToken.length === 0)
              return apiError(401, "github_unauthorized", "Send the GitHub sign-in.");
            const names = body.repositories;
            if (
              !Array.isArray(names) ||
              names.length > GITHUB_ROUTE_REPOSITORIES_LIMIT ||
              !names.every((name) => isString(name) && GITHUB_REPOSITORY_NAME_PATTERN.test(name))
            )
              return apiError(400, "invalid_remote_request", "The repository list is invalid.");
            const otherTokens = body.githubTokens ?? [];
            if (
              !Array.isArray(otherTokens) ||
              otherTokens.length > GITHUB_ROUTE_ACCOUNTS_LIMIT ||
              !otherTokens.every((token) => isString(token) && token.length > 0)
            )
              return apiError(400, "invalid_remote_request", "The GitHub sign-in list is invalid.");
            const githubToken = body.githubToken;
            return json(
              yield* requestRemoteControlPlane().issueGitHubRoute(
                params.hostId,
                body.machineToken,
                Effect.suspend(() => accountRoutes(githubToken, otherTokens, names)),
              ),
            );
          }),
          githubRouteErrorResponse,
        ),
    },
  },
});

const accountRoutes = Effect.fn("GitHubRoute.accountRoutes")(function* (
  githubToken: string,
  otherTokens: readonly string[],
  names: readonly string[],
) {
  const tokens = requestGitHubInstallationTokens();
  const routes: GitHubRepositoryRoute[] = yield* tokens.repositoryRoutes(githubToken, names);
  for (const token of otherTokens) {
    const routed = new Set(routes.map((route) => route.fullName.toLowerCase()));
    const remaining = names.filter((name) => !routed.has(name.toLowerCase()));
    if (remaining.length === 0) break;
    routes.push(...(yield* tokens.repositoryRoutes(token, remaining).pipe(Effect.orElseSucceed(() => []))));
  }
  return routes;
});
