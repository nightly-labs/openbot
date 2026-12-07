import { type DynamicRecord, isDynamicRecord } from "@openbot/contracts/runtime-values";

const DATA_KEYS = new Set(["const", "default", "enum", "examples"]);

const SCHEMA_MAPS = new Set(["properties", "patternProperties", "$defs", "definitions", "dependentSchemas"]);

const RECURSIVE_KEYS = ["$recursiveRef", "$dynamicRef"];

const MAX_DEPTH = 256;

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
  const loops = (node: unknown, depth = 0): boolean => {
    if (depth > MAX_DEPTH) return false;
    if (Array.isArray(node)) return node.some((item) => loops(item, depth + 1));
    if (!isDynamicRecord(node)) return false;
    if (RECURSIVE_KEYS.some((key) => typeof node[key] === "string")) return true;
    const ref = node.$ref;
    if (typeof ref === "string" && !checked.has(ref)) {
      if (open.has(ref)) return true;
      const target = pointerTarget(schema, ref);
      if (target !== undefined) {
        open.add(ref);
        const found = loops(target, depth + 1);
        open.delete(ref);
        if (found) return true;
        checked.add(ref);
      }
    }
    return Object.entries(node).some(([key, value]) => {
      if (key === "$ref" || DATA_KEYS.has(key)) return false;
      if (SCHEMA_MAPS.has(key) && isDynamicRecord(value))
        return Object.values(value).some((child) => loops(child, depth + 1));
      return loops(value, depth + 1);
    });
  };
  return loops(schema);
}
