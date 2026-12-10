import { GOOGLE_APPS, GOOGLE_APPS_STOPS, type GoogleApp, type GoogleAppsStop } from "./google-apps-usage";
import type { ConversationMessage } from "./ipc-conversation-messages";
import { isOneOf } from "./runtime-values";

export const GOOGLE_APPS_STOP_ITEM_TYPE_PREFIX = "google-apps-stop:";

export interface GoogleAppsStopEvent {
  stop: GoogleAppsStop;
  app: GoogleApp;
}

export function googleAppsStopItemType(event: GoogleAppsStopEvent): string {
  return `${GOOGLE_APPS_STOP_ITEM_TYPE_PREFIX}${event.stop}:${event.app}`;
}

export function googleAppsStopEvent(message: ConversationMessage): GoogleAppsStopEvent | null {
  if (message.author !== "system" || message.source !== "system" || message.status !== "completed") return null;
  if (!message.itemType?.startsWith(GOOGLE_APPS_STOP_ITEM_TYPE_PREFIX)) return null;
  const [stop = "", app = ""] = message.itemType.slice(GOOGLE_APPS_STOP_ITEM_TYPE_PREFIX.length).split(":");
  return isOneOf(GOOGLE_APPS_STOPS, stop) && isOneOf(GOOGLE_APPS, app) ? { stop, app } : null;
}
