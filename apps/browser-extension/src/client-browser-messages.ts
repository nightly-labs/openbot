import { isDynamicRecord, isNumber, isOneOf, isString } from "@openbot/contracts/runtime-values";
import {
  CLIENT_BROWSER_LIMITS,
  type ClientBrowserCommand,
  type ClientBrowserCommandEvent,
  clientBrowserCommandEvent,
} from "@openbot/contracts/team-protocol/client-browser-v1";

export const BROWSER_RUN_MESSAGE = "openbot-browser-run";
export const BROWSER_PRESENCE_MESSAGE = "openbot-browser-presence";
export const BROWSER_CHANGED_MESSAGE = "openbot-browser-changed";
export const BROWSER_ANSWER_MESSAGE = "openbot-browser-answer";
export const BROWSER_HOLD_MESSAGE = "openbot-browser-hold";

export const SHARING_KEY = "openbot.client-browser.sharing.v1";
export const SHARING_ENABLED_KEY = "openbot.client-browser.sharing-enabled.v1";
export const SITES_KEY = "openbot.client-browser.sites.v1";
export const ASKS_KEY = "openbot.client-browser.asks.v1";
export const PRESENCE_KEY = "openbot.client-browser.presence.v1";

export const OPENBOT_GROUP_TITLE = "OpenBot";

export const ASK_KINDS = ["site", "password", "payment", "download", "sign-in"] as const;
export type AskKind = (typeof ASK_KINDS)[number];
export const ASK_CHOICES = ["once", "always", "deny"] as const;
export type AskChoice = (typeof ASK_CHOICES)[number];
const ACTIONS = [
  "open",
  "navigate",
  "snapshot",
  "screenshot",
  "click",
  "type",
  "press",
  "scroll",
  "wait_for",
  "close_tab",
] as const satisfies readonly ClientBrowserCommand["kind"][];

export interface BrowserAsk {
  id: string;
  agentName: string;
  site: string;
  kind: AskKind;
  action: ClientBrowserCommand["kind"];
  detail: string;
}

export interface OverlayLabels {
  working: string;
  takeOver: string;
  userControl: string;
  done: string;
}

export interface AskLabels extends OverlayLabels {
  title: string;
  body: string;
}

export interface RunRequest {
  event: ClientBrowserCommandEvent;
  labels: AskLabels;
}

export function decodeRunRequest(value: unknown): RunRequest | null {
  if (!isDynamicRecord(value) || value.kind !== BROWSER_RUN_MESSAGE || !isDynamicRecord(value.labels)) return null;
  const { title, body, working, takeOver, userControl, done } = value.labels;
  if (!isString(title) || !isString(body) || !isString(working)) return null;
  if (!isString(takeOver) || !isString(userControl) || !isString(done)) return null;
  const short = (label: string) => label.slice(0, 200);
  try {
    const event = clientBrowserCommandEvent(value.event);
    const labels = {
      title: short(title),
      body: body.slice(0, 300),
      working: short(working),
      takeOver: short(takeOver),
      userControl: short(userControl),
      done: short(done),
    };
    return event ? { event, labels } : null;
  } catch {
    return null;
  }
}

export function decodeAsks(value: unknown): BrowserAsk[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry): BrowserAsk[] => {
    if (!isDynamicRecord(entry)) return [];
    const { id, agentName, site, kind, action, detail } = entry;
    if (!isString(id) || !isString(agentName) || !isString(site) || !isString(detail)) return [];
    if (!isOneOf(ASK_KINDS, kind) || !isOneOf(ACTIONS, action)) return [];
    return [{ id, agentName, site, kind, action, detail }];
  });
}

export function decodeSites(value: unknown): string[] {
  if (!isDynamicRecord(value)) return [];
  return Object.entries(value).flatMap(([origin, grant]) => (grant === "always" ? [origin] : []));
}

export function decodeAnswer(value: unknown): { id: string; choice: AskChoice } | null {
  if (!isDynamicRecord(value) || value.kind !== BROWSER_ANSWER_MESSAGE || !isString(value.id)) return null;
  return isOneOf(ASK_CHOICES, value.choice) ? { id: value.id, choice: value.choice } : null;
}

export interface PresenceAck {
  sharing: boolean;
  tabs: number;
  at: number;
}

export function decodeSharingEnabled(value: unknown): boolean {
  return value !== false;
}

export function decodeSharingGroupId(value: unknown): number | null {
  return isDynamicRecord(value) && isNumber(value.groupId) ? value.groupId : null;
}

export function sanitizePresenceUrl(url: string): string {
  if (!url || !URL.canParse(url)) return "";
  const parsed = new URL(url);
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return "";
  parsed.search = "";
  parsed.hash = "";
  parsed.username = "";
  parsed.password = "";
  return parsed.toString().slice(0, CLIENT_BROWSER_LIMITS.url);
}

export const OFFSCREEN_TARGET_RETRY_MS = 30_000;
export const OFFSCREEN_TARGET_RETRY_MAX_MS = 5 * 60_000;
const OFFSCREEN_HOLD_MS = 30_000;

export function nextOffscreenRetryDelayMs(previousBaseMs: number | null): { baseDelayMs: number; delayMs: number } {
  const baseDelayMs =
    previousBaseMs !== null ? Math.min(previousBaseMs * 2, OFFSCREEN_TARGET_RETRY_MAX_MS) : OFFSCREEN_TARGET_RETRY_MS;
  return { baseDelayMs, delayMs: Math.round(baseDelayMs * (0.5 + Math.random() * 0.5)) };
}

export function nextOffscreenHoldDelayMs(): number {
  return Math.round(OFFSCREEN_HOLD_MS * (0.7 + Math.random() * 0.6));
}
