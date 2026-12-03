import {
  type AdminDecoder,
  adminRoute,
  boolean,
  empty,
  fields,
  identifier,
  list,
  type OptionalRouteCodec,
  string,
} from "./admin-wire";
import { ANDROID_PUSH_TOKEN_PATTERN } from "./push-notifications-android-v1";

export const ANDROID_LIVE_ACTIVITY_PUSH_CAPABILITY = "live-activity-push-android-v1";

export const ANDROID_LIVE_ACTIVITY_PUSH_ROUTES = {
  register: "/v1/live-activity/android-registration",
  remove: "/v1/live-activity/android-registration/remove",
} as const;

export interface AndroidLiveActivityPushRegistration {
  serverId: string;
  token: string;
  secret: string;
  locale: string;
  away: boolean;
  photos: Array<{ agentId: string; file: string }>;
}

const pattern =
  (expression: RegExp, maximum: number): AdminDecoder =>
  (value) => {
    const text = string(maximum)(value);
    if (typeof text !== "string" || !expression.test(text)) throw new Error("Invalid Live Update value.");
    return text;
  };

const pushToken = pattern(ANDROID_PUSH_TOKEN_PATTERN, 4096);
const secret = pattern(/^[A-Za-z0-9_-]{43}$/u, 43);
const photoFile = pattern(/^avatar-[A-Za-z0-9_-]+\.(?:png|jpg|webp)$/u, 512);

export const ANDROID_LIVE_ACTIVITY_PUSH_CODECS: ReadonlyMap<string, OptionalRouteCodec> = new Map([
  [
    ANDROID_LIVE_ACTIVITY_PUSH_ROUTES.register,
    adminRoute(
      fields({
        serverId: identifier,
        token: pushToken,
        secret,
        locale: string(35),
        away: boolean,
        photos: list(fields({ agentId: identifier, file: photoFile }), 500),
      }),
      empty,
    ),
  ],
  [ANDROID_LIVE_ACTIVITY_PUSH_ROUTES.remove, adminRoute(empty, empty)],
]);
