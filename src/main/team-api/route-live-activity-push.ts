import { type DynamicRecord, isDynamicRecord, isString } from "@openbot/contracts/runtime-values";
import {
  ANDROID_LIVE_ACTIVITY_PUSH_CAPABILITY,
  ANDROID_LIVE_ACTIVITY_PUSH_ROUTES,
  type AndroidLiveActivityPushRegistration,
} from "@openbot/contracts/team-protocol/live-activity-push-android-v1";
import {
  LIVE_ACTIVITY_PUSH_CAPABILITY,
  LIVE_ACTIVITY_PUSH_ROUTES,
} from "@openbot/contracts/team-protocol/live-activity-push-v1";
import { sourceText } from "@openbot/i18n/source";
import type { LiveActivityPushService } from "../live-activity-push";
import { HttpError } from "./http-error";
import type { RouteOutcome, TeamApiRequestContext } from "./request-context";
import { markerExclusionsForCapabilities, readJson } from "./request-helpers";

const PLATFORM_ROUTES = [
  { platform: "ios", capability: LIVE_ACTIVITY_PUSH_CAPABILITY, routes: LIVE_ACTIVITY_PUSH_ROUTES },
  { platform: "android", capability: ANDROID_LIVE_ACTIVITY_PUSH_CAPABILITY, routes: ANDROID_LIVE_ACTIVITY_PUSH_ROUTES },
] as const;

export async function routeLiveActivityPush(
  context: TeamApiRequestContext,
  push: LiveActivityPushService | undefined,
  hiddenAgentIds: () => ReadonlySet<string>,
): Promise<RouteOutcome> {
  const { method, url, capabilities, request, json, member, sessionId } = context;
  if (method !== "POST") return "unmatched";
  const matched = PLATFORM_ROUTES.find(
    ({ routes }) => url.pathname === routes.register || url.pathname === routes.remove,
  );
  if (!matched) return "unmatched";
  if (!push || !capabilities.has(matched.capability) || (matched.platform === "android" && !push.supportsAndroid)) {
    throw new HttpError(400, sourceText("error.team.liveActivityUnsupported"));
  }
  const body = await readJson(request);
  if (url.pathname === matched.routes.remove) {
    push.remove(sessionId);
    return json(200, {});
  }
  const viewer = { memberId: member.id, hiddenAgentIds, readOptions: markerExclusionsForCapabilities(capabilities) };
  const value = registration(body);
  if (matched.platform === "android") push.registerAndroid(sessionId, viewer, value);
  else
    push.register(sessionId, viewer, {
      ...value,
      environment: body.environment === "development" ? "development" : "production",
    });
  return json(200, {});
}

function registration(body: DynamicRecord): AndroidLiveActivityPushRegistration {
  const text = (field: string) => {
    const value = body[field];
    if (typeof value !== "string") throw new HttpError(400, `${field} is required.`);
    return value;
  };
  const photos: unknown[] = Array.isArray(body.photos) ? body.photos : [];
  return {
    serverId: text("serverId"),
    token: text("token"),
    secret: text("secret"),
    locale: text("locale"),
    away: body.away === true,
    photos: photos.flatMap((photo) =>
      isDynamicRecord(photo) && isString(photo.agentId) && isString(photo.file)
        ? [{ agentId: photo.agentId, file: photo.file }]
        : [],
    ),
  };
}
