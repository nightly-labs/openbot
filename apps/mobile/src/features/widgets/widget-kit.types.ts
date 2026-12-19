import type { CustomWidgetProps } from "./model/custom-widget-props";
import type { WidgetPropsSet } from "./model/widget-props";

export const WIDGET_NAMES = {
  needsYou: "OpenBotNeedsYou",
  favoriteAgents: "OpenBotFavoriteAgents",
  recentChats: "OpenBotRecentChats",
  routines: "OpenBotRoutines",
  agentActions: "OpenBotAgentActions",
  customWidget: "OpenBotCustomWidget",
} as const;

export interface WidgetKitConfiguration {
  agents: { name: string; value: string }[];
}

export interface WidgetKit {
  dir: string;
  update(set: Partial<WidgetPropsSet>, now: number): void;
  configure(options: WidgetKitConfiguration): void;
  updateCustom(props: CustomWidgetProps): void;
  configureCustom(options: { name: string; value: string }[]): void;
}

export type WidgetKitLoader = () => WidgetKit | null;
