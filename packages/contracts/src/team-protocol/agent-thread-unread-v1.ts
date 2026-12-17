import { adminRoute, count, empty, fields, identifier, list, nullable, type OptionalRouteCodec } from "./admin-wire";
import { AGENT_THREAD_READS_LIMIT } from "./agent-thread-reads-v1";

export const AGENT_THREAD_UNREAD_CAPABILITY = "agent-thread-unread-v1";
export const AGENT_THREAD_UNREAD_ROUTE = "/v1/agent-threads/unread";
export const AGENT_THREAD_UNREAD_AGENT_LIMIT = 1000;

const readState = fields({
  taskId: identifier,
  unreadCount: count,
  firstUnreadMessageId: nullable(identifier),
  throughMessageId: nullable(identifier),
});

const agentUnread = fields({ agentId: identifier, reads: list(readState, AGENT_THREAD_READS_LIMIT) });

export const AGENT_THREAD_UNREAD_CODECS: ReadonlyMap<string, OptionalRouteCodec> = new Map([
  [
    AGENT_THREAD_UNREAD_ROUTE,
    adminRoute(empty, fields({ agents: list(agentUnread, AGENT_THREAD_UNREAD_AGENT_LIMIT) })),
  ],
]);
