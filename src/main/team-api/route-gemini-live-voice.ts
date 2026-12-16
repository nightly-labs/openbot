import {
  canAdministerServer,
  type GeminiLiveAsk,
  type GeminiLiveEvent,
  type GeminiLiveSession,
} from "@openbot/contracts/ipc";
import {
  decodeGeminiLiveVoiceAsk,
  decodeGeminiLiveVoiceKey,
  decodeGeminiLiveVoiceStart,
  decodeGeminiLiveVoiceStop,
  GEMINI_LIVE_VOICE_CAPABILITY,
  GEMINI_LIVE_VOICE_EVENT,
  GEMINI_LIVE_VOICE_LIMITS,
  GEMINI_LIVE_VOICE_ROUTES,
  type GeminiLiveVoiceEvent,
} from "@openbot/contracts/team-protocol/gemini-live-voice-v1";
import { matchingSourceKeys, sourceText } from "@openbot/i18n/source";
import { redactText } from "@openbot/logging";
import type { Effect } from "effect";
import type { LiveVoiceOwner } from "../../backend/agent/live-voice";
import { runCauseEffect } from "../../backend/effect-boundary";
import type { TeamApiAgents } from "./dependencies";
import { HttpError } from "./http-error";
import type { RouteOutcome, TeamApiRequestContext } from "./request-context";
import { memberSender, readJson, requireAdmin, requireAgentLevel } from "./request-helpers";
import type { TeamLiveVoiceSessions } from "./route-live-voice";

export interface TeamApiGeminiLiveVoice {
  available(): boolean;
  setKey(key: string | null): Effect.Effect<void, { readonly cause: unknown }>;
  start(agentId: string, owner: LiveVoiceOwner | null): Effect.Effect<GeminiLiveSession, { readonly cause: unknown }>;
  ask(input: GeminiLiveAsk, memberId: string | null): Effect.Effect<void, { readonly cause: unknown }>;
  stop(sessionId: string, memberId: string | null): Effect.Effect<void>;
  subscribe(listener: (event: GeminiLiveEvent, memberId: string | null) => void): () => void;
}

const ROUTES: ReadonlySet<string> = new Set(Object.values(GEMINI_LIVE_VOICE_ROUTES));

export function geminiLiveVoiceWireEvent(event: GeminiLiveEvent): GeminiLiveVoiceEvent {
  return event.type === "answer"
    ? {
        type: GEMINI_LIVE_VOICE_EVENT,
        kind: "answer",
        sessionId: event.sessionId,
        callId: event.callId,
        success: event.success,
        text: event.text.slice(0, GEMINI_LIVE_VOICE_LIMITS.answer),
      }
    : {
        type: GEMINI_LIVE_VOICE_EVENT,
        kind: "ended",
        sessionId: event.sessionId,
        error: event.error === null ? null : event.error.slice(0, GEMINI_LIVE_VOICE_LIMITS.reason),
      };
}

export function geminiLiveEventFromWire(event: GeminiLiveVoiceEvent): GeminiLiveEvent {
  return event.kind === "answer"
    ? { type: "answer", sessionId: event.sessionId, callId: event.callId, success: event.success, text: event.text }
    : { type: "ended", sessionId: event.sessionId, error: event.error };
}

export interface GeminiLiveVoiceRouteOptions {
  geminiLive: TeamApiGeminiLiveVoice | undefined;
  agents: Pick<TeamApiAgents, "listAgents">;
  hiddenAgentIds: ReadonlySet<string>;
  sessions: TeamLiveVoiceSessions;
  hasEventConnection(teamSessionId: string, memberId: string): boolean;
}

function decoded<T>(decode: () => T): T {
  try {
    return decode();
  } catch {
    throw new HttpError(400, sourceText("error.team.requestFailed"));
  }
}

async function userFacing<T>(run: Promise<T>): Promise<T> {
  try {
    return await run;
  } catch (error) {
    if (error instanceof Error && matchingSourceKeys(error.message).length > 0)
      throw new HttpError(409, redactText(error.message));
    throw error;
  }
}

export async function routeGeminiLiveVoice(
  context: TeamApiRequestContext,
  options: GeminiLiveVoiceRouteOptions,
): Promise<RouteOutcome> {
  const { method, url, capabilities, request, json, member, sessionId } = context;
  if (method !== "POST" || !ROUTES.has(url.pathname)) return "unmatched";
  const geminiLive = options.geminiLive;
  if (!geminiLive || !capabilities.has(GEMINI_LIVE_VOICE_CAPABILITY))
    throw new HttpError(400, sourceText("error.team.geminiLiveVoiceUnsupported"));
  const body = await readJson(request);
  switch (url.pathname) {
    case GEMINI_LIVE_VOICE_ROUTES.status:
      return json(200, { available: geminiLive.available() });
    case GEMINI_LIVE_VOICE_ROUTES.key: {
      requireAdmin(member);
      const key = decoded(() => decodeGeminiLiveVoiceKey(body));
      await userFacing(runCauseEffect(geminiLive.setKey(key)));
      return json(200, { available: geminiLive.available() });
    }
    case GEMINI_LIVE_VOICE_ROUTES.stop: {
      const voiceSessionId = decoded(() => decodeGeminiLiveVoiceStop(body));
      await runCauseEffect(geminiLive.stop(voiceSessionId, member.id));
      return json(200, {});
    }
    case GEMINI_LIVE_VOICE_ROUTES.ask: {
      const input = decoded(() => decodeGeminiLiveVoiceAsk(body));
      await userFacing(runCauseEffect(geminiLive.ask(input, member.id)));
      return json(200, {});
    }
  }
  const agentId = decoded(() => decodeGeminiLiveVoiceStart(body));
  if (options.hiddenAgentIds.has(agentId) || !options.agents.listAgents().some((agent) => agent.id === agentId))
    throw new HttpError(404, sourceText("error.team.agentNotFound"));
  requireAgentLevel(context, agentId, "chat");
  if (!options.hasEventConnection(sessionId, member.id))
    throw new HttpError(409, sourceText("error.voice.live.disconnected"));
  const session = await userFacing(
    runCauseEffect(
      geminiLive.start(agentId, {
        memberId: member.id,
        sender: memberSender(member),
        privileged: canAdministerServer(member.role),
      }),
    ),
  );
  if (!options.hasEventConnection(sessionId, member.id)) {
    await runCauseEffect(geminiLive.stop(session.sessionId, member.id));
    throw new HttpError(409, sourceText("error.voice.live.disconnected"));
  }
  options.sessions.add(session.sessionId, member.id, agentId, sessionId);
  return json(200, session);
}
