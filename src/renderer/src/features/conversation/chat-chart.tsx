import { type ChatChartViewProps, ChatChartViewProvider } from "@openbot/ui/features/conversation/chat-chart-view";
import type { JSX } from "@solidjs/web";
import { Loading, lazy, type ParentProps } from "solid-js";

const ChatChart = lazy(() => import("@openbot/charts/chat-chart").then((module) => ({ default: module.ChatChart })));

function LazyChatChart(props: ChatChartViewProps): JSX.Element {
  return (
    <Loading>
      <ChatChart spec={props.spec} title={props.title} fit={props.fit} />
    </Loading>
  );
}

export function ChatChartProvider(props: ParentProps): JSX.Element {
  return <ChatChartViewProvider view={LazyChatChart}>{props.children}</ChatChartViewProvider>;
}
