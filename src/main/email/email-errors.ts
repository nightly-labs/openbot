import type { EmailAuthKind, EmailErrorCode } from "@openbot/contracts/ipc";
import { type DynamicRecord, isDynamicRecord } from "@openbot/contracts/runtime-values";
import { sourceText } from "@openbot/i18n/source";
import { createOpenBotLogger, redactText } from "@openbot/logging";
import { Cause } from "effect";
import type { Logger as ImapLogger } from "imapflow";
import { EmailError } from "./email-operations";

const logger = createOpenBotLogger("email");
const REPLY_LOG_LIMIT = 300;
const loggedReplies = new WeakSet<object>();
const countedThrottles = new WeakSet<object>();
const LOGGED_IMAP_LEVELS: ReadonlySet<string> = new Set(["warn", "error", "fatal"]);

const ERROR_KEYS = {
  auth: "error.email.auth",
  "app-password": "error.email.appPassword",
  "oauth-only": "error.email.oauthOnly",
  network: "error.email.network",
  tls: "error.email.tls",
  timeout: "error.email.timeout",
  server: "error.email.server",
  keywords: "error.email.keywords",
  duplicate: "error.email.duplicate",
  limit: "error.email.limit",
  missing: "error.email.missing",
  "too-large": "error.email.tooLarge",
  "files-gone": "error.email.filesGone",
  "sender-refused": "error.email.senderRefused",
  "recipient-refused": "error.email.recipientRefused",
  "message-refused": "error.email.messageRefused",
  busy: "error.email.busy",
  "maybe-sent": "error.email.maybeSent",
} as const satisfies Record<EmailErrorCode, string>;

export function emailError(code: EmailErrorCode): EmailError {
  return new EmailError({ code, message: sourceText(ERROR_KEYS[code]) });
}

export type RefusalReason =
  | "folder-name"
  | "system-folder"
  | "tag-limit"
  | "rule-limit"
  | "icon-limit"
  | "throttle-cooldown"
  | "flags-not-changed"
  | "move-failed";

export function requestRefused(reason: RefusalReason): EmailError {
  logger.warn("email request refused", { reason });
  return emailError("server");
}

export function secretStorageError(): EmailError {
  return new EmailError({ code: "server", message: sourceText("error.email.secretStorage") });
}

export function saveFailedError(): EmailError {
  return new EmailError({ code: "server", message: sourceText("error.email.saveFailed") });
}

export interface MailFailureContext {
  auth: EmailAuthKind;
  microsoft: boolean;
  throttled?: (hintMs: number) => void;
}

const NETWORK_CODES = new Set([
  "ENOTFOUND",
  "EAI_AGAIN",
  "ECONNREFUSED",
  "ECONNRESET",
  "EHOSTUNREACH",
  "ENETUNREACH",
  "EPIPE",
  "EDNS",
  "ECONNECTION",
  "NoConnection",
  "EConnectionClosed",
]);

const TIMEOUT_CODES = new Set([
  "CONNECT_TIMEOUT",
  "GREETING_TIMEOUT",
  "UPGRADE_TIMEOUT",
  "ETIMEOUT",
  "ETIMEDOUT",
  "ESOCKETTIMEDOUT",
  "ESOCKET_TIMEOUT",
]);

const TLS_CODES = new Set([
  "ETLS",
  "EPROTO",
  "DEPTH_ZERO_SELF_SIGNED_CERT",
  "SELF_SIGNED_CERT_IN_CHAIN",
  "UNABLE_TO_VERIFY_LEAF_SIGNATURE",
  "UNABLE_TO_GET_ISSUER_CERT_LOCALLY",
  "CERT_HAS_EXPIRED",
  "CERT_NOT_YET_VALID",
  "ERR_TLS_CERT_ALTNAME_INVALID",
]);

const THROTTLE_CODES = new Set(["ETHROTTLE"]);
const THROTTLE_RESPONSE_CODES = new Set(["THROTTLED", "UNAVAILABLE"]);
const THROTTLE_TEXT_PATTERN =
  /too many (?:simultaneous |concurrent |parallel )?(?:connections|logins?|login attempts|requests|commands)|rate[- ]limit|throttl|bandwidth limit|try again later/iu;

