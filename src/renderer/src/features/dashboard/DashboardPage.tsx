import { agentAccessRank, type DashboardCard, type ServerSummary } from "@openbot/contracts/ipc";
import { AGENT_ACCESS_CAPABILITY } from "@openbot/contracts/team-protocol/agent-access-v1";
import { classifyFailure } from "@openbot/telemetry";
import { type DashboardModelPicker, DashboardView } from "@openbot/ui/features/dashboard/DashboardView";
import { activeDashboardPageId, DASHBOARD_CARDS_VIEW } from "@openbot/ui/features/dashboard/dashboard-pages";
import { currentText } from "@openbot/ui/text";
import { createEffect, Show, untrack } from "solid-js";
import { actionToast } from "../../action-toast";
import { appPort } from "../../app-port";
import { useNavigation } from "../../navigation";
import { usePlatform } from "../../platform";
import { useAgents } from "../agents/agents-context";
import { useConversationController } from "../conversation/conversation-controller-context";
import { type AgentLevelsSource, createAgentLevels, desktopAgentLevels } from "../conversation/message-delete-access";
import { useRemoteChatContent } from "../servers/remote-chat-content";
import { serverRoleCanAdminister, serverSupportsCapability } from "../servers/server-capabilities";
import { useServers } from "../servers/servers-context";
import { serverHasDashboard, serverHasDashboardPages } from "./dashboard-access";
import { createDashboardHtmlPageSource } from "./dashboard-html-page";
import { dashboardModelPicker } from "./dashboard-model-picker";
import { createDashboardPagesStore } from "./dashboard-pages-store";
import { type DashboardPort, dashboardPort } from "./dashboard-port";
import { dashboardUpdatePrompt } from "./dashboard-prompt";
import { createDashboardSharedFile, DashboardSharedFileViewer } from "./dashboard-shared-file";
import { createDashboardStore } from "./dashboard-store";
import { createDashboardTabs } from "./dashboard-tabs-store";

export function DashboardScreen(props: {
  serverId: string;
  port?: (() => DashboardPort) | undefined;
  server: ServerSummary | undefined;
  levels: Pick<AgentLevelsSource, "readLevels" | "onLevelsChanged">;
  agentName: (agentId: string) => string | undefined;
  onAskUpdate: (card: DashboardCard) => void;
  onOpenLink: (url: string) => void;
  onOpenWindow?: (() => void) | undefined;
  pagesEnabled?: boolean | undefined;
  onOpenAgentChat?: ((agentId: string) => void) | undefined;
  modelPicker?: ((agentId: string) => DashboardModelPicker | undefined) | undefined;
}) {
  const levelsServerId = () => {
    const server = props.server;
    return server?.kind === "remote" &&
      !serverRoleCanAdminister(server) &&
      serverSupportsCapability(server, AGENT_ACCESS_CAPABILITY)
      ? server.id
      : null;
  };
  const level = createAgentLevels({ levelsServerId, ...props.levels });
  const access = (agentId: string) => (levelsServerId() === null ? "manage" : (level(agentId) ?? "none"));
  const store = createDashboardStore(() => props.serverId, props.port);
  const remoteChatContent = useRemoteChatContent();
  const pages = createDashboardPagesStore(
    () => props.serverId,
    () => props.pagesEnabled === true,
    props.port,
  );
  const pageSource = createDashboardHtmlPageSource(
    () => pages.page()?.html,
    untrack(() => (props.port ?? dashboardPort)().htmlPages),
  );
  const pagesLoaded = () => props.pagesEnabled !== true || pages.listed();
  const hasCards = () => !store.ready() || store.cards().length > 0;
  const activePage = () => activeDashboardPageId(pages.pages(), hasCards(), pages.selected(), pages.mainPageId());
  const tabs = createDashboardTabs({
    serverId: () => props.serverId,
    activeView: () => activePage() ?? DASHBOARD_CARDS_VIEW,
    knownViews: () => {
      if (!pages.listed() || !store.ready()) return [];
      const views = pages.pages().map((page) => page.id);
      return hasCards() || views.length === 0 ? [...views, DASHBOARD_CARDS_VIEW] : views;
    },
    select: pages.select,
  });
  createEffect(activePage, (pageId) => {
    pages.load(pageId);
  });
  const sharedFiles = untrack(() => (props.port ?? dashboardPort)().sharedFiles);
  const sharedFile = createDashboardSharedFile(
    () => props.serverId,
    () => sharedFiles,
  );
  createEffect(
    () => props.serverId,
    () => sharedFile.close(),
  );
  const viewedFile = () => {
    const file = sharedFile.shown();
    return sharedFiles && file ? { files: sharedFiles, file } : null;
  };
  return (
    <div class="dashboard-window-page">
      <div class="dashboard-window-content" inert={sharedFile.shown() !== null}>
        <DashboardView
          cards={store.cards()}
          loaded={store.ready()}
          pagesEnabled={props.pagesEnabled}
          canChange={(agentId) => agentAccessRank(access(agentId)) >= agentAccessRank("chat")}
          pagesLoaded={pagesLoaded()}
          onRetryPages={pages.failed() ? pages.retry : undefined}
          agentName={props.agentName}
          onMove={(cardId, beforeCardId) => store.change({ type: "move", cardId, beforeCardId })}
          onResize={(cardId, cols, rows) => store.change({ type: "resize", cardId, cols, rows })}
          onRemove={(cardId) => store.change({ type: "remove", cardId })}
          onAskUpdate={props.onAskUpdate}
          onOpenLink={props.onOpenLink}
          onOpenSharedFile={sharedFile.opener()}
          onOpenWindow={props.onOpenWindow}
          pages={pages.pages()}
          selectedPageId={pages.selected()}
          mainPageId={pages.mainPageId()}
          page={pages.page()}
          pageSource={pageSource()}
          onSelectPage={pages.select}
          onSendPageRequest={(page, text) => pages.send(page.agentId, text)}
          onRemovePage={pages.remove}
          onMakeMainPage={pages.setMain}
          onSetPageIcon={pages.setIcon}
          canPublishPages={pages.canPublish()}
          publishingPageId={pages.publishing()}
          onPublishPage={pages.publish}
          onUnpublishPage={pages.unpublish}
          onCopyPageLink={pages.copyLink}
          remoteContent={remoteChatContent.enabled(props.serverId)}
          onOpenAgentChat={props.onOpenAgentChat}
          modelPicker={(agentId) => (access(agentId) === "manage" ? props.modelPicker?.(agentId) : undefined)}
          tabs={tabs}
        />
      </div>
      <Show when={viewedFile()} keyed>
        {(viewed) => (
          <DashboardSharedFileViewer
            file={viewed.file}
            serverId={props.serverId}
            files={viewed.files}
            remoteContent={remoteChatContent.enabled(props.serverId)}
            onOpenLink={props.onOpenLink}
            onOpenSharedFile={sharedFile.open}
            onClose={sharedFile.close}
          />
        )}
      </Show>
    </div>
  );
}

