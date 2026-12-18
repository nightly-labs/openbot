import { existsSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { isAgentModel, type UsageTokens } from "@openbot/contracts/ipc";
import { createOpenBotLogger } from "@openbot/logging";

const logger = createOpenBotLogger("antigravity-subagent-usage");
const BUSY_TIMEOUT_MS = 100;
const MAX_CHILDREN = 200;
const IDLE_STATUS = "CASCADE_RUN_STATUS_IDLE";
const CONVERSATION_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu;
const recordedChildren = new Map<string, string>();

export interface AntigravitySubagentUsage {
  conversationId: string;
  model: string;
  tokens: UsageTokens;
  baseline: boolean;
}

interface ChildSummary {
  id: string;
  parent: string;
  modifiedAt: string;
  finished: boolean;
}

type ProtoFields = Map<number, (number | Uint8Array)[]>;

function protoFields(bytes: Uint8Array): ProtoFields {
  const fields: ProtoFields = new Map();
  let offset = 0;
  const varint = (): number => {
    let value = 0;
    for (let scale = 1, read = 0; read < 10; read++, scale *= 128) {
      const byte = bytes[offset++];
      if (byte === undefined) break;
      value += (byte & 127) * scale;
      if (byte < 128) return value;
    }
    throw new Error("Invalid protobuf varint.");
  };
  while (offset < bytes.length) {
    const tag = varint();
    const wire = tag % 8;
    let value: number | Uint8Array;
    if (wire === 0) value = varint();
    else if (wire === 2) {
      const length = varint();
      if (length > bytes.length - offset) throw new Error("Truncated protobuf field.");
      value = bytes.subarray(offset, offset + length);
      offset += length;
    } else if (wire === 1 || wire === 5) {
      offset += wire === 1 ? 8 : 4;
      continue;
    } else throw new Error("Unsupported protobuf wire type.");
    const number = Math.floor(tag / 8);
    const values = fields.get(number);
    if (values) values.push(value);
    else fields.set(number, [value]);
  }
  return fields;
}

const numberAt = (fields: ProtoFields, key: number) => {
  const value = fields.get(key)?.[0];
  return typeof value === "number" ? value : 0;
};

const bytesAt = (fields: ProtoFields, key: number) => {
  const value = fields.get(key)?.[0];
  return value instanceof Uint8Array ? value : undefined;
};

const textAt = (fields: ProtoFields, key: number) => {
  const value = bytesAt(fields, key);
  return value ? new TextDecoder().decode(value).trim() : "";
};

function generationModel(generation: ProtoFields): string | null {
  const label = textAt(generation, 21)
    .toLowerCase()
    .replace(/\s*\(([^)]*)\)$/u, "-$1")
    .replace(/\s+/gu, "-");
  const name = label.startsWith("claude-") ? label.replaceAll(".", "-") : label;
  return [name, textAt(generation, 19)].find(isAgentModel) ?? null;
}

function callTokens(usage: ProtoFields): UsageTokens {
  return {
    uncachedInput: numberAt(usage, 2),
    cachedInput: numberAt(usage, 5),
    cacheCreation: numberAt(usage, 4),
    output: Math.max(numberAt(usage, 3), numberAt(usage, 9) + numberAt(usage, 10)),
  };
}

function addTokens(total: UsageTokens, call: UsageTokens): void {
  for (const key of ["uncachedInput", "cachedInput", "cacheCreation", "output"] as const)
    total[key] = (total[key] ?? 0) + (call[key] ?? 0);
}

function readOnly<A>(path: string, read: (database: DatabaseSync) => A): A {
  const database = new DatabaseSync(path, { readOnly: true });
  try {
    database.exec(`PRAGMA busy_timeout = ${BUSY_TIMEOUT_MS}`);
    return read(database);
  } finally {
    database.close();
  }
}

function descendants(root: string, sessionId: string): ChildSummary[] {
  const summaries = join(root, "conversation_summaries.db");
  if (!existsSync(summaries)) return [];
  const rows = readOnly(summaries, (database) =>
    database
      .prepare(
        "SELECT conversation_id, parent_conversation_id, last_modified_time, status, not_fully_idle, killed FROM conversation_summaries WHERE parent_conversation_id != ''",
      )
      .all(),
  );
  const children = rows.flatMap((row): ChildSummary[] => {
    const id = row.conversation_id;
    const parent = row.parent_conversation_id;
    const modifiedAt = row.last_modified_time;
    if (typeof id !== "string" || typeof parent !== "string" || typeof modifiedAt !== "string") return [];
    const finished = (row.status === IDLE_STATUS && !row.not_fully_idle) || Boolean(row.killed);
    return CONVERSATION_ID.test(id) ? [{ id, parent, modifiedAt, finished }] : [];
  });
  const found: ChildSummary[] = [];
  const parents = new Set([sessionId]);
  for (let added = true; added && found.length < MAX_CHILDREN; ) {
    added = false;
    for (const child of children)
      if (parents.has(child.parent) && !parents.has(child.id) && found.length < MAX_CHILDREN) {
        parents.add(child.id);
        found.push(child);
        added = true;
      }
  }
  return found;
}

function childUsage(path: string): Map<string, UsageTokens> {
  const rows = readOnly(path, (database) => database.prepare("SELECT data FROM gen_metadata ORDER BY idx").all());
  const calls = new Set<string>();
  const byModel = new Map<string, UsageTokens>();
  for (const [index, row] of rows.entries()) {
    if (!(row.data instanceof Uint8Array)) continue;
    const generationBytes = bytesAt(protoFields(row.data), 1);
    if (!generationBytes) continue;
    const generation = protoFields(generationBytes);
    const model = generationModel(generation);
    const primary = bytesAt(generation, 4);
    const retries = (generation.get(17) ?? []).flatMap((retry) =>
      retry instanceof Uint8Array ? [bytesAt(protoFields(retry), 2)] : [],
    );
    for (const [attempt, usageBytes] of [primary, ...retries].entries()) {
      if (!usageBytes || !model) continue;
      const usage = protoFields(usageBytes);
      const key = [11, 12, 7].map((field) => textAt(usage, field)).find(Boolean) ?? `${index}:${attempt}`;
      if (calls.has(key)) continue;
      calls.add(key);
      const total = byModel.get(model) ?? { uncachedInput: 0, cachedInput: 0, cacheCreation: 0, output: 0 };
      addTokens(total, callTokens(usage));
      byModel.set(model, total);
    }
  }
  return byModel;
}

export function readAntigravitySubagentUsage(
  root: string,
  sessionId: string,
  startedAt: number,
): AntigravitySubagentUsage[] {
  if (!CONVERSATION_ID.test(sessionId)) return [];
  let children: ChildSummary[];
  try {
    children = descendants(root, sessionId);
  } catch (error) {
    logger.warn("Antigravity subagent conversations could not be read.", { error });
    return [];
  }
  return children.flatMap((child) => {
    const seenKey = `${root}\n${child.id}`;
    if (!child.finished || recordedChildren.get(seenKey) === child.modifiedAt) return [];
    try {
      const usage = childUsage(join(root, "conversations", `${child.id}.db`));
      recordedChildren.set(seenKey, child.modifiedAt);
      const modifiedAt = Date.parse(child.modifiedAt);
      const baseline = !Number.isFinite(modifiedAt) || modifiedAt < startedAt;
      return [...usage].map(([model, tokens]) => ({ conversationId: child.id, model, tokens, baseline }));
    } catch (error) {
      logger.warn("Antigravity subagent usage could not be read.", { error });
      return [];
    }
  });
}
