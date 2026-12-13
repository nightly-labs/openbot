import mobileChangelogSource from "../../../mobile/CHANGELOG.md?raw";
import { parseChangelog } from "./changelog";

export const MOBILE_CHANGELOG_RELEASES = parseChangelog(mobileChangelogSource, {
  anchorPrefix: "mobile-",
  stores: true,
});
