import { CLAUDE_CODE_PROVIDER } from "./claude-code";
import { CLINE_PROVIDER } from "./cline";
import { CODEX_PROVIDER } from "./codex";
import { COPILOT_PROVIDER } from "./copilot";
import { CURSOR_PROVIDER } from "./cursor";
import { CUSTOM_AGENTS_PROVIDER } from "./custom-agents";
import { GEMINI_PROVIDER } from "./gemini";
import { GROK_PROVIDER } from "./grok";
import { INCEPTION_PROVIDER } from "./inception";
import { LOCAL_MODELS_PROVIDER } from "./local-models";
import { MUSE_CODE_PROVIDER } from "./muse-code";
import { OPENCODE_PROVIDER } from "./opencode";
import { PI_PROVIDER } from "./pi";
import type { ProviderPage } from "./provider-page";

export const PROVIDER_PAGES: Readonly<Record<string, ProviderPage>> = {
  "claude-code": CLAUDE_CODE_PROVIDER,
  codex: CODEX_PROVIDER,
  gemini: GEMINI_PROVIDER,
  grok: GROK_PROVIDER,
  cursor: CURSOR_PROVIDER,
  copilot: COPILOT_PROVIDER,
  opencode: OPENCODE_PROVIDER,
  cline: CLINE_PROVIDER,
  "muse-code": MUSE_CODE_PROVIDER,
  pi: PI_PROVIDER,
  inception: INCEPTION_PROVIDER,
  "custom-agents": CUSTOM_AGENTS_PROVIDER,
  "local-models": LOCAL_MODELS_PROVIDER,
};

export function providerPageSlug(provider: ProviderPage["provider"]): string | undefined {
  return Object.keys(PROVIDER_PAGES).find((slug) => PROVIDER_PAGES[slug]?.provider === provider);
}
