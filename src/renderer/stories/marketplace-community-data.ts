import type { AppThemePalette } from "@openbot/contracts/app-appearance";
import type { CommunityListing, CommunitySubmission } from "@openbot/contracts/community-marketplace";
import type { MarketplaceCommunity } from "@openbot/ui/features/marketplace/marketplace-model";
import { currentText } from "@openbot/ui/text";
import { createStore } from "solid-js";
import { marketplaceToast } from "../src/features/settings/marketplace-toast";

const GRAPHITE: AppThemePalette = {
  id: "graphite",
  name: "Graphite",
  scheme: "dark",
  colors: {
    frame: "#151619",
    sidebar: "#1d1f24",
    canvas: "#25272e",
    surface: "#33363f",
    text: "#fafafa",
    textMuted: "#acb4c4",
    border: "#464955",
    accent: "#b8c2f6",
    accentForeground: "#1d2132",
    success: "#7dd3ac",
    warning: "#e9c375",
    danger: "#e6857c",
  },
};

const PAPER: AppThemePalette = {
  id: "paper",
  name: "Paper",
  scheme: "light",
  colors: {
    frame: "#e6dac9",
    sidebar: "#f4ede3",
    canvas: "#fdfaf4",
    surface: "#eee5d9",
    text: "#483725",
    textMuted: "#796448",
    border: "#d9cdb7",
    accent: "#8d4521",
    accentForeground: "#ffffff",
    success: "#528863",
    warning: "#e9b340",
    danger: "#dc654b",
  },
};

const FROST: AppThemePalette = {
  id: "nord-frost",
  name: "Nord Frost",
  scheme: "dark",
  colors: {
    frame: "#222632",
    sidebar: "#2e3440",
    canvas: "#3b4252",
    surface: "#434c5e",
    text: "#eceff4",
    textMuted: "#c5ccda",
    border: "#58637a",
    accent: "#88c0d0",
    accentForeground: "#242e40",
    success: "#a3be8c",
    warning: "#ebcb8b",
    danger: "#bf616a",
  },
};

const START = {
  version: "1.1.0",
  notes: "Improved contrast.",
  creator: "Laura",
  verified: false,
  updatedAt: "2026-12-15T12:00:00.000Z",
};
const PREVIOUS = { version: "1.0.0", notes: "First release.", updatedAt: "2026-10-12T12:00:00.000Z" };
export const RELEASE: CommunityListing = {
  ...START,
  id: "06cc811a-f972-4428-8525-c466f96bfa67",
  revision: "148691c2-9276-4867-aab2-ed9eef32708c",
  kind: "dashboard",
  name: "Release Radar",
  tagline: "Build status and releases for your team.",
  notes: "Show the daily build count.",
  payload: {
    markdown: [
      "# Release Radar",
      "```stats",
      "18 | Builds | Today",
      "2 | Blocked | Investigate | bad",
      "97% | Success | +3% | good",
      "```",
      "```line",
      "title: Builds per day",
      "Day,Builds",
      "Mon,8",
      "Tue,14",
      "Wed,11",
      "Thu,17",
      "Fri,16",
      "Sat,12",
      "Sun,18",
      "```",
    ].join("\n"),
  },
};
const TEAM: CommunityListing = {
  ...START,
  id: "62f0384c-2347-45e8-a4ac-b0c26a25b9ba",
  revision: "910260ff-d478-430e-bad2-fb2e43d8b27b",
  kind: "dashboard",
  name: "Team Pulse",
  tagline: "Agent activity and open requests.",
  notes: "Added open requests.",
  creator: "OpenBot",
  verified: true,
  payload: {
    markdown: [
      "# Team Pulse",
      "```stats",
      "4 | Agents | Working | good",
      "12 | Requests | Open",
      "```",
      "```bar",
      "title: Completed tasks",
      "Day,Tasks",
      "Mon,7",
      "Tue,4",
      "Wed,11",
      "Thu,9",
      "Fri,14",
      "```",
    ].join("\n"),
  },
};
const GRAPHITE_LISTING: CommunityListing = {
  ...START,
  kind: "theme",
  name: GRAPHITE.name,
  tagline: "Deep contrast with pale blue controls.",
  id: "8a074d14-c379-462b-a997-c0bea730cf8d",
  revision: "de9ca26b-2c2d-466e-a6d8-23b24c98b417",
  verified: true,
  payload: { scheme: GRAPHITE.scheme, colors: GRAPHITE.colors },
};
export const FROST_LISTING: CommunityListing = {
  ...START,
  kind: "theme",
  name: FROST.name,
  tagline: "Cool arctic blues.",
  id: "e2204baa-c9db-4ceb-add9-a994610c144c",
  revision: "1e13a250-b1b7-4035-9c36-d85637847725",
  payload: { scheme: FROST.scheme, colors: FROST.colors },
};
const PAPER_LISTING: CommunityListing = {
  ...START,
  kind: "theme",
  name: PAPER.name,
  tagline: "Warm light tones for long reading sessions.",
  id: "6be5adec-1738-46ae-ba51-bd16a68ee77a",
  revision: "50902f09-0157-45d7-b5ea-dff672569d64",
  creator: "Parker",
  payload: { scheme: PAPER.scheme, colors: PAPER.colors },
};
export const APP_LISTING: CommunityListing = {
  ...START,
  kind: "app",
  name: "Garden Watch",
  tagline: "Check garden sensors and water levels.",
  id: "c345cd1d-894a-4a05-8dcb-44df2c1176f1",
  revision: "06ed603f-0634-4082-8c34-20bce8b3cfba",
  creator: "Ava",
  notes: "Added soil moisture.",
  payload: { url: "https://garden.example.com/mcp" },
};
const VERIFIED_APP: CommunityListing = {
  ...START,
  kind: "app",
  name: "Archive Search",
  tagline: "Find documents in a public archive.",
  id: "87e1b932-72b2-4326-93ab-fc4c51d08179",
  revision: "7b205391-9762-4c36-be0d-bfa67e356b5a",
  creator: "OpenBot",
  verified: true,
  payload: { url: "https://archive.example.com/mcp" },
};

