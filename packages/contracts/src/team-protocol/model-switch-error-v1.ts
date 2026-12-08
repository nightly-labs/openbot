import { isIdentifier } from "../ipc-bounded-values";
import { isDynamicRecord, isString } from "../runtime-values";

export const MODEL_SWITCH_ERROR_CAPABILITY = "model-switch-error-v1";
export const MODEL_SWITCH_ERROR_MODEL_LIMIT = 512;
export const MODEL_SWITCH_ERROR_REASON_LIMIT = 4_000;

export type ModelSwitchErrorEvent = { type: "model-switch-error"; agentId: string; model: string; reason: string };

export function isModelSwitchErrorEvent(value: unknown): value is ModelSwitchErrorEvent {
  return (
    isDynamicRecord(value) &&
    value.type === "model-switch-error" &&
    isIdentifier(value.agentId) &&
    isString(value.model) &&
    value.model.length > 0 &&
    value.model.length <= MODEL_SWITCH_ERROR_MODEL_LIMIT &&
    isString(value.reason) &&
    value.reason.length > 0 &&
    value.reason.length <= MODEL_SWITCH_ERROR_REASON_LIMIT
  );
}

export function modelSwitchErrorEvent(input: unknown): ModelSwitchErrorEvent | null {
  if (!isDynamicRecord(input) || input.type !== "model-switch-error") return null;
  if (!isModelSwitchErrorEvent(input)) throw new Error("Invalid model switch error event.");
  return { type: "model-switch-error", agentId: input.agentId, model: input.model, reason: input.reason };
}
