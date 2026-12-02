interface ColourTile {
  kind: "colour";
  colour: string;
}

export type PluginShareTile = { kind: "white" } | ColourTile | { kind: "icon" } | { kind: "own" };

export interface PluginShareImage {
  slug: string;
  icon: string;
  tile: PluginShareTile;
}

const WHITE: PluginShareTile = { kind: "white" };
const ICON: PluginShareTile = { kind: "icon" };
const OWN: PluginShareTile = { kind: "own" };

function colour(value: string): ColourTile {
  return { kind: "colour", colour: value };
}

export const PLUGIN_SHARE_IMAGES: readonly PluginShareImage[] = [
  { slug: "1inch", icon: "1inch.svg", tile: WHITE },
  { slug: "aleph", icon: "aleph.svg", tile: WHITE },
  { slug: "algolia", icon: "algolia.svg", tile: WHITE },
  { slug: "allo", icon: "allo.svg", tile: OWN },
  { slug: "atlan", icon: "atlan.png", tile: colour("#2026d2") },
  { slug: "bird", icon: "bird.png", tile: ICON },
  { slug: "buildkite", icon: "buildkite.svg", tile: WHITE },
  { slug: "clerk", icon: "clerk.svg", tile: WHITE },
  { slug: "clickup", icon: "clickup.svg", tile: WHITE },
  { slug: "close", icon: "close.png", tile: WHITE },
  { slug: "composio", icon: "composio.svg", tile: WHITE },
  { slug: "context7", icon: "context7.svg", tile: OWN },
  { slug: "convex", icon: "convex.svg", tile: WHITE },
  { slug: "craft", icon: "craft.png", tile: OWN },
  { slug: "customerio", icon: "customerio.svg", tile: OWN },
  { slug: "dart", icon: "dart.png", tile: OWN },
  { slug: "elevenlabs", icon: "elevenlabs.svg", tile: OWN },
  { slug: "evernote", icon: "evernote.svg", tile: WHITE },
  { slug: "firecrawl", icon: "firecrawl.svg", tile: WHITE },
  { slug: "fireflies", icon: "fireflies.png", tile: WHITE },
  { slug: "granola", icon: "granola.svg", tile: colour("#b2c248") },
  { slug: "hospitable", icon: "hospitable.png", tile: OWN },
  { slug: "huggingface", icon: "huggingface.svg", tile: WHITE },
  { slug: "ifttt", icon: "ifttt.png", tile: ICON },
  { slug: "linear", icon: "linear.svg", tile: WHITE },
  { slug: "littlebird", icon: "littlebird.svg", tile: WHITE },
  { slug: "lovable", icon: "lovable.png", tile: WHITE },
  { slug: "mixpanel", icon: "mixpanel.svg", tile: WHITE },
  { slug: "monarch", icon: "monarch.svg", tile: WHITE },
  { slug: "mural", icon: "mural.png", tile: WHITE },
  { slug: "neon", icon: "neon.svg", tile: WHITE },
  { slug: "opusclip", icon: "opusclip.svg", tile: WHITE },
  { slug: "pandadoc", icon: "pandadoc.svg", tile: colour("#248567") },
  { slug: "parallel", icon: "parallel.svg", tile: WHITE },
  { slug: "planetscale", icon: "planetscale.svg", tile: WHITE },
  { slug: "posthog", icon: "posthog.svg", tile: WHITE },
  { slug: "profound", icon: "profound.svg", tile: WHITE },
  { slug: "qonto", icon: "qonto.png", tile: WHITE },
  { slug: "quo", icon: "quo.png", tile: colour("#edfc47") },
  { slug: "ramp", icon: "ramp.png", tile: OWN },
  { slug: "readai", icon: "readai.png", tile: OWN },
  { slug: "resend", icon: "resend.svg", tile: WHITE },
  { slug: "runpod", icon: "runpod.svg", tile: WHITE },
  { slug: "runway", icon: "runway.svg", tile: WHITE },
  { slug: "sentry", icon: "sentry.svg", tile: WHITE },
  { slug: "servicem8", icon: "servicem8.png", tile: OWN },
  { slug: "snaptrade", icon: "snaptrade.svg", tile: WHITE },
  { slug: "speko", icon: "speko.svg", tile: OWN },
  { slug: "supabase", icon: "supabase.svg", tile: WHITE },
  { slug: "superhuman", icon: "superhuman.png", tile: OWN },
  { slug: "svelte", icon: "svelte.svg", tile: WHITE },
  { slug: "syncro", icon: "syncro.png", tile: WHITE },
  { slug: "tavily", icon: "tavily.svg", tile: OWN },
  { slug: "ticktick", icon: "ticktick.png", tile: colour("#ffffff") },
  { slug: "turso", icon: "turso.svg", tile: WHITE },
  { slug: "workos", icon: "workos.svg", tile: WHITE },
];

export const PLUGIN_INDEX_SHARE_IMAGE_PATH = "/plugins/og/index.jpg";

const SHARE_IMAGE_SLUGS = new Set(PLUGIN_SHARE_IMAGES.map((image) => image.slug));

export function pluginShareImagePath(slug: string): string | null {
  return SHARE_IMAGE_SLUGS.has(slug) ? `/plugins/og/${slug}.jpg` : null;
}
