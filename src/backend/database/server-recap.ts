import type { DatabaseSync } from "node:sqlite";
import {
  SERVER_RECAP_EDITION,
  SERVER_RECAP_LIMITS,
  type ServerRecap,
  type ServerRecapDaypart,
  serverRecapDayCount,
  serverRecapWeekCount,
  serverRecapWeekOf,
} from "@openbot/contracts/ipc";
import { type DynamicRecord, isDynamicRecord, isNumber, isString } from "@openbot/contracts/runtime-values";
import { databaseRows, optionalStringColumn, requiredStringColumn } from "./database-rows";
import { TOKEN_KEYS } from "./usage-report";

export interface ServerRecapAgentName {
  id: string;
  name: string;
}

export interface ServerRecapPerson {
  memberIds: readonly string[];
  unsigned: boolean;
}

export interface ServerRecapQuery {
  timeZone: string;
  now: string;
  agents: readonly ServerRecapAgentName[];
  person: ServerRecapPerson;
  hiddenAgentIds: readonly string[];
}

const PERSON_CHAT_MESSAGES_SQL = `SELECT created_at, turn_id FROM projection_thread_messages
  WHERE author = 'user' AND created_at >= ? AND created_at < ?
    AND COALESCE(item_type, '') NOT IN ('routine', 'agent_welcome')
    AND COALESCE(json_extract(message_json, '$.source'), 'user') = 'user'
    AND thread_id NOT IN (SELECT thread_id FROM projection_channel_contexts)
    AND thread_id NOT IN (SELECT thread_id FROM projection_messaging_threads)
    AND (
      json_extract(message_json, '$.senderMember.id') IN (SELECT value FROM json_each(?))
      OR (? = 1 AND json_extract(message_json, '$.senderMember.id') IS NULL)
    )`;

const PERSON_CHANNEL_MESSAGES_SQL = `SELECT channel_id, json_extract(message_json, '$.message.createdAt') AS created_at
  FROM projection_channel_messages
  WHERE json_extract(message_json, '$.author.kind') = 'member'
    AND json_extract(message_json, '$.author.id') IN (SELECT value FROM json_each(?))
    AND json_extract(message_json, '$.message.itemType') IS NULL
    AND json_extract(message_json, '$.message.createdAt') >= ?
    AND json_extract(message_json, '$.message.createdAt') < ?`;

const PERSON_CHANNEL_TURNS_SQL = `SELECT json_extract(assignment.assignment_json, '$.turnId') AS turn_id
  FROM projection_channel_assignments AS assignment
  JOIN projection_channel_messages AS request
    ON request.channel_id = assignment.channel_id
    AND request.message_id = json_extract(assignment.assignment_json, '$.requestMessageId')
  WHERE json_extract(request.message_json, '$.author.kind') = 'member'
    AND json_extract(request.message_json, '$.author.id') IN (SELECT value FROM json_each(?))
    AND json_extract(request.message_json, '$.message.createdAt') >= ?
    AND json_extract(request.message_json, '$.message.createdAt') < ?`;

const DAY_MS = 86_400_000;
const SLOT_MS = 15 * 60 * 1000;

interface ZonedTime {
  date: string;
  hour: number;
}

function zonedTimes(timeZone: string): (occurred: string) => ZonedTime | null {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    hourCycle: "h23",
  });
  const slots = new Map<number, ZonedTime>();
  return (occurred) => {
    const time = Date.parse(occurred);
    if (!Number.isFinite(time)) return null;
    const slot = Math.floor(time / SLOT_MS);
    const known = slots.get(slot);
    if (known) return known;
    const parts = formatter.formatToParts(new Date(time));
    const part = (type: string) => parts.find((value) => value.type === type)?.value ?? "";
    const zoned = { date: `${part("year")}-${part("month")}-${part("day")}`, hour: Number(part("hour")) % 24 };
    slots.set(slot, zoned);
    return zoned;
  };
}

function daypart(hour: number): ServerRecapDaypart {
  if (hour >= 6 && hour < 12) return "morning";
  if (hour >= 12 && hour < 18) return "afternoon";
  if (hour >= 18 && hour < 22) return "evening";
  return "night";
}

function zeros(length: number): number[] {
  return Array.from({ length }, () => 0);
}

function add(values: number[], index: number, amount = 1): void {
  values[index] = (values[index] ?? 0) + amount;
}

function recordTokens(row: DynamicRecord): { total: number; output: number } {
  const raw = row.tokens_json;
  let parsed: unknown = null;
  try {
    parsed = isString(raw) ? JSON.parse(raw) : null;
  } catch {
    parsed = null;
  }
  if (!isDynamicRecord(parsed)) return { total: 0, output: 0 };
  const value = (key: string) => {
    const amount = parsed[key];
    return isNumber(amount) && Number.isFinite(amount) && amount > 0 ? Math.round(amount) : 0;
  };
  return { total: TOKEN_KEYS.reduce((sum, key) => sum + value(key), 0), output: value("output") };
}

