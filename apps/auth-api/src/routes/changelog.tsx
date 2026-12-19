import { createFileRoute } from "@tanstack/solid-router";
import { ChangelogPage } from "../components/changelog/ChangelogPage";
import { changelogHead, changelogSearch } from "../lib/changelog";
import { readChangelogReleaseStatus } from "../lib/changelog-releases";

export const Route = createFileRoute("/changelog")({
  validateSearch: changelogSearch,
  loader: () => readChangelogReleaseStatus(),
  shouldReload: false,
  head: ({ match }) => changelogHead(match.context.siteUrl, match.search.platform),
  component: ChangelogRoute,
});

function ChangelogRoute() {
  const search = Route.useSearch();
  const status = Route.useLoaderData();
  return (
    <ChangelogPage
      platform={search().platform ?? "desktop"}
      publishedDesktopVersion={status().publishedDesktopVersion}
    />
  );
}
