import { T3_CODE_CAPABILITY, T3_CODE_ROUTES, type T3CodeRuntime } from "@openbot/contracts/team-protocol/t3-code-v1";
import { Effect } from "effect";
import type { RouteOutcome, TeamApiRequestContext } from "./request-context";
import { requireAdmin } from "./request-helpers";

export interface T3CodeRouteDependencies {
  find: () => Effect.Effect<T3CodeRuntime | null>;
}

export async function routeT3Code(
  context: TeamApiRequestContext,
  { find }: T3CodeRouteDependencies,
): Promise<RouteOutcome> {
  const { method, url, capabilities, member, json } = context;
  if (method !== "POST" || url.pathname !== T3_CODE_ROUTES.find || !capabilities.has(T3_CODE_CAPABILITY))
    return "unmatched";
  requireAdmin(member);
  return json(200, { runtime: await Effect.runPromise(find()) });
}
