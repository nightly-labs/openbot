import { screenShortcut } from "../../global-shortcut-preference";
import { screenAskPort } from "./screen-ask-port";

export const screenAskAvailable = screenShortcut.available;

export function openScreenAsk(serverId: string, agentId: string): void {
  void screenAskPort()
    .screenAsk.open({ serverId, agentId })
    .catch(() => undefined);
}

export function screenAskForChat(serverId: string | undefined, agentId: string | undefined) {
  if (!serverId || !agentId || !screenShortcut.available()) return;
  return () => openScreenAsk(serverId, agentId);
}
