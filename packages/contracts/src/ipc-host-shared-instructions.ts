import { INPUT_LIMITS } from "./input-limits";
import { isDynamicRecord, isString } from "./runtime-values";

export interface HostSharedInstructions {
  aboutUser: string;
  rules: string;
}

export const EMPTY_HOST_SHARED_INSTRUCTIONS: HostSharedInstructions = { aboutUser: "", rules: "" };

export function isSharedInstructionsText(value: unknown): value is string {
  return isString(value) && value.length <= INPUT_LIMITS.sharedInstructionsText;
}

export function decodeHostSharedInstructions(value: unknown): HostSharedInstructions {
  if (!isDynamicRecord(value) || !isSharedInstructionsText(value.aboutUser) || !isSharedInstructionsText(value.rules))
    throw new Error("Invalid shared instructions.");
  return { aboutUser: value.aboutUser, rules: value.rules };
}
