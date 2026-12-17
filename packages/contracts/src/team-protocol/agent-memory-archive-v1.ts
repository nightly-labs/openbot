import {
  adminRoute,
  empty,
  fields,
  identifier,
  list,
  nullable,
  type OptionalRouteCodec,
  oneOf,
  string,
} from "./admin-wire";

export const AGENT_MEMORY_ARCHIVE_CAPABILITY = "agent-memory-archive-v1";
export const AGENT_MEMORY_ARCHIVED_PAGE_ROUTE = "/v1/agent-memories/archived";
export const AGENT_MEMORY_ARCHIVE_ROUTE = "/v1/agent-memories/archive";
export const AGENT_MEMORY_RESTORE_ROUTE = "/v1/agent-memories/restore";
export const AGENT_MEMORY_ARCHIVED_PAGE_SIZE = 256;

const memoryTarget = fields({ agentId: identifier, memoryId: identifier });

export const AGENT_MEMORY_ARCHIVE_CODECS: ReadonlyMap<string, OptionalRouteCodec> = new Map([
  [
    AGENT_MEMORY_ARCHIVED_PAGE_ROUTE,
    adminRoute(
      fields({ agentId: identifier, after: nullable(identifier) }),
      fields({
        memories: list(
          fields(
            {
              id: identifier,
              agentId: identifier,
              text: string(500),
              origin: oneOf("automatic", "manual"),
              sourceTurnId: nullable(identifier),
              createdAt: string(64),
              updatedAt: string(64),
              archivedAt: string(64),
            },
            { site: string(253) },
          ),
          AGENT_MEMORY_ARCHIVED_PAGE_SIZE,
        ),
        nextCursor: nullable(identifier),
      }),
    ),
  ],
  [AGENT_MEMORY_ARCHIVE_ROUTE, adminRoute(memoryTarget, empty)],
  [AGENT_MEMORY_RESTORE_ROUTE, adminRoute(memoryTarget, empty)],
]);
