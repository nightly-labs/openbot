import type { CentralAuthIssue, CentralAuthUser } from "@openbot/contracts/ipc";
import { type DynamicRecord, isDynamicRecord, isOneOf, isString } from "@openbot/contracts/runtime-values";
import { currentText } from "@openbot/ui/text";
import { SIGN_IN_FAILURE_CODES, type SignInFailureCode } from "./analytics";
import { decodeUser, deviceId, type ExtensionSession } from "./extension-storage";

export const ACCOUNT_API_URL = import.meta.env.VITE_OPENBOT_API_URL;
const REQUEST_TIMEOUT_MS = 20_000;
const DEVICE_NAME = "Chrome extension";

export type ConnectionBlock = "access" | "network";

export class SignInIssue extends Error {
  constructor(
    readonly issue: CentralAuthIssue,
    readonly block: ConnectionBlock | null = null,
  ) {
    super(issue.message);
  }
}

export function accountApiHost(): string {
  return new URL(ACCOUNT_API_URL).host;
}

function accountApiAccess(): chrome.permissions.Permissions {
  return { origins: [`${new URL(ACCOUNT_API_URL).origin}/*`] };
}

export function requestAccountApiAccess(): Promise<boolean> {
  return chrome.permissions.request(accountApiAccess()).catch(() => false);
}

async function unreachable(): Promise<SignInIssue> {
  const hasAccess = await chrome.permissions.contains(accountApiAccess()).catch(() => true);
  return new SignInIssue(
    {
      code: "auth_api_unavailable",
      message: currentText().t("extension.signIn.unreachable", { host: accountApiHost() }),
    },
    hasAccess ? "network" : "access",
  );
}

export interface EmailChallenge {
  challengeId: string;
  resendAt: number;
  expiresAt: number;
  developmentCode?: string;
}

export async function accountRequest(
  path: string,
  init: { method: "GET" | "POST" | "PUT" | "DELETE"; body?: object; token?: string; idempotencyKey?: string },
): Promise<{ response: Response; body: DynamicRecord | null }> {
  const response = await fetch(`${ACCOUNT_API_URL}${path}`, {
    method: init.method,
    cache: "no-store",
    headers: {
      ...(init.body ? { "Content-Type": "application/json" } : {}),
      ...(init.token ? { Authorization: `Bearer ${init.token}` } : {}),
      ...(init.idempotencyKey ? { "Idempotency-Key": init.idempotencyKey } : {}),
    },
    ...(init.body ? { body: JSON.stringify(init.body) } : {}),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  }).catch(async (error: unknown) => {
    throw error instanceof TypeError ? await unreachable() : error;
  });
  return { response, body: await readBody(response) };
}

async function readBody(response: Response): Promise<DynamicRecord | null> {
  try {
    const body = await response.json();
    return isDynamicRecord(body) ? body : null;
  } catch {
    return null;
  }
}

export function issueFrom(response: Response, body: DynamicRecord | null): CentralAuthIssue {
  const error = isDynamicRecord(body?.error) ? body.error : null;
  const code = error && isString(error.code) ? error.code : "sign_in_failed";
  if (code === "company_sign_in_required")
    return { code, message: currentText().t("extension.signIn.companyUnsupported") };
  const retryAfterSeconds = Number.parseInt(response.headers.get("Retry-After") ?? "", 10);
  return {
    code,
    message: error && isString(error.message) ? error.message : currentText().t("extension.signIn.failed"),
    ...(error && isString(error.suggestion) ? { suggestion: error.suggestion } : {}),
    ...(retryAfterSeconds > 0 ? { retryAfterSeconds } : {}),
    ...humanCheckLink(error?.humanCheckToken),
  };
}

const HUMAN_CHECK_TOKEN = /^[A-Za-z0-9_.-]{1,200}$/;

function humanCheckLink(token: unknown): { humanCheckUrl?: string } {
  if (!isString(token) || !HUMAN_CHECK_TOKEN.test(token)) return {};
  const url = new URL("/human-check", ACCOUNT_API_URL);
  url.hash = `t=${token}`;
  return { humanCheckUrl: url.toString() };
}

export async function startEmailSignIn(email: string, idempotencyKey: string): Promise<EmailChallenge> {
  const { response, body } = await accountRequest("/v1/auth/email/start", {
    method: "POST",
    body: { email },
    idempotencyKey,
  });
  if (!response.ok) throw new SignInIssue(issueFrom(response, body));
  if (!body || !isString(body.challengeId) || typeof body.resendAt !== "number")
    throw new Error(currentText().t("extension.signIn.failed"));
  return {
    challengeId: body.challengeId,
    resendAt: body.resendAt,
    expiresAt: typeof body.expiresAt === "number" ? body.expiresAt : Date.now() + 600_000,
    ...(isString(body.developmentCode) ? { developmentCode: body.developmentCode } : {}),
  };
}

export async function verifyEmailCode(
  challengeId: string,
  code: string,
  referralCode: string | undefined,
): Promise<ExtensionSession> {
  const { response, body } = await accountRequest("/v1/mobile-auth/email/verify", {
    method: "POST",
    body: {
      challengeId,
      code,
      deviceId: await deviceId(),
      deviceName: DEVICE_NAME,
      platform: "unknown",
      ...(referralCode ? { referralCode } : {}),
    },
  });
  if (!response.ok) throw new SignInIssue(issueFrom(response, body));
  const user = decodeUser(body?.user);
  if (!body || !isString(body.sessionToken) || body.sessionToken.length > 512 || !user)
    throw new Error(currentText().t("extension.signIn.failed"));
  return { token: body.sessionToken, user };
}

