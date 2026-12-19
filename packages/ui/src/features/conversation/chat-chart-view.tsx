import { type ChatChartSpec, isChatChartLanguage } from "@openbot/contracts/chat-chart";
import { type ChatPreviewKind, chatPreviewKind } from "@openbot/contracts/chat-preview";
import type { DashboardSparkline } from "@openbot/contracts/ipc";
import type { JSX } from "@solidjs/web";
import { createContext, type ParentProps, useContext } from "solid-js";

export type ChatChartFit = Readonly<{ height: number; legend: boolean; narrow: boolean; externalTable?: boolean }>;

export type ChatChartViewProps = Readonly<{ spec: ChatChartSpec; title: string; fit?: ChatChartFit | undefined }>;

export type ChatChartView = (props: ChatChartViewProps) => JSX.Element;

export type SparklineViewProps = Readonly<{
  data: readonly { label: string; value: number }[];
  title: string;
  variant: NonNullable<DashboardSparkline["variant"]>;
  color: string;
  formatValue: (value: number) => string;
  onHoverChange: (index: number | null) => void;
}>;

type ChartViews = { view: ChatChartView; sparkline: (props: SparklineViewProps) => JSX.Element };

export type CodePreviewKind = ChatPreviewKind | "chart";

const ChatChartContext = createContext<ChartViews | null>(null, { name: "ChatChart" });

export function ChatChartViewProvider(props: ParentProps<ChartViews>): JSX.Element {
  return <ChatChartContext value={{ view: props.view, sparkline: props.sparkline }}>{props.children}</ChatChartContext>;
}

export function useChatChartView(): ChatChartView | null {
  return useContext(ChatChartContext)?.view ?? null;
}

export function useSparklineView() {
  return useContext(ChatChartContext)?.sparkline;
}

export function useCodePreviewKind(): (language: string | undefined) => CodePreviewKind | null {
  const chartView = useChatChartView();
  return (language) => (chartView && isChatChartLanguage(language) ? "chart" : chatPreviewKind(language));
}
