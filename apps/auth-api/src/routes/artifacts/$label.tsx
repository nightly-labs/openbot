import { createFileRoute, redirect } from "@tanstack/solid-router";
import { ArtifactPage } from "../../components/artifacts/ArtifactPage";
import { artifactPageText } from "../../components/transactional/page-text";
import { readHostedArtifact, setArtifactResponseStatus } from "../../lib/hosted-artifact";
import { loadPageText } from "../../lib/page-text";

const ARTIFACT_HEADERS = {
  "Cache-Control": "private, no-store",
  "Referrer-Policy": "no-referrer",
  "X-Robots-Tag": "noindex, nofollow",
} as const;

export const Route = createFileRoute("/artifacts/$label")({
  loader: async ({ params, context }) => {
    const artifact = await readHostedArtifact({ data: params.label });
    if (artifact.state === "active") {
      throw redirect({ href: artifact.url, statusCode: 302, reloadDocument: true, headers: ARTIFACT_HEADERS });
    }
    setArtifactResponseStatus(artifact.state);
    const page = await loadPageText(context.locale, artifactPageText);
    return { ...page, gone: artifact.state === "gone" };
  },
  head: ({ loaderData }) => ({
    meta: [
      ...(loaderData ? [{ title: loaderData.text.unavailablePageTitle }] : []),
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  headers: () => ARTIFACT_HEADERS,
  component: Artifact,
});

function Artifact() {
  const page = Route.useLoaderData();
  return <ArtifactPage gone={page().gone} lang={page().lang} text={page().text} />;
}
