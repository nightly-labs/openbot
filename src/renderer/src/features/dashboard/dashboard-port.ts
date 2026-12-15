import type { OpenBotDesktopApi } from "@openbot/contracts/ipc";

export interface DashboardPort {
  storage: Pick<
    OpenBotDesktopApi["storage"],
    "getDashboard" | "changeDashboard" | "listDashboardPages" | "getDashboardPage" | "changeDashboardPages"
  >;
  onDashboardChanged: (serverId: string, listener: (cards: number | null) => void) => () => void;
  onDashboardPagesChanged: (serverId: string, listener: () => void) => () => void;
  sendMessage: (serverId: string, agentId: string, text: string) => Promise<void>;
  htmlPages?: DashboardHtmlPages | undefined;
  sharedFiles?: DashboardSharedFiles | undefined;
}

export interface DashboardSharedFiles {
  calls: Pick<OpenBotDesktopApi["agent"], "previewSharedFile" | "openSharedFile">;
  opensFiles: boolean;
}

export interface DashboardHtmlPages {
  add: (html: string) => Promise<string | null>;
  release: (url: string) => void;
}

export function dashboardPort(): DashboardPort {
  const api = window.openbot;
  return {
    storage: api.storage,
    onDashboardChanged: (serverId, listener) =>
      api.agent.onScopedEvent((scoped) => {
        if (scoped.serverId !== serverId) return;
        if (scoped.event.type === "dashboard-changed") listener(scoped.event.cards);
        if (scoped.event.type === "agent-access-changed") listener(null);
      }),
    onDashboardPagesChanged(serverId, listener) {
      const stop = api.agent.onScopedEvent(({ serverId: source, event }) => {
        if (
          source === serverId &&
          (event.type === "dashboard-pages-changed" ||
            event.type === "routines-changed" ||
            event.type === "agent-access-changed")
        )
          listener();
      });
      let online = true;
      const stopServers = api.servers.onEvent((servers) => {
        const next = servers.some((server) => server.id === serverId && server.state === "online");
        if (next && !online) listener();
        online = next;
      });
      return () => {
        stop();
        stopServers();
      };
    },
    sendMessage: async (serverId, agentId, text) => {
      await api.agent.sendMessage({ agentId, text, clientMessageId: crypto.randomUUID() }, serverId);
    },
    htmlPages: {
      add: (html) => api.agent.addPreviewPage(html),
      release: (url) => void api.agent.releaseFilePreview(url).catch(() => undefined),
    },
    sharedFiles: { calls: api.agent, opensFiles: true },
  };
}
