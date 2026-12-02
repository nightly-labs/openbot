import { randomBytes, randomUUID } from "node:crypto";
import { isDynamicRecord, isOneOf } from "@openbot/contracts/runtime-values";

export const WECHAT_ILINK_BASE_URL = "https://ilinkai.weixin.qq.com";
const WECHAT_ILINK_BOT_TYPE = "3";
const WECHAT_CHANNEL_VERSION = "2.4.10";
const WECHAT_ILINK_APP_ID = "bot";
const WECHAT_ILINK_CLIENT_VERSION = String((2 << 16) | (4 << 8) | 10);

export const WECHAT_MESSAGE_TYPE = {
  NONE: 0,
  USER: 1,
  BOT: 2,
} as const;

export const WECHAT_MESSAGE_ITEM_TYPE = {
  NONE: 0,
  TEXT: 1,
  IMAGE: 2,
  VOICE: 3,
  FILE: 4,
  VIDEO: 5,
} as const;

export const WECHAT_MESSAGE_STATE = {
  NEW: 0,
  GENERATING: 1,
  FINISH: 2,
} as const;

export const WECHAT_STALE_TOKEN_ERRCODE = -14;

export interface WeChatQrCodeResponse {
  qrcode: string;
  qrcode_img_content: string;
}

const QR_STATUSES = [
  "wait",
  "scaned",
  "confirmed",
  "expired",
  "scaned_but_redirect",
  "need_verifycode",
  "verify_code_blocked",
  "binded_redirect",
] as const;

export type WeChatQrStatus = (typeof QR_STATUSES)[number];

export interface WeChatQrStatusResponse {
  status: WeChatQrStatus;
  bot_token?: string;
  ilink_bot_id?: string;
  baseurl?: string;
  ilink_user_id?: string;
  redirect_host?: string;
}

export interface WeChatMessageItem {
  type?: number;
  text_item?: { text?: string };
}

export interface WeChatInboundMessage {
  message_id?: string | number;
  msg_id?: string | number;
  from_user_id?: string;
  to_user_id?: string;
  message_type?: number;
  context_token?: string;
  item_list?: WeChatMessageItem[];
}

export interface WeChatGetUpdatesResponse {
  ret?: number;
  errcode?: number;
  errmsg?: string;
  msgs?: WeChatInboundMessage[];
  get_updates_buf?: string;
  longpolling_timeout_ms?: number;
}

export interface WeChatSendMessageResponse {
  ret?: number;
  errcode?: number;
  errmsg?: string;
  message_id?: string | number;
}

