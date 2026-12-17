import { type ChatWindowTarget, sidebarFolderAncestors, sidebarFolderParents } from "@openbot/contracts/ipc";
import { AGENT_NOTIFICATION_LEVELS_CAPABILITY } from "@openbot/contracts/team-protocol/agent-notification-levels-v1";
import { CONVERSATION_UNREAD_FROM_CAPABILITY } from "@openbot/contracts/team-protocol/conversation-unread-from-v1";
import { AGENT_HIDDEN_CAPABILITY } from "@openbot/contracts/team-protocol/current";
import { SIDEBAR_FOLDER_PINS_CAPABILITY } from "@openbot/contracts/team-protocol/sidebar-pins-v1";
import { MAIN_THREAD_ID } from "@openbot/ui/features/conversation/threads/thread-types";
import { numberedShortcutIndex } from "@openbot/ui/features/settings/keyboard-shortcuts";
import { Sidebar } from "@openbot/ui/features/sidebar/Sidebar";
import { SidebarChromeExtensionCard } from "@openbot/ui/features/sidebar/SidebarChromeExtensionCard";
import { SidebarCommunityCard } from "@openbot/ui/features/sidebar/SidebarCommunityCard";
import { SidebarMobileAppCard } from "@openbot/ui/features/sidebar/SidebarMobileAppCard";
import { type SidebarPromoCard, SidebarPromoDeck } from "@openbot/ui/features/sidebar/SidebarPromoDeck";
import { sidebarAgentOrder, sidebarSectionResolver } from "@openbot/ui/features/sidebar/sidebar-agent-order";
import { sidebarChannelWaits } from "@openbot/ui/features/sidebar/sidebar-agent-states";
import { teamMemberName } from "@openbot/ui/features/team/TeamPersonAvatar";
import { WrappedPromoCard } from "@openbot/ui/features/wrapped/WrappedEntry";
import { useText } from "@openbot/ui/text";
import { createMemo, createSignal, onSettled, Show } from "solid-js";
import { appPort } from "../../app-port";
import { type ChatHistoryEntry, chatHistoryKeys } from "../../chat-history";
import { shortcutEnvironment } from "../../keyboard-shortcut-preference";
import { useLayout } from "../../layout";
import { DirectConversation } from "../../lazy-views";
import { useNavigation } from "../../navigation";
import { usePlatform } from "../../platform";
import { useTurns } from "../../turns";
import { useAuth } from "../account/account-context";
import { useAgentTasks } from "../agent-tasks/agent-tasks-context";
import { serverAgentTemplatePublishCalls } from "../agent-templates/agent-templates-port";
import { createPublishAgent } from "../agent-templates/PublishAgent";
import { useAgentThreads } from "../agent-threads/agent-threads-context";
import { sidebarAgentThreads } from "../agent-threads/sidebar-agent-threads";
import { useAgentActions } from "../agents/agent-actions";
import { createAgentActivity } from "../agents/agent-activity";
import {
  createNewestThreadLoading,
  createSideThreadWaitLoading,
  sideThreadToOpen,
  threadWaitsOf,
} from "../agents/agent-thread-attention";
import { useAgents } from "../agents/agents-context";
import { useChannels } from "../channels/channels-context";
import { useConversation } from "../conversation/conversation-context";
import { useDirectMessages } from "../conversation/direct-messages-context";
import { useServerActions } from "../servers/server-actions";
import { serverCanAdminister, serverRoleCanAdminister } from "../servers/server-capabilities";
import { useServerScope } from "../servers/server-scope";
import { useServerSettings } from "../servers/server-settings";
import { serverUpdateBadge, showServerUpdate } from "../servers/server-update-flow";
import { useServers } from "../servers/servers-context";
import { useSettings } from "../settings/settings-context";
import { usePresence } from "../team/team-context";
import { SidebarUpdateIsland } from "../updates/SidebarUpdateIsland";
import { useWindowPage } from "../window/window-page-context";
import { insideOverlay } from "../window/workspace-shortcuts";
import { useWrapped } from "../wrapped/wrapped-context";
import { createCommunityCardVisibility } from "./community-card";
import { DevWorktreeLabel } from "./DevWorktreeLabel";
import { createSidebarAlertCards, SidebarAlertCards } from "./SidebarAlertCards";
import { ServerUpgradeOffer } from "./server-upgrade-offer";
import { useSidebar } from "./sidebar-context";

