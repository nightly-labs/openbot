import { parseJsonValue } from "../json-value";
import { isDynamicRecord, isNumber, isString } from "../runtime-values";

export const REMOTE_TICKET_AUDIENCE = "openbot-remote";

export const REMOTE_TICKET_PROTOCOL_VERSION = 2;

export type RemoteRole = "host" | "owner" | "admin" | "member" | "peer";

export type RemoteMemberRole = Exclude<RemoteRole, "host" | "peer">;

export type RemoteClientRole = Exclude<RemoteRole, "host">;

export interface RemoteTicketClaims {
  aud: typeof REMOTE_TICKET_AUDIENCE;
  jti: string;
  sessionId: string;
  hostId: string;
  userId: string;
  membershipId: string;
  role: RemoteRole;
  authEpoch: number;
  protocolMinimum: number;
  protocolMaximum: number;
  sessionExpiresAt: number;
  clientPublicKey?: string;
  peerHostId?: string;
  signal?: string;
  googleMcpDailyUnits?: number;
  iat: number;
  exp: number;
}

export function ticketNamesSignalHome(ticket: string): boolean {
  return ticketSignalHome(ticket) !== null;
}

export function ticketSignalHome(ticket: string): string | null {
  return unverifiedTicketClaims(ticket)?.signal ?? null;
}

export function ticketExpiresAtMs(ticket: string): number | null {
  return unverifiedTicketClaims(ticket)?.expiresAtMs ?? null;
}

interface UnverifiedTicketClaims {
  signal: string | null;
  expiresAtMs: number | null;
}

function unverifiedTicketClaims(ticket: string): UnverifiedTicketClaims | null {
  const payload = ticket.split(".")[1];
  if (!payload) return null;
  const base64 = payload.replaceAll("-", "+").replaceAll("_", "/");
  try {
    const claims = parseJsonValue(atob(base64 + "=".repeat((4 - (base64.length % 4)) % 4)));
    if (!isDynamicRecord(claims)) return null;
    return {
      signal: isString(claims.signal) ? claims.signal : null,
      expiresAtMs: isNumber(claims.exp) && Number.isFinite(claims.exp) ? claims.exp * 1000 : null,
    };
  } catch {
    return null;
  }
}
