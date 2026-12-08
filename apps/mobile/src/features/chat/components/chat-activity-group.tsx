import CircleX from "lucide-react-native/icons/circle-x";
import Layers from "lucide-react-native/icons/layers";
import { useContext } from "react";
import { View } from "react-native";
import {
  type ActivityGroup,
  type ActivityItem,
  activityExchanges,
  activityRuns,
} from "@/features/chat/model/chat-messages";
import { useText } from "@/shared/lib/text";
import { ACTIVITY_ICON_SIZE, ChatActivityLine, ExpandChevron, useActivityColors } from "./chat-activity-line";
import {
  AgentStack,
  ChatExchangeGroup,
  ChatExchangeMarker,
  exchangeParticipants,
  type MarkerContext,
} from "./chat-exchange-marker";
import { RoutineGroupsContext, RoutineMarkerRow, RoutineRunGroupRow } from "./chat-routine-marker";
import { useKeptOpen } from "./use-kept-open";

export function ChatActivityGroup({ group, agents, agentsById }: MarkerContext & { group: ActivityGroup }) {
  const { t, format } = useText();
  const colors = useActivityColors();
  const { collapse } = useContext(RoutineGroupsContext);
  const [open, setOpen] = useKeptOpen(`activity:${group.id}`, !collapse);
  const runs = activityRuns(group);
  const exchanges = activityExchanges(group);
  const {
    count: agentCount,
    agents: participants,
    label: agentsLabel,
  } = exchangeParticipants(exchanges, agentsById, t);
  const items = format.list(
    [
      runs.length > 0 ? t("mobile.chat.activityGroup.runs", { count: runs.length }) : null,
      exchanges.length > 0 ? t("mobile.chat.activityGroup.messages", { count: exchanges.length }) : null,
    ].filter((part) => part !== null),
  );
  const failedRun = runs.find((run) => run.event === "failed");
  return (
    <View>
      <ChatActivityLine
        icon={
          failedRun ? (
            <CircleX size={ACTIVITY_ICON_SIZE} color={colors.danger} />
          ) : (
            <Layers size={ACTIVITY_ICON_SIZE} color={colors.muted} />
          )
        }
        label={agentCount > 0 ? t("mobile.chat.activityGroup.group", { items }) : items}
        name={agentCount > 0 ? agentsLabel : undefined}
        nameIcon={<AgentStack agents={participants} />}
        accessibilityLabel={[
          t(open ? "mobile.chat.activityGroup.hide" : "mobile.chat.activityGroup.show", {
            items,
            agents: agentsLabel,
          }),
          failedRun ? t(failedRun.label) : null,
        ]
          .filter(Boolean)
          .join(", ")}
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen((value) => !value)}
        trailing={<ExpandChevron open={open} />}
      />
      {open ? (
        <View className="ps-5">
          {group.items.map((item) => (
            <ActivityItemRow key={item.id} item={item} agents={agents} agentsById={agentsById} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

function ActivityItemRow({ item, agents, agentsById }: MarkerContext & { item: ActivityItem }) {
  if (item.kind === "routine") return <RoutineMarkerRow message={item} />;
  if (item.kind === "routine-run-group") return <RoutineRunGroupRow group={item} />;
  if (item.kind === "exchange-group") return <ChatExchangeGroup group={item} agents={agents} agentsById={agentsById} />;
  return <ChatExchangeMarker message={item} agents={agents} agentsById={agentsById} />;
}
