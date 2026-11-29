import { isAccountBookmark } from "./account-bookmark";
import { isDynamicRecord, isNumber, isOneOf, isString } from "./runtime-values";

export const ACCOUNT_LIVE_PATH = "/v1/live";
export const ACCOUNT_LIVE_BROWSER_PATH = "/api/browser/live";
export const ACCOUNT_LIVE_PING = "ping";
export const ACCOUNT_LIVE_PONG = "pong";
export const ACCOUNT_LIVE_SOCKETS_PER_USER = 32;
export const ACCOUNT_LIVE_REPLACED_CLOSE_CODE = 4000;
export const ACCOUNT_LIVE_SESSION_ENDED_CLOSE_CODE = 4001;

export const ACCOUNT_LIVE_TOPICS = ["servers", "profile", "credits"] as const;

export type AccountLiveTopic = (typeof ACCOUNT_LIVE_TOPICS)[number];

export interface AccountLiveState {
  readonly type: "state";
  readonly version: number;
}

export interface AccountLiveChanged {
  readonly type: "changed";
  readonly version: number;
  readonly topics: readonly AccountLiveTopic[];
  readonly bookmark: string | null;
}

export type AccountLiveMessage = AccountLiveState | AccountLiveChanged;

function isVersion(value: unknown): value is number {
  return isNumber(value) && Number.isSafeInteger(value) && value >= 0;
}

export function accountLiveTopics(value: unknown): AccountLiveTopic[] {
  if (!Array.isArray(value)) return [];
  const topics = new Set<AccountLiveTopic>();
  for (const topic of value) if (isOneOf(ACCOUNT_LIVE_TOPICS, topic)) topics.add(topic);
  return [...topics];
}

export function decodeAccountLiveMessage(text: unknown): AccountLiveMessage | null {
  if (!isString(text) || text === ACCOUNT_LIVE_PONG) return null;
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return null;
  }
  if (!isDynamicRecord(value) || !isVersion(value.version)) return null;
  if (value.type === "state") return { type: "state", version: value.version };
  if (value.type !== "changed") return null;
  const topics = accountLiveTopics(value.topics);
  if (topics.length === 0) return null;
  return {
    type: "changed",
    version: value.version,
    topics,
    bookmark: isString(value.bookmark) && isAccountBookmark(value.bookmark) ? value.bookmark : null,
  };
}

export function encodeAccountLiveMessage(message: AccountLiveMessage): string {
  return JSON.stringify(message);
}
