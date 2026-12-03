import { type DynamicRecord, isDynamicRecord } from "@openbot/contracts/runtime-values";

const DATA_KEYS = new Set(["const", "default", "enum", "examples"]);

const SCHEMA_MAPS = new Set(["properties", "patternProperties", "$defs", "definitions", "dependentSchemas"]);

function pointerTarget(root: unknown, ref: string): DynamicRecord | undefined {
  if (ref !== "#" && !ref.startsWith("#/")) return undefined;
  let node = root;
  for (const raw of ref === "#" ? [] : ref.slice(2).split("/")) {
    const token = safeDecode(raw).replaceAll("~1", "/").replaceAll("~0", "~");
    if (Array.isArray(node) && /^(?:0|[1-9]\d*)$/u.test(token)) node = node[Number(token)];
    else if (isDynamicRecord(node) && Object.hasOwn(node, token)) node = node[token];
    else return undefined;
  }
  return isDynamicRecord(node) ? node : undefined;
}

function safeDecode(text: string): string {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}

export function hasSchemaLoop(schema: unknown): boolean {
  const open = new Set<string>();
  const checked = new Set<string>();
  const loops = (node: unknown): boolean => {
    if (Array.isArray(node)) return node.some(loops);
    if (!isDynamicRecord(node)) return false;
    const ref = node.$ref;
    if (typeof ref === "string" && !checked.has(ref)) {
      if (open.has(ref)) return true;
      const target = pointerTarget(schema, ref);
      if (target !== undefined) {
        open.add(ref);
        const found = loops(target);
        open.delete(ref);
        if (found) return true;
        checked.add(ref);
      }
    }
    return Object.entries(node).some(([key, value]) => {
      if (key === "$ref" || DATA_KEYS.has(key)) return false;
      if (SCHEMA_MAPS.has(key) && isDynamicRecord(value)) return Object.values(value).some(loops);
      return loops(value);
    });
  };
  return loops(schema);
}
