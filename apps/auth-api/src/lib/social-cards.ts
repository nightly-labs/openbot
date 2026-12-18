import type { PageSocialImage } from "./site-metadata";

const WIDE_CARD = { type: "image/png", width: 1600, height: 900 } as const;
const SHARE_CARD = { type: "image/png", width: 1200, height: 630 } as const;

export const CLA_SOCIAL_IMAGE: PageSocialImage = {
  path: "/social/cla.png",
  alt: "Contribute. Clear terms. Two OpenBot agents writing in an open book",
  ...WIDE_CARD,
};

export const CREDITS_SOCIAL_IMAGE: PageSocialImage = {
  path: "/social/credits.png",
  alt: "Every credit. Clearly priced. OpenBot agents beside stacks of coins",
  ...WIDE_CARD,
};

export const MARKETPLACE_AGENT_SOCIAL_IMAGE: PageSocialImage = {
  path: "/social/marketplace-agent.png",
  alt: "Meet your next agent. Three OpenBot agents on a stage",
  ...WIDE_CARD,
};

export const MARKETPLACE_SKILL_SOCIAL_IMAGE: PageSocialImage = {
  path: "/social/marketplace-skill.png",
  alt: "New skills. Ready to use. Three OpenBot agents on a stage",
  ...WIDE_CARD,
};

export const ARTICLE_SOCIAL_CARDS: Readonly<Record<string, readonly string[]>> = {
  news: [
    "channels-put-agents-in-one-room",
    "every-agent-gets-a-workspace",
    "introducing-openbot",
    "near-intents-payments",
    "one-agent-many-providers",
    "openbot-referral-program",
    "routines-give-an-agent-a-schedule",
    "run-the-team-server-yourself",
    "what-gets-redacted-before-it-leaves",
    "your-work-stays-on-your-computer",
  ],
  providers: [
    "claude-code",
    "cline",
    "codex",
    "copilot",
    "cursor",
    "custom-agents",
    "gemini",
    "grok",
    "inception",
    "local-models",
    "muse-code",
    "opencode",
    "pi",
  ],
};

export function articleSocialCardPath(collectionId: string, slug: string): string | null {
  return ARTICLE_SOCIAL_CARDS[collectionId]?.includes(slug) ? `/social/${collectionId}/${slug}.png` : null;
}

export const PLUGIN_LOGO_CARD_SLUGS: ReadonlySet<string> = new Set([
  "1inch",
  "aleph",
  "algolia",
  "allo",
  "atlan",
  "bird",
  "buildkite",
  "clerk",
  "clickup",
  "close",
  "composio",
  "context7",
  "convex",
  "craft",
  "customerio",
  "dart",
  "elevenlabs",
  "evernote",
  "firecrawl",
  "fireflies",
  "granola",
  "hospitable",
  "huggingface",
  "ifttt",
  "linear",
  "littlebird",
  "lovable",
  "mixpanel",
  "monarch",
  "mural",
  "neon",
  "opusclip",
  "pandadoc",
  "parallel",
  "planetscale",
  "posthog",
  "profound",
  "qonto",
  "quo",
  "ramp",
  "readai",
  "resend",
  "runpod",
  "runway",
  "sentry",
  "servicem8",
  "snaptrade",
  "speko",
  "supabase",
  "superhuman",
  "svelte",
  "syncro",
  "tavily",
  "ticktick",
  "turso",
  "workos",
]);

export const PLUGIN_MARKETPLACE_CARD_COUNT = 40;

export function pluginMarketplaceCardNumber(slug: string): number {
  let hash = 0x811c9dc5;
  for (let index = 0; index < slug.length; index += 1) {
    hash ^= slug.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return ((hash >>> 0) % PLUGIN_MARKETPLACE_CARD_COUNT) + 1;
}

export function pluginSocialImage(plugin: { slug: string; name: string }): PageSocialImage {
  if (PLUGIN_LOGO_CARD_SLUGS.has(plugin.slug)) {
    return {
      path: `/social/plugins/${plugin.slug}.png`,
      alt: `${plugin.name} plugin for OpenBot`,
      ...SHARE_CARD,
    };
  }
  const number = String(pluginMarketplaceCardNumber(plugin.slug)).padStart(2, "0");
  return {
    path: `/social/plugins/marketplace-bg-${number}.png`,
    alt: "OpenBot Marketplace",
    ...SHARE_CARD,
  };
}
