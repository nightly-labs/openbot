import {
  HOST_SHARED_INSTRUCTIONS_CAPABILITY,
  HOST_SHARED_INSTRUCTIONS_ROUTES,
} from "@openbot/contracts/team-protocol/host-shared-instructions-v1";
import { sourceText } from "@openbot/i18n/source";
import { runCauseEffect } from "../../backend/effect-boundary";
import { parseServerSharedInstructions } from "../server-shared-instructions-preference-store";
import type { TeamApiAdmin } from "./dependencies";
import { HttpError } from "./http-error";
import type { RouteOutcome, TeamApiRequestContext } from "./request-context";
import { readJson, requireAdmin } from "./request-helpers";

export async function routeHostSharedInstructions(
  context: TeamApiRequestContext,
  admin: TeamApiAdmin | undefined,
): Promise<RouteOutcome> {
  const { method, url, capabilities, member, request, json } = context;
  if (
    method !== "POST" ||
    (url.pathname !== HOST_SHARED_INSTRUCTIONS_ROUTES.settings &&
      url.pathname !== HOST_SHARED_INSTRUCTIONS_ROUTES.update)
  )
    return "unmatched";
  const sharedInstructions = admin?.sharedInstructions;
  if (!sharedInstructions || !capabilities.has(HOST_SHARED_INSTRUCTIONS_CAPABILITY))
    throw new HttpError(400, sourceText("error.team.hostSharedInstructionsUnsupported"));
  requireAdmin(member);
  const body = await readJson(request);
  if (url.pathname === HOST_SHARED_INSTRUCTIONS_ROUTES.settings) return json(200, sharedInstructions.get());
  let change: ReturnType<typeof parseServerSharedInstructions>;
  try {
    change = parseServerSharedInstructions(body);
  } catch (error) {
    throw new HttpError(
      400,
      error instanceof Error ? error.message : sourceText("error.host.sharedInstructionsInvalid"),
    );
  }
  return json(200, await runCauseEffect(sharedInstructions.set(change)));
}
