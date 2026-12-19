import { createFileRoute } from "@tanstack/solid-router";
import { CreditsPage } from "../components/credits/CreditsPage";
import { creditsPageText } from "../components/credits/credits-page-text";
import { readCreditsCatalog } from "../lib/credits-catalog";
import { CREDITS_ROUTE } from "../lib/credits-page";
import { loadPageText } from "../lib/page-text";
import { loadSiteChrome, siteLocale } from "../lib/site-locale";
import { OPENBOT_X_HANDLE, pageSocialImageMeta } from "../lib/site-metadata";
import { CREDITS_SOCIAL_IMAGE } from "../lib/social-cards";

export const Route = createFileRoute("/credits")({
  loader: async ({ context }) => {
    const [page, site, catalog] = await Promise.all([
      loadPageText(context.locale, (t) => creditsPageText(t, context.locale)),
      loadSiteChrome(siteLocale(context.locale)),
      readCreditsCatalog(),
    ]);
    return { ...page, site, catalog };
  },
  headers: ({ loaderData }) => (loaderData?.catalog.length === 0 ? { "Cache-Control": "no-store" } : undefined),
  head: ({ match, loaderData }) => {
    const url = new URL(CREDITS_ROUTE, match.context.siteUrl).toString();
    if (!loaderData) return { links: [{ rel: "canonical", href: url }] };
    const { title, description } = loaderData.text;
    const image = pageSocialImageMeta(CREDITS_SOCIAL_IMAGE, match.context.siteUrl);
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:type", content: "website" },
        { property: "og:site_name", content: "OpenBot" },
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
  component: Credits,
});

function Credits() {
  const page = Route.useLoaderData();
  return <CreditsPage text={page().text} lang={page().lang} catalog={page().catalog} />;
}