const MICROSOFT_BLOCK_PATTERN = /basicauthblocked|5\.7\.139|basic authentication is disabled/iu;
const APP_PASSWORD_PATTERN = /application[- ]specific password|app[- ]password|web login required|webloginrequired/iu;
const AUTH_TEXT_PATTERN = /authenticat|invalid credentials|login failed|logon failure|incorrect password/iu;

interface FailureRecord {
  code: string;
  message: string;
  response: string;
  responseText: string;
  responseCode: string;
  serverResponseCode: string;
  command: string;
  responseStatus: string;
  authenticationFailed: boolean;
  tlsFailed: boolean;
  throttleReset: number;
  cause: unknown;
}

function fieldText(value: unknown): string {
  return typeof value === "string" ? value : typeof value === "number" ? String(value) : "";
}

function failureRecord(value: DynamicRecord): FailureRecord {
  return {
    code: fieldText(value.code),
    message: value instanceof Error ? value.message : fieldText(value.message),
    response: fieldText(value.response),
    responseText: fieldText(value.responseText),
    responseCode: fieldText(value.responseCode),
    serverResponseCode: fieldText(value.serverResponseCode),
    command: fieldText(value.command),
    responseStatus: fieldText(value.responseStatus),
    authenticationFailed: value.authenticationFailed === true,
    tlsFailed: value.tlsFailed === true,
    throttleReset:
      typeof value.throttleReset === "number" && Number.isFinite(value.throttleReset) ? value.throttleReset : 0,
    cause: value.cause,
  };
}

function causeChain(cause: unknown): FailureRecord[] {
  const chain: FailureRecord[] = [];
  let current: unknown = cause;
  while (chain.length < 4 && isDynamicRecord(current)) {
    const record = failureRecord(current);
    chain.push(record);
    current = record.cause;
  }
  return chain;
}

function isAuthFailure(record: FailureRecord, text: string): boolean {
  if (record.authenticationFailed) return true;
  if (record.code === "EAUTH") return true;
  if (record.serverResponseCode.toUpperCase() === "AUTHENTICATIONFAILED") return true;
  if (record.responseCode === "535" || record.responseCode === "534") return true;
  return AUTH_TEXT_PATTERN.test(text);
}

function failureText(record: FailureRecord): string {
  return [record.responseText, record.response, record.message, record.serverResponseCode, record.command].join(" ");
}

function isThrottle(record: FailureRecord): boolean {
  if (THROTTLE_CODES.has(record.code)) return true;
  const responseCode = record.serverResponseCode.toUpperCase();
  if (THROTTLE_RESPONSE_CODES.has(responseCode)) return true;
  if (responseCode === "AUTHENTICATIONFAILED") return false;
  return THROTTLE_TEXT_PATTERN.test([record.responseText, record.response, record.message].join(" "));
}

function throttleHint(chain: readonly FailureRecord[]): number | null {
  const throttle = chain.find(isThrottle);
  return throttle ? throttle.throttleReset : null;
}

function countThrottle(cause: unknown, hint: number, context: MailFailureContext): void {
  if (isDynamicRecord(cause)) {
    if (countedThrottles.has(cause)) return;
    countedThrottles.add(cause);
  }
  context.throttled?.(hint);
}

function classifyMailFailure(cause: unknown, context: MailFailureContext): EmailErrorCode {
  if (cause instanceof EmailError) return cause.code;
  if (Cause.isTimeoutError(cause)) return "timeout";
  const chain = causeChain(cause);
  const hint = throttleHint(chain);
  if (hint !== null) {
    countThrottle(cause, hint, context);
    return "server";
  }
  for (const record of chain) {
    const text = failureText(record);
    if (MICROSOFT_BLOCK_PATTERN.test(text)) return "oauth-only";
    if (isAuthFailure(record, text)) {
      if (context.microsoft || context.auth === "oauth-only") return "oauth-only";
      if (context.auth === "app-password" || APP_PASSWORD_PATTERN.test(text)) return "app-password";
      return "auth";
    }
  }
  for (const record of chain) {
    const code = record.code;
    if (TIMEOUT_CODES.has(code)) return "timeout";
    if (record.tlsFailed || TLS_CODES.has(code) || code.startsWith("ERR_TLS") || code.startsWith("ERR_SSL"))
      return "tls";
    if (code.startsWith("CERT_")) return "tls";
    if (NETWORK_CODES.has(code)) return "network";
  }
  for (const record of chain) {
    const text = record.message;
    if (/certificate|handshake|ssl routines|tls/iu.test(text)) return "tls";
    if (/timed? ?out/iu.test(text)) return "timeout";
  }
  return "server";
}

