import { isAccountBookmark } from "./account-bookmark";
import { parseJsonValue } from "./json-value";
import type { LiveActivityRelayPush } from "./live-activity-relay";
import { type DynamicRecord, isBoolean, isDynamicRecord, isNumber, isOneOf, isString } from "./runtime-values";

export const ACCOUNT_LIVE_PATH = "/v1/live";
export const ACCOUNT_LIVE_BROWSER_PATH = "/api/browser/live";
export const ACCOUNT_LIVE_PING = "ping";
export const ACCOUNT_LIVE_PONG = "pong";
export const ACCOUNT_LIVE_SOCKETS_PER_USER = 32;
export const ACCOUNT_LIVE_REPLACED_CLOSE_CODE = 4000;
export const ACCOUNT_LIVE_SESSION_ENDED_CLOSE_CODE = 4001;
export const ACCOUNT_LIVE_CAPS_PARAM = "caps";
export const ACCOUNT_LIVE_PRESENCE_CAP = "presence";
export const HOST_LIVE_CREDENTIAL_CLOSE_CODE = 4003;

const HOST_LIVE_PATH_PREFIX = "/v2/remote/hosts/";
const HOST_LIVE_PATH_SUFFIX = "/live";
const HOST_ID_MAX_LENGTH = 200;

const ACCOUNT_LIVE_TICKET_ID_MAX_LENGTH = 64;
const ACCOUNT_LIVE_TICKET_FIELD_MAX_LENGTH = 8_192;

export const ACCOUNT_LIVE_TOPICS = ["servers", "profile", "credits"] as const;
const ACCOUNT_LIVE_FEATURES = ["tickets", "hosts", "sign-in-requests"] as const;
export const ACCOUNT_LIVE_HOSTS_MAX_BYTES = 1_000_000;

export type AccountLiveTopic = (typeof ACCOUNT_LIVE_TOPICS)[number];
export type AccountLiveFeature = (typeof ACCOUNT_LIVE_FEATURES)[number];

const HOST_LIVE_FEATURES = ["live-activity"] as const;
const HOST_LIVE_REQUEST_ID_MAX_LENGTH = 64;
const HOST_LIVE_CODE_MAX_LENGTH = 64;

export type HostLiveFeature = (typeof HOST_LIVE_FEATURES)[number];

export interface HostLiveState {
  readonly type: "state";
  readonly features: readonly HostLiveFeature[];
}

export interface HostLiveActivityRequest {
  readonly id: string;
  readonly push: DynamicRecord;
}

export interface HostLiveActivityResult {
  readonly type: "live-activity-result";
  readonly id: string;
  readonly status: number;
  readonly code: string | null;
}

export interface AccountLiveState {
  readonly type: "state";
  readonly version: number;
  readonly features?: readonly AccountLiveFeature[];
}

export interface AccountLiveChanged {
  readonly type: "changed";
  readonly version: number;
  readonly topics: readonly AccountLiveTopic[];
  readonly bookmark: string | null;
}

export type AccountLiveMessage = AccountLiveState | AccountLiveChanged;

export interface AccountLiveTicketRequest {
  readonly type: "ticket-request";
  readonly id: string;
  readonly sessionId: string;
  readonly clientPublicKey: string;
}

export interface AccountLiveTicket {
  readonly type: "ticket";
  readonly id: string;
  readonly ticket: string;
  readonly expiresAt: number;
  readonly signalUrl: string;
}

export interface AccountLiveTicketError {
  readonly type: "ticket-error";
  readonly id: string;
  readonly status: number;
  readonly code: string;
}

export type AccountLiveTicketReply = AccountLiveTicket | AccountLiveTicketError;

export interface AccountLiveHostsRequest {
  readonly type: "hosts-request";
  readonly id: string;
  readonly bookmark: string | null;
}

export interface AccountLiveHosts {
  readonly type: "hosts";
  readonly id: string;
  readonly body: DynamicRecord;
  readonly bookmark: string | null;
}

export interface AccountLiveHostsError {
  readonly type: "hosts-error";
  readonly id: string;
  readonly status: number;
  readonly code: string;
}

export type AccountLiveHostsReply = AccountLiveHosts | AccountLiveHostsError;

export interface AccountLivePresence {
  readonly type: "presence";
  readonly host: string;
  readonly online: boolean;
  readonly at: number;
}

