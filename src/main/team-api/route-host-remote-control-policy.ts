import {
  type RemoteControlPolicy,
  remoteControlAskLockedRemotely,
  remoteControlAskRefused,
} from "@openbot/contracts/ipc";
import {
  HOST_REMOTE_CONTROL_POLICY_CAPABILITY,
  HOST_REMOTE_CONTROL_POLICY_ROUTES,
} from "@openbot/contracts/team-protocol/host-remote-control-policy-v1";
import { sourceText } from "@openbot/i18n/source";
import { runCauseEffect } from "../../backend/effect-boundary";
import { parseRemoteControlPolicy } from "../ipc/server-inputs";
import type { TeamApiAdmin } from "./dependencies";
import { HttpError } from "./http-error";
import type { RouteOutcome, TeamApiRequestContext } from "./request-context";
import { readJson, requireOwner } from "./request-helpers";

function parsePolicy(body: unknown): RemoteControlPolicy {
  try {
    return parseRemoteControlPolicy(body);
  } catch (error) {
    throw new HttpError(400, error instanceof Error ? error.message : sourceText("error.remote.controlUnavailable"));
  }
}

export async function routeHostRemoteControlPolicy(
  context: TeamApiRequestContext,
  admin: TeamApiAdmin | undefined,
): Promise<RouteOutcome> {
  const { method, url, capabilities, member, request, json } = context;
  if (
    method !== "POST" ||
    (url.pathname !== HOST_REMOTE_CONTROL_POLICY_ROUTES.settings &&
      url.pathname !== HOST_REMOTE_CONTROL_POLICY_ROUTES.update)
  )
    return "unmatched";
  const policy = admin?.remoteControlPolicy;
  if (!policy || !capabilities.has(HOST_REMOTE_CONTROL_POLICY_CAPABILITY))
    throw new HttpError(400, sourceText("error.remote.controlUnavailable"));
  requireOwner(member);
  const body = await readJson(request);
  if (url.pathname === HOST_REMOTE_CONTROL_POLICY_ROUTES.settings) return json(200, policy.get());
  const change = parsePolicy(body);
  const current = policy.get();
  if (remoteControlAskRefused(current, change))
    throw new HttpError(400, sourceText("error.remote.controlAskUnavailable"));
  if (remoteControlAskLockedRemotely(current, change))
    throw new HttpError(403, sourceText("error.remote.controlAskLocalOnly"));
  return json(200, await runCauseEffect(policy.set(change)));
}