const MOBILE_APP_DISMISSED_STORAGE_KEY = "openbot:mobile-app-card-dismissed";
const CHROME_EXTENSION_DISMISSED_STORAGE_KEY = "openbot:chrome-extension-card-dismissed";

export function WorkspaceSidebar(props: { peopleEnabled: boolean }) {
  const { t } = useText();
  const layout = useLayout();
  const platform = usePlatform();
  const channels = useChannels();
  const windowPage = useWindowPage();
  const serverScope = useServerScope();
  const { activeServer, activeServerId, activeServerSupportsCapability } = useServers();
  const publishAgent = createPublishAgent(
    (url) => void appPort().openUrl(url),
    () => serverAgentTemplatePublishCalls(activeServer()),
  );
  const publishAllowed = () => !platform.landingPreview && serverCanAdminister(activeServer(), "agent-publish-v1");
  const publishAgentHandler = () => (publishAllowed() ? publishAgent.open : undefined);
  const [chatWindows, setChatWindows] = createSignal<ChatWindowTarget[]>([]);
  onSettled(() => {
    const unsubscribe = appPort().onChatWindows(setChatWindows);
    void appPort()
      .getChatWindows()
      .then(setChatWindows)
      .catch(() => undefined);
    return unsubscribe;
  });
  const windowAgentIds = createMemo(
    () => new Set(chatWindows().flatMap((target) => (target.serverId === activeServerId() ? [target.agentId] : []))),
  );
  const { openServerSettings, serverSettingsOpen } = useServerSettings();
  const serverActions = useServerActions();
  const { openMobileInstall, setSkillsMarketplaceOpen } = useSettings();
  const {
    agentList,
    agentListConnecting,
    agentListSettled,
    activeAgent,
    agentSetupDraft,
    duplicatingAgentIds,
    openAgentSetup,
    userHiddenAgents,
    userHiddenAgentIds,
    userPausedAgentIds,
    userHiddenAgentsWork,
    mutedAgentIds,
  } = useAgents();
  const {
    editAgent,
    duplicateAgent,
    duplicateSection,
    duplicatingSectionIds,
    deleteAgent,
    setAgentHiddenByUser,
    setAgentMuted,
  } = useAgentActions();
  const muteSupported = () => activeServerSupportsCapability(AGENT_NOTIFICATION_LEVELS_CAPABILITY);
  const hideAllowed = () =>
    activeServerSupportsCapability(AGENT_HIDDEN_CAPABILITY) && serverRoleCanAdminister(activeServer());
  const { pendingPrompts, approvals } = useTurns();
  const { agentUnreadReplies, markAgentChatRead, markAgentChatUnread, markAllAgentMessagesRead } = useConversation();
  const { directPeople, teamPresence } = usePresence();
  const { activeDirectMember, activeDirectMemberId, directThreads } = useDirectMessages();
  const { selectAgent, selectDirectMember, openSearchFromSidebar, chatHistory } = useNavigation();
  const agentTasks = useAgentTasks();
  const agentThreads = useAgentThreads();
  const unreadAgentIds = createMemo(
    () => new Set(agentList().flatMap((agent) => ((agentUnreadReplies()[agent.id] ?? 0) > 0 ? [agent.id] : []))),
  );
  const newAgentThread = () =>
    agentTasks.available() && !platform.secondaryWindow
      ? (agentId: string) => {
          if (selectAgent(agentId)) agentThreads.startNew(agentId);
        }
      : undefined;
  const backTarget = (): { name: string } | null => {
    const pageBack = chatHistory.pageBack();
    if (pageBack) return { name: pageBack.name };
    return chatName(chatHistory.chatUnderPage() ?? chatHistory.previous());
  };
  const chatName = (entry: ChatHistoryEntry | undefined): { name: string } | null => {
    if (!entry) return null;
    if (entry.kind === "agent") return { name: agentList().find((agent) => agent.id === entry.id)?.name ?? "" };
    if (entry.kind === "channel") {
      return { name: channels.state.channels.find((channel) => channel.id === entry.id)?.name ?? "" };
    }
    const member = directPeople().find((person) => person.id === entry.id);
    return { name: member ? teamMemberName(member) : "" };
  };
  const {
    sidebarLayout,
    collapsedSidebarSectionIds,
    mutateSidebarLayout,
    toggleSidebarSection,
    sidebarTabIds,
    setSidebarTabIds,
    pinnedSidebarItems,
    folderPinnedSidebarItems,
    sidebarPeopleOrder,
    pinSidebarItem,
    unpinSidebarItem,
    pinSidebarItemInFolder,
    unpinSidebarItemFromFolder,
    reorderPinnedSidebarItems,
    reorderSidebarPeople,
  } = useSidebar();
  const folderPinsSupported = () => activeServerSupportsCapability(SIDEBAR_FOLDER_PINS_CAPABILITY);
  const [mobileAppDismissed, setMobileAppDismissed] = createSignal(
    window.localStorage.getItem(MOBILE_APP_DISMISSED_STORAGE_KEY) === "true",
  );
  const orderedAgents = createMemo(() =>
    sidebarAgentOrder(agentList(), {
      layout: sidebarLayout(),
      pinnedItems: pinnedSidebarItems(),
      folderPinnedItems: folderPinnedSidebarItems(),
      hiddenAgentIds: userHiddenAgentIds(),
    }).filter((agent) => !userHiddenAgentIds().has(agent.id)),
  );
  const [chromeExtensionDismissed, setChromeExtensionDismissed] = createSignal(
    window.localStorage.getItem(CHROME_EXTENSION_DISMISSED_STORAGE_KEY) === "true",
  );
  const { centralAuth } = useAuth();
  const chromeExtensionCard: SidebarPromoCard = {
    id: "chrome-extension",
    get label() {
      return t("sidebar.chromeExtension.title");
    },
    content: () => (
      <SidebarChromeExtensionCard
        agents={orderedAgents()}
        onAdd={() => void appPort().openExternal("chrome-extension")}
        onDismiss={() => {
          window.localStorage.setItem(CHROME_EXTENSION_DISMISSED_STORAGE_KEY, "true");
          setChromeExtensionDismissed(true);
        }}
      />
    ),
  };
  const mobileAppPromoCard: SidebarPromoCard = {
    id: "mobile-app",
    get label() {
      return t("sidebar.mobileApp.pocketTitle");
    },
    content: () => (
      <SidebarMobileAppCard
        agents={orderedAgents()}
        onInstall={(phone) => openMobileInstall(phone)}
        onDismiss={() => {
          window.localStorage.setItem(MOBILE_APP_DISMISSED_STORAGE_KEY, "true");
          setMobileAppDismissed(true);
        }}
      />
    ),
  };
  const wrapped = useWrapped();
  const wrappedPromoCard: SidebarPromoCard = {
    id: "wrapped",
    get label() {
      return t("wrapped.title");
    },
    content: () => (
      <Show when={wrapped.entry()}>
        {(entry) => (
          <WrappedPromoCard
            year={entry().year}
            onOpen={() => entry().onOpen()}
            onDismiss={wrapped.dismissPromo}
            onSeen={wrapped.markPromoSeen}
          />
        )}
      </Show>
    ),
  };
  const chromeExtensionCardShown = createMemo(
    () => centralAuth().status === "signed_in" && !chromeExtensionDismissed(),
  );
  const promoCards = createMemo(() => [
    ...(wrapped.promoShown() ? [wrappedPromoCard] : []),
    ...(chromeExtensionCardShown() ? [chromeExtensionCard] : []),
    ...(!mobileAppDismissed() &&
    serverActions.allServers().some((server) => server.kind === "local" || server.mobileConnectAvailable)
      ? [mobileAppPromoCard]
      : []),
  ]);
  const communityCard = createCommunityCardVisibility();
  const alertCards = createSidebarAlertCards(activeServer, serverSettingsOpen);

  const channelsListed = () => channels.supported();
  const sidebarChannels = () =>
    !channels.state.listed && (!serverScope.loaded() || channels.supported()) && serverScope.frameChannels().length > 0
      ? serverScope.frameChannels()
      : channelsListed()
        ? channels.state.channels
        : [];
  const visibleChannels = createMemo(() => sidebarChannels().filter((channel) => !channel.archived));

  const { agentStates: sidebarAgentStates, agentMoods } = createAgentActivity();

  const waits = createMemo(() => threadWaitsOf(pendingPrompts(), approvals()));
  createSideThreadWaitLoading({ tasks: () => agentTasks, agents: agentList, waits });
  createNewestThreadLoading({ tasks: () => agentTasks, agents: agentList });
  const channelWaits = createMemo(() => sidebarChannelWaits({ channels: visibleChannels(), ...waits() }));
  const activeAgentId = () => (activeDirectMember() || channels.state.selectedId ? "" : (activeAgent()?.id ?? ""));
  const agentChatShown = (agentId: string) => agentId === activeAgentId() && !windowPage.conversationCovered();
  const openAgent = (agentId: string) =>
    selectAgent(
      agentId,
      agentChatShown(agentId)
        ? MAIN_THREAD_ID
        : sideThreadToOpen(
            agentTasks,
            agentList().find((agent) => agent.id === agentId),
            waits(),
            sidebarAgentStates()[agentId],
          )?.id,
    );
  const agentJumpOrder = () => {
    const layout = sidebarLayout();
    const collapsed = new Set(collapsedSidebarSectionIds());
    const parents = sidebarFolderParents(layout);
    const sectionOf = sidebarSectionResolver(layout);
    const pinned = new Set(pinnedSidebarItems().flatMap((item) => (item.kind === "agent" ? [item.id] : [])));
    const folderClosed = (sectionId: string) =>
      layout.sections.length > 0 &&
      [sectionId, ...sidebarFolderAncestors(parents, sectionId)].some((id) => collapsed.has(id));
    return orderedAgents().flatMap((agent) =>
      pinned.has(agent.id) || !folderClosed(sectionOf(agent.id)) ? [agent.id] : [],
    );
  };
  onSettled(() => {
    const jumpToAgent = (event: KeyboardEvent) => {
      if (
        platform.landingPreview ||
        !platform.appInfo() ||
        event.defaultPrevented ||
        event.isComposing ||
        event.repeat ||
        insideOverlay(event.target)
      ) {
        return;
      }
      const environment = shortcutEnvironment();
      if (environment.browser) return;
      const index = numberedShortcutIndex(event, "switchAgent", environment);
      const agentId = index === null ? undefined : agentJumpOrder()[index];
      if (!agentId) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      openAgent(agentId);
    };
    window.addEventListener("keydown", jumpToAgent);
    return () => window.removeEventListener("keydown", jumpToAgent);
  });
  const sideThreads = createMemo(() =>
    platform.secondaryWindow
      ? undefined
      : sidebarAgentThreads({
          tasks: agentTasks,
          tabs: agentThreads,
          activeAgentId,
          waits,
          openThread: (agentId, threadId) => void selectAgent(agentId, threadId),
          onNew: newAgentThread(),
        }),
  );

  return (
    <>
      <Sidebar
        channels={visibleChannels()}
        deletedChannels={sidebarChannels().filter((channel) => channel.archived)}
        activeChannelId={channels.state.selectedId}
        onSelectChannel={(id) => void channels.open(id)}
        onEditChannel={(id) => void channels.editChannel(id)}
        onDeleteChannel={channels.deletionSupported() ? channels.remove : undefined}
        onRestoreChannel={channels.deletionSupported() ? channels.restore : undefined}
        showingArchivedChannels={channelsListed() && channels.state.archived}
        onToggleArchivedChannels={channelsListed() ? channels.toggleArchived : undefined}
        onCreateChannel={channelsListed() ? channels.create : undefined}
        onMarkAllRead={() => {
          void markAllAgentMessagesRead();
          void channels.markAllRead();
        }}
        hasUnread={
          agentList().some(
            (agent) => !userPausedAgentIds().has(agent.id) && (agentUnreadReplies()[agent.id] ?? 0) > 0,
          ) || channels.hasUnread()
        }
        serverName={activeServer()?.name ?? t("sidebar.topbar.localServer")}
        onOpenServerSettings={(trigger) => {
          const server = activeServer();
          if (server) openServerSettings(server.id, trigger);
        }}
        chatHistory={{
          back: backTarget(),
          forward: chatName(chatHistory.next()),
          keys: chatHistoryKeys(t),
          onBack: chatHistory.goBack,
          onForward: chatHistory.goForward,
        }}
        serverUpdate={(() => {
          const server = activeServer();
          const badge = server ? serverUpdateBadge(server.id) : null;
          return server && badge ? { ...badge, onOpen: () => void showServerUpdate(server.id) } : undefined;
        })()}
        topbarDetail={<DevWorktreeLabel />}
        serverMenu={
          platform.appInfo()
            ? {
                servers: serverActions.orderedServers(),
                view: layout.serverView(),
                onViewChange: layout.setServerView,
                onSelect: serverActions.select,
                onAdd: serverActions.add,
                onCreateLocal: serverActions.addMenuCreateLocal(),
                onInstallServer: serverActions.addMenuInstallServer(),
                addCreatesServer: serverActions.addCreatesServer(),
                hiddenServers: serverActions.hiddenServers(),
                credits: windowPage.creditsMenu(),
                wrapped: wrapped.entry(),
                ...serverActions.callbacks,
              }
            : undefined
        }
        agents={agentList()}
        activeAgentId={activeAgentId()}
        showPeople={props.peopleEnabled}
        people={directPeople()}
        directThreads={directThreads()}
        activeDirectMemberId={activeDirectMemberId()}
        agentStates={sidebarAgentStates()}
        channelWaits={channelWaits()}
        channelPreviewsPending={!channels.state.listed}
        agentMoods={agentMoods()}
        layout={sidebarLayout()}
        layoutMutable={activeServerSupportsCapability("sidebar-layout")}
        chatOrder={layout.sidebarChatOrder()}
        onChatOrderChange={layout.setSidebarChatOrder}
        tabIds={sidebarTabIds()}
        onTabIdsChange={setSidebarTabIds}
        foldersSupported={activeServerSupportsCapability("sidebar-folders-v1")}
        collapsedSectionIds={collapsedSidebarSectionIds()}
        onMutateLayout={mutateSidebarLayout}
        sectionDuplicateSupported={
          activeServerSupportsCapability("agent-duplication") && activeServerSupportsCapability("sidebar-layout")
        }
        duplicatingSectionIds={duplicatingSectionIds()}
        onDuplicateSection={duplicateSection}
        onToggleSection={toggleSidebarSection}
        pinnedItems={pinnedSidebarItems()}
        peopleOrder={sidebarPeopleOrder()}
        onPin={pinSidebarItem}
        onUnpin={unpinSidebarItem}
        folderPinnedItems={folderPinnedSidebarItems()}
        onFolderPin={folderPinsSupported() ? pinSidebarItemInFolder : undefined}
        onFolderUnpin={folderPinsSupported() ? unpinSidebarItemFromFolder : undefined}
        onReorderPinned={reorderPinnedSidebarItems}
        onReorderPeople={reorderSidebarPeople}
        onSelectAgent={openAgent}
        onSelectPerson={(memberId) => void selectDirectMember(memberId)}
        onPreloadDirectConversation={props.peopleEnabled ? () => void DirectConversation.preload() : undefined}
        onCreateAgent={() => {
          channels.close();
          openAgentSetup();
        }}
        onEditAgent={editAgent}
        duplicateSupported={activeServerSupportsCapability("agent-duplication")}
        duplicatingAgentIds={duplicatingAgentIds()}
        onDuplicateAgent={duplicateAgent}
        onPublishAgent={publishAgentHandler()}
        onDeleteAgent={deleteAgent}
        userHiddenAgents={userHiddenAgents()}
        userHiddenAgentsWork={userHiddenAgentsWork()}
        unreadAgentIds={unreadAgentIds()}
        onMarkAgentRead={(agentId) => void markAgentChatRead(agentId)}
        onMarkAgentUnread={
          activeServerSupportsCapability(CONVERSATION_UNREAD_FROM_CAPABILITY)
            ? (agentId) => void markAgentChatUnread(agentId)
            : undefined
        }
        mutedAgentIds={muteSupported() ? mutedAgentIds() : undefined}
        onSetAgentMuted={muteSupported() ? (agentId, muted) => void setAgentMuted(agentId, muted) : undefined}
        onHideAgent={hideAllowed() ? (agentId) => void setAgentHiddenByUser(agentId, true) : undefined}
        onRestoreAgent={hideAllowed() ? (agentId) => void setAgentHiddenByUser(agentId, false) : undefined}
        onNewAgentThread={newAgentThread()}
        agentThreads={sideThreads()}
        onOpenAgentWindow={
          platform.landingPreview
            ? undefined
            : (agentId) => void appPort().openChatWindow({ serverId: activeServerId(), agentId })
        }
        windowAgentIds={windowAgentIds()}
        compact={layout.leftPanelCompact()}
        onExpand={layout.expandSidebar}
        onCollapse={() => layout.setSidebarClosed(true)}
        onOpenSearch={openSearchFromSidebar}
        footer={
          <>
            <SidebarAlertCards
              cards={alertCards}
              serverName={activeServer()?.name ?? ""}
              members={teamPresence().members}
              onOpenStorage={(serverId) => openServerSettings(serverId, null, "storage")}
            />
            <Show when={!platform.landingPreview && !alertCards.shown()}>
              <SidebarPromoDeck cards={promoCards()} />
            </Show>
            <Show
              when={
                !platform.landingPreview &&
                !alertCards.shown() &&
                promoCards().length === 0 &&
                !communityCard.dismissed()
              }
            >
              <SidebarCommunityCard
                onJoinDiscord={() => void appPort().openExternal("discord")}
                onFollowX={() => void appPort().openExternal("x")}
                onDismiss={communityCard.dismiss}
              />
            </Show>
            <SidebarUpdateIsland />
          </>
        }
        onOpenMarketplace={() => setSkillsMarketplaceOpen(true)}
        agentsConnecting={agentListConnecting()}
        emptyAction={
          agentList().length === 0 && agentListSettled()
            ? {
                label: t("sidebar.empty.firstAgent"),
                avatarSeed: agentSetupDraft().avatarSeed,
                avatarHue: agentSetupDraft().avatarHue,
                avatarColor: agentSetupDraft().avatarColor ?? null,
                onSelect: () => {
                  channels.close();
                  openAgentSetup();
                },
              }
            : undefined
        }
      />
      {publishAgent.dialog()}
      <ServerUpgradeOffer
        billing={appPort().billing}
        card={alertCards.storageCard.card()}
        server={activeServer()}
        blocked={serverSettingsOpen()}
        onFreeUpSpace={(serverId) => openServerSettings(serverId, null, "storage")}
      />
    </>
  );
}
