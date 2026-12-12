import type { WidgetPropsSet } from "./model/widget-props";

export const WIDGET_NAMES = {
  needsYou: "OpenBotNeedsYou",
  favoriteAgents: "OpenBotFavoriteAgents",
  recentChats: "OpenBotRecentChats",
  routines: "OpenBotRoutines",
  agentActions: "OpenBotAgentActions",
} as const;

export interface WidgetKitConfiguration {
  agents: { name: string; value: string }[];
}

export interface WidgetKit {
  dir: string;
  update(set: Partial<WidgetPropsSet>, now: number): void;
  configure(options: WidgetKitConfiguration): void;
}

export type WidgetKitLoader = () => WidgetKit | null;