function optString(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

function optNumber(value: unknown): number | undefined {
  return typeof value === "number" ? value : undefined;
}

function optId(value: unknown): string | number | undefined {
  return typeof value === "string" || typeof value === "number" ? value : undefined;
}

function isQrStatus(value: unknown): value is WeChatQrStatus {
  return isOneOf(QR_STATUSES, value);
}

function decodeQrCodeResponse(raw: unknown): WeChatQrCodeResponse {
  if (!isDynamicRecord(raw) || typeof raw.qrcode !== "string" || typeof raw.qrcode_img_content !== "string") {
    throw new Error("Invalid WeChat QR code response.");
  }
  return { qrcode: raw.qrcode, qrcode_img_content: raw.qrcode_img_content };
}

function decodeQrStatusResponse(raw: unknown): WeChatQrStatusResponse {
  if (!isDynamicRecord(raw) || !isQrStatus(raw.status)) {
    return { status: "wait" };
  }
  return {
    status: raw.status,
    bot_token: optString(raw.bot_token),
    ilink_bot_id: optString(raw.ilink_bot_id),
    baseurl: optString(raw.baseurl),
    ilink_user_id: optString(raw.ilink_user_id),
    redirect_host: optString(raw.redirect_host),
  };
}

function decodeMessageItem(raw: unknown): WeChatMessageItem | null {
  if (!isDynamicRecord(raw)) return null;
  const textItem = isDynamicRecord(raw.text_item) ? { text: optString(raw.text_item.text) } : undefined;
  return { type: optNumber(raw.type), text_item: textItem };
}

function decodeInboundMessage(raw: unknown): WeChatInboundMessage | null {
  if (!isDynamicRecord(raw)) return null;
  const items = Array.isArray(raw.item_list)
    ? raw.item_list.map(decodeMessageItem).filter((item): item is WeChatMessageItem => item !== null)
    : undefined;
  return {
    message_id: optId(raw.message_id),
    msg_id: optId(raw.msg_id),
    from_user_id: optString(raw.from_user_id),
    to_user_id: optString(raw.to_user_id),
    message_type: optNumber(raw.message_type),
    context_token: optString(raw.context_token),
    item_list: items,
  };
}

function decodeGetUpdatesResponse(raw: unknown): WeChatGetUpdatesResponse {
  if (!isDynamicRecord(raw)) return { ret: 0, msgs: [] };
  const msgs = Array.isArray(raw.msgs)
    ? raw.msgs.map(decodeInboundMessage).filter((msg): msg is WeChatInboundMessage => msg !== null)
    : undefined;
  return {
    ret: optNumber(raw.ret),
    errcode: optNumber(raw.errcode),
    errmsg: optString(raw.errmsg),
    msgs,
    get_updates_buf: optString(raw.get_updates_buf),
    longpolling_timeout_ms: optNumber(raw.longpolling_timeout_ms),
  };
}

function decodeSendMessageResponse(raw: unknown): WeChatSendMessageResponse {
  if (!isDynamicRecord(raw)) return {};
  return {
    ret: optNumber(raw.ret),
    errcode: optNumber(raw.errcode),
    errmsg: optString(raw.errmsg),
    message_id: optId(raw.message_id),
  };
}

function ensureTrailingSlash(url: string): string {
  return url.endsWith("/") ? url : `${url}/`;
}

const WECHAT_ILINK_TRUSTED_SUFFIX = ".weixin.qq.com";

function trustedIlinkOrigin(raw: string | undefined): string | null {
  if (!raw) return null;
  const parsed = URL.parse(raw);
  if (parsed?.protocol !== "https:") return null;
  if (parsed.username || parsed.password) return null;
  if (parsed.port && parsed.port !== "443") return null;
  const host = parsed.hostname.toLowerCase();
  return host.endsWith(WECHAT_ILINK_TRUSTED_SUFFIX) ? parsed.origin : null;
}

export function isTrustedWeChatBaseUrl(raw: string | undefined): boolean {
  return trustedIlinkOrigin(raw) !== null;
}

export function safeWeChatBaseUrl(raw: string | undefined, fallback: string = WECHAT_ILINK_BASE_URL): string {
  return trustedIlinkOrigin(raw) ?? trustedIlinkOrigin(fallback) ?? WECHAT_ILINK_BASE_URL;
}

export function safeWeChatRedirectBaseUrl(host: string | undefined): string | null {
  if (!host || host.includes(":") || host.includes("/")) return null;
  return trustedIlinkOrigin(`https://${host}`);
}

function randomWechatUin(): string {
  const uint32 = randomBytes(4).readUInt32BE(0);
  return Buffer.from(String(uint32), "utf-8").toString("base64");
}

function commonHeaders(): Record<string, string> {
  return {
    "iLink-App-Id": WECHAT_ILINK_APP_ID,
    "iLink-App-ClientVersion": WECHAT_ILINK_CLIENT_VERSION,
  };
}

function postHeaders(token?: string): Record<string, string> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    AuthorizationType: "ilink_bot_token",
    "X-WECHAT-UIN": randomWechatUin(),
    ...commonHeaders(),
  };
  if (token?.trim()) headers.Authorization = `Bearer ${token.trim()}`;
  return headers;
}

function baseInfo(): { channel_version: string; bot_agent: string } {
  return {
    channel_version: WECHAT_CHANNEL_VERSION,
    bot_agent: "OpenBot/1.0",
  };
}

function combineSignals(timeoutMs: number, external?: AbortSignal): { signal: AbortSignal; cleanup: () => void } {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  timer.unref?.();
  if (!external) {
    return { signal: controller.signal, cleanup: () => clearTimeout(timer) };
  }
  if (external.aborted) {
    clearTimeout(timer);
    controller.abort();
    return { signal: controller.signal, cleanup: () => undefined };
  }
  const onAbort = () => controller.abort();
  external.addEventListener("abort", onAbort, { once: true });
  return {
    signal: controller.signal,
    cleanup: () => {
      clearTimeout(timer);
      external.removeEventListener("abort", onAbort);
    },
  };
}

function parseIlinkJson<T>(text: string, decode: (raw: unknown) => T): T {
  // Preserve 64-bit integer message IDs (> Number.MAX_SAFE_INTEGER) as exact strings before JSON.parse.
  const safeText = text.replace(/"(message_id|msg_id)"\s*:\s*(\d{16,})/gu, '"$1":"$2"');
  return decode(JSON.parse(safeText));
}

async function ilinkGet<T>(
  baseUrl: string,
  endpoint: string,
  timeoutMs: number,
  decode: (raw: unknown) => T,
  external?: AbortSignal,
): Promise<T> {
  const url = new URL(endpoint, ensureTrailingSlash(safeWeChatBaseUrl(baseUrl)));
  const { signal, cleanup } = combineSignals(timeoutMs, external);
  try {
    const response = await fetch(url.toString(), {
      method: "GET",
      headers: commonHeaders(),
      signal,
      redirect: "error",
    });
    const text = await response.text();
    if (!response.ok) throw new Error(`WeChat iLink GET ${response.status}`);
    return parseIlinkJson(text, decode);
  } finally {
    cleanup();
  }
}

