import { adminRoute, empty, fields, identifier, type OptionalRouteCodec } from "./admin-wire";

export const CONTEXT_COMPACTION_STOP_CAPABILITY = "context-compaction-stop-v1";

export const CONTEXT_COMPACTION_STOP_ROUTE = "/v1/agent-context/compaction/stop";

export const CONTEXT_COMPACTION_STOP_CODECS: ReadonlyMap<string, OptionalRouteCodec> = new Map([
  [CONTEXT_COMPACTION_STOP_ROUTE, adminRoute(fields({ agentId: identifier, compactionId: identifier }), empty)],
]);