function isHostId(value: unknown): value is string {
  return isString(value) && value.length > 0 && value.length <= HOST_ID_MAX_LENGTH && !value.includes("/");
}

export function hostLivePath(hostId: string): string {
  return `${HOST_LIVE_PATH_PREFIX}${encodeURIComponent(hostId)}${HOST_LIVE_PATH_SUFFIX}`;
}

export function hostLiveHostId(pathname: string): string | null {
  if (!pathname.startsWith(HOST_LIVE_PATH_PREFIX) || !pathname.endsWith(HOST_LIVE_PATH_SUFFIX)) return null;
  const segment = pathname.slice(HOST_LIVE_PATH_PREFIX.length, -HOST_LIVE_PATH_SUFFIX.length);
  if (segment.includes("/")) return null;
  try {
    const hostId = decodeURIComponent(segment);
    return isHostId(hostId) ? hostId : null;
  } catch {
    return null;
  }
}

export function accountLiveCaps(value: string | null): ReadonlySet<string> {
  return new Set((value ?? "").split(",").map((cap) => cap.trim()));
}

function isVersion(value: unknown): value is number {
  return isNumber(value) && Number.isSafeInteger(value) && value >= 0;
}

export function accountLiveTopics(value: unknown): AccountLiveTopic[] {
  if (!Array.isArray(value)) return [];
  const topics = new Set<AccountLiveTopic>();
  for (const topic of value) if (isOneOf(ACCOUNT_LIVE_TOPICS, topic)) topics.add(topic);
  return [...topics];
}

function accountLiveFeatures(value: unknown): AccountLiveFeature[] {
  if (!Array.isArray(value)) return [];
  const features = new Set<AccountLiveFeature>();
  for (const feature of value) if (isOneOf(ACCOUNT_LIVE_FEATURES, feature)) features.add(feature);
  return [...features];
}

function parsedRecord(text: unknown): DynamicRecord | null {
  if (!isString(text) || text === ACCOUNT_LIVE_PONG || text === ACCOUNT_LIVE_PING) return null;
  try {
    const value = parseJsonValue(text);
    return isDynamicRecord(value) ? value : null;
  } catch {
    return null;
  }
}

function isTicketId(value: unknown): value is string {
  return isString(value) && value.length > 0 && value.length <= ACCOUNT_LIVE_TICKET_ID_MAX_LENGTH;
}

function isTicketField(value: unknown): value is string {
  return isString(value) && value.length > 0 && value.length <= ACCOUNT_LIVE_TICKET_FIELD_MAX_LENGTH;
}

export function decodeAccountLiveMessage(text: unknown): AccountLiveMessage | null {
  const value = parsedRecord(text);
  if (!value || !isVersion(value.version)) return null;
  if (value.type === "state") {
    const features = accountLiveFeatures(value.features);
    return features.length > 0
      ? { type: "state", version: value.version, features }
      : { type: "state", version: value.version };
  }
  if (value.type !== "changed") return null;
  const topics = accountLiveTopics(value.topics);
  if (topics.length === 0) return null;
  return {
    type: "changed",
    version: value.version,
    topics,
    bookmark: replyBookmark(value.bookmark),
  };
}

export function encodeAccountLiveMessage(message: AccountLiveMessage): string {
  return JSON.stringify(message);
}

export const ACCOUNT_LIVE_SIGN_IN_REQUESTS = JSON.stringify({ type: "sign-in-requests" });

export function isAccountLiveSignInRequests(text: unknown): boolean {
  return parsedRecord(text)?.type === "sign-in-requests";
}

export function decodeAccountLivePresence(text: unknown): AccountLivePresence | null {
  const value = parsedRecord(text);
  if (value?.type !== "presence" || !isHostId(value.host) || !isBoolean(value.online)) return null;
  if (!isNumber(value.at) || !Number.isSafeInteger(value.at) || value.at < 0) return null;
  return { type: "presence", host: value.host, online: value.online, at: value.at };
}

export function encodeAccountLivePresence(presence: AccountLivePresence): string {
  return JSON.stringify(presence);
}

export function decodeAccountLiveTicketRequest(text: unknown): AccountLiveTicketRequest | null {
  const value = parsedRecord(text);
  if (value?.type !== "ticket-request") return null;
  if (!isTicketId(value.id) || !isTicketField(value.sessionId) || !isTicketField(value.clientPublicKey)) return null;
  return { type: "ticket-request", id: value.id, sessionId: value.sessionId, clientPublicKey: value.clientPublicKey };
}

