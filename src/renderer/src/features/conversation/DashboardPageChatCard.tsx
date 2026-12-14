import type { AgentMessage, ChatActionMarkerModel } from "@openbot/ui/data";
import { DashboardPageChatCard } from "@openbot/ui/features/dashboard/DashboardPageChatCard";
import { useConversationViewScope } from "./conversation-scope";
import type { ConversationProps } from "./conversation-types";

type DashboardPageMarker = Extract<ChatActionMarkerModel, { kind: "dashboard-page" }>;

export function dashboardPageMarker(marker: ChatActionMarkerModel): DashboardPageMarker | undefined {
  return marker.kind === "dashboard-page" ? marker : undefined;
}

export function ConversationDashboardPageCard(props: {
  marker: DashboardPageMarker;
  onOpenDashboardPage: ConversationProps["onOpenDashboardPage"];
}) {
  const open = () => {
    const opener = props.onOpenDashboardPage;
    const pageId = props.marker.pageId;
    return opener ? (trigger: HTMLElement) => opener(pageId, trigger) : undefined;
  };
  return <DashboardPageChatCard title={props.marker.title} action={props.marker.action} onOpen={open()} />;
}

export function useThreadDashboardPageCard() {
  const { props } = useConversationViewScope();
  return (message: AgentMessage) => {
    const marker = message.actionMarker && dashboardPageMarker(message.actionMarker);
    if (!marker) return undefined;
    return <ConversationDashboardPageCard marker={marker} onOpenDashboardPage={props.onOpenDashboardPage} />;
  };
}
