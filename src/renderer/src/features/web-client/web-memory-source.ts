import { type AgentEvent, agentMemoryAppConfig, type TeamRealtimeEvent } from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { runTeamEffect } from "@openbot/team-client";
import {
  readAgentMemorySource,
  saveMcpServer,
  type TeamAdminRequestError,
  testMcpServer,
  updateAgentMemorySource,
} from "@openbot/team-client/team-admin-requests";
import type { TeamApiRequest } from "@openbot/team-client/team-api-requests";
import type {
  AgentMemorySourceApi,
  AgentMemorySourceRelay,
  SelfHostedMemorySourceConnection,
} from "@openbot/ui/features/conversation/AgentMemorySource";
import { Effect } from "effect";
import { memorySourceChanges } from "../conversation/memory-source-port";
import { webMcpRelay } from "./web-mcp-relay";

type HostEvents = (listener: (event: AgentEvent | TeamRealtimeEvent) => void) => () => void;

export function webMemorySourceApi(
  request: () => TeamApiRequest,
  onHostEvent?: HostEvents,
  hostedReturn?: () => boolean,
  selfHosted?: () => boolean,
): AgentMemorySourceApi {
  const run = <T>(effect: Effect.Effect<T, TeamAdminRequestError>) =>
    runTeamEffect(effect.pipe(Effect.mapError((error) => error.cause)));
  const waiting = new Map<string, (relay: AgentMemorySourceRelay | null) => void>();
  const relay = webMcpRelay((url, page) => {
    waiting.get(url)?.(
      page
        ? {
            page,
            open: () => relay.open(url),
            paste: (address) => relay.paste(url, address),
            cancel: () => relay.cancel(url),
          }
        : null,
    );
  }, hostedReturn);
  const connectSelfHosted = async (
    app: Parameters<NonNullable<AgentMemorySourceApi["connectSelfHosted"]>>[0],
    agentId: string,
    connection: SelfHostedMemorySourceConnection,
  ) => {
    const config = agentMemoryAppConfig(app, agentId, {
      url: connection.url,
      apiKey: connection.apiKey,
    });
    if (connection.keepApiKey) return config.id;
    const result = await run(testMcpServer(request(), { config }));
    if (connection.isCancelled?.()) return config.id;
    if (result.error !== null) throw new Error(result.error.trim() || sourceText("error.backend.mcpAccessUnconfirmed"));
    await run(saveMcpServer(request(), { config }));
    return config.id;
  };
  return {
    read: (agentId) => run(readAgentMemorySource(request(), agentId)),
    update: (input) => run(updateAgentMemorySource(request(), input)),
    signIn: async (app, agentId, onRelay) => {
      const config = agentMemoryAppConfig(app, agentId);
      const show = onRelay ?? (() => undefined);
      waiting.set(config.url, show);
      try {
        const result = await relay.signIn(request(), config);
        if (!result) throw new Error(sourceText("error.mcp.signInOnHost"));
        if (result.error !== null)
          throw new Error(result.error.trim() || sourceText("error.backend.mcpAccessUnconfirmed"));
      } finally {
        if (waiting.get(config.url) === show) waiting.delete(config.url);
        show(null);
      }
      await run(saveMcpServer(request(), { config }));
      return config.id;
    },
    get connectSelfHosted() {
      return selfHosted?.() === true ? connectSelfHosted : undefined;
    },
    cancelSignIn: (app, agentId) => relay.cancel(agentMemoryAppConfig(app, agentId).url),
    ...(onHostEvent
      ? {
          subscribe: (agentId: string, listener: () => void) => {
            const changed = memorySourceChanges(agentId, listener);
            return onHostEvent((event) => {
              if (event.type === "agents-changed") changed(event.agents);
            });
          },
        }
      : {}),
  };
}
