import { isDynamicRecord, isString } from "../runtime-values";
import { CHANNEL_ROUTES } from "./channels-v1";
import type { TeamProtocolV2Json } from "./webrtc-framing";

export const CHANNEL_EMAIL_CAPABILITY = "channel-email-v1";

const ACCOUNT_ID_LIMIT = 128;

function emailValue(value: unknown): TeamProtocolV2Json {
  if (isDynamicRecord(value)) {
    if ((value.kind === "off" || value.kind === "default") && Object.keys(value).length === 1)
      return { kind: value.kind };
    if (
      value.kind === "account" &&
      isString(value.accountId) &&
      value.accountId.length > 0 &&
      value.accountId.length <= ACCOUNT_ID_LIMIT &&
      Object.keys(value).length === 2
    )
      return { kind: "account", accountId: value.accountId };
    if (
      value.kind === "agent" &&
      isString(value.agentId) &&
      value.agentId.length > 0 &&
      value.agentId.length <= ACCOUNT_ID_LIMIT &&
      Object.keys(value).length === 2
    )
      return { kind: "agent", agentId: value.agentId };
  }
  throw new Error("Invalid channel email setting.");
}

function email(value: unknown): { [key: string]: TeamProtocolV2Json } {
  if (!isDynamicRecord(value) || value.email === undefined) return {};
  return { email: emailValue(value.email) };
}

function withEmail(projected: TeamProtocolV2Json, source: unknown): TeamProtocolV2Json {
  if (!isDynamicRecord(projected)) return projected;
  return { ...projected, ...email(source) };
}

function pathname(path: string): string {
  return new URL(path, "http://openbot.invalid").pathname;
}

export function withChannelDraftEmail(
  path: string,
  projected: TeamProtocolV2Json,
  source: unknown,
): TeamProtocolV2Json {
  if (pathname(path) !== CHANNEL_ROUTES.command || !isDynamicRecord(projected) || projected.type !== "save")
    return projected;
  if (!isDynamicRecord(source) || !isDynamicRecord(projected.draft)) return projected;
  return { ...projected, draft: withEmail(projected.draft, source.draft) };
}

export function withChannelEmail(path: string, projected: TeamProtocolV2Json, source: unknown): TeamProtocolV2Json {
  const route = pathname(path);
  if (route === CHANNEL_ROUTES.command) return withEmail(projected, source);
  if (route === CHANNEL_ROUTES.read) {
    if (!isDynamicRecord(projected) || !isDynamicRecord(source)) return projected;
    return { ...projected, channel: withEmail(projected.channel ?? null, source.channel) };
  }
  if (route !== CHANNEL_ROUTES.list || !Array.isArray(projected) || !Array.isArray(source)) return projected;
  return projected.map((summary, index) => withEmail(summary, source[index]));
}
