import { DECISION_MODELS, DECISION_QUESTION_TYPES } from "../ipc-decision-models";
import { isDynamicRecord, isString } from "../runtime-values";
import { adminRoute, boolean, count, fields, list, type OptionalRouteCodec, oneOf, string } from "./admin-wire";
import type { TeamProtocolV2Json } from "./webrtc-framing";

export const HOST_DECISION_MODELS_CAPABILITY = "host-decision-models-v1";

export const HOST_DECISION_MODELS_ROUTES = {
  settings: "/v1/admin/host/decision-models",
  update: "/v1/admin/host/decision-models/update",
  models: "/v1/admin/host/decision-models/models",
  test: "/v1/admin/host/decision-models/test",
} as const;

const ratio = (value: unknown): number => {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0 || value > 1)
    throw new Error("Invalid decision threshold.");
  return value;
};

const settings = fields({
  version: count,
  enabled: boolean,
  provider: string(64),
  model: string(128),
  threshold: ratio,
  timeoutMs: count,
  fallback: oneOf("fail", "text"),
});

const model = fields({
  provider: string(64),
  id: string(128),
  name: string(128),
  questionTypes: list(oneOf(...DECISION_QUESTION_TYPES), 3),
  media: list(oneOf("image", "audio", "video", "pdf"), 4),
  inputPerMillion: ratio,
  privacy: string(200),
});

const json = (value: unknown): TeamProtocolV2Json => {
  if (value === undefined) throw new Error("Invalid decision response.");
  return JSON.parse(JSON.stringify(value));
};

const decisionRequest = (value: unknown): TeamProtocolV2Json => {
  if (!isDynamicRecord(value) || !isString(value.state) || !isDynamicRecord(value.questions))
    throw new Error("Invalid decision request.");
  return json(value);
};

const decisionResponse = (value: unknown): TeamProtocolV2Json => {
  if (!isDynamicRecord(value) || !isString(value.model) || !isDynamicRecord(value.answers))
    throw new Error("Invalid decision response.");
  return json(value);
};

export const HOST_DECISION_MODELS_CODECS: ReadonlyMap<string, OptionalRouteCodec> = new Map([
  [HOST_DECISION_MODELS_ROUTES.settings, adminRoute(fields({}), settings)],
  [HOST_DECISION_MODELS_ROUTES.update, adminRoute(settings, settings)],
  [HOST_DECISION_MODELS_ROUTES.models, adminRoute(fields({}), list(model, DECISION_MODELS.length + 32))],
  [HOST_DECISION_MODELS_ROUTES.test, adminRoute(decisionRequest, decisionResponse)],
]);
