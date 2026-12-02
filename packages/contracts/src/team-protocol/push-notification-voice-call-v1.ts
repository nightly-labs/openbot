import { adminRoute, empty, fields, identifier, list, type OptionalRouteCodec } from "./admin-wire";

export const PUSH_NOTIFICATION_VOICE_CALL_CAPABILITY = "push-notification-voice-call-v1";

export const PUSH_NOTIFICATION_VOICE_CALL_ROUTES = {
  set: "/v1/push-notifications/voice-call",
} as const;

export const PUSH_NOTIFICATION_VOICE_CALL_INTERVAL_MS = 60_000;

export const PUSH_NOTIFICATION_VOICE_CALL_QUIET_MS = 3 * PUSH_NOTIFICATION_VOICE_CALL_INTERVAL_MS;

export const PUSH_NOTIFICATION_VOICE_CALL_AGENT_LIMIT = 100;

export interface PushNotificationVoiceCall {
  agentIds: string[];
  threadIds: string[];
}

export const PUSH_NOTIFICATION_VOICE_CALL_CODECS: ReadonlyMap<string, OptionalRouteCodec> = new Map([
  [
    PUSH_NOTIFICATION_VOICE_CALL_ROUTES.set,
    adminRoute(
      fields({
        agentIds: list(identifier, PUSH_NOTIFICATION_VOICE_CALL_AGENT_LIMIT),
        threadIds: list(identifier, PUSH_NOTIFICATION_VOICE_CALL_AGENT_LIMIT),
      }),
      empty,
    ),
  ],
]);