interface PersonActivity {
  messages: string[];
  turns: Set<string>;
  channels: Set<string>;
}

function readPersonActivity(
  connection: DatabaseSync,
  person: ServerRecapPerson,
  range: { start: string; end: string },
): PersonActivity {
  const memberIds = JSON.stringify(person.memberIds);
  const activity: PersonActivity = { messages: [], turns: new Set(), channels: new Set() };
  const chat = connection
    .prepare(PERSON_CHAT_MESSAGES_SQL)
    .all(range.start, range.end, memberIds, person.unsigned ? 1 : 0);
  for (const row of databaseRows(chat)) {
    const occurred = optionalStringColumn(row, "created_at");
    if (occurred) activity.messages.push(occurred);
    const turnId = optionalStringColumn(row, "turn_id");
    if (turnId) activity.turns.add(turnId);
  }
  const channel = connection.prepare(PERSON_CHANNEL_MESSAGES_SQL).all(memberIds, range.start, range.end);
  for (const row of databaseRows(channel)) {
    const occurred = optionalStringColumn(row, "created_at");
    if (occurred) activity.messages.push(occurred);
    activity.channels.add(requiredStringColumn(row, "channel_id"));
  }
  const channelTurns = connection.prepare(PERSON_CHANNEL_TURNS_SQL).all(memberIds, range.start, range.end);
  for (const row of databaseRows(channelTurns)) {
    const turnId = optionalStringColumn(row, "turn_id");
    if (turnId) activity.turns.add(turnId);
  }
  return activity;
}

function recapEnd(now: string, timeZone: string): string {
  const today = zonedTimes(timeZone)(now)?.date ?? SERVER_RECAP_EDITION.end;
  if (today < SERVER_RECAP_EDITION.start) return SERVER_RECAP_EDITION.start;
  return today < SERVER_RECAP_EDITION.end ? today : SERVER_RECAP_EDITION.end;
}

