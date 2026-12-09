import { TEAM_API_ROUTES } from "@openbot/contracts/team-api-routes";
import {
  BROWSER_HTTP_SIGN_IN_CAPABILITY,
  BROWSER_HTTP_SIGN_IN_ROUTES,
  decodeBrowserHttpSignInSnapshot,
} from "@openbot/contracts/team-protocol/browser-http-sign-in-v1";
import {
  BROWSER_PERMISSIONS_CAPABILITY,
  BROWSER_PERMISSIONS_ROUTES,
  decodeBrowserPermissionsSnapshot,
} from "@openbot/contracts/team-protocol/browser-permissions-v1";
import {
  BROWSER_SITE_DATA_CAPABILITY,
  BROWSER_SITE_DATA_ROUTES,
} from "@openbot/contracts/team-protocol/browser-site-data-v1";
import {
  TEAM_BROWSER_VIEW_CLIPBOARD_CAPABILITY,
  TEAM_BROWSER_VIEW_CONTEXT_MENU_CAPABILITY,
  TEAM_BROWSER_VIEW_CURSOR_CAPABILITY,
  TEAM_BROWSER_VIEW_DIALOG_CAPABILITY,
  TEAM_BROWSER_VIEW_FRAME_POINT_CAPABILITY,
  TEAM_BROWSER_VIEW_PAGE_COPY_CAPABILITY,
  TEAM_BROWSER_VIEW_VIEWPORT_CAPABILITY,
} from "@openbot/contracts/team-protocol/browser-view-v1";
import { TEAM_BROWSER_NAVIGATION_CAPABILITY } from "@openbot/contracts/team-protocol/current";
import {
  decodeMobileBrowserTab,
  decodeMobileBrowserTabs,
  mobileHttpSignIns,
  withBrowserTab,
  withoutBrowserTab,
} from "@/features/browser/model/browser-tabs";
import { BROWSER_VIEW_PAGE_SIZE } from "@/features/browser/model/browser-view-bridge";
import type { RemoteTeamTransportRef } from "@/features/workspace/components/remote-team-transport";
import type { WorkspaceRequest } from "@/features/workspace/context/host-request-actions";
import type { LiveWorkspaceStore } from "@/features/workspace/model/live-workspace-store";
import { type ServerCapabilities, supportsBrowserView } from "@/features/workspace/model/server-capabilities";
import { ignoreResponse } from "@/features/workspace/model/workspace-records";
import type { MobileWorkspaceContextValue } from "@/features/workspace/model/workspace-types";

export function createBrowserActions({
  request,
  liveState,
  client,
  capabilities,
}: {
  request: WorkspaceRequest;
  liveState: LiveWorkspaceStore;
  client: (serverId: string) => RemoteTeamTransportRef | undefined;
  capabilities: ServerCapabilities;
}): Pick<
  MobileWorkspaceContextValue,
  "browserViewSupport" | "openBrowserView" | "controlBrowserTab" | "answerBrowserPermission" | "answerBrowserHttpSignIn"
