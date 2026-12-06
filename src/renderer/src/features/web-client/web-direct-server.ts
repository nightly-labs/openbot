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
import { currentText } from "@openbot/ui/text";

const REQUEST_TIMEOUT_MS = 20_000;
const BOOTSTRAP_PROTOCOL = 7;
const SERVER_ADDRESS_KEY = "openbot.web.server-address.v1";
const DIRECT_SESSION_KEY = "openbot.web.direct-session.v1";

export const WEB_CLIENT_APP_VERSION = "web";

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
}

export function normalizeServerAddress(value: string): string | null {
  const text = value.trim();
  if (!text) return null;
  try {
    const url = new URL(text);
    if ((url.protocol !== "http:" && url.protocol !== "https:") || url.username || url.password) return null;
    return url.origin;
  } catch {
    return null;
  }
}

export function serverUrl(address: string, path: string): URL {
  return new URL(`${address}${path.startsWith("/") ? path : `/${path}`}`);
}

export function directProtocolHeaders(protocol: number, capabilities: readonly string[]): Record<string, string> {
  return {
    [TEAM_PROTOCOL_VERSION_HEADER]: String(protocol),
    [TEAM_APP_VERSION_HEADER]: WEB_CLIENT_APP_VERSION,
    [TEAM_CLIENT_KIND_HEADER]: "web",
    ...teamCapabilityHeaders(protocol, capabilities),
  };
}

async function readJson(response: Response): Promise<DynamicRecord | null> {
  const value: DynamicRecord | null = await response.json().catch(() => null);
  return isDynamicRecord(value) ? value : null;
}

export function directErrorText(value: unknown): string | null {
  if (!isDynamicRecord(value)) return null;
  const error = value.error;
  if (isString(error) && error.trim()) return error;
  if (isDynamicRecord(error) && isString(error.message) && error.message.trim()) return error.message;
  return null;
}

export async function readDirectIdentity(address: string): Promise<DirectServerIdentity> {
  const response = await fetch(serverUrl(address, TEAM_API_ROUTES.identity), {
    cache: "no-store",
    headers: directProtocolHeaders(
      TEAM_WEB_CLIENT_PROTOCOL.minimum,
      teamCapabilitiesForProtocol(TEAM_WEB_CLIENT_PROTOCOL.minimum),
    ),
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
    throw new Error(directErrorText(value) ?? currentText().t("webClient.error.requestFailed"));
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
    const response = await fetch(serverUrl(address, TEAM_API_ROUTES.compatibility), {
      cache: "no-store",
      headers: directProtocolHeaders(protocol, capabilities),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    const value = await readJson(response);
    if (!response.ok) throw new Error(directErrorText(value) ?? currentText().t("webClient.error.requestFailed"));
    return decodeTeamProtocolSupportExpanded(value);
  };
  const first = await read(BOOTSTRAP_PROTOCOL, TEAM_BOOTSTRAP_CAPABILITIES);
  const negotiated = highestCommonTeamProtocol(TEAM_WEB_CLIENT_PROTOCOL, first.protocol);
  if (negotiated === null) throw new Error(currentText().t("webClient.error.incompatible"));
  const support =
    negotiated > BOOTSTRAP_PROTOCOL ? await read(negotiated, teamCapabilitiesForProtocol(negotiated)) : first;
  return { protocol: negotiated, capabilities: [...support.capabilities], appVersion: support.appVersion ?? null };
}

async function postJson(address: string, path: string, body: Record<string, string>): Promise<DynamicRecord | null> {
  const { protocol, capabilities } = await readDirectCompatibility(address);
  const response = await fetch(serverUrl(address, path), {
    method: "POST",
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      ...directProtocolHeaders(protocol, capabilities),
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  const value = await readJson(response);
  if (!response.ok) throw new Error(directErrorText(value) ?? currentText().t("webClient.error.requestFailed"));
  return value;
}

function decodeAuth(
  value: unknown,
  username: string,
  failure: string,
): {
  sessionToken: string;
  memberId: string;
  role: "owner" | "admin" | "member";
  username: string;
} {
  if (!isDynamicRecord(value) || !isString(value.sessionToken)) throw new Error(failure);
  const member = isDynamicRecord(value.member) ? value.member : null;
  const role = member?.role;
  if (role !== "owner" && role !== "admin" && role !== "member") throw new Error(failure);
  return {
    sessionToken: value.sessionToken,
    memberId: member && isString(member.id) ? member.id : username,
    role,
    username,
  };
}

export async function joinDirectServer(
  address: string,
  inviteToken: string,
  username: string,
  password: string,
): Promise<{ sessionToken: string; memberId: string; role: "owner" | "admin" | "member"; username: string }> {
  const value = await postJson(address, TEAM_API_ROUTES.join.server, { inviteToken, username, password });
  return decodeAuth(value, username, currentText().t("server.join.joinFailed"));
}

export async function signInDirectServer(
  address: string,
  username: string,
  password: string,
): Promise<{ sessionToken: string; memberId: string; role: "owner" | "admin" | "member"; username: string }> {
  const value = await postJson(address, TEAM_API_ROUTES.auth.login, { username, password });
  return decodeAuth(value, username, currentText().t("webClient.login.failed"));
}

export async function verifyDirectSession(address: string, token: string): Promise<boolean> {
  const { protocol, capabilities } = await readDirectCompatibility(address);
  const response = await fetch(serverUrl(address, TEAM_API_ROUTES.me), {
    cache: "no-store",
    headers: { ...directProtocolHeaders(protocol, capabilities), Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (response.status === 401 || response.status === 403) return false;
  if (!response.ok) throw new Error(currentText().t("webClient.error.requestFailed"));
  return true;
}

export function readDirectServerAddress(): string | null {
  try {
    const value = window.localStorage.getItem(SERVER_ADDRESS_KEY);
    return value ? normalizeServerAddress(value) : null;
  } catch {
    return null;
  }
}

export function saveDirectServerAddress(address: string): void {
  try {
    window.localStorage.setItem(SERVER_ADDRESS_KEY, address);
  } catch {}
}

export function clearDirectServerAddress(): void {
  try {
    window.localStorage.removeItem(SERVER_ADDRESS_KEY);
  } catch {}
}

export function readDirectSession(): DirectServerSession | null {
  try {
    const value = JSON.parse(window.localStorage.getItem(DIRECT_SESSION_KEY) ?? "null");
    if (
      !isDynamicRecord(value) ||
      !isString(value.address) ||
      !isString(value.token) ||
      !isString(value.username) ||
      !isString(value.memberId) ||
      !isString(value.serverId) ||
      !isString(value.serverName) ||
      (value.role !== "owner" && value.role !== "admin" && value.role !== "member")
    ) {
      return null;
    }
    const address = normalizeServerAddress(value.address);
    if (!address) return null;
    return {
      address,
      token: value.token,
      username: value.username,
      memberId: value.memberId,
      role: value.role,
      serverId: value.serverId,
      serverName: value.serverName,
    };
  } catch {
    return null;
  }
}

export function saveDirectSession(session: DirectServerSession): void {
  try {
    window.localStorage.setItem(DIRECT_SESSION_KEY, JSON.stringify(session));
  } catch {}
}

export function clearDirectSession(): void {
  try {
    window.localStorage.removeItem(DIRECT_SESSION_KEY);
  } catch {}
}