export function readServerRecap(connection: DatabaseSync, query: ServerRecapQuery): ServerRecap {
  const start = SERVER_RECAP_EDITION.start;
  const end = recapEnd(query.now, query.timeZone);
  const dayCount = serverRecapDayCount(start, end);
  const weekCount = serverRecapWeekCount(start, end);
  const rangeStart = new Date(Date.parse(`${start}T00:00:00Z`) - DAY_MS).toISOString();
  const rangeEnd = new Date(Date.parse(`${end}T00:00:00Z`) + 2 * DAY_MS).toISOString();
  const zoned = zonedTimes(query.timeZone);
  const place = (occurred: string) => {
    const time = zoned(occurred);
    if (!time || time.date < start || time.date > end) return null;
    const day = serverRecapDayCount(start, time.date) - 1;
    return { day, week: serverRecapWeekOf(start, day), hour: time.hour };
  };

  const daily = zeros(dayCount);
  const userDaily = zeros(dayCount);
  const hourly = zeros(24);
  const dayparts: Record<ServerRecapDaypart, number[]> = {
    morning: zeros(weekCount),
    afternoon: zeros(weekCount),
    evening: zeros(weekCount),
    night: zeros(weekCount),
  };
  const names = new Map(query.agents.map((agent) => [agent.id, agent.name]));
  const hidden = new Set(query.hiddenAgentIds);
  const agents = new Map<string, { turns: number; weekly: number[] }>();
  const models = new Map<string, { turns: number; tokens: number; outputTokens: number; weekly: number[] }>();
  const modelEntry = (id: string) => {
    const known = models.get(id);
    if (known) return known;
    const created = { turns: 0, tokens: 0, outputTokens: 0, weekly: zeros(weekCount) };
    models.set(id, created);
    return created;
  };

  const range = { start: rangeStart, end: rangeEnd };
  const person = readPersonActivity(connection, query.person, range);
  for (const occurred of person.messages) {
    const at = place(occurred);
    if (!at) continue;
    add(daily, at.day);
    add(userDaily, at.day);
    add(hourly, at.hour);
    add(dayparts[daypart(at.hour)], at.week);
  }

  const usedAgents = new Set<string>();
  const activity = databaseRows(
    connection
      .prepare(
        "SELECT agent_id, turn_id, provider, model, kind, occurred_at FROM agent_usage_activity WHERE occurred_at >= ? AND occurred_at < ? AND kind IN ('turn', 'assistant')",
      )
      .all(rangeStart, rangeEnd),
  );
  for (const row of activity) {
    if (!person.turns.has(requiredStringColumn(row, "turn_id"))) continue;
    const agentId = requiredStringColumn(row, "agent_id");
    if (hidden.has(agentId)) continue;
    const at = place(requiredStringColumn(row, "occurred_at"));
    if (!at) continue;
    if (requiredStringColumn(row, "kind") === "assistant") {
      add(daily, at.day);
      continue;
    }
    usedAgents.add(agentId);
    if (names.has(agentId)) {
      const agent = agents.get(agentId) ?? { turns: 0, weekly: zeros(weekCount) };
      agent.turns += 1;
      add(agent.weekly, at.week);
      agents.set(agentId, agent);
    }
    const model = modelEntry(requiredStringColumn(row, "model") || requiredStringColumn(row, "provider"));
    model.turns += 1;
    add(model.weekly, at.week);
  }

  let tokens = 0;
  let outputTokens = 0;
  const records = databaseRows(
    connection
      .prepare(
        "SELECT agent_id, turn_id, provider, model, tokens_json, occurred_at FROM agent_usage_records WHERE occurred_at >= ? AND occurred_at < ?",
      )
      .all(rangeStart, rangeEnd),
  );
  for (const row of records) {
    const turnId = optionalStringColumn(row, "turn_id");
    if (!turnId || !person.turns.has(turnId)) continue;
    if (hidden.has(requiredStringColumn(row, "agent_id"))) continue;
    if (!place(requiredStringColumn(row, "occurred_at"))) continue;
    const used = recordTokens(row);
    const model = modelEntry(requiredStringColumn(row, "model") || requiredStringColumn(row, "provider"));
    model.tokens += used.total;
    model.outputTokens += used.output;
    tokens += used.total;
    outputTokens += used.output;
  }

  let otherRuns = 0;
  const routines = new Map<string, { name: string; scheduledRuns: number; weekly: number[]; hourly: number[] }>();
  const runs = [
    ...databaseRows(
      connection
        .prepare(
          "SELECT agent_id AS owner_id, routine_id, routine_name, run_kind, scheduled_for, created_at FROM projection_routine_runs WHERE status = 'succeeded' AND updated_at >= ? AND updated_at < ? AND missed_count IS NULL",
        )
        .all(rangeStart, rangeEnd),
    ),
    ...databaseRows(
      connection
        .prepare(
          "SELECT channel_id AS owner_id, routine_id, routine_name, run_kind, scheduled_for, created_at FROM projection_channel_routine_runs WHERE status = 'succeeded' AND created_at >= ? AND created_at < ? AND missed_count IS NULL",
        )
        .all(rangeStart, rangeEnd),
    ),
  ];
  const yours = (ownerId: string) => usedAgents.has(ownerId) || person.channels.has(ownerId);
  for (const row of runs) {
    if (!yours(requiredStringColumn(row, "owner_id"))) continue;
    const scheduled = requiredStringColumn(row, "run_kind") === "scheduled";
    const at = place(scheduled ? requiredStringColumn(row, "scheduled_for") : requiredStringColumn(row, "created_at"));
    if (!at) continue;
    if (!scheduled) {
      otherRuns += 1;
      continue;
    }
    const id = requiredStringColumn(row, "routine_id");
    const routine = routines.get(id) ?? {
      name: optionalStringColumn(row, "routine_name") ?? "",
      scheduledRuns: 0,
      weekly: zeros(weekCount),
      hourly: zeros(24),
    };
    routine.scheduledRuns += 1;
    add(routine.weekly, at.week);
    add(routine.hourly, at.hour);
    routines.set(id, routine);
  }

  const name = (value: string) => value.slice(0, SERVER_RECAP_LIMITS.name);
  return {
    year: SERVER_RECAP_EDITION.year,
    start,
    end,
    timeZone: query.timeZone,
    daily,
    userDaily,
    hourly,
    dayparts,
    activeAgents: agents.size,
    agents: [...agents]
      .sort(([, a], [, b]) => b.turns - a.turns)
      .slice(0, SERVER_RECAP_LIMITS.agents)
      .map(([id, agent]) => ({ id: name(id), name: name(names.get(id) ?? ""), ...agent })),
    models: [...models]
      .filter(([, model]) => model.turns > 0 || model.tokens > 0)
      .sort(([, a], [, b]) => b.turns - a.turns || b.tokens - a.tokens)
      .slice(0, SERVER_RECAP_LIMITS.models)
      .map(([id, model]) => ({ id: name(id), ...model })),
    tokens,
    outputTokens,
    otherRuns,
    routines: [...routines]
      .sort(([, a], [, b]) => b.scheduledRuns - a.scheduledRuns)
      .slice(0, SERVER_RECAP_LIMITS.routines)
      .map(([id, routine]) => ({ id: name(id), ...routine })),
  };
}
