import { INPUT_LIMITS } from "./input-limits";
import { isBoolean, isDynamicRecord, isString } from "./runtime-values";

export interface HostSharedInstructions {
  enabled: boolean;
  aboutUser: string;
  rules: string;
}

export const EMPTY_HOST_SHARED_INSTRUCTIONS: HostSharedInstructions = { enabled: false, aboutUser: "", rules: "" };

export function isSharedInstructionsText(value: unknown): value is string {
  return isString(value) && value.length <= INPUT_LIMITS.sharedInstructionsText;
}

export function decodeHostSharedInstructions(value: unknown): HostSharedInstructions {
  if (
    !isDynamicRecord(value) ||
    !isBoolean(value.enabled) ||
    !isSharedInstructionsText(value.aboutUser) ||
    !isSharedInstructionsText(value.rules)
  )
    throw new Error("Invalid shared instructions.");
  return { enabled: value.enabled, aboutUser: value.aboutUser, rules: value.rules };
}
