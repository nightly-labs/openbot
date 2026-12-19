import {
  type ChatChartViewProps,
  ChatChartViewProvider,
  type SparklineViewProps,
} from "@openbot/ui/features/conversation/chat-chart-view";
import type { JSX } from "@solidjs/web";
import { Loading, lazy, type ParentProps } from "solid-js";

const ChatChart = lazy(() => import("@openbot/charts/chat-chart").then((module) => ({ default: module.ChatChart })));
const Sparkline = lazy(() => import("@openbot/charts/sparkline").then((module) => ({ default: module.Sparkline })));

function LazySparkline(props: SparklineViewProps): JSX.Element {
  return (
    <Loading>
      <Sparkline
        {...props}
        x="label"
        value="value"
        formatX={String}
        animate={false}
        dot={props.variant !== "bar"}
        crosshair={props.variant === "bar" ? "none" : "dashed"}
      />
    </Loading>
  );
}

function LazyChatChart(props: ChatChartViewProps): JSX.Element {
  return (
    <Loading>
      <ChatChart spec={props.spec} title={props.title} fit={props.fit} />
    </Loading>
  );
}

export function ChatChartProvider(props: ParentProps): JSX.Element {
  return (
    <ChatChartViewProvider view={LazyChatChart} sparkline={LazySparkline}>
      {props.children}
    </ChatChartViewProvider>
  );
}
