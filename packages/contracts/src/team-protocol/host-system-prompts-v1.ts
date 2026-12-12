import { isAgentProvider } from "../agent-providers";
import { MAX_SYSTEM_PROMPT_TEXT, MAX_SYSTEM_PROMPTS_TOTAL } from "../ipc-host-system-prompts";
import { isDynamicRecord, isString } from "../runtime-values";
import { adminRoute, boolean, fields, type OptionalRouteCodec } from "./admin-wire";
import type { TeamProtocolV2Json } from "./webrtc-framing";

export const HOST_SYSTEM_PROMPTS_CAPABILITY = "host-system-prompts-v1";

export const HOST_SYSTEM_PROMPTS_ROUTES = {
  settings: "/v1/admin/host/system-prompts",
  update: "/v1/admin/host/system-prompts/update",
} as const;

const providers = (value: unknown): TeamProtocolV2Json => {
  if (!isDynamicRecord(value)) throw new Error("Invalid system prompts.");
  const decoded: Record<string, string> = {};
  let total = 0;
  for (const [provider, text] of Object.entries(value)) {
    if (!isAgentProvider(provider) || !isString(text) || text.length > MAX_SYSTEM_PROMPT_TEXT)
      throw new Error("Invalid system prompt.");
    total += text.length;
    decoded[provider] = text;
  }
  if (total > MAX_SYSTEM_PROMPTS_TOTAL) throw new Error("The system prompts are too large.");
  return decoded;
};

const snapshot = fields({ enabled: boolean, providers });

export const HOST_SYSTEM_PROMPTS_CODECS: ReadonlyMap<string, OptionalRouteCodec> = new Map([
  [HOST_SYSTEM_PROMPTS_ROUTES.settings, adminRoute(fields({}), snapshot)],
  [HOST_SYSTEM_PROMPTS_ROUTES.update, adminRoute(snapshot, snapshot)],
]);
