import { type DynamicRecord, isDynamicRecord, isString } from "@openbot/contracts/runtime-values";
import { TEAM_API_ROUTES } from "@openbot/contracts/team-api-routes";
import { TEAM_CLIENT_KIND_HEADER } from "@openbot/contracts/team-protocol/client-kind-v1";
import {
  decodeTeamProtocolSupportExpanded,
  TEAM_BOOTSTRAP_CAPABILITIES,
  TEAM_WEB_CLIENT_PROTOCOL,
  teamCapabilitiesForProtocol,
  teamCapabilityHeaders,
} from "@openbot/contracts/team-protocol/current";
import {
  highestCommonTeamProtocol,
  TEAM_APP_VERSION_HEADER,
  TEAM_PROTOCOL_VERSION_HEADER,
} from "@openbot/contracts/team-protocol/v1";
import { sourceText } from "@openbot/i18n/source";
import * as LockedKeychain from "@/shared/lib/locked-keychain";
import { nativeApplicationVersion } from "@/shared/lib/native-application";

const DIRECT_ADDRESS_KEY = "openbot.mobile.direct-server-address.v1";
const DIRECT_SESSION_KEY = "openbot.mobile.direct-server-session.v1";
const REQUEST_TIMEOUT_MS = 20_000;

export interface DirectServerIdentity {
  serverId: string;
  serverName: string;
  publicKey: string;
  fingerprint: string;
}

export interface DirectServerCompatibility {
  protocol: number;
  capabilities: string[];
  appVersion: string | null;
}

export interface DirectServerSession {
  address: string;
  token: string;
  username: string;
  memberId: string;
  role: "owner" | "admin" | "member";
  serverId: string;
  serverName: string;
  publicKey: string;
}

export interface DirectServerAuth {
  sessionToken: string;
  memberId: string;
  role: "owner" | "admin" | "member";
  username: string;
}

export function normalizeDirectServerAddress(value: string): string | null {
  const text = value.trim();
  if (!text) return null;
  try {
    const url = new URL(text);
    if ((url.protocol !== "http:" && url.protocol !== "https:") || url.username || url.password) return null;
    const path = url.pathname.replace(/\/+$/u, "");
    return `${url.origin}${path}`;
  } catch {
    return null;
  }
}

export function directServerUrl(address: string, path: string): URL {
  return new URL(`${address}${path.startsWith("/") ? path : `/${path}`}`);
}

export async function readDirectServerAddress(): Promise<string | null> {
  const value = await LockedKeychain.getItemAsync(DIRECT_ADDRESS_KEY);
  return value ? normalizeDirectServerAddress(value) : null;
}

export async function saveDirectServerAddress(address: string): Promise<void> {
  await LockedKeychain.setItemAsync(DIRECT_ADDRESS_KEY, address);
}

export async function clearDirectServerAddress(): Promise<void> {
  await LockedKeychain.deleteItemAsync(DIRECT_ADDRESS_KEY);
  await clearDirectServerSession();
}

export async function readDirectServerSession(): Promise<DirectServerSession | null> {
  const stored = await LockedKeychain.getItemAsync(DIRECT_SESSION_KEY);
  if (!stored) return null;
  try {
    return decodeDirectServerSession(JSON.parse(stored));
  } catch {
    return null;
  }
}

export async function saveDirectServerSession(session: DirectServerSession): Promise<void> {
  await LockedKeychain.setItemAsync(DIRECT_SESSION_KEY, JSON.stringify(session));
}

export async function clearDirectServerSession(): Promise<void> {
  await LockedKeychain.deleteItemAsync(DIRECT_SESSION_KEY);
}

