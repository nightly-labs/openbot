import { isUpdateActivePhase } from "@openbot/contracts/ipc";
import { AGENT_TASKS_CAPABILITY } from "@openbot/contracts/team-protocol/agent-tasks-v1";
import { CRM_CAPABILITY } from "@openbot/contracts/team-protocol/crm-v1";
import { MACHINE_RESOURCES_CAPABILITY } from "@openbot/contracts/team-protocol/machine-resources-v1";
import { createRailCreditMove, creditsRailMenu, serverCreditPayment } from "@openbot/ui/features/credits/credits-store";
import { RailMoveCreditsDialog } from "@openbot/ui/features/credits/MoveCreditsDialog";
import { ServerMenu } from "@openbot/ui/features/servers/ServerMenu";
import { PageRail, type PageRailPage } from "@openbot/ui/features/window/PageRail";
import { useText } from "@openbot/ui/text";
import { createEffect, createMemo, Show } from "solid-js";
import { appPort } from "../../app-port";
import { useLayout } from "../../layout";
import { AgentUsagePanel, LibraryPanel, WorkflowsPage } from "../../lazy-views";
import { usePlatform } from "../../platform";
import { useAuth } from "../account/account-context";
import { useAgents } from "../agents/agents-context";
import { useCreditModels } from "../credits/credits-context";
import { useCustomAgents } from "../custom-agents/custom-agents-context";
import { serverHasDashboard } from "../dashboard/dashboard-access";
import { createDashboardCardCount } from "../dashboard/dashboard-card-count";
import { dashboardPort } from "../dashboard/dashboard-port";
import { serverHasEmail } from "../email/email-access";
import { LIBRARY_FILES_INPUT, prefetchStorageUsage, serverHasStorage } from "../files/storage-usage";
import { prefetchSchedule } from "../schedule/schedule-cache";
import { desktopScheduleSource } from "../schedule/schedule-port";
import { createCreditAgentsRail } from "../servers/credit-agents-rail";
import { openCreditPrices } from "../servers/credit-prices";
import { useServerActions } from "../servers/server-actions";
import {
  activeServerHasProviderSettings,
  serverCanAdminister,
  serverSupportsCapability,
} from "../servers/server-capabilities";
import { useServerSettings } from "../servers/server-settings";
import { useServers } from "../servers/servers-context";
import { useSettings } from "../settings/settings-context";
import { useUpdates } from "../updates/updates-context";
import { useWhatsNew } from "../updates/whats-new-context";
import { usePlanLimitRows } from "../usage/plan-limit-rows";
import { useUsage } from "../usage/usage-context";
import { usagePort } from "../usage/usage-port";
import { prefetchUsageReport, USAGE_WARM_UP_DELAY_MS } from "../usage/usage-report-cache";
import { createWorkflowMediaCredits } from "../workflows/workflow-media-credits";
import { desktopMediaCredits } from "../workflows/workflows-port";
import { useWrapped } from "../wrapped/wrapped-context";
import { RailHelpMenu } from "./RailHelpMenu";
import { createRailServerResources } from "./rail-server-resources";
import { useWindowPage } from "./window-page-context";

const SCHEDULE_PREFETCH_DELAY_MS = 3_000;