function DesktopDashboard(props: { serverId: string; pagesEnabled: boolean }) {
  const platform = usePlatform();
  const { agentList, modelOptions, agentStatus, updateAgent } = useAgents();
  const { activeServerId, servers } = useServers();
  const { selectAgent } = useNavigation();
  const controller = useConversationController();
  const agentName = (agentId: string) => agentList().find((agent) => agent.id === agentId)?.name;
  const opensWindow = () => platform.appInfo() !== null && !platform.secondaryWindow;
  const openWindowAction = () => {
    if (!opensWindow()) return undefined;
    const serverId = props.serverId;
    return () => void appPort().openDashboardWindow({ serverId });
  };
  const sendUpdateRequest = async (card: DashboardCard) => {
    const serverId = props.serverId;
    try {
      await window.openbot.agent.sendMessage(
        { agentId: card.agentId, text: dashboardUpdatePrompt(card), clientMessageId: crypto.randomUUID() },
        serverId,
      );
    } catch (error) {
      const text = currentText();
      actionToast.error(text.t("dashboard.error.askUpdate"), {
        description: text.errorMessage(error, text.t("dashboard.error.tryAgain")),
        report: { operation: "other", source: "action", cause_code: classifyFailure(error) },
      });
      return;
    }
    void appPort().openChatWindow({ serverId, agentId: card.agentId });
  };
  const askUpdate = (card: DashboardCard) => {
    if (platform.dashboardWindow) {
      void sendUpdateRequest(card);
      return;
    }
    if (!selectAgent(card.agentId)) return;
    controller.appendPluginPrompt({ serverId: props.serverId, agentId: card.agentId }, dashboardUpdatePrompt(card));
  };
  const modelPicker = (agentId: string) =>
    activeServerId() === props.serverId
      ? dashboardModelPicker({
          agent: agentList().find((agent) => agent.id === agentId),
          modelOptions: modelOptions(),
          agentStatus: agentStatus(),
          save: updateAgent,
        })
      : undefined;
  const openAgentChat = (agentId: string) => {
    if (platform.dashboardWindow) {
      void appPort().openChatWindow({ serverId: props.serverId, agentId });
      return;
    }
    selectAgent(agentId);
  };
  return (
    <DashboardScreen
      serverId={props.serverId}
      server={servers().find((server) => server.id === props.serverId)}
      levels={desktopAgentLevels}
      agentName={agentName}
      onAskUpdate={askUpdate}
      onOpenLink={(url) => void appPort().openUrl(url)}
      onOpenWindow={openWindowAction()}
      pagesEnabled={props.pagesEnabled}
      onOpenAgentChat={openAgentChat}
      modelPicker={modelPicker}
    />
  );
}

export function DashboardPage(props: { serverId: string }) {
  const { servers } = useServers();
  const server = () => servers().find((entry) => entry.id === props.serverId);
  const shownServerId = () => {
    const shown = server();
    return serverHasDashboard(shown) ? shown.id : null;
  };
  const pagesEnabled = () => serverHasDashboardPages(server());
  return (
    <Show when={shownServerId()} keyed>
      {(serverId) => <DesktopDashboard serverId={serverId} pagesEnabled={pagesEnabled()} />}
    </Show>
  );
}
