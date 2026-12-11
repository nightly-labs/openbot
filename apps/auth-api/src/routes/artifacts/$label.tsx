import { createFileRoute } from "@tanstack/solid-router";
import { ArtifactPage } from "../../components/artifacts/ArtifactPage";
import { artifactPageText } from "../../components/transactional/page-text";
import { artifactFrameOrigin, readHostedArtifact, setArtifactResponseStatus } from "../../lib/hosted-artifact";
import { loadPageText } from "../../lib/page-text";

const ARTIFACT_HEADERS = {
  "Cache-Control": "private, no-store",
  "X-Robots-Tag": "noindex, nofollow",
} as const;

export const Route = createFileRoute("/artifacts/$label")({
  loader: async ({ params, context }) => {
    const artifact = await readHostedArtifact({ data: params.label });
    setArtifactResponseStatus(artifact);
    const page = await loadPageText(context.locale, (t) =>
      artifactPageText(t, artifact.state === "active" ? artifact.title : ""),
    );
    return { ...page, artifact };
  },
  head: ({ loaderData }) => ({
    meta: [
      ...(loaderData
        ? [
            {
              title:
                loaderData.artifact.state === "active"
                  ? loaderData.text.pageTitle
                  : loaderData.text.unavailablePageTitle,
            },
          ]
        : []),
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  headers: ({ loaderData }) => {
    const frameOrigin = loaderData ? artifactFrameOrigin(loaderData.artifact) : null;
    if (!frameOrigin) return ARTIFACT_HEADERS;
    return { ...ARTIFACT_HEADERS, "Content-Security-Policy": `frame-src ${frameOrigin}` };
  },
  component: Artifact,
});

function Artifact() {
  const page = Route.useLoaderData();
  return <ArtifactPage artifact={page().artifact} lang={page().lang} text={page().text} />;
}
