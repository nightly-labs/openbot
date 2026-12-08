import type { InitializeResponse } from "@agentclientprotocol/sdk";

const GEMINI_API_KEY_METHOD = "gemini-api-key";

const AGENT_PLATFORM_METHOD = "agent-platform";

type AntigravityStartMethod = typeof GEMINI_API_KEY_METHOD | typeof AGENT_PLATFORM_METHOD;

const AGENT_PLATFORM_VARIABLES = ["GOOGLE_CLOUD_PROJECT", "GOOGLE_CLOUD_LOCATION"] as const;

export function namesAgentPlatform(variables: Readonly<Record<string, string | undefined>>): boolean {
  return AGENT_PLATFORM_VARIABLES.every((name) => Boolean(variables[name]?.trim()));
}

export function antigravityStartMethod(
  initialization: Pick<InitializeResponse, "authMethods">,
  credentials: { readonly key: boolean; readonly agentPlatform: boolean },
): AntigravityStartMethod | null {
  const offered = new Set(initialization.authMethods?.map((method) => method.id));
  if (credentials.key && offered.has(GEMINI_API_KEY_METHOD)) return GEMINI_API_KEY_METHOD;
  if (credentials.agentPlatform && offered.has(AGENT_PLATFORM_METHOD)) return AGENT_PLATFORM_METHOD;
  return null;
}
