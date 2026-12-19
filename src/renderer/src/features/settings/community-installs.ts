import type { CommunityListing } from "@openbot/contracts/community-marketplace";
import { type CommunityApp, communityAppConfig, connectedCommunityApp } from "@openbot/contracts/community-mcp";
import { type DashboardPageSummary, dashboardImportPrefix, type McpServerConfig } from "@openbot/contracts/ipc";
import { currentText } from "@openbot/ui/text";
import { createEffect, createSignal, untrack } from "solid-js";
import type { McpServerTools } from "../servers/mcp-server-tools";
import type { MarketplaceCalls } from "./marketplace-calls";
import { marketplaceErrorMessage } from "./marketplace-shared";
import { marketplaceToast } from "./marketplace-toast";

export { connectedCommunityApp };

type Dashboard = Extract<CommunityListing, { kind: "dashboard" }>;

export async function connectCommunityApp(
  listing: CommunityApp,
  tools: Pick<McpServerTools, "servers" | "save">,
): Promise<McpServerConfig> {
  const servers = tools.servers();
  const connected = connectedCommunityApp(listing, servers);
  return connected ?? tools.save(communityAppConfig(listing, servers));
}

export function createInstalledDashboards(calls: () => MarketplaceCalls, serverId: () => string | undefined) {
  const [shown, setShown] = createSignal<{ server: string; pages: readonly DashboardPageSummary[] }>();
  const pages = () => {
    const list = shown();
    return list && list.server === serverId() ? list.pages : [];
  };
  let request = 0;
  async function refresh(server: string) {
    const token = ++request;
    try {
      const list = await calls().dashboard.listDashboardPages(server);
      if (token === request && server === serverId()) setShown({ server, pages: list?.pages ?? [] });
    } catch (cause) {
      if (token !== request || server !== serverId()) return;
      setShown(undefined);
      marketplaceToast.error(marketplaceErrorMessage(cause), cause);
    }
  }
  createEffect(serverId, (server) => {
    setShown(undefined);
    if (!server) return;
    const reload = () => void refresh(server);
    const stop = untrack(calls).onDashboardPagesChanged(server, reload);
    reload();
    return () => {
      request++;
      stop();
    };
  });
  function pageId(listing: Dashboard, agentId?: string) {
    const prefix = dashboardImportPrefix(listing.revision);
    return pages().find((page) => (!agentId || page.agentId === agentId) && page.id.startsWith(prefix))?.id;
  }
  async function add(listing: Dashboard, agentId: string): Promise<string> {
    const server = serverId();
    if (!server) throw new Error(currentText().t("error.team.dashboardPagesUnsupported"));
    const result = await calls().dashboard.importDashboardPage(
      { agentId, revision: listing.revision, title: listing.name, markdown: listing.payload.markdown },
      server,
    );
    if (server === serverId()) await refresh(server);
    return result.pageId;
  }
  return { pages, pageId, add };
}
