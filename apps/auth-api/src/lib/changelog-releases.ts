import { isNewerRelease } from "@openbot/contracts/release-version";
import { createServerFn } from "@tanstack/solid-start";
import changelogSource from "../../../../CHANGELOG.md?raw";
import { type ChangelogPlatform, type ChangelogRelease, parseChangelog } from "./changelog";
import { MOBILE_CHANGELOG_RELEASES } from "./mobile-changelog-releases";

export const CHANGELOG_RELEASES: Readonly<Record<ChangelogPlatform, readonly ChangelogRelease[]>> = {
  desktop: parseChangelog(changelogSource),
  mobile: MOBILE_CHANGELOG_RELEASES,
};

export const CHANGELOG_UPDATED_AT = CHANGELOG_RELEASES.desktop.find((release) => release.date)?.date ?? "";

export interface ShownChangelog {
  releases: Readonly<Record<ChangelogPlatform, readonly ChangelogRelease[]>>;
  latest: Readonly<Record<ChangelogPlatform, ChangelogRelease | undefined>>;
}

export interface ChangelogReleaseStatus {
  publishedDesktopVersion: string | null;
}

export const readChangelogReleaseStatus = createServerFn({ method: "GET" }).handler(
  async (): Promise<ChangelogReleaseStatus> => {
    const { publishedDesktopVersion } = await import("../server/latest-download");
    return { publishedDesktopVersion: await publishedDesktopVersion() };
  },
);

export function shownChangelog(publishedDesktopVersion: string | null): ShownChangelog {
  const desktop =
    publishedDesktopVersion === null
      ? CHANGELOG_RELEASES.desktop
      : CHANGELOG_RELEASES.desktop.filter((release) => !isNewerRelease(release.version, publishedDesktopVersion));
  const newestDesktop = desktop[0];
  return {
    releases: { desktop, mobile: CHANGELOG_RELEASES.mobile },
    latest: {
      desktop: newestDesktop?.version === publishedDesktopVersion ? newestDesktop : undefined,
      mobile: CHANGELOG_RELEASES.mobile[0],
    },
  };
}