function decodeDirectServerSession(value: unknown): DirectServerSession | null {
  if (
    !isDynamicRecord(value) ||
    !isString(value.address) ||
    !isString(value.token) ||
    !isString(value.username) ||
    !isString(value.memberId) ||
    !isString(value.serverId) ||
    !isString(value.serverName) ||
    !isString(value.publicKey) ||
    (value.role !== "owner" && value.role !== "admin" && value.role !== "member")
  ) {
    return null;
  }
  const address = normalizeDirectServerAddress(value.address);
  if (!address) return null;
  return {
    address,
    token: value.token,
    username: value.username,
    memberId: value.memberId,
    role: value.role,
    serverId: value.serverId,
    serverName: value.serverName,
    publicKey: value.publicKey,
  };
}

function appVersion(): string {
  return nativeApplicationVersion() ?? "0.0.0";
}

function protocolHeaders(protocol: number, capabilities: readonly string[]): Record<string, string> {
  return {
    [TEAM_PROTOCOL_VERSION_HEADER]: String(protocol),
    [TEAM_APP_VERSION_HEADER]: appVersion(),
    [TEAM_CLIENT_KIND_HEADER]: "phone",
    ...teamCapabilityHeaders(protocol, capabilities),
  };
}

type ServerJson = DynamicRecord | null;

async function readJson(response: Response): Promise<ServerJson> {
  const value = await response.json().catch(() => null);
  return isDynamicRecord(value) ? value : null;
}

function errorText(value: unknown, fallback: string): string {
  if (!isDynamicRecord(value)) return fallback;
  const error = value.error;
  if (isString(error) && error.trim()) return error;
  if (isDynamicRecord(error) && isString(error.message) && error.message.trim()) return error.message;
  return fallback;
}

async function currentProtocolHeaders(address: string): Promise<Record<string, string>> {
  const { protocol } = await readDirectCompatibility(address);
  return protocolHeaders(protocol, teamCapabilitiesForProtocol(protocol));
}