function serverReply(record: FailureRecord): string {
  const reply = record.responseText || record.response || record.message;
  return redactText(reply).slice(0, REPLY_LOG_LIMIT);
}

function commandName(value: unknown): string {
  if (typeof value !== "string") return "";
  const words = value.trim().split(/\s+/u).slice(1, 3);
  const name = words[0]?.toUpperCase() === "UID" ? words.join(" ") : (words[0] ?? "");
  return /^[A-Za-z ]{1,24}$/u.test(name) ? name.toUpperCase() : "";
}

function logServerReply(err: DynamicRecord): void {
  const record = failureRecord(err);
  if (!record.responseStatus || loggedReplies.has(err)) return;
  loggedReplies.add(err);
  logger.warn("mail server refused a command", {
    command: commandName(err.executedCommand),
    status: record.responseStatus,
    code: record.serverResponseCode || record.code,
    reply: serverReply(record),
  });
}

export function imapReplyLogger(context: MailFailureContext): ImapLogger {
  const report = (entry: unknown) => {
    if (!isDynamicRecord(entry) || !isDynamicRecord(entry.err)) return;
    logServerReply(entry.err);
    const hint = throttleHint(causeChain(entry.err));
    if (hint !== null) countThrottle(entry.err, hint, context);
  };
  const logger = {
    debug: () => undefined,
    info: () => undefined,
    warn: report,
    error: report,
    fatal: report,
    isLevelEnabled: (level: string) => LOGGED_IMAP_LEVELS.has(level),
  };
  return logger;
}

function logUnexplainedFailure(cause: unknown): void {
  if (isDynamicRecord(cause) && loggedReplies.has(cause)) return;
  if (isDynamicRecord(cause) && failureRecord(cause).responseStatus) {
    logServerReply(cause);
    return;
  }
  const chain = causeChain(cause);
  const record = chain.find((entry) => entry.responseCode || entry.responseText || entry.response) ?? chain[0];
  logger.warn("mail request failed", {
    code: redactText(record ? record.responseCode || record.serverResponseCode || record.code || "" : ""),
    command: redactText(record?.command ?? ""),
    reply: record ? serverReply(record) : "",
  });
}

export function mailFailure(cause: unknown, context: MailFailureContext): EmailError {
  const code = classifyMailFailure(cause, context);
  if (code === "server" && !(cause instanceof EmailError)) logUnexplainedFailure(cause);
  return emailError(code);
}

const REFUSED_SEND_STEPS: ReadonlyMap<string, EmailErrorCode> = new Map([
  ["MAIL FROM", "sender-refused"],
  ["RCPT TO", "recipient-refused"],
  ["DATA", "message-refused"],
]);
const UNCONFIRMED_SEND_CODES: ReadonlySet<EmailErrorCode> = new Set(["server", "network", "timeout"]);
const ENHANCED_STATUS_SUBJECT_PATTERN = /^\d{3}[ -][245]\.(\d{1,3})\.\d{1,3}\b/u;
const NOT_ADDRESS_STATUS_SUBJECTS: ReadonlySet<string> = new Set(["3", "4", "6"]);

function refusedStep(record: FailureRecord): EmailErrorCode | undefined {
  const refused = REFUSED_SEND_STEPS.get(record.command);
  const subject = ENHANCED_STATUS_SUBJECT_PATTERN.exec(record.response)?.[1];
  return refused && subject && NOT_ADDRESS_STATUS_SUBJECTS.has(subject) ? "message-refused" : refused;
}

function sendRefusal(cause: unknown): EmailErrorCode | null {
  for (const record of causeChain(cause)) {
    const refused = refusedStep(record);
    const reply = Number(record.responseCode);
    if (!refused || !Number.isInteger(reply)) continue;
    if (reply >= 400 && reply < 500) return "busy";
    if (reply >= 500 && reply < 600) return refused;
  }
  return null;
}

export function sendFailure(cause: unknown, context: MailFailureContext, dataSent: boolean): EmailError {
  const failure = mailFailure(cause, context);
  if (!UNCONFIRMED_SEND_CODES.has(failure.code)) return failure;
  const refusal = sendRefusal(cause);
  if (refusal) return emailError(refusal);
  return dataSent ? emailError("maybe-sent") : failure;
}
