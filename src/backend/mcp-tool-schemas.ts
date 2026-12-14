import { type DynamicRecord, isDynamicRecord, isString } from "@openbot/contracts/runtime-values";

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

function repairTool(tool: unknown): ToolRepair {
  if (!isDynamicRecord(tool) || !isString(tool.name) || tool.name === "") return { kind: "dropped" };
  const schema = tool.inputSchema;
  if (!isDynamicRecord(schema) || (schema.type !== undefined && schema.type !== "object")) return { kind: "dropped" };
  const { type, properties, required, ...rest } = schema;
  const keepsProperties = properties === undefined || isDynamicRecord(properties);
  const keepsRequired = required === undefined || (Array.isArray(required) && required.every(isString));
  if (type === "object" && keepsProperties && keepsRequired) return { kind: "kept", tool };
  const inputSchema: DynamicRecord = {
    type: "object",
    ...rest,
    ...(properties !== undefined && keepsProperties ? { properties } : {}),
    ...(required !== undefined && keepsRequired ? { required } : {}),
  };
  return { kind: "repaired", tool: { ...tool, inputSchema } };
}