export async function readDirectIdentity(address: string): Promise<DirectServerIdentity> {
  const response = await fetch(directServerUrl(address, TEAM_API_ROUTES.identity), {
    cache: "no-store",
    headers: await currentProtocolHeaders(address),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  const value = await readJson(response);
  if (
    !response.ok ||
    !isDynamicRecord(value) ||
    !isString(value.serverId) ||
    !isString(value.serverName) ||
    !isString(value.publicKey) ||
    !isString(value.fingerprint)
  ) {
    throw new Error(errorText(value, sourceText("error.remote.requestFailed")));
  }
  return {
    serverId: value.serverId,
    serverName: value.serverName,
    publicKey: value.publicKey,
    fingerprint: value.fingerprint,
  };
}

export async function readDirectCompatibility(address: string): Promise<DirectServerCompatibility> {
  const read = async (protocol: number, capabilities: readonly string[]) => {
    const response = await fetch(directServerUrl(address, TEAM_API_ROUTES.compatibility), {
      cache: "no-store",
      headers: protocolHeaders(protocol, capabilities),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    const value = await readJson(response);
    if (!response.ok) throw new Error(errorText(value, sourceText("error.remote.requestFailed")));
    return value;
  };
  const first = decodeTeamProtocolSupportExpanded(await read(7, TEAM_BOOTSTRAP_CAPABILITIES));
  const negotiated = highestCommonTeamProtocol(TEAM_WEB_CLIENT_PROTOCOL, first.protocol);
  if (negotiated === null) {
    throw new Error(
      sourceText(
        first.protocol.maximum < TEAM_WEB_CLIENT_PROTOCOL.minimum
          ? "error.remote.appUpdateRequired"
          : "error.remote.requestFailed",
      ),
    );
  }
  const support =
    negotiated > 7
      ? decodeTeamProtocolSupportExpanded(await read(negotiated, teamCapabilitiesForProtocol(negotiated)))
      : first;
  return { protocol: negotiated, capabilities: [...support.capabilities], appVersion: support.appVersion ?? null };
}

async function postJson(address: string, path: string, body: Record<string, string>): Promise<ServerJson> {
  const { protocol } = await readDirectCompatibility(address);
  const response = await fetch(directServerUrl(address, path), {
    method: "POST",
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      ...protocolHeaders(protocol, teamCapabilitiesForProtocol(protocol)),
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  const value = await readJson(response);
  if (!response.ok) throw new Error(errorText(value, sourceText("error.remote.requestFailed")));
  return value;
}

function decodeAuth(value: unknown, username: string): DirectServerAuth {
  if (!isDynamicRecord(value) || !isString(value.sessionToken)) throw new Error(sourceText("error.remote.signInAgain"));
  const member = isDynamicRecord(value.member) ? value.member : null;
  const role = member?.role;
  if (role !== "owner" && role !== "admin" && role !== "member")
    throw new Error(sourceText("error.remote.signInAgain"));
  return {
    sessionToken: value.sessionToken,
    memberId: member && isString(member.id) ? member.id : username,
    role,
    username,
  };
}

export interface DirectInvite {
  token: string;
  serverId: string | null;
  fingerprint: string | null;
  apiUrl: string | null;
}

export function parseDirectInvite(value: string): DirectInvite | null {
  const text = value.trim();
  if (!text) return null;
  try {
    const url = new URL(text);
    const canonical = url.protocol === "https:" && url.origin === "https://openbot.run" && url.pathname === "/join";
    const customScheme = url.protocol === "openbot:" && url.hostname === "join";
    if (!canonical && !customScheme) return null;
    const token = url.searchParams.get("invite");
    if (!token) return null;
    return {
      token,
      serverId: url.searchParams.get("server"),
      fingerprint: url.searchParams.get("fingerprint"),
      apiUrl: url.searchParams.get("api"),
    };
  } catch {
    return /^[A-Za-z0-9_-]{16,}$/u.test(text) ? { token: text, serverId: null, fingerprint: null, apiUrl: null } : null;
  }
}

function inviteMatchesServer(invite: DirectInvite, identity: DirectServerIdentity, address: string): boolean {
  if (invite.serverId && invite.serverId !== identity.serverId) return false;
  if (invite.fingerprint && invite.fingerprint !== identity.fingerprint) return false;
  if (invite.apiUrl) {
    try {
      if (new URL(invite.apiUrl).origin !== new URL(address).origin) return false;
    } catch {
      return false;
    }
  }
  return true;
}

export async function joinDirectServer(
  address: string,
  inviteValue: string,
  username: string,
  password: string,
): Promise<{ auth: DirectServerAuth; identity: DirectServerIdentity }> {
  const invite = parseDirectInvite(inviteValue);
  if (!invite) throw new Error(sourceText("error.remote.inviteNotFound"));
  const identity = await readDirectIdentity(address);
  if (!inviteMatchesServer(invite, identity, address)) throw new Error(sourceText("error.remote.inviteHostMismatch"));
  const value = await postJson(address, TEAM_API_ROUTES.join.server, {
    inviteToken: invite.token,
    username,
    password,
  });
  return { auth: decodeAuth(value, username), identity };
}

export async function signInDirectServer(
  address: string,
  username: string,
  password: string,
): Promise<{ auth: DirectServerAuth; identity: DirectServerIdentity }> {
  const identity = await readDirectIdentity(address);
  const value = await postJson(address, TEAM_API_ROUTES.auth.login, { username, password });
  return { auth: decodeAuth(value, username), identity };
}

export async function verifyDirectSession(address: string, token: string): Promise<boolean> {
  const response = await fetch(directServerUrl(address, TEAM_API_ROUTES.me), {
    cache: "no-store",
    headers: { ...(await currentProtocolHeaders(address)), Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (response.status === 401 || response.status === 403) return false;
  if (!response.ok) throw new Error(sourceText("error.remote.requestFailed"));
  return true;
}

export function directSessionInput(
  address: string,
  auth: DirectServerAuth,
  identity: DirectServerIdentity,
): DirectServerSession {
  return {
    address,
    token: auth.sessionToken,
    username: auth.username,
    memberId: auth.memberId,
    role: auth.role,
    serverId: identity.serverId,
    serverName: identity.serverName,
    publicKey: identity.publicKey,
  };
}
