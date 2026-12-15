import {
  type DecisionModelOption,
  type DecisionResponse,
  decodeHostDecisionSettings,
  type HostDecisionSettings,
  isDecisionModelOption,
  isDecisionResponse,
} from "@openbot/contracts/ipc";

export function decodeDecisionSettings(value: unknown): HostDecisionSettings {
  return decodeHostDecisionSettings(value);
}

export function decodeDecisionModels(value: unknown): DecisionModelOption[] {
  if (!Array.isArray(value) || !value.every(isDecisionModelOption)) throw new Error("Invalid decision models.");
  return value;
}

export function decodeDecisionResponse(value: unknown): DecisionResponse {
  if (!isDecisionResponse(value)) throw new Error("Invalid decision response.");
  return value;
}
