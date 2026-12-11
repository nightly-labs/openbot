import { isString } from "../runtime-values";
import {
  type AdminDecoder,
  adminRoute,
  boolean,
  fields,
  identifier,
  nullable,
  type OptionalRouteCodec,
  string,
} from "./admin-wire";
import { OPEN_PROVIDER_ID } from "./provider-aware-codec";

export const AGENT_BACKGROUND_WORKER_CAPABILITY = "agent-background-worker-v1";

export const AGENT_BACKGROUND_WORKER_ROUTES = {
  settings: "/v1/admin/agents/background-worker",
  update: "/v1/admin/agents/background-worker/update",
} as const;

const MODEL = /^[A-Za-z0-9][A-Za-z0-9._:/[\],=-]{0,159}$/u;
const ACCOUNT_ID = /^(?:default|a[0-9a-f]{16})$/u;

const pattern =
  (expression: RegExp): AdminDecoder =>
  (value) => {
    if (!isString(value) || !expression.test(value)) throw new Error("Invalid background worker model.");
    return value;
  };

const workerModel = nullable(
  fields(
    { provider: pattern(OPEN_PROVIDER_ID), model: pattern(MODEL) },
    { providerAccountId: pattern(ACCOUNT_ID), reasoningEffort: string(32) },
  ),
);

const settings: AdminDecoder = fields({
  preferBackgroundTasks: boolean,
  workerModel,
});

export const AGENT_BACKGROUND_WORKER_CODECS: ReadonlyMap<string, OptionalRouteCodec> = new Map([
  [AGENT_BACKGROUND_WORKER_ROUTES.settings, adminRoute(fields({ agentId: identifier }), settings)],
  [
    AGENT_BACKGROUND_WORKER_ROUTES.update,
    adminRoute(fields({ agentId: identifier }, { preferBackgroundTasks: boolean, workerModel }), settings),
  ],
]);
