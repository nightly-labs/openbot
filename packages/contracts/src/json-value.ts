import { isDynamicRecord } from "./runtime-values";

interface JsonObject {
  [key: string]: JsonValue;
}

type JsonValue = null | boolean | number | string | JsonValue[] | JsonObject;

export const parseJsonValue: (text: string) => JsonValue = JSON.parse;

export function parseJsonObject(text: string): JsonObject {
  const value = parseJsonValue(text);
  if (!isDynamicRecord(value)) throw new Error("Invalid JSON object.");
  return value;
}

export function copyJsonValue(value: unknown): JsonValue {
  return parseJsonValue(JSON.stringify(value));
}

export function copyJsonArray(value: readonly unknown[]): JsonValue[] {
  const copy = copyJsonValue(value);
  if (!Array.isArray(copy)) throw new Error("Invalid JSON array.");
  return copy;
}
