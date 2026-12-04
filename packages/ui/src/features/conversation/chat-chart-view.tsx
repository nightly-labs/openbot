import { type ChatChartSpec, isChatChartLanguage } from "@openbot/contracts/chat-chart";
import { type ChatPreviewKind, chatPreviewKind } from "@openbot/contracts/chat-preview";
import type { JSX } from "@solidjs/web";
import { createContext, type ParentProps, useContext } from "solid-js";

export type ChatChartFit = Readonly<{ height: number; legend: boolean; narrow: boolean }>;

export type ChatChartViewProps = Readonly<{ spec: ChatChartSpec; title: string; fit?: ChatChartFit | undefined }>;

export type ChatChartView = (props: ChatChartViewProps) => JSX.Element;

export type CodePreviewKind = ChatPreviewKind | "chart";

const ChatChartContext = createContext<ChatChartView | null>(null, { name: "ChatChart" });

export function ChatChartViewProvider(props: ParentProps<{ view: ChatChartView }>): JSX.Element {
  return <ChatChartContext value={props.view}>{props.children}</ChatChartContext>;
}

export function useChatChartView(): ChatChartView | null {
  return useContext(ChatChartContext);
}

export function useCodePreviewKind(): (language: string | undefined) => CodePreviewKind | null {
  const chartView = useChatChartView();
  return (language) => (chartView && isChatChartLanguage(language) ? "chart" : chatPreviewKind(language));
}
