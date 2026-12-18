import { createFileRoute } from "@tanstack/solid-router";
import { ClaPage } from "../components/legal/ClaPage";
import { CLA_META, CLA_ROUTE } from "../lib/cla";
import { OPENBOT_X_HANDLE, pageSocialImageMeta } from "../lib/site-metadata";
import { CLA_SOCIAL_IMAGE } from "../lib/social-cards";

export const Route = createFileRoute("/cla")({
  head: ({ match }) => {
    const url = new URL(CLA_ROUTE, match.context.siteUrl).toString();
    const { title, description } = CLA_META;
    const image = pageSocialImageMeta(CLA_SOCIAL_IMAGE, match.context.siteUrl);
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:type", content: "website" },
        { property: "og:site_name", content: "OpenBot" },
        { property: "og:locale", content: "en_US" },
        { property: "og:url", content: url },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        ...image.openGraph,
        { name: "twitter:card", content: "summary_large_image" },
        { name: "twitter:site", content: OPENBOT_X_HANDLE },
        { name: "twitter:title", content: title },
        { name: "twitter:description", content: description },
        ...image.twitter,
      ],
      links: [{ rel: "canonical", href: url }],
    };
  },
  component: ClaPage,
});
