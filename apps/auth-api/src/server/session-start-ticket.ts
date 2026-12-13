import { isString } from "@openbot/contracts/runtime-values";
import { Effect } from "effect";
import type { RemoteControlPlane } from "./remote-control-plane";

export interface SessionStartTicketBindings {
  readonly SESSION_START_TICKET?: string;
}

export function sessionStartTicketOn(bindings: SessionStartTicketBindings): boolean {
  return bindings.SESSION_START_TICKET?.trim() === "on";
}

export type SessionStartRemote = Pick<
  RemoteControlPlane,
  "startSession" | "findSignedInSession" | "issueSignedInSessionTicket"
>;

export interface SessionStartInput {
  readonly userId: string;
  readonly hostId: string;
  readonly authSessionHash: string;
  readonly clientPublicKey: unknown;
  readonly boundToAuthSession: boolean;
  readonly ticketOn: boolean;
}

const issueStartTicket = Effect.fn("SessionStartTicket.issue")(function* (
  remote: SessionStartRemote,
  input: SessionStartInput & { readonly sessionId: string; readonly clientPublicKey: string },
) {
  const signedIn = yield* remote.findSignedInSession({
    authSessionHash: input.authSessionHash,
    sessionId: input.sessionId,
    boundToAuthSession: input.boundToAuthSession,
  });
  if (!signedIn) return null;
  const { ticket, expiresAt, signalUrl } = yield* remote.issueSignedInSessionTicket(signedIn, input.clientPublicKey);
  return { ticket, expiresAt, signalUrl };
});

export const startSessionWithTicket = Effect.fn("SessionStartTicket.start")(function* (
  remote: SessionStartRemote,
  input: SessionStartInput,
) {
  const started = yield* remote.startSession(input.userId, input.hostId, input.authSessionHash);
  const clientPublicKey = input.clientPublicKey;
  if (!input.ticketOn || !isString(clientPublicKey)) return started;
  const sessionTicket = yield* issueStartTicket(remote, {
    ...input,
    sessionId: started.sessionId,
    clientPublicKey,
  }).pipe(Effect.catch(() => Effect.succeed(null)));
  return sessionTicket ? { ...started, sessionTicket } : started;
});
