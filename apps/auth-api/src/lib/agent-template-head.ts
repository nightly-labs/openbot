import type { AgentTemplateDetail } from "@openbot/contracts/ipc";
import { agentTemplatePath } from "./agent-template-path";
import { pageSocialImageMeta } from "./site-metadata";
import { MARKETPLACE_AGENT_SOCIAL_IMAGE } from "./social-cards";

const FALLBACK_DESCRIPTION = "An OpenBot agent that you can add to your own team.";

function agentTemplateImageMeta(
  template: AgentTemplateDetail,
  siteUrl: string,
  card: { width: number; height: number },
) {
  if (!template.cardUrl) return pageSocialImageMeta(MARKETPLACE_AGENT_SOCIAL_IMAGE, siteUrl);
  const url = new URL(template.cardUrl, siteUrl).toString();
  const alt = `${template.name}, an OpenBot agent`;
  return {
    openGraph: [
      { property: "og:image", content: url },
      { property: "og:image:type", content: "image/png" },
      { property: "og:image:width", content: String(card.width) },
      { property: "og:image:height", content: String(card.height) },
      { property: "og:image:alt", content: alt },
    ],
    twitter: [
      { name: "twitter:image", content: url },
      { name: "twitter:image:alt", content: alt },
    ],
  };
}

export async function agentTemplateHead(template: AgentTemplateDetail, siteUrl: string) {
  const { AGENT_TEMPLATE_CARD } = await import("@openbot/contracts/ipc");
  const url = new URL(agentTemplatePath(template.id), siteUrl).toString();
  const title = `${template.name} — OpenBot agent`;
  const description = template.title || FALLBACK_DESCRIPTION;
  const image = agentTemplateImageMeta(template, siteUrl, AGENT_TEMPLATE_CARD);
  return {
    meta: [
      { title },
      { name: "description", content: description },
      { name: "robots", content: "noindex, nofollow" },
      { property: "og:type", content: "website" },
      { property: "og:site_name", content: "OpenBot" },
      { property: "og:url", content: url },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      ...image.openGraph,
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: title },
      { name: "twitter:description", content: description },
      ...image.twitter,
    ],
    links: [{ rel: "canonical", href: url }],
  };
}
