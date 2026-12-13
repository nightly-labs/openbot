import { isValidRemoteApiUrl, selfHostedApiOrigin } from "@openbot/contracts/invite-links";
import { isDynamicRecord, isString } from "@openbot/contracts/runtime-values";
import { isUuidV4 } from "@openbot/contracts/validation";
import { replaceSecretValueGroup } from "@openbot/logging";
import { accountAccessTokens } from "@openbot/team-client/account-access-token";
import { verifyEd25519Base64Url } from "@openbot/team-client/ed25519";
import { RemoteTeamDirectoryClient } from "@openbot/team-client/remote-directory";
import { type App, requestUrl } from "obsidian";

const SESSION = "openbot-session-v1";
const DEVICE = "openbot-device-v1";

export interface Session {
  apiUrl: string;
  token: string;
  userId: string;
  email: string;
}

export function accountOrigin(value: string): string | null {
  if (
    !isValidRemoteApiUrl(value, { selfHostedApiOrigin: selfHostedApiOrigin(value), allowLocalDevelopmentApiUrl: true })
  )
    return null;
  return new URL(value).origin;
}

function readSession(value: unknown): Session | null {
  if (!isDynamicRecord(value) || !isString(value.apiUrl) || accountOrigin(value.apiUrl) !== value.apiUrl) return null;
  if (!isString(value.token) || !/^[\x21-\x7e]{1,512}$/u.test(value.token)) return null;
  if (!isString(value.userId) || !value.userId || !isString(value.email)) return null;
  return { apiUrl: value.apiUrl, token: value.token, userId: value.userId, email: value.email };
}

export function savedSession(app: App): Session | null {
  const value = app.secretStorage.getSecret(SESSION);
  if (!value) return null;
  try {
    return readSession(JSON.parse(value));
  } catch {
    return null;
  }
}

export function saveSession(app: App, session: Session | null): void {
  app.secretStorage.setSecret(SESSION, session ? JSON.stringify(session) : "");
}

export function protectSession(session: Session | null): void {
  replaceSecretValueGroup(SESSION, session ? [{ values: [session.token] }] : []);
}

async function accountFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const request = new Request(input, init);
  const { signal } = request;
  const body = request.body ? await request.text() : undefined;
  signal.throwIfAborted();
  return new Promise<Response>((resolve, reject) => {
    const abort = () =>
      reject(signal.reason instanceof Error ? signal.reason : new DOMException(undefined, "AbortError"));
    signal.addEventListener("abort", abort, { once: true });
    requestUrl({
      url: request.url,
      method: request.method,
      headers: Object.fromEntries(request.headers),
      body,
      throw: false,
    })
      .then(({ status, headers, arrayBuffer }) => {
        resolve(new Response(status === 204 ? null : arrayBuffer, { status, headers }));
      })
      .catch(reject)
      .finally(() => signal.removeEventListener("abort", abort));
  });
}

function readChallengeId(value: unknown): string | null {
  return isDynamicRecord(value) && isString(value.challengeId) ? value.challengeId : null;
}

export async function requestCode(apiUrl: string, email: string): Promise<string | null> {
  const response = await accountFetch(`${apiUrl}/v1/auth/email/start`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "Idempotency-Key": crypto.randomUUID() },
    body: JSON.stringify({ email }),
    signal: AbortSignal.timeout(20_000),
  });
  return response.ok ? readChallengeId(await response.json()) : null;
}

function storedString(value: unknown): string | null {
  return isString(value) ? value : null;
}

function deviceId(app: App): string {
  const previous = storedString(app.loadLocalStorage(DEVICE));
  if (previous && isUuidV4(previous)) return previous;
  const id = crypto.randomUUID();
  app.saveLocalStorage(DEVICE, id);
  return id;
}

function readVerifiedSession(apiUrl: string, value: unknown): Session | null {
  if (!isDynamicRecord(value) || !isDynamicRecord(value.user)) return null;
  return readSession({ apiUrl, token: value.sessionToken, userId: value.user.id, email: value.user.email });
}

export async function verifyCode(app: App, apiUrl: string, challengeId: string, code: string): Promise<Session | null> {
  const response = await accountFetch(`${apiUrl}/v1/mobile-auth/email/verify`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ challengeId, code, deviceId: deviceId(app), deviceName: "Obsidian", platform: "unknown" }),
    signal: AbortSignal.timeout(20_000),
  });
  return response.ok ? readVerifiedSession(apiUrl, await response.json()) : null;
}

export async function revokeSession(session: Session): Promise<void> {
  accountAccessTokens.forget(session.token);
  const response = await accountFetch(`${session.apiUrl}/v1/mobile-auth/session`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${session.token}` },
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok && response.status !== 401) throw new Error();
}

export function serverDirectory(app: App, session: Session): RemoteTeamDirectoryClient {
  const key = (hostId: string) => `openbot-host-v1:${JSON.stringify([session.apiUrl, session.userId, hostId])}`;
  return new RemoteTeamDirectoryClient({
    apiUrl: session.apiUrl,
    token: session.token,
    fetch: accountFetch,
    verifyHostKeySignature: verifyEd25519Base64Url,
    hostKeys: {
      get: async (id) => storedString(app.loadLocalStorage(key(id))),
      set: async (id, publicKey) => app.saveLocalStorage(key(id), publicKey),
    },
  });
}
