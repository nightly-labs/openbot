import { isDynamicRecord, isString } from "../runtime-values";
import { CHANNEL_ROUTES } from "./channels-v1";
import type { TeamProtocolV2Json } from "./webrtc-framing";

export const CHANNEL_MAIL_CAPABILITY = "channel-mail-v1";

const ID_LIMIT = 128;

function mailValue(value: unknown): TeamProtocolV2Json {
  if (isDynamicRecord(value)) {
    if ((value.kind === "none" || value.kind === "shared") && Object.keys(value).length === 1)
      return { kind: value.kind };
    if (
      value.kind === "member" &&
      isString(value.agentId) &&
      value.agentId.length > 0 &&
      value.agentId.length <= ID_LIMIT &&
      Object.keys(value).length === 2
    )
      return { kind: "member", agentId: value.agentId };
    if (
      value.kind === "dedicated" &&
      isString(value.mailboxId) &&
      value.mailboxId.length > 0 &&
      value.mailboxId.length <= ID_LIMIT &&
      Object.keys(value).length === 2
    )
      return { kind: "dedicated", mailboxId: value.mailboxId };
  }
  throw new Error("Invalid channel mail setting.");
}

function mail(value: unknown): { [key: string]: TeamProtocolV2Json } {
  if (!isDynamicRecord(value) || value.mail === undefined) return {};
  return { mail: mailValue(value.mail) };
}

function withMail(projected: TeamProtocolV2Json, source: unknown): TeamProtocolV2Json {
  if (!isDynamicRecord(projected)) return projected;
  return { ...projected, ...mail(source) };
}

function pathname(path: string): string {
  return new URL(path, "http://openbot.invalid").pathname;
}

export function withChannelDraftMail(path: string, projected: TeamProtocolV2Json, source: unknown): TeamProtocolV2Json {
  if (pathname(path) !== CHANNEL_ROUTES.command || !isDynamicRecord(projected) || projected.type !== "save")
    return projected;
  if (!isDynamicRecord(source) || !isDynamicRecord(projected.draft)) return projected;
  return { ...projected, draft: withMail(projected.draft, source.draft) };
}

export function withChannelMail(path: string, projected: TeamProtocolV2Json, source: unknown): TeamProtocolV2Json {
  const route = pathname(path);
  if (route === CHANNEL_ROUTES.command) return withMail(projected, source);
  if (route === CHANNEL_ROUTES.read) {
    if (!isDynamicRecord(projected) || !isDynamicRecord(source)) return projected;
    return { ...projected, channel: withMail(projected.channel ?? null, source.channel) };
  }
  if (route !== CHANNEL_ROUTES.list || !Array.isArray(projected) || !Array.isArray(source)) return projected;
  return projected.map((summary, index) => withMail(summary, source[index]));
}