export function WorkspacePageRail(props: { hidden: boolean }) {
  const text = useText();
  const windowPage = useWindowPage();
  const wrapped = useWrapped();
  const { openAppSettings, setSkillsMarketplaceOpen, setPendingPluginSlug, setPendingPluginConnect } = useSettings();
  const usage = useUsage();
  const creditModels = useCreditModels();
  const updates = useUpdates();
  const layout = useLayout();
  const whatsNew = useWhatsNew();
  const { activeServer } = useServers();
  const platform = usePlatform();
  const serverActions = useServerActions();
  const { openServerSettings, serverSettingsTarget, serverSettingsShownSection } = useServerSettings();
  const logo = () => {
    const info = platform.appInfo();
    return info && info.platform !== "darwin" ? { variant: info.variant } : undefined;
  };
  const usageRows = usePlanLimitRows();
  function readyUsageServerId(): string | undefined {
    const server = activeServer();
    return server && (server.kind === "local" || server.state === "online") ? server.id : undefined;
  }
  function preloadUsage(serverId: string | undefined) {
    void AgentUsagePanel.preload();
    if (serverId) prefetchUsageReport(usagePort(), serverId);
  }
  createEffect(
    () => (props.hidden ? undefined : readyUsageServerId()),
    (serverId) => {
      if (!serverId) return;
      const timer = setTimeout(() => preloadUsage(serverId), USAGE_WARM_UP_DELAY_MS);
      return () => clearTimeout(timer);
    },
  );
  const auth = useAuth();
  const { refreshHostAccountUsage } = useAgents();
  async function refreshUsage() {
    const key = auth.accountUsageTargetKey();
    await Promise.all([refreshHostAccountUsage(), key && auth.refreshAccountUsage(key)]);
  }
  const mediaCredits = createWorkflowMediaCredits(
    () => (windowPage.page() === "workflows" ? usage.state.serverId : null),
    desktopMediaCredits,
  );
  const serverResources = createRailServerResources({
    target: () => {
      const server = activeServer();
      return serverCanAdminister(server, MACHINE_RESOURCES_CAPABILITY) &&
        (server.kind === "local" || server.state === "online")
        ? server.id
        : null;
    },
    title: () => activeServer()?.name ?? text.t("sidebar.topbar.localServer"),
    read: (serverId) => window.openbot.storage.getMachineMetrics(serverId),
  });
  const scheduleSource = desktopScheduleSource(() => true);
  createEffect(
    () => {
      const server = activeServer();
      if (platform.secondaryWindow || !server) return null;
      return server.kind === "local" || server.state === "online" ? server.id : null;
    },
    (serverId) => {
      if (!serverId) return;
      const timer = window.setTimeout(() => prefetchSchedule(scheduleSource, serverId), SCHEDULE_PREFETCH_DELAY_MS);
      return () => window.clearTimeout(timer);
    },
  );
  const { customAgentUsage } = useCustomAgents();
  const localAgentUsage = () => (activeServer()?.kind === "local" ? customAgentUsage() : []);
  const sidebarHidden = () =>
    layout.narrowWindow()
      ? windowPage.page() !== "agents" || layout.narrowPane() === "conversation"
      : layout.leftPanelCompact();
  const updateNotice = () => {
    const phase = updates.status().phase;
    if (!sidebarHidden() || !isUpdateActivePhase(phase)) return undefined;
    return text.t(phase === "ready" || phase === "installing" ? "account.update.ready" : "account.update.available");
  };
  const tasksAvailable = () => {
    const server = activeServer();
    return !server || server.kind === "local" || serverSupportsCapability(server, AGENT_TASKS_CAPABILITY);
  };
  const openProviders = () => {
    const server = activeServer();
    if (!server || !activeServerHasProviderSettings(server)) return undefined;
    return (button: HTMLElement) => openServerSettings(server.id, button, "providers");
  };
  const crmShown = () => serverCanAdminister(activeServer(), CRM_CAPABILITY) && usage.crmEnabled() === true;
  function crmRailAction(): ((button: HTMLElement) => void) | undefined {
    return crmShown() ? windowPage.openCrm : undefined;
  }
  function emailRailAction(): ((button: HTMLElement) => void) | undefined {
    return serverHasEmail(activeServer()) && usage.emailEnabled() === true ? windowPage.openEmail : undefined;
  }
  function emailWindowAction(): (() => void) | undefined {
    const server = activeServer();
    if (!server || !emailRailAction() || !platform.appInfo() || platform.secondaryWindow) return undefined;
    return () => void appPort().openEmailWindow({ serverId: server.id });
  }
  function dashboardRailAction(): ((button: HTMLElement) => void) | undefined {
    return serverHasDashboard(activeServer()) ? windowPage.openDashboard : undefined;
  }
  function dashboardWindowAction(): (() => void) | undefined {
    const server = activeServer();
    if (!server || !dashboardRailAction() || !platform.appInfo() || platform.secondaryWindow) return undefined;
    return () => void appPort().openDashboardWindow({ serverId: server.id });
  }
  const dashboardCards = createDashboardCardCount(() => {
    const server = activeServer();
    return serverHasDashboard(server) ? server.id : null;
  }, dashboardPort);
  const creditWallet = createMemo(() =>
    creditsRailMenu(
      windowPage.creditsMenu(),
      serverActions.orderedServers(),
      platform.secondaryWindow ? undefined : serverActions.select,
    ),
  );
  const creditMove = createRailCreditMove(creditWallet);
  function creditsRailAction(): (() => void) | undefined {
    if (!windowPage.creditsAvailable()) return undefined;
    return () => {
      const menu = windowPage.creditsMenu();
      const server = activeServer();
      const serverId = server?.kind === "remote" ? server.id : (menu.localServerId ?? null);
      windowPage.openCredits(serverCreditPayment(menu.state, serverId).serverId);
    };
  }
  const creditAgents = createCreditAgentsRail({
    server: activeServer,
    shown: () => windowPage.creditsAvailable(),
    calls: window.openbot.hostAdmin,
    asks: {
      readMuted: (serverId) => window.openbot.agent.readCreditsAskMuted(serverId),
      setMuted: (muted, serverId) => window.openbot.agent.setCreditsAskMuted({ muted }, serverId),
    },
  });
  function crmConnectorsAction(): ((button: HTMLElement) => void) | undefined {
    if (!crmShown()) return undefined;
    return (button) => windowPage.openCrm(button, true);
  }
  const current = (): PageRailPage | null => {
    const page = windowPage.page();
    if (page === "agents") return "agents";
    if (page === "server-settings") {
      const providers =
        serverSettingsShownSection() === "providers" && serverSettingsTarget()?.id === activeServer()?.id;
      return providers ? "providers" : null;
    }
    return page === "pricing" ? null : page;
  };
  const railPinned = createMemo(() =>
    layout.railPinnedWithContent(dashboardCards() > 0 || current() === "dashboard" ? ["dashboard"] : []),
  );
  return (
    <PageRail
      hidden={props.hidden}
      current={current()}
      pinned={railPinned()}
      onPinChange={layout.setRailPinned}
      usageRows={usageRows()}
      onRefreshUsage={refreshUsage}
      usagePace={{ shown: layout.usagePaceShown(), onChange: layout.setUsagePaceShown }}
      customAgentUsage={localAgentUsage()}
      serverResources={serverResources()}
      mediaCredits={mediaCredits()}
      creditModels={creditModels()}
      onMediaCredits={(provider) => {
        windowPage.leavePricing();
        setPendingPluginConnect(false);
        setPendingPluginSlug(provider);
        setSkillsMarketplaceOpen(true);
      }}
      onAgents={() => {
        if (layout.narrowWindow()) {
          windowPage.toggleAgentList();
          return;
        }
        windowPage.showAgents();
        if (layout.sidebarClosed()) layout.setSidebarClosed(false);
      }}
      onDashboard={dashboardRailAction()}
      onDashboardWindow={dashboardWindowAction()}
      onWorkflows={() => windowPage.openWorkflows(null)}
      onPreloadWorkflows={() => void WorkflowsPage.preload()}
      onSchedule={windowPage.openSchedule}
      onTasks={tasksAvailable() ? windowPage.openTasks : undefined}
      onUsage={windowPage.openUsage}
      onPreloadUsage={() => preloadUsage(readyUsageServerId())}
      onLibrary={serverHasStorage(activeServer()) ? windowPage.openLibrary : undefined}
      onPreloadLibrary={() => {
        const server = activeServer();
        if (!serverHasStorage(server)) return;
        void LibraryPanel.preload();
        prefetchStorageUsage({ serverId: server.id, input: LIBRARY_FILES_INPUT });
      }}
      onProviders={openProviders()}
      onCrm={crmRailAction()}
      onCrmConnectors={crmConnectorsAction()}
      onEmail={emailRailAction()}
      onEmailWindow={emailWindowAction()}
      onCredits={creditsRailAction()}
      creditWallet={creditWallet()}
      onCreditMove={creditMove.open}
      onCreditPrices={() => openCreditPrices(appPort().openUrl)}
      creditAgents={creditAgents.agents()}
      onCreditAgentsChange={creditAgents.change()}
      creditLimit={creditAgents.limit()}
      onCreditLimitChange={creditAgents.changeLimit()}
      creditAsk={creditAgents.ask()}
      onCreditAskChange={creditAgents.changeAsk()}
      hiddenItems={layout.railHidden()}
      onHiddenChange={layout.setRailHidden}
      onMarketplace={() => {
        windowPage.leavePricing();
        setSkillsMarketplaceOpen(true);
      }}
      onSettings={(button) => (updateNotice() ? openAppSettings(button, "updates") : windowPage.openSettings(button))}
      settingsNotice={updateNotice()}
      logo={logo()}
      server={
        <>
          <Show when={platform.appInfo()}>
            <ServerMenu
              rail
              serverName={activeServer()?.name ?? text.t("sidebar.topbar.localServer")}
              servers={serverActions.orderedServers()}
              view={layout.serverView()}
              onViewChange={layout.setServerView}
              onSelect={serverActions.select}
              onAdd={serverActions.add}
              onCreateLocal={serverActions.addMenuCreateLocal()}
              onInstallServer={serverActions.addMenuInstallServer()}
              addCreatesServer={serverActions.addCreatesServer()}
              hiddenServers={serverActions.hiddenServers()}
              credits={windowPage.creditsMenu()}
              wrapped={wrapped.entry()}
              {...serverActions.callbacks}
            />
          </Show>
          <Show when={creditMove.current()}>
            {(move) => (
              <RailMoveCreditsDialog
                calls={() => appPort().credits}
                credits={move().credits}
                server={move().server}
                direction={move().direction}
                onChange={windowPage.adoptCredits}
                onClose={creditMove.close}
              />
            )}
          </Show>
        </>
      }
      help={
        <RailHelpMenu
          version={whatsNew.state.version}
          onOpenWhatsNew={whatsNew.reopen}
          onOpenLink={(destination) => void appPort().openExternal(destination)}
          onOpenUrl={appPort().openUrl}
        />
      }
    />
  );
}
