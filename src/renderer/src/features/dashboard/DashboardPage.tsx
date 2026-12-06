import type { DashboardCard } from "@openbot/contracts/ipc";
import { classifyFailure } from "@openbot/telemetry";
import { DashboardView } from "@openbot/ui/features/dashboard/DashboardView";
import { currentText } from "@openbot/ui/text";
import { Show } from "solid-js";
import { actionToast } from "../../action-toast";
import { appPort } from "../../app-port";
import { useNavigation } from "../../navigation";
import { usePlatform } from "../../platform";
import { useAgents } from "../agents/agents-context";
import { useConversationController } from "../conversation/conversation-controller-context";
import { useServers } from "../servers/servers-context";
import { serverHasDashboard } from "./dashboard-access";
import type { DashboardPort } from "./dashboard-port";
import { dashboardUpdatePrompt } from "./dashboard-prompt";
import { createDashboardStore } from "./dashboard-store";

export function DashboardScreen(props: {
  serverId: string;
  port?: (() => DashboardPort) | undefined;
  agentName: (agentId: string) => string | undefined;
  onAskUpdate: (card: DashboardCard) => void;
  onOpenLink: (url: string) => void;
  onOpenWindow?: (() => void) | undefined;
}) {
  const store = createDashboardStore(() => props.serverId, props.port);
  return (
    <div class="dashboard-window-page">
      <DashboardView
        cards={store.cards()}
        loaded={store.ready()}
        agentName={props.agentName}
        onMove={(cardId, beforeCardId) => store.change({ type: "move", cardId, beforeCardId })}
        onResize={(cardId, cols, rows) => store.change({ type: "resize", cardId, cols, rows })}
        onRemove={(cardId) => store.change({ type: "remove", cardId })}
        onAskUpdate={props.onAskUpdate}
        onOpenLink={props.onOpenLink}
        onOpenWindow={props.onOpenWindow}
      />
    </div>
  );
}

function DesktopDashboard(props: { serverId: string }) {
  const platform = usePlatform();
  const { agentList } = useAgents();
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
  return (
    <DashboardScreen
      serverId={props.serverId}
      agentName={agentName}
      onAskUpdate={askUpdate}
      onOpenLink={(url) => void appPort().openUrl(url)}
      onOpenWindow={openWindowAction()}
    />
  );
}

export function DashboardPage(props: { serverId: string }) {
  const { servers } = useServers();
  const shownServerId = () => {
    const server = servers().find((entry) => entry.id === props.serverId);
    return serverHasDashboard(server) ? server.id : null;
  };
  return (
    <Show when={shownServerId()} keyed>
      {(serverId) => <DesktopDashboard serverId={serverId} />}
    </Show>
  );
}
