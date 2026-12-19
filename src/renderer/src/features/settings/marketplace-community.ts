import type { CommunityListing, CommunitySubmission } from "@openbot/contracts/community-marketplace";
import type { MarketplaceCommunity } from "@openbot/ui/features/marketplace/marketplace-model";
import { useText } from "@openbot/ui/text";
import { createEffect, createSignal, createStore, untrack } from "solid-js";
import type { McpServerTools } from "../servers/mcp-server-tools";
import { connectCommunityApp, connectedCommunityApp, createInstalledDashboards } from "./community-installs";
import { applyCommunityTheme, communityThemeId, type MarketplaceThemeSelection } from "./community-theme";
import type { MarketplaceCalls } from "./marketplace-calls";
import type { MarketplaceControllerProps } from "./marketplace-controller";
import { marketplaceErrorMessage } from "./marketplace-shared";
import { marketplaceToast } from "./marketplace-toast";

function report(cause: unknown) {
  marketplaceToast.error(marketplaceErrorMessage(cause), cause);
}

export function createMarketplaceCommunity(
  props: MarketplaceControllerProps,
  calls: () => MarketplaceCalls,
  tools: McpServerTools,
  serversReady: () => boolean,
  openApp: (id: string) => void,
): MarketplaceCommunity {
  const { t } = useText();
  const [listings, setListings] = createSignal<CommunityListing[]>([]);
  const [catalogRevision, setCatalogRevision] = createSignal(0);
  const [cursor, setCursor] = createSignal<string | null>(null);
  const [mine, setMine] = createSignal<CommunitySubmission[] | null>(null);
  const [loading, setLoading] = createSignal(false);
  const [failed, setFailed] = createSignal(false);
  const [submissionLoadFailed, setSubmissionLoadFailed] = createSignal(false);
  const [selection, setSelection] = createSignal<MarketplaceThemeSelection>();
  const [installing, setInstalling] = createStore<Record<string, true>>({});
  const installKey = (listing: CommunityListing) => (listing.kind === "theme" ? "theme" : listing.revision);
  const dashboards = createInstalledDashboards(calls, () => (props.open ? props.dashboardServerId : undefined));
  let generation = 0;
  let request = 0;
  let writes = 0;
  function showChanges(next: CommunitySubmission[]) {
    const previous = new Map(mine()?.map((entry) => [entry.listing.revision, entry.status]));
    for (const { listing, status } of next) {
      const before = previous.get(listing.revision);
      if (!before || before === status) continue;
      const name = listing.name;
      if (status === "changesRequested") marketplaceToast.warning(t("marketplace.notice.changesRequested", { name }));
      if (status === "listed" && before === "inReview")
        marketplaceToast.success(t("marketplace.notice.listed", { name }));
      if (status === "verified") marketplaceToast.success(t("marketplace.notice.verified", { name }));
    }
  }

  async function load(api: MarketplaceCalls["community"], after?: string) {
    const read = ++request;
    const pending = writes;
    setLoading(true);
    const [page, submissions] = await Promise.allSettled([api.list(after), after ? undefined : api.mine()]);
    if (read !== request) return;
    setLoading(false);
    setFailed(page.status === "rejected");
    if (!after) setSubmissionLoadFailed(submissions.status === "rejected");
    if (page.status === "fulfilled") {
      const result = page.value;
      setListings((existing) => {
        if (!after) return result.listings;
        const byId = new Map(existing.map((listing) => [listing.id, listing]));
        for (const listing of result.listings) byId.set(listing.id, listing);
        return [...byId.values()];
      });
      setCursor(result.nextCursor);
    } else report(page.reason);
    if (submissions.status === "rejected") report(submissions.reason);
    else if (pending === writes && submissions.value !== undefined) {
      if (submissions.value) showChanges(submissions.value);
      setMine(submissions.value);
    }
  }

  createEffect(
    () => (props.open ? untrack(calls) : undefined),
    (api) => {
      if (!api) return;
      let active = true;
      let changed = false;
      const stopTheme = api.theme.listen((next) => {
        changed = true;
        setSelection(next);
      });
      void api.theme.read().then(
        (next) => {
          if (active && !changed) setSelection(next);
        },
        (cause) => {
          if (active) report(cause);
        },
      );
      void load(api.community);
      return () => {
        active = false;
        generation++;
        request++;
        stopTheme();
        setMine(null);
        setSelection(undefined);
        setLoading(false);
      };
    },
  );

  const state: MarketplaceCommunity["state"] = (listing, agentId) => {
    if (installing[installKey(listing)]) return "busy";
    switch (listing.kind) {
      case "theme":
        if (!selection()) return null;
        return selection()?.palette === communityThemeId(listing) ? "installed" : "available";
      case "dashboard":
        if (!props.dashboardServerId || !props.agents.length) return null;
        return dashboards.pageId(listing, agentId) ? "installed" : "available";
      case "app":
        if (!props.pluginServerId || !serversReady()) return null;
        return connectedCommunityApp(listing, tools.servers()) ? "installed" : "available";
      default:
        return null;
    }
  };
  const install: MarketplaceCommunity["install"] = async (listing, agentId) => {
    const key = installKey(listing);
    if (installing[key] || !state(listing, agentId)) return;
    const start = generation;
    const name = listing.name;
    const server = () =>
      listing.kind === "app"
        ? props.pluginServerId
        : listing.kind === "dashboard"
          ? props.dashboardServerId
          : undefined;
    const target = server();
    const current = () => start === generation && target === server();
    setInstalling((draft) => {
      draft[key] = true;
    });
    try {
      if (listing.kind === "theme") {
        const undo = await applyCommunityTheme(listing, calls());
        if (!current()) return;
        marketplaceToast.success(t("marketplace.notice.themeApplied", { name }), {
          action: { label: t("conversation.threads.deleteUndo.action"), onClick: () => void undo().catch(report) },
        });
      } else if (listing.kind === "app") {
        const connected = connectedCommunityApp(listing, tools.servers());
        const app = connected ?? (await connectCommunityApp(listing, tools));
        if (!current()) return;
        if (!connected) marketplaceToast.success(t("marketplace.notice.appConnected", { name }));
        openApp(app.id);
      } else if (listing.kind === "dashboard" && agentId) {
        if (!target || !props.agents.some((agent) => agent.id === agentId)) return;
        const previous = dashboards.pageId(listing, agentId);
        const pageId = previous ?? (await dashboards.add(listing, agentId));
        if (!current()) return;
        if (!previous) marketplaceToast.success(t("marketplace.notice.dashboardAdded", { name }));
        if (props.onOpenDashboardPage) {
          props.onOpenChange(false);
          props.onOpenDashboardPage(target, pageId);
        }
      }
    } catch (cause) {
      if (current()) report(cause);
    } finally {
      setInstalling((draft) => {
        delete draft[key];
      });
    }
  };
  return {
    listings,
    catalogRevision,
    submissions: () => mine() ?? [],
    signedIn: () => mine() !== null,
    loading,
    failed,
    submissionLoadFailed,
    palettes: () => selection()?.palettes ?? [],
    refresh: () => {
      setCatalogRevision((revision) => revision + 1);
      return load(calls().community);
    },
    hasMore: () => cursor() !== null,
    loadMore: async () => {
      const after = cursor();
      if (after && !loading()) await load(calls().community, after);
    },
    invalid: (reason) => {
      const messages = {
        file: "marketplace.error.fileInvalid",
        theme: "marketplace.error.themeInvalid",
        version: "error.marketplace.submissionVersion",
        draft: "error.marketplace.submissionInvalid",
      } as const;
      marketplaceToast.warning(t(messages[reason]));
    },
    submit: async (draft) => {
      const start = generation;
      try {
        const result = await calls().community.submit(draft);
        if (start !== generation) return;
        writes++;
        setMine((previous) => [result, ...(previous ?? []).filter((item) => item.listing.id !== result.listing.id)]);
        marketplaceToast.success(t("marketplace.notice.submitted", { name: result.listing.name }));
        return result;
      } catch (cause) {
        if (start === generation) report(cause);
        return undefined;
      }
    },
    state,
    install,
  };
}
