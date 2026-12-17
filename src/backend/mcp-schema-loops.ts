import { type DynamicRecord, isDynamicRecord } from "@openbot/contracts/runtime-values";

const DATA_KEYS = new Set(["const", "default", "enum", "examples"]);

const SCHEMA_MAPS = new Set(["properties", "patternProperties", "$defs", "definitions", "dependentSchemas"]);

const RECURSIVE_KEYS = ["$recursiveRef", "$dynamicRef"];

const MAX_DEPTH = 256;

const ROOT_URI = "https://openbot.invalid/tool-input";

interface SchemaResources {
  readonly byUri: Map<string, DynamicRecord>;
  readonly bases: Map<DynamicRecord, string>;
}

interface RefTarget {
  readonly key: string;
  readonly node: DynamicRecord;
}

function pointerTarget(resource: DynamicRecord, pointer: string): DynamicRecord | undefined {
  let node: unknown = resource;
  for (const raw of pointer === "" ? [] : pointer.slice(1).split("/")) {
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

function withoutFragment(reference: string, base: string): string | undefined {
  try {
    const url = new URL(reference, base);
    url.hash = "";
    return url.href;
  } catch {
    return undefined;
  }
}

function schemaResources(schema: unknown): SchemaResources {
  const byUri = new Map<string, DynamicRecord>();
  const bases = new Map<DynamicRecord, string>();
  const keep = (uri: string, node: DynamicRecord) => {
    if (!byUri.has(uri)) byUri.set(uri, node);
  };
  const visit = (node: unknown, base: string, depth: number): void => {
    if (depth > MAX_DEPTH) return;
    if (Array.isArray(node)) {
      for (const item of node) visit(item, base, depth + 1);
      return;
    }
    if (!isDynamicRecord(node)) return;
    let here = base;
    if (typeof node.$id === "string" && node.$id.startsWith("#"))
      keep(`${base}#${safeDecode(node.$id.slice(1))}`, node);
    else if (typeof node.$id === "string") {
      const id = withoutFragment(node.$id, base);
      if (id !== undefined) {
        here = id;
        keep(id, node);
      }
    }
    bases.set(node, here);
    if (typeof node.$anchor === "string") keep(`${here}#${safeDecode(node.$anchor)}`, node);
    for (const [key, value] of Object.entries(node)) {
      if (DATA_KEYS.has(key)) continue;
      if (SCHEMA_MAPS.has(key) && isDynamicRecord(value)) {
        for (const child of Object.values(value)) visit(child, here, depth + 1);
      } else visit(value, here, depth + 1);
    }
  };
  if (isDynamicRecord(schema)) keep(ROOT_URI, schema);
  visit(schema, ROOT_URI, 0);
  return { byUri, bases };
}

function refTarget(ref: string, base: string, resources: SchemaResources): RefTarget | undefined {
  const target = resolvedRef(ref, base, resources);
  if (target !== undefined || !ref.startsWith("#/") || base === ROOT_URI) return target;
  return resolvedRef(ref, ROOT_URI, resources);
}

function resolvedRef(ref: string, base: string, resources: SchemaResources): RefTarget | undefined {
  const hashAt = ref.indexOf("#");
  const fragment = hashAt === -1 ? "" : ref.slice(hashAt + 1);
  const uri = withoutFragment(hashAt === -1 ? ref : ref.slice(0, hashAt), base);
  const resource = uri === undefined ? undefined : resources.byUri.get(uri);
  if (uri === undefined || resource === undefined) return undefined;
  const key = `${uri}#${fragment}`;
  const node =
    fragment === "" || fragment.startsWith("/")
      ? pointerTarget(resource, fragment)
      : resources.byUri.get(`${uri}#${safeDecode(fragment)}`);
  return node === undefined ? undefined : { key, node };
}

export function hasSchemaLoop(schema: unknown): boolean {
  const resources = schemaResources(schema);
  const open = new Set<string>();
  const checked = new Set<string>();
  const loops = (node: unknown, depth = 0): boolean => {
    if (depth > MAX_DEPTH) return false;
    if (Array.isArray(node)) return node.some((item) => loops(item, depth + 1));
    if (!isDynamicRecord(node)) return false;
    if (RECURSIVE_KEYS.some((key) => typeof node[key] === "string")) return true;
    const ref = node.$ref;
    const target =
      typeof ref === "string" ? refTarget(ref, resources.bases.get(node) ?? ROOT_URI, resources) : undefined;
    if (target !== undefined && !checked.has(target.key)) {
      if (open.has(target.key)) return true;
      open.add(target.key);
      const found = loops(target.node, depth + 1);
      open.delete(target.key);
      if (found) return true;
      checked.add(target.key);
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
