import { type DynamicRecord, isBoolean, isDynamicRecord, isString } from "@openbot/contracts/runtime-values";

export interface ToolListRepair {
  tools: unknown[];
  repaired: string[];
  dropped: string[];
}

type ToolRepair = { kind: "kept"; tool: unknown } | { kind: "repaired"; tool: DynamicRecord } | { kind: "dropped" };

export function repairToolList(tools: readonly unknown[]): ToolListRepair {
  const repair: ToolListRepair = { tools: [], repaired: [], dropped: [] };
  for (const tool of tools) {
    const outcome = repairTool(tool);
    const name = isDynamicRecord(tool) && isString(tool.name) ? tool.name.slice(0, 128) : "";
    if (outcome.kind === "dropped") repair.dropped.push(name);
    else repair.tools.push(outcome.tool);
    if (outcome.kind === "repaired") repair.repaired.push(name);
  }
  return repair;
}

export function repairToolListMessage(message: DynamicRecord): DynamicRecord {
  const { result } = message;
  if (!isDynamicRecord(result) || !Array.isArray(result.tools)) return message;
  const repair = repairToolList(result.tools);
  if (repair.repaired.length === 0 && repair.dropped.length === 0) return message;
  return { ...message, result: { ...result, tools: repair.tools } };
}

const ANNOTATION_HINTS = new Set(["readOnlyHint", "destructiveHint", "idempotentHint", "openWorldHint"]);

function repairTool(tool: unknown): ToolRepair {
  if (!isDynamicRecord(tool) || !isString(tool.name) || tool.name === "") return { kind: "dropped" };
  const inputSchema = repairedInputSchema(tool.inputSchema);
  if (inputSchema === null) return { kind: "dropped" };
  const fields = validFields(tool);
  if (inputSchema === tool.inputSchema && fields === tool) return { kind: "kept", tool };
  return { kind: "repaired", tool: { ...fields, inputSchema } };
}

function repairedInputSchema(schema: unknown): DynamicRecord | null {
  if (!isDynamicRecord(schema) || (schema.type !== undefined && schema.type !== "object")) return null;
  const { type, properties, required, ...rest } = schema;
  const keepsProperties = properties === undefined || isDynamicRecord(properties);
  const keepsRequired = required === undefined || (Array.isArray(required) && required.every(isString));
  if (type === "object" && keepsProperties && keepsRequired) return schema;
  return {
    type: "object",
    ...rest,
    ...(properties !== undefined && keepsProperties ? { properties } : {}),
    ...(required !== undefined && keepsRequired ? { required } : {}),
  };
}

function validFields(tool: DynamicRecord): DynamicRecord {
  const annotations = isDynamicRecord(tool.annotations) ? validEntries(tool.annotations, validAnnotation) : undefined;
  const fields = validEntries(tool, validField);
  if (annotations === undefined || annotations === tool.annotations) return fields;
  return { ...fields, annotations };
}

function validEntries(record: DynamicRecord, valid: (key: string, value: unknown) => boolean): DynamicRecord {
  const entries = Object.entries(record);
  const kept = entries.filter(([key, value]) => valid(key, value));
  return kept.length === entries.length ? record : Object.fromEntries(kept);
}

function validField(key: string, value: unknown): boolean {
  if (key === "description" || key === "title") return isString(value);
  if (key === "_meta" || key === "annotations") return isDynamicRecord(value);
  return true;
}

function validAnnotation(key: string, value: unknown): boolean {
  if (key === "title") return isString(value);
  return !ANNOTATION_HINTS.has(key) || isBoolean(value);
}
