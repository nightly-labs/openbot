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

export interface DirectServerAuth {
  sessionToken: string;
  memberId: string;
  role: "owner" | "admin" | "member";
  username: string;
}

export function normalizeServerAddress(value: string): string | null {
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

export function serverPermissionPattern(address: string): string {
  const url = new URL(address);
  return `${url.protocol}//${url.hostname}/*`;
}

export async function requestServerPermission(address: string): Promise<boolean> {
  return chrome.permissions.request({ origins: [serverPermissionPattern(address)] }).catch(() => false);
}

export async function releaseServerPermission(address: string): Promise<void> {
  await chrome.permissions.remove({ origins: [serverPermissionPattern(address)] }).catch(() => false);
}

export function serverUrl(address: string, path: string): URL {
  return new URL(`${address}${path.startsWith("/") ? path : `/${path}`}`);
}

function protocolHeaders(protocol: number, capabilities: readonly string[]): Record<string, string> {
  return {
    [TEAM_PROTOCOL_VERSION_HEADER]: String(protocol),
    [TEAM_APP_VERSION_HEADER]: chrome.runtime.getManifest().version,
    [TEAM_CLIENT_KIND_HEADER]: "extension",
    ...teamCapabilityHeaders(protocol, capabilities),
  };
}

async function currentProtocolHeaders(address: string): Promise<Record<string, string>> {
  const { protocol } = await readDirectCompatibility(address);
  return protocolHeaders(protocol, teamCapabilitiesForProtocol(protocol));
}

type ServerJson = DynamicRecord | null;

async function readJson(response: Response): Promise<ServerJson> {
  const value = await response.json().catch(() => null);
  return isDynamicRecord(value) ? value : null;
}

function errorText(value: unknown): string | null {
  if (!isDynamicRecord(value)) return null;
  const error = value.error;
  if (isString(error) && error.trim()) return error;
  if (isDynamicRecord(error) && isString(error.message) && error.message.trim()) return error.message;
  return null;
}

export async function readDirectIdentity(address: string): Promise<DirectServerIdentity> {
  const response = await fetch(serverUrl(address, TEAM_API_ROUTES.identity), {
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
    throw new Error(errorText(value) ?? currentText().t("extension.connection.requestFailed"));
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
      headers: protocolHeaders(protocol, capabilities),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    const value = await readJson(response);
    if (!response.ok) throw new Error(errorText(value) ?? currentText().t("extension.connection.requestFailed"));
    return value;
  };
  const first = decodeTeamProtocolSupportExpanded(await read(7, TEAM_BOOTSTRAP_CAPABILITIES));
  const negotiated = highestCommonTeamProtocol(TEAM_WEB_CLIENT_PROTOCOL, first.protocol);
  if (negotiated === null) {
    throw new Error(
      currentText().t(
        first.protocol.maximum < TEAM_WEB_CLIENT_PROTOCOL.minimum
          ? "extension.connection.updateServer"
          : "extension.connection.updateExtension",
        { server: address },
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
  const response = await fetch(serverUrl(address, path), {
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
  if (!response.ok) throw new Error(errorText(value) ?? currentText().t("extension.connection.requestFailed"));
  return value;
}

function decodeAuth(value: unknown, username: string, failure: string): DirectServerAuth {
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
): Promise<DirectServerAuth> {
  const value = await postJson(address, TEAM_API_ROUTES.join.server, { inviteToken, username, password });
  return decodeAuth(value, username, currentText().t("server.join.joinFailed"));
}

export async function signInDirectServer(
  address: string,
  username: string,
  password: string,
): Promise<DirectServerAuth> {
  const value = await postJson(address, TEAM_API_ROUTES.auth.login, { username, password });
  return decodeAuth(value, username, currentText().t("extension.signIn.failed"));
}

export async function verifyDirectSession(address: string, token: string): Promise<boolean> {
  const response = await fetch(serverUrl(address, TEAM_API_ROUTES.me), {
    cache: "no-store",
    headers: { ...(await currentProtocolHeaders(address)), Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (response.status === 401 || response.status === 403) return false;
  if (!response.ok) throw new Error(currentText().t("extension.connection.requestFailed"));
  return true;
}