export async function readAccount(token: string): Promise<CentralAuthUser | null> {
  const { response, body } = await accountRequest("/v1/mobile-auth/session", { method: "GET", token });
  if (response.status === 401) return null;
  const user = response.ok ? decodeUser(body) : null;
  if (!user) throw new Error(currentText().t("extension.signIn.sessionFailed"));
  return user;
}

export async function endSession(token: string): Promise<void> {
  await accountRequest("/v1/mobile-auth/session", { method: "DELETE", token }).catch(() => undefined);
}

export async function saveAnalyticsAnswer(token: string, enabled: boolean): Promise<void> {
  await accountRequest("/v1/me/analytics", { method: "PUT", token, body: { enabled, ageMs: 0 } }).catch(
    () => undefined,
  );
}

export function signInOutcome(error: unknown): { result: "failed" | "cancelled"; failure_code?: SignInFailureCode } {
  if (!(error instanceof SignInIssue)) return { result: "failed", failure_code: "unknown" };
  if (error.issue.code === "sign_in_cancelled") return { result: "cancelled" };
  const code = error.issue.code;
  return { result: "failed", failure_code: isOneOf(SIGN_IN_FAILURE_CODES, code) ? code : "unknown" };
}

const WEB_URL = import.meta.env.VITE_OPENBOT_WEB_URL;

function base64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/u, "");
}

function randomToken(bytes: number): string {
  return base64Url(crypto.getRandomValues(new Uint8Array(bytes)));
}

const SILENT_MS = 15_000;

export async function signInWithWeb(): Promise<ExtensionSession> {
  const silent = await webCode(true).catch(() => null);
  return exchangeCode(silent ?? (await webCode(false)));
}

const SIGN_IN_MESSAGE = "openbot.extension-sign-in";

const cancelled = () =>
  new SignInIssue({ code: "sign_in_cancelled", message: currentText().t("extension.signIn.cancelled") });

export async function pkcePair(): Promise<{ verifier: string; challenge: string }> {
  const verifier = randomToken(32);
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  return { verifier, challenge: base64Url(new Uint8Array(digest)) };
}

async function webCode(silent: boolean): Promise<{ code: string; verifier: string }> {
  const { verifier, challenge } = await pkcePair();
  const state = randomToken(24);
  const start = new URL("/app", WEB_URL);
  start.searchParams.set("extension", chrome.runtime.id);
  start.searchParams.set("challenge", challenge);
  start.searchParams.set("state", state);
  if (!silent) {
    start.searchParams.set("tab", "1");
    return { code: await tabCode(start, state), verifier };
  }
  start.searchParams.set("silent", "1");
  const finished = await chrome.identity
    .launchWebAuthFlow({
      url: start.toString(),
      interactive: false,
      abortOnLoadForNonInteractive: false,
      timeoutMsForNonInteractive: SILENT_MS,
    })
    .catch(() => {
      throw cancelled();
    });
  const answer = finished ? new URL(finished) : null;
  const code = answer?.searchParams.get("code");
  if (!answer || answer.searchParams.get("state") !== state || !code) throw cancelled();
  return { code, verifier };
}

async function tabCode(start: URL, state: string): Promise<string> {
  const [opener] = await chrome.tabs.query({ active: true, currentWindow: true });
  const tab = await chrome.tabs.create({ url: start.toString(), openerTabId: opener?.id });
  const tabId = tab.id;
  if (tabId === undefined) throw cancelled();
  return new Promise((resolve, reject) => {
    const stop = () => {
      chrome.runtime.onMessageExternal.removeListener(answered);
      chrome.tabs.onRemoved.removeListener(closed);
    };
    const answered: chrome.runtime.MessageListener = (message, sender, sendResponse) => {
      if (sender.origin !== new URL(WEB_URL).origin || sender.tab?.id !== tabId) return undefined;
      if (!isDynamicRecord(message) || message.kind !== SIGN_IN_MESSAGE || message.state !== state) return undefined;
      stop();
      sendResponse({ received: true });
      void chrome.tabs.remove(tabId).catch(() => undefined);
      if (isString(message.code)) resolve(message.code);
      else reject(cancelled());
      return undefined;
    };
    const closed = (removed: number) => {
      if (removed !== tabId) return;
      stop();
      reject(cancelled());
    };
    chrome.runtime.onMessageExternal.addListener(answered);
    chrome.tabs.onRemoved.addListener(closed);
  });
}

export async function exchangeCode({ code, verifier }: { code: string; verifier: string }): Promise<ExtensionSession> {
  const { response, body } = await accountRequest("/v1/mobile-auth/company/exchange", {
    method: "POST",
    body: { code, codeVerifier: verifier, deviceId: await deviceId(), deviceName: DEVICE_NAME, platform: "unknown" },
  });
  if (!response.ok) throw new SignInIssue(issueFrom(response, body));
  const user = decodeUser(body?.user);
  if (!body || !isString(body.sessionToken) || body.sessionToken.length > 512 || !user)
    throw new Error(currentText().t("extension.signIn.failed"));
  return { token: body.sessionToken, user };
}
