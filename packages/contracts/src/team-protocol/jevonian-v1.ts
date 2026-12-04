import {
  type ClearJevonianLogsInput,
  type ClearJevonianLogsResult,
  decodeJevonianJson,
  encodeJevonianJson,
  type JevonianLogsResponse,
  type JevonianStateSnapshot,
  type QueryJevonianLogsInput,
  type SimulateJevonianInput,
  type SimulateJevonianResult,
  type TestJevonianDecisionInput,
  type TestJevonianDecisionResult,
  type UpdateAgentJevonianConfigInput,
  type UpdateJevonianConfigInput,
} from "../jevonian";
import { adminRoute, type AdminDecoder, type OptionalRouteCodec } from "./admin-wire";

export const AGENT_JEVONIAN_CAPABILITY = "agent-jevonian-v1";

export const JEVONIAN_ROUTES = {
  state: "/v1/admin/jevonian/state",
  updateConfig: "/v1/admin/jevonian/config/update",
  updateAgentConfig: "/v1/admin/jevonian/agent/update",
  logs: "/v1/admin/jevonian/logs",
  clearLogs: "/v1/admin/jevonian/logs/clear",
  simulate: "/v1/admin/jevonian/simulate",
  testDecision: "/v1/admin/jevonian/decision/test",
} as const;

const passthrough =
  <T>(): AdminDecoder =>
  (value) =>
    encodeJevonianJson(decodeJevonianJson<T>(value));

export const JEVONIAN_CODECS: ReadonlyMap<string, OptionalRouteCodec> = new Map([
  [JEVONIAN_ROUTES.state, adminRoute(passthrough<Record<string, never>>(), passthrough<JevonianStateSnapshot>())],
  [
    JEVONIAN_ROUTES.updateConfig,
    adminRoute(passthrough<UpdateJevonianConfigInput>(), passthrough<JevonianStateSnapshot>()),
  ],
  [
    JEVONIAN_ROUTES.updateAgentConfig,
    adminRoute(passthrough<UpdateAgentJevonianConfigInput>(), passthrough<JevonianStateSnapshot>()),
  ],
  [JEVONIAN_ROUTES.logs, adminRoute(passthrough<QueryJevonianLogsInput>(), passthrough<JevonianLogsResponse>())],
  [
    JEVONIAN_ROUTES.clearLogs,
    adminRoute(passthrough<ClearJevonianLogsInput>(), passthrough<ClearJevonianLogsResult>()),
  ],
  [JEVONIAN_ROUTES.simulate, adminRoute(passthrough<SimulateJevonianInput>(), passthrough<SimulateJevonianResult>())],
  [
    JEVONIAN_ROUTES.testDecision,
    adminRoute(passthrough<TestJevonianDecisionInput>(), passthrough<TestJevonianDecisionResult>()),
  ],
]);
