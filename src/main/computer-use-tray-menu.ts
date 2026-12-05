import type { AppTranslate } from "@openbot/i18n";

export const COMPUTER_USE_TRAY_LIMIT = 10;

export interface ComputerUseTraySession {
  agentId: string;
  name: string;
}

export interface ComputerUseTrayItem {
  type?: "separator";
  label?: string;
  enabled?: boolean;
  agentId?: string;
  click?: () => void;
  submenu?: ComputerUseTrayItem[];
}

export interface ComputerUseTrayLabels {
  heading: string;
  more: string;
  stopAll: string;
  stop: (name: string) => string;
}

export function computerUseTrayLabels(translate: AppTranslate): ComputerUseTrayLabels {
  return {
    heading: translate("menu.trayComputerUse"),
    more: translate("menu.trayMoreComputerUse"),
    stopAll: translate("menu.trayStopAllComputerUse"),
    stop: (name) => translate("menu.trayStopComputerUse", { name }),
  };
}

export function computerUseTrayItems(
  sessions: readonly ComputerUseTraySession[],
  labels: ComputerUseTrayLabels,
  stop: (agentId: string) => void,
): ComputerUseTrayItem[] {
  if (sessions.length === 0) return [];
  const stopItem = ({ agentId, name }: ComputerUseTraySession): ComputerUseTrayItem => ({
    label: labels.stop(name),
    agentId,
    click: () => stop(agentId),
  });
  const shown = sessions.slice(0, COMPUTER_USE_TRAY_LIMIT).map(stopItem);
  const more = sessions.slice(COMPUTER_USE_TRAY_LIMIT).map(stopItem);
  const stopAll = () => {
    for (const session of sessions) stop(session.agentId);
  };
  return [
    { label: labels.heading, enabled: false },
    ...shown,
    ...(more.length > 0 ? [{ label: labels.more, submenu: more }] : []),
    ...(sessions.length > 1 ? [{ label: labels.stopAll, click: stopAll }] : []),
    { type: "separator" },
  ];
}
