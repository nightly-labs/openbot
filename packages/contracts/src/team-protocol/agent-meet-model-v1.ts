import { isDynamicRecord } from "../runtime-values";
import {
  type AdminDecoder,
  adminRoute,
  fields,
  identifier,
  list,
  nullable,
  type OptionalRouteCodec,
  string,
} from "./admin-wire";

export const AGENT_MEET_MODEL_CAPABILITY = "agent-meet-model-v1";
export const MEET_MODEL_ROUTE = "/v1/admin/meet/model";

const request: AdminDecoder = (value) => {
  if (!isDynamicRecord(value) || Object.keys(value).some((key) => key !== "callId" && key !== "modelId"))
    throw new Error("Invalid Meet model request.");
  return fields({ callId: nullable(identifier) }, { modelId: identifier })(value);
};
const response = fields({
  modelId: identifier,
  defaultModelId: identifier,
  available: list(identifier, 64),
  serverModelName: nullable(string(128)),
});

export const AGENT_MEET_MODEL_CODECS: ReadonlyMap<string, OptionalRouteCodec> = new Map([
  [MEET_MODEL_ROUTE, adminRoute(request, response)],
]);
