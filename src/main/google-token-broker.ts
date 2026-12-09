import { GOOGLE_CLIENT_ID_PATTERN, GOOGLE_OAUTH_TOKEN_PATH } from "@openbot/contracts/signal-protocol/google-oauth";
import { sourceText } from "@openbot/i18n/source";
import { Effect } from "effect";
import type { GoogleSignIn, GoogleTokenBroker } from "../backend/google-mcp-sign-in";
import { GoogleMcpUsage } from "../backend/google-mcp-usage";

const GOOGLE_CLIENT_ID = "377728991172-kkk4955ok8li6dbav7al3pdu3cs55nft.apps.googleusercontent.com";

export type GoogleHostRefusal = "needs-account" | "unavailable";

export interface GoogleHost {
  available: () => boolean;
  prepare: () => Effect.Effect<"ready" | GoogleHostRefusal>;
  ticket: (signal: AbortSignal) => Promise<{ ticket: string; signalUrl: string } | GoogleHostRefusal>;
}

export function googleSignIn(host: GoogleHost, env: NodeJS.ProcessEnv = process.env): GoogleSignIn | null {
  const clientId = env.OPENBOT_GOOGLE_CLIENT_ID?.trim() || GOOGLE_CLIENT_ID;
  if (!GOOGLE_CLIENT_ID_PATTERN.test(clientId)) return null;
  return {
    clientId,
    broker: googleTokenBroker(host),
    available: host.available,
    prepare: () =>
      host
        .prepare()
        .pipe(Effect.flatMap((state) => (state === "ready" ? Effect.void : Effect.fail(googleHostError(state))))),
    usage: new GoogleMcpUsage(),
  };
}

function googleHostError(refusal: GoogleHostRefusal): Error {
  return new Error(
    sourceText(
      refusal === "needs-account" ? "error.backend.googleSignInNeedsAccount" : "error.backend.googleSignInUnavailable",
    ),
  );
}

function googleTokenBroker(host: GoogleHost): GoogleTokenBroker {
  return async (request, signal) => {
    const ticket = await host.ticket(signal).catch(() => "unavailable" as const);
    signal.throwIfAborted();
    if (typeof ticket === "string") throw googleHostError(ticket);
    return fetch(googleTokenUrl(ticket.signalUrl), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        Authorization: `Bearer ${ticket.ticket}`,
      },
      body: JSON.stringify(request),
      redirect: "error",
      signal,
    });
  };
}

function googleTokenUrl(signalUrl: string): string {
  const url = new URL(signalUrl);
  url.protocol = url.protocol === "ws:" ? "http:" : "https:";
  url.pathname = GOOGLE_OAUTH_TOKEN_PATH;
  url.search = "";
  url.hash = "";
  return url.toString();
}