async function ilinkPost<T>(
  baseUrl: string,
  endpoint: string,
  bodyJson: string,
  token: string | undefined,
  timeoutMs: number,
  decode: (raw: unknown) => T,
  external?: AbortSignal,
): Promise<T> {
  const url = new URL(endpoint, ensureTrailingSlash(safeWeChatBaseUrl(baseUrl)));
  const { signal, cleanup } = combineSignals(timeoutMs, external);
  try {
    const response = await fetch(url.toString(), {
      method: "POST",
      headers: postHeaders(token),
      body: bodyJson,
      signal,
      redirect: "error",
    });
    const text = await response.text();
    if (!response.ok) throw new Error(`WeChat iLink POST ${response.status}`);
    return parseIlinkJson(text, decode);
  } finally {
    cleanup();
  }
}

export async function fetchWeChatQrCode(signal?: AbortSignal): Promise<WeChatQrCodeResponse> {
  return ilinkPost(
    WECHAT_ILINK_BASE_URL,
    `ilink/bot/get_bot_qrcode?bot_type=${encodeURIComponent(WECHAT_ILINK_BOT_TYPE)}`,
    JSON.stringify({ local_token_list: [] }),
    undefined,
    15_000,
    decodeQrCodeResponse,
    signal,
  );
}

export async function pollWeChatQrStatus(
  baseUrl: string,
  qrcode: string,
  signal?: AbortSignal,
): Promise<WeChatQrStatusResponse> {
  try {
    return await ilinkGet(
      baseUrl,
      `ilink/bot/get_qrcode_status?qrcode=${encodeURIComponent(qrcode)}`,
      35_000,
      decodeQrStatusResponse,
      signal,
    );
  } catch (error) {
    if (signal?.aborted) throw error;
    return { status: "wait" };
  }
}

export async function getWeChatUpdates(params: {
  baseUrl: string;
  token: string;
  getUpdatesBuf: string;
  timeoutMs: number;
  signal?: AbortSignal;
}): Promise<WeChatGetUpdatesResponse> {
  try {
    return await ilinkPost(
      params.baseUrl,
      "ilink/bot/getupdates",
      JSON.stringify({ get_updates_buf: params.getUpdatesBuf, base_info: baseInfo() }),
      params.token,
      params.timeoutMs,
      decodeGetUpdatesResponse,
      params.signal,
    );
  } catch (error) {
    if (params.signal?.aborted) throw error;
    if (error instanceof Error && error.name === "AbortError") {
      return { ret: 0, msgs: [], get_updates_buf: params.getUpdatesBuf };
    }
    throw error;
  }
}

export async function sendWeChatTextMessage(params: {
  baseUrl: string;
  token: string;
  toUserId: string;
  text: string;
  contextToken?: string;
}): Promise<string> {
  const clientId = `openbot-wechat-${randomUUID()}`;
  const resp = await ilinkPost(
    params.baseUrl,
    "ilink/bot/sendmessage",
    JSON.stringify({
      msg: {
        from_user_id: "",
        to_user_id: params.toUserId,
        client_id: clientId,
        message_type: WECHAT_MESSAGE_TYPE.BOT,
        message_state: WECHAT_MESSAGE_STATE.FINISH,
        item_list: [{ type: WECHAT_MESSAGE_ITEM_TYPE.TEXT, text_item: { text: params.text } }],
        context_token: params.contextToken || undefined,
      },
      base_info: baseInfo(),
    }),
    params.token,
    15_000,
    decodeSendMessageResponse,
  );
  if ((resp.ret !== undefined && resp.ret !== 0) || (resp.errcode !== undefined && resp.errcode !== 0)) {
    const code = resp.errcode !== undefined && resp.errcode !== 0 ? resp.errcode : resp.ret;
    throw new Error(`WeChat sendMessage failed (${code})`);
  }
  return resp.message_id ? String(resp.message_id) : clientId;
}

export async function notifyWeChatStart(baseUrl: string, token: string): Promise<void> {
  try {
    await ilinkPost(
      baseUrl,
      "ilink/bot/msg/notifystart",
      JSON.stringify({ base_info: baseInfo() }),
      token,
      10_000,
      () => undefined,
    );
  } catch {
    // Best-effort lifecycle notice.
  }
}

export async function notifyWeChatStop(baseUrl: string, token: string): Promise<void> {
  try {
    await ilinkPost(
      baseUrl,
      "ilink/bot/msg/notifystop",
      JSON.stringify({ base_info: baseInfo() }),
      token,
      5_000,
      () => undefined,
    );
  } catch {
    // Best-effort lifecycle notice.
  }
}
