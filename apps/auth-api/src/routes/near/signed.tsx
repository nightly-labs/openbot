import { createFileRoute } from "@tanstack/solid-router";
import { NearSignedPage } from "../../components/transactional/NearSignedPage";
import { nearSignedText } from "../../components/transactional/page-text";
import { loadPageText } from "../../lib/page-text";

export const Route = createFileRoute("/near/signed")({
  loader: ({ context }) => loadPageText(context.locale, nearSignedText),
  head: ({ loaderData }) => ({
    meta: [
      ...(loaderData ? [{ title: loaderData.text.pageTitle }] : []),
      { name: "robots", content: "noindex, nofollow, noarchive" },
      { name: "referrer", content: "no-referrer" },
    ],
  }),
  headers: () => ({
    "Cache-Control": "no-store",
    "Referrer-Policy": "no-referrer",
    "X-Robots-Tag": "noindex, nofollow, noarchive",
    "X-Frame-Options": "DENY",
  }),
  component: NearSigned,
});

function NearSigned() {
  const page = Route.useLoaderData();
  return <NearSignedPage lang={page().lang} text={page().text} />;
}
