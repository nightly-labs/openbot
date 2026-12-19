import { AAVE_PLUGIN_GUIDE } from "./aave";
import { AIRTABLE_PLUGIN_GUIDE } from "./airtable";
import { ATLASSIAN_PLUGIN_GUIDE } from "./atlassian";
import { BRAVE_SEARCH_PLUGIN_GUIDE } from "./brave-search";
import { BULKPUBLISH_PLUGIN_GUIDE } from "./bulkpublish";
import { CANVA_PLUGIN_GUIDE } from "./canva";
import { CLICKUP_PLUGIN_GUIDE } from "./clickup";
import { COBRAIN_PLUGIN_GUIDE } from "./cobrain";
import { COINBASE_PLUGIN_GUIDE } from "./coinbase";
import { COMPOSIO_PLUGIN_GUIDE } from "./composio";
import { CONTEXT7_PLUGIN_GUIDE } from "./context7";
import { ELEVENLABS_PLUGIN_GUIDE } from "./elevenlabs";
import { FIGMA_PLUGIN_GUIDE } from "./figma";
import { FIRECRAWL_PLUGIN_GUIDE } from "./firecrawl";
import { GITLAB_PLUGIN_GUIDE } from "./gitlab";
import { GMAIL_PLUGIN_GUIDE } from "./gmail";
import { GOOGLE_CALENDAR_PLUGIN_GUIDE } from "./google-calendar";
import { GOOGLE_DOCS_PLUGIN_GUIDE } from "./google-docs";
import { GOOGLE_DRIVE_PLUGIN_GUIDE } from "./google-drive";
import { GOOGLE_SHEETS_PLUGIN_GUIDE } from "./google-sheets";
import { GOOGLE_SLIDES_PLUGIN_GUIDE } from "./google-slides";
import { HIGGSFIELD_PLUGIN_GUIDE } from "./higgsfield";
import { HINDSIGHT_PLUGIN_GUIDE } from "./hindsight";
import { HONCHO_PLUGIN_GUIDE } from "./honcho";
import { HUGGINGFACE_PLUGIN_GUIDE } from "./huggingface";
import { LINEAR_PLUGIN_GUIDE } from "./linear";
import { NEON_PLUGIN_GUIDE } from "./neon";
import { NETLIFY_PLUGIN_GUIDE } from "./netlify";
import { NOTION_PLUGIN_GUIDE } from "./notion";
import { OMNISEND_PLUGIN_GUIDE } from "./omnisend";
import { PAPER_PLUGIN_GUIDE } from "./paper";
import type { PluginGuide } from "./plugin-guide";
import { POSTHOG_PLUGIN_GUIDE } from "./posthog";
import { POSTIZ_PLUGIN_GUIDE } from "./postiz";
import { PRISMA_PLUGIN_GUIDE } from "./prisma";
import { RAILWAY_PLUGIN_GUIDE } from "./railway";
import { RENDER_PLUGIN_GUIDE } from "./render";
import { RESEND_PLUGIN_GUIDE } from "./resend";
import { REVENUECAT_PLUGIN_GUIDE } from "./revenuecat";
import { ROBINHOOD_PLUGIN_GUIDE } from "./robinhood";
import { SENTRY_PLUGIN_GUIDE } from "./sentry";
import { STRIPE_PLUGIN_GUIDE } from "./stripe";
import { SUNRA_PLUGIN_GUIDE } from "./sunra";
import { THE_SEO_AGENT_PLUGIN_GUIDE } from "./the-seo-agent";
import { TICKTICK_PLUGIN_GUIDE } from "./ticktick";
import { TODOIST_PLUGIN_GUIDE } from "./todoist";
import { TRELLO_PLUGIN_GUIDE } from "./trello";
import { TRYPOST_PLUGIN_GUIDE } from "./trypost";
import { VERCEL_PLUGIN_GUIDE } from "./vercel";

const PLUGIN_GUIDES: Readonly<Record<string, PluginGuide>> = {
  aave: AAVE_PLUGIN_GUIDE,
  airtable: AIRTABLE_PLUGIN_GUIDE,
  "brave-search": BRAVE_SEARCH_PLUGIN_GUIDE,
  canva: CANVA_PLUGIN_GUIDE,
  cobrain: COBRAIN_PLUGIN_GUIDE,
  honcho: HONCHO_PLUGIN_GUIDE,
  hindsight: HINDSIGHT_PLUGIN_GUIDE,
  composio: COMPOSIO_PLUGIN_GUIDE,
  context7: CONTEXT7_PLUGIN_GUIDE,
  figma: FIGMA_PLUGIN_GUIDE,
  firecrawl: FIRECRAWL_PLUGIN_GUIDE,
  linear: LINEAR_PLUGIN_GUIDE,
  notion: NOTION_PLUGIN_GUIDE,
  paper: PAPER_PLUGIN_GUIDE,
  higgsfield: HIGGSFIELD_PLUGIN_GUIDE,
  sunra: SUNRA_PLUGIN_GUIDE,
  elevenlabs: ELEVENLABS_PLUGIN_GUIDE,
  posthog: POSTHOG_PLUGIN_GUIDE,
  resend: RESEND_PLUGIN_GUIDE,
  omnisend: OMNISEND_PLUGIN_GUIDE,
  postiz: POSTIZ_PLUGIN_GUIDE,
  trypost: TRYPOST_PLUGIN_GUIDE,
  bulkpublish: BULKPUBLISH_PLUGIN_GUIDE,
  sentry: SENTRY_PLUGIN_GUIDE,
  gitlab: GITLAB_PLUGIN_GUIDE,
  stripe: STRIPE_PLUGIN_GUIDE,
  revenuecat: REVENUECAT_PLUGIN_GUIDE,
  vercel: VERCEL_PLUGIN_GUIDE,
  todoist: TODOIST_PLUGIN_GUIDE,
  ticktick: TICKTICK_PLUGIN_GUIDE,
  trello: TRELLO_PLUGIN_GUIDE,
  gmail: GMAIL_PLUGIN_GUIDE,
  "google-calendar": GOOGLE_CALENDAR_PLUGIN_GUIDE,
  "google-drive": GOOGLE_DRIVE_PLUGIN_GUIDE,
  "google-docs": GOOGLE_DOCS_PLUGIN_GUIDE,
  "google-sheets": GOOGLE_SHEETS_PLUGIN_GUIDE,
  "google-slides": GOOGLE_SLIDES_PLUGIN_GUIDE,
  clickup: CLICKUP_PLUGIN_GUIDE,
  coinbase: COINBASE_PLUGIN_GUIDE,
  robinhood: ROBINHOOD_PLUGIN_GUIDE,
  railway: RAILWAY_PLUGIN_GUIDE,
  render: RENDER_PLUGIN_GUIDE,
  prisma: PRISMA_PLUGIN_GUIDE,
  netlify: NETLIFY_PLUGIN_GUIDE,
  neon: NEON_PLUGIN_GUIDE,
  huggingface: HUGGINGFACE_PLUGIN_GUIDE,
  atlassian: ATLASSIAN_PLUGIN_GUIDE,
  "the-seo-agent": THE_SEO_AGENT_PLUGIN_GUIDE,
};

export function findPluginGuide(slug: string): PluginGuide | null {
  return PLUGIN_GUIDES[slug] ?? null;
}
