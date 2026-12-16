import type { IncomingMessage, ServerResponse } from "node:http";
import type { AgentAccessLevel, TeamMemberSummary } from "@openbot/contracts/ipc";
import { type DynamicRecord, isString } from "@openbot/contracts/runtime-values";

export type RouteOutcome = "handled" | "unmatched";

export interface TeamApiRequestContext {
  readonly request: IncomingMessage;
  readonly response: ServerResponse;
  readonly method: string;
  readonly url: URL;
  readonly protocol: number;
  readonly capabilities: Set<string>;
  readonly member: TeamMemberSummary;
  readonly token: string;
  readonly sessionId: string;
  readonly sessionExpiresAt: string;
  readonly fromChrome: boolean;
  readonly sentMessage: (messageId: string | undefined) => void;
  readonly agentLevel: (agentId: string) => AgentAccessLevel;
  readonly json: (status: number, value: object | null) => RouteOutcome;
  readonly empty: (status: number) => RouteOutcome;
  readonly syncChanged?: (name: string, keys: readonly string[]) => void;
  readonly syncLogChanged?: (name: string) => void;
}

export function countSentMessage<T>(context: TeamApiRequestContext, body: DynamicRecord, result: T): T {
  context.sentMessage(isString(body.clientMessageId) ? body.clientMessageId : undefined);
  return result;
}

export interface AgentRouteTarget {
  readonly agentId: string;
  readonly action: string;
}