export function encodeAccountLiveTicketRequest(request: Omit<AccountLiveTicketRequest, "type">): string {
  return JSON.stringify({ type: "ticket-request", ...request } satisfies AccountLiveTicketRequest);
}

export function decodeAccountLiveTicketReply(text: unknown): AccountLiveTicketReply | null {
  const value = parsedRecord(text);
  if (!value || !isTicketId(value.id)) return null;
  if (value.type === "ticket-error") {
    if (!isNumber(value.status) || !Number.isSafeInteger(value.status) || !isString(value.code)) return null;
    return { type: "ticket-error", id: value.id, status: value.status, code: value.code };
  }
  if (value.type !== "ticket") return null;
  if (!isTicketField(value.ticket) || !isString(value.signalUrl) || !isNumber(value.expiresAt)) return null;
  return {
    type: "ticket",
    id: value.id,
    ticket: value.ticket,
    expiresAt: value.expiresAt,
    signalUrl: value.signalUrl,
  };
}

export function encodeAccountLiveTicketReply(reply: AccountLiveTicketReply): string {
  return JSON.stringify(reply);
}

function replyBookmark(value: unknown): string | null {
  return isString(value) && isAccountBookmark(value) ? value : null;
}

export function decodeAccountLiveHostsRequest(text: unknown): AccountLiveHostsRequest | null {
  const value = parsedRecord(text);
  if (value?.type !== "hosts-request" || !isTicketId(value.id)) return null;
  return { type: "hosts-request", id: value.id, bookmark: replyBookmark(value.bookmark) };
}

export function encodeAccountLiveHostsRequest(request: Omit<AccountLiveHostsRequest, "type">): string {
  return JSON.stringify({ type: "hosts-request", ...request } satisfies AccountLiveHostsRequest);
}

export function decodeAccountLiveHostsReply(text: unknown): AccountLiveHostsReply | null {
  const value = parsedRecord(text);
  if (!value || !isTicketId(value.id)) return null;
  if (value.type === "hosts-error") {
    if (!isNumber(value.status) || !Number.isSafeInteger(value.status) || !isString(value.code)) return null;
    return { type: "hosts-error", id: value.id, status: value.status, code: value.code };
  }
  if (value.type !== "hosts" || !isDynamicRecord(value.body)) return null;
  return { type: "hosts", id: value.id, body: value.body, bookmark: replyBookmark(value.bookmark) };
}

export function encodeAccountLiveHostsReply(reply: AccountLiveHostsReply): string {
  return JSON.stringify(reply);
}

export function encodeHostLiveState(state: HostLiveState): string {
  return JSON.stringify(state);
}

export function decodeHostLiveState(text: unknown): HostLiveState | null {
  const value = parsedRecord(text);
  if (value?.type !== "state" || !Array.isArray(value.features)) return null;
  const features = new Set<HostLiveFeature>();
  for (const feature of value.features) if (isOneOf(HOST_LIVE_FEATURES, feature)) features.add(feature);
  return { type: "state", features: [...features] };
}

function isHostLiveRequestId(value: unknown): value is string {
  return isString(value) && value.length > 0 && value.length <= HOST_LIVE_REQUEST_ID_MAX_LENGTH;
}

export function encodeHostLiveActivityRequest(id: string, push: LiveActivityRelayPush): string {
  return JSON.stringify({ ...push, type: "live-activity", id });
}

export function decodeHostLiveActivityRequest(text: unknown): HostLiveActivityRequest | null {
  const value = parsedRecord(text);
  if (value?.type !== "live-activity" || !isHostLiveRequestId(value.id)) return null;
  return { id: value.id, push: value };
}

export function encodeHostLiveActivityResult(result: Omit<HostLiveActivityResult, "type">): string {
  return JSON.stringify({ type: "live-activity-result", ...result } satisfies HostLiveActivityResult);
}

export function decodeHostLiveActivityResult(text: unknown): HostLiveActivityResult | null {
  const value = parsedRecord(text);
  if (value?.type !== "live-activity-result" || !isHostLiveRequestId(value.id)) return null;
  if (!isNumber(value.status) || !Number.isSafeInteger(value.status)) return null;
  const code = isString(value.code) && value.code.length <= HOST_LIVE_CODE_MAX_LENGTH ? value.code : null;
  return { type: "live-activity-result", id: value.id, status: value.status, code };
}
