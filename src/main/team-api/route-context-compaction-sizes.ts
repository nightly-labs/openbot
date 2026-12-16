import { decodeContextCompactionSizeUpdate } from "@openbot/contracts/ipc";
import {
  CONTEXT_COMPACTION_SIZES_CAPABILITY,
  CONTEXT_COMPACTION_SIZES_ROUTES,
} from "@openbot/contracts/team-protocol/context-compaction-sizes-v1";
import { sourceText } from "@openbot/i18n/source";
import { runCauseEffect } from "../../backend/effect-boundary";
import type { TeamApiAdmin } from "./dependencies";
import { HttpError } from "./http-error";
import type { RouteOutcome, TeamApiRequestContext } from "./request-context";
import { readJson, requireAdmin } from "./request-helpers";

export async function routeContextCompactionSizes(
  context: TeamApiRequestContext,
  admin: TeamApiAdmin | undefined,
): Promise<RouteOutcome> {
  const { method, url, capabilities, member, request, json } = context;
  if (
    method !== "POST" ||
    (url.pathname !== CONTEXT_COMPACTION_SIZES_ROUTES.settings &&
      url.pathname !== CONTEXT_COMPACTION_SIZES_ROUTES.update)
  )
    return "unmatched";
  const setting = admin?.contextCompactionSizes;
  if (!setting || !capabilities.has(CONTEXT_COMPACTION_SIZES_CAPABILITY))
    throw new HttpError(400, sourceText("error.team.contextCompactionSizesUnsupported"));
  requireAdmin(member);
  const body = await readJson(request);
  if (url.pathname === CONTEXT_COMPACTION_SIZES_ROUTES.settings) return json(200, setting.get());
  const update = (() => {
    try {
      return decodeContextCompactionSizeUpdate(body);
    } catch {
      throw new HttpError(400, sourceText("error.team.contextCompactionSizesUnsupported"));
    }
  })();
  return json(200, await runCauseEffect(setting.set(update.provider, update.tokens)));
}