export function storyCommunity(empty: boolean, member: boolean, submissionLoadFailed = false): MarketplaceCommunity {
  const submissions: CommunitySubmission[] = empty
    ? []
    : [
        {
          listing: { ...FROST_LISTING, version: "1.2.0", notes: "Made the sidebar darker." },
          status: "changesRequested",
          feedback: "Please increase the contrast of muted text on the sidebar.",
          liveVersion: FROST_LISTING.version,
          versions: [FROST_LISTING, PREVIOUS],
        },
        { listing: RELEASE, status: "listed", liveVersion: RELEASE.version, versions: [RELEASE, PREVIOUS] },
        {
          listing: GRAPHITE_LISTING,
          status: "verified",
          liveVersion: GRAPHITE_LISTING.version,
          versions: [GRAPHITE_LISTING, PREVIOUS],
        },
      ];
  const installed: string[] = [];
  const [state, set] = createStore({
    submissions,
    catalogRevision: 0,
    submissionLoadFailed,
    theme: GRAPHITE_LISTING.id,
    installed,
  });
  const key = (listing: CommunityListing, agentId?: string) => `${listing.id}/${agentId ?? ""}`;
  return {
    listings: () =>
      empty ? [] : [APP_LISTING, VERIFIED_APP, RELEASE, TEAM, GRAPHITE_LISTING, PAPER_LISTING, FROST_LISTING],
    submissions: () => (state.submissionLoadFailed ? [] : state.submissions),
    catalogRevision: () => state.catalogRevision,
    loading: () => false,
    failed: () => false,
    submissionLoadFailed: () => state.submissionLoadFailed,
    signedIn: () => !state.submissionLoadFailed,
    palettes: () => [GRAPHITE, PAPER, FROST],
    refresh: async () => {
      set((current) => {
        current.submissionLoadFailed = false;
        current.catalogRevision++;
      });
    },
    invalid: (reason) =>
      marketplaceToast.warning(
        {
          version: currentText().t("error.marketplace.submissionVersion"),
          theme: currentText().t("marketplace.error.themeInvalid"),
          file: currentText().t("marketplace.error.fileInvalid"),
          draft: currentText().t("error.marketplace.submissionInvalid"),
        }[reason],
      ),
    submit: async ({ requestId, listingId, baseRevision: _baseRevision, ...draft }) => {
      const previous = state.submissions.find((item) => item.listing.id === listingId);
      const listing = {
        ...draft,
        id: listingId ?? crypto.randomUUID(),
        revision: requestId,
        updatedAt: new Date().toISOString(),
        creator: START.creator,
        verified: false,
      };
      const saved: CommunitySubmission = {
        listing,
        status: "inReview",
        ...(previous?.liveVersion ? { liveVersion: previous.liveVersion } : {}),
        versions: [listing, ...(previous?.versions.filter((item) => item.version !== listing.version) ?? [])],
      };
      set((draft) => {
        draft.submissions = [saved, ...draft.submissions.filter((item) => item.listing.id !== listing.id)];
      });
      marketplaceToast.success(currentText().t("marketplace.notice.submitted", { name: listing.name }));
      return saved;
    },
    state: (listing, agentId) => {
      if (member && listing.kind !== "theme") return null;
      const active =
        listing.kind === "theme" ? state.theme === listing.id : state.installed.includes(key(listing, agentId));
      return active ? "installed" : "available";
    },
    install: async (listing, agentId) => {
      set((draft) => {
        if (listing.kind === "theme") draft.theme = listing.id;
        else if (!draft.installed.includes(key(listing, agentId))) draft.installed.push(key(listing, agentId));
      });
      const notice =
        listing.kind === "dashboard"
          ? "marketplace.notice.dashboardAdded"
          : listing.kind === "theme"
            ? "marketplace.notice.themeApplied"
            : "marketplace.notice.appConnected";
      marketplaceToast.success(currentText().t(notice, { name: listing.name }));
    },
  };
}