> {
  return {
    browserViewSupport: (serverId) => {
      const advertised = capabilities.get(serverId) ?? [];
      const view = supportsBrowserView(advertised);
      return {
        view,
        clipboard: view && advertised.includes(TEAM_BROWSER_VIEW_CLIPBOARD_CAPABILITY),
        contextMenu: view && advertised.includes(TEAM_BROWSER_VIEW_CONTEXT_MENU_CAPABILITY),
        viewport: view && advertised.includes(TEAM_BROWSER_VIEW_VIEWPORT_CAPABILITY),
        navigation: view && advertised.includes(TEAM_BROWSER_NAVIGATION_CAPABILITY),
        permissions: view && advertised.includes(BROWSER_PERMISSIONS_CAPABILITY),
        httpSignIn: view && advertised.includes(BROWSER_HTTP_SIGN_IN_CAPABILITY),
        siteData: view && advertised.includes(BROWSER_SITE_DATA_CAPABILITY),
      };
    },
    answerBrowserHttpSignIn: async (serverId, input) => {
      const snapshot = await request(
        "POST",
        BROWSER_HTTP_SIGN_IN_ROUTES.answer,
        decodeBrowserHttpSignInSnapshot,
        { ...input },
        serverId,
      );
      liveState.update("browserHttpSignIns", (current) => ({
        ...current,
        [serverId]: mobileHttpSignIns(snapshot.tabs),
      }));
    },
    openBrowserView: (serverId, tabId, listener) => {
      const peer = client(serverId);
      const advertised = capabilities.get(serverId) ?? [];
      if (!peer || !supportsBrowserView(advertised)) return null;
      return peer.openBrowserView(
        {
          tabId,
          namesFrames: advertised.includes(TEAM_BROWSER_VIEW_FRAME_POINT_CAPABILITY),
          cursor: advertised.includes(TEAM_BROWSER_VIEW_CURSOR_CAPABILITY),
          clipboard: advertised.includes(TEAM_BROWSER_VIEW_CLIPBOARD_CAPABILITY),
          contextMenu: advertised.includes(TEAM_BROWSER_VIEW_CONTEXT_MENU_CAPABILITY),
          viewport: advertised.includes(TEAM_BROWSER_VIEW_VIEWPORT_CAPABILITY) ? BROWSER_VIEW_PAGE_SIZE : null,
          pageCopy: advertised.includes(TEAM_BROWSER_VIEW_PAGE_COPY_CAPABILITY),
          dialog: advertised.includes(TEAM_BROWSER_VIEW_DIALOG_CAPABILITY),
        },
        listener,
      );
    },
    answerBrowserPermission: async (serverId, answer) => {
      const { location, ...decision } = answer;
      const body = location ? { ...decision, location: { ...location } } : decision;
      const { requests } = await request(
        "POST",
        BROWSER_PERMISSIONS_ROUTES.answer,
        decodeBrowserPermissionsSnapshot,
        body,
        serverId,
      );
      liveState.update("browserPermissions", (current) => ({ ...current, [serverId]: requests }));
    },
    controlBrowserTab: async (serverId, action) => {
      const readTabs = () =>
        void request("GET", TEAM_API_ROUTES.browser.tabs, decodeMobileBrowserTabs, undefined, serverId)
          .then((tabs) =>
            liveState.update("browserTabs", (current) => ({
              ...current,
              [serverId]: { tabs, activeTabId: current[serverId]?.activeTabId ?? null },
            })),
          )
          .catch(() => undefined);
      if (action.type === "open") {
        const opened = await request(
          "POST",
          TEAM_API_ROUTES.browser.open,
          decodeMobileBrowserTab,
          { url: action.url, ownerThreadId: action.ownerThreadId, ownerAgentId: action.ownerAgentId, focus: false },
          serverId,
        );
        liveState.update("browserTabs", (current) => ({
          ...current,
          [serverId]: withBrowserTab(current[serverId], opened),
        }));
        readTabs();
        return opened;
      }
      if (action.type === "navigate") {
        const body = { tabId: action.tabId, direction: action.direction };
        await request("POST", TEAM_API_ROUTES.browser.navigate, ignoreResponse, body, serverId);
      } else if (action.type === "load") {
        const body = { tabId: action.tabId, url: action.url };
        await request("POST", TEAM_API_ROUTES.browser.load, ignoreResponse, body, serverId);
      } else if (action.type === "reload") {
        await request("POST", TEAM_API_ROUTES.browser.reload, ignoreResponse, { tabId: action.tabId }, serverId);
      } else if (action.type === "clear-site-data") {
        const body = { tabId: action.tabId, origin: action.origin };
        await request("POST", BROWSER_SITE_DATA_ROUTES.clear, ignoreResponse, body, serverId);
      } else {
        await request("POST", TEAM_API_ROUTES.browser.close, ignoreResponse, { tabId: action.tabId }, serverId);
        liveState.update("browserTabs", (current) => ({
          ...current,
          [serverId]: withoutBrowserTab(current[serverId], action.tabId),
        }));
        readTabs();
      }
      return null;
    },
  };
}
