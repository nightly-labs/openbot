import { type DynamicRecord, isDynamicRecord } from "@openbot/contracts/runtime-values";

export class StructuredOutputError extends Error {}

export function extractJsonObject(response: string): DynamicRecord {
  const unfenced = response
    .trim()
    .replace(/^```(?:json)?\s*/u, "")
    .replace(/\s*```$/u, "")
    .trim();
  const whole = parsedRecord(unfenced);
  if (whole) return whole;
  let firstEmpty: DynamicRecord | null = null;
  for (let start = unfenced.indexOf("{"); start >= 0; start = unfenced.indexOf("{", start + 1)) {
    const candidate = balancedObject(unfenced, start);
    if (candidate === null && start === 0) break;
    const parsed = candidate === null ? null : parsedRecord(candidate);
    if (parsed && (start === 0 || Object.keys(parsed).length > 0)) return parsed;
    firstEmpty ??= parsed;
  }
  if (firstEmpty) return firstEmpty;
  throw new StructuredOutputError("The provider returned no JSON object.");
}

function parsedRecord(candidate: string): DynamicRecord | null {
  try {
    const parsed = JSON.parse(candidate);
    return isDynamicRecord(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function balancedObject(value: string, start: number): string | null {
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let index = start; index < value.length; index += 1) {
    const character = value[index];
    if (inString) {
      if (escaped) escaped = false;
      else if (character === "\\") escaped = true;
      else if (character === '"') inString = false;
      continue;
    }
    if (character === '"') inString = true;
    else if (character === "{") depth += 1;
    else if (character === "}") {
      depth -= 1;
      if (depth === 0) return value.slice(start, index + 1);
    }
  }
  return null;
}
