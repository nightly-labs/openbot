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
  people: readonly ServerRecapPerson[];
  hiddenAgentIds: readonly string[];
}

const CHAT_MESSAGES_SQL = `SELECT created_at, turn_id, json_extract(message_json, '$.senderMember.id') AS sender_id
  FROM projection_thread_messages
  WHERE author = 'user' AND created_at >= ? AND created_at < ?
    AND COALESCE(item_type, '') NOT IN ('routine', 'agent_welcome')
    AND COALESCE(json_extract(message_json, '$.source'), 'user') = 'user'
    AND thread_id NOT IN (SELECT thread_id FROM projection_channel_contexts)
    AND thread_id NOT IN (SELECT thread_id FROM projection_messaging_threads)`;

const CHANNEL_MESSAGES_SQL = `SELECT channel_id,
    json_extract(message_json, '$.author.id') AS author_id,
    json_extract(message_json, '$.message.createdAt') AS created_at
  FROM projection_channel_messages
  WHERE json_extract(message_json, '$.author.kind') = 'member'
    AND json_extract(message_json, '$.message.itemType') IS NULL
    AND json_extract(message_json, '$.message.createdAt') >= ?
    AND json_extract(message_json, '$.message.createdAt') < ?`;

const CHANNEL_TURNS_SQL = `SELECT json_extract(assignment.assignment_json, '$.turnId') AS turn_id,
    json_extract(request.message_json, '$.author.id') AS author_id
  FROM projection_channel_assignments AS assignment
  JOIN projection_channel_messages AS request
    ON request.channel_id = assignment.channel_id
    AND request.message_id = json_extract(assignment.assignment_json, '$.requestMessageId')
  WHERE json_extract(request.message_json, '$.author.kind') = 'member'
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
  channels: Set<string>;
}

interface PeopleActivity {
  people: PersonActivity[];
  turnOwners: Map<string, Set<number>>;
}

function senderOwners(people: readonly ServerRecapPerson[]): (sender: unknown, unsignedToo: boolean) => number[] {
  const bySender = new Map<string, number[]>();
  const unsigned: number[] = [];
  people.forEach((person, index) => {
    for (const memberId of new Set(person.memberIds))
      bySender.set(memberId, [...(bySender.get(memberId) ?? []), index]);
    if (person.unsigned) unsigned.push(index);
  });
  return (sender, unsignedToo) =>
    isString(sender) ? (bySender.get(sender) ?? []) : unsignedToo && sender === null ? unsigned : [];
}

function readPeopleActivity(
  connection: DatabaseSync,
  people: readonly ServerRecapPerson[],
  range: { start: string; end: string },
): PeopleActivity {
  const ownersOf = senderOwners(people);
  const activity: PeopleActivity = {
    people: people.map(() => ({ messages: [], channels: new Set() })),
    turnOwners: new Map(),
  };
  const ownTurn = (turnId: string | null, owners: readonly number[]) => {
    if (!turnId || owners.length === 0) return;
    const known = activity.turnOwners.get(turnId) ?? new Set<number>();
    for (const owner of owners) known.add(owner);
    activity.turnOwners.set(turnId, known);
  };
  const chat = connection.prepare(CHAT_MESSAGES_SQL).all(range.start, range.end);
  for (const row of databaseRows(chat)) {
    const owners = ownersOf(row.sender_id, true);
    const occurred = optionalStringColumn(row, "created_at");
    for (const owner of owners) if (occurred) activity.people[owner]?.messages.push(occurred);
    ownTurn(optionalStringColumn(row, "turn_id"), owners);
  }
  const channel = connection.prepare(CHANNEL_MESSAGES_SQL).all(range.start, range.end);
  for (const row of databaseRows(channel)) {
    const owners = ownersOf(row.author_id, false);
    if (owners.length === 0) continue;
    const occurred = optionalStringColumn(row, "created_at");
    const channelId = requiredStringColumn(row, "channel_id");
    for (const owner of owners) {
      const person = activity.people[owner];
      if (!person) continue;
      if (occurred) person.messages.push(occurred);
      person.channels.add(channelId);
    }
  }
  const channelTurns = connection.prepare(CHANNEL_TURNS_SQL).all(range.start, range.end);
  for (const row of databaseRows(channelTurns))
    ownTurn(optionalStringColumn(row, "turn_id"), ownersOf(row.author_id, false));
  return activity;
}

function recapEnd(now: string, timeZone: string): string {
  const today = zonedTimes(timeZone)(now)?.date ?? SERVER_RECAP_EDITION.end;
  if (today < SERVER_RECAP_EDITION.start) return SERVER_RECAP_EDITION.start;
  return today < SERVER_RECAP_EDITION.end ? today : SERVER_RECAP_EDITION.end;
}

interface RecapTotals {
  daily: number[];
  userDaily: number[];
  hourly: number[];
  dayparts: Record<ServerRecapDaypart, number[]>;
  usedAgents: Set<string>;
  agents: Map<string, { turns: number; weekly: number[] }>;
  models: Map<string, { turns: number; tokens: number; outputTokens: number; weekly: number[] }>;
  tokens: number;
  outputTokens: number;
  otherRuns: number;
  routines: Map<string, { name: string; scheduledRuns: number; weekly: number[]; hourly: number[] }>;
}

function emptyTotals(dayCount: number, weekCount: number): RecapTotals {
  return {
    daily: zeros(dayCount),
    userDaily: zeros(dayCount),
    hourly: zeros(24),
    dayparts: {
      morning: zeros(weekCount),
      afternoon: zeros(weekCount),
      evening: zeros(weekCount),
      night: zeros(weekCount),
    },
    usedAgents: new Set(),
    agents: new Map(),
    models: new Map(),
    tokens: 0,
    outputTokens: 0,
    otherRuns: 0,
    routines: new Map(),
  };
}

function modelEntry(totals: RecapTotals, id: string, weekCount: number) {
  const known = totals.models.get(id);
  if (known) return known;
  const created = { turns: 0, tokens: 0, outputTokens: 0, weekly: zeros(weekCount) };
  totals.models.set(id, created);
  return created;
}

function eachOwner(
  owners: Iterable<number> | undefined,
  totals: readonly RecapTotals[],
  apply: (value: RecapTotals) => void,
) {
  for (const owner of owners ?? []) {
    const value = totals[owner];
    if (value) apply(value);
  }
}

export function readServerRecaps(connection: DatabaseSync, query: ServerRecapQuery): ServerRecap[] {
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

  const names = new Map(query.agents.map((agent) => [agent.id, agent.name]));
  const hidden = new Set(query.hiddenAgentIds);
  const totals = query.people.map(() => emptyTotals(dayCount, weekCount));

  const range = { start: rangeStart, end: rangeEnd };
  const activity = readPeopleActivity(connection, query.people, range);
  activity.people.forEach((person, index) => {
    const value = totals[index];
    if (!value) return;
    for (const occurred of person.messages) {
      const at = place(occurred);
      if (!at) continue;
      add(value.daily, at.day);
      add(value.userDaily, at.day);
      add(value.hourly, at.hour);
      add(value.dayparts[daypart(at.hour)], at.week);
    }
  });

  const usageActivity = databaseRows(
    connection
      .prepare(
        "SELECT agent_id, turn_id, provider, model, kind, occurred_at FROM agent_usage_activity WHERE occurred_at >= ? AND occurred_at < ? AND kind IN ('turn', 'assistant')",
      )
      .all(rangeStart, rangeEnd),
  );
  for (const row of usageActivity) {
    const owners = activity.turnOwners.get(requiredStringColumn(row, "turn_id"));
    if (!owners) continue;
    const agentId = requiredStringColumn(row, "agent_id");
    if (hidden.has(agentId)) continue;
    const at = place(requiredStringColumn(row, "occurred_at"));
    if (!at) continue;
    const assistant = requiredStringColumn(row, "kind") === "assistant";
    const modelId = requiredStringColumn(row, "model") || requiredStringColumn(row, "provider");
    eachOwner(owners, totals, (value) => {
      if (assistant) {
        add(value.daily, at.day);
        return;
      }
      value.usedAgents.add(agentId);
      if (names.has(agentId)) {
        const agent = value.agents.get(agentId) ?? { turns: 0, weekly: zeros(weekCount) };
        agent.turns += 1;
        add(agent.weekly, at.week);
        value.agents.set(agentId, agent);
      }
      const model = modelEntry(value, modelId, weekCount);
      model.turns += 1;
      add(model.weekly, at.week);
    });
  }

  const records = databaseRows(
    connection
      .prepare(
        "SELECT agent_id, turn_id, provider, model, tokens_json, occurred_at FROM agent_usage_records WHERE occurred_at >= ? AND occurred_at < ?",
      )
      .all(rangeStart, rangeEnd),
  );
  for (const row of records) {
    const turnId = optionalStringColumn(row, "turn_id");
    const owners = turnId ? activity.turnOwners.get(turnId) : undefined;
    if (!owners) continue;
    if (hidden.has(requiredStringColumn(row, "agent_id"))) continue;
    if (!place(requiredStringColumn(row, "occurred_at"))) continue;
    const used = recordTokens(row);
    const modelId = requiredStringColumn(row, "model") || requiredStringColumn(row, "provider");
    eachOwner(owners, totals, (value) => {
      const model = modelEntry(value, modelId, weekCount);
      model.tokens += used.total;
      model.outputTokens += used.output;
      value.tokens += used.total;
      value.outputTokens += used.output;
    });
  }

  const runOwners = new Map<string, Set<number>>();
  const ownRuns = (ownerId: string, index: number) => {
    const known = runOwners.get(ownerId) ?? new Set<number>();
    known.add(index);
    runOwners.set(ownerId, known);
  };
  totals.forEach((value, index) => {
    for (const agentId of value.usedAgents) ownRuns(agentId, index);
    for (const channelId of activity.people[index]?.channels ?? []) ownRuns(channelId, index);
  });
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
  for (const row of runs) {
    const owners = runOwners.get(requiredStringColumn(row, "owner_id"));
    if (!owners) continue;
    const scheduled = requiredStringColumn(row, "run_kind") === "scheduled";
    const at = place(scheduled ? requiredStringColumn(row, "scheduled_for") : requiredStringColumn(row, "created_at"));
    if (!at) continue;
    const id = requiredStringColumn(row, "routine_id");
    const routineName = optionalStringColumn(row, "routine_name") ?? "";
    eachOwner(owners, totals, (value) => {
      if (!scheduled) {
        value.otherRuns += 1;
        return;
      }
      const routine = value.routines.get(id) ?? {
        name: routineName,
        scheduledRuns: 0,
        weekly: zeros(weekCount),
        hourly: zeros(24),
      };
      routine.scheduledRuns += 1;
      add(routine.weekly, at.week);
      add(routine.hourly, at.hour);
      value.routines.set(id, routine);
    });
  }

  const name = (value: string) => value.slice(0, SERVER_RECAP_LIMITS.name);
  return totals.map((value) => ({
    year: SERVER_RECAP_EDITION.year,
    start,
    end,
    timeZone: query.timeZone,
    daily: value.daily,
    userDaily: value.userDaily,
    hourly: value.hourly,
    dayparts: value.dayparts,
    activeAgents: value.agents.size,
    agents: [...value.agents]
      .sort(([, a], [, b]) => b.turns - a.turns)
      .slice(0, SERVER_RECAP_LIMITS.agents)
      .map(([id, agent]) => ({ id: name(id), name: name(names.get(id) ?? ""), ...agent })),
    models: [...value.models]
      .filter(([, model]) => model.turns > 0 || model.tokens > 0)
      .sort(([, a], [, b]) => b.turns - a.turns || b.tokens - a.tokens)
      .slice(0, SERVER_RECAP_LIMITS.models)
      .map(([id, model]) => ({ id: name(id), ...model })),
    tokens: value.tokens,
    outputTokens: value.outputTokens,
    otherRuns: value.otherRuns,
    routines: [...value.routines]
      .sort(([, a], [, b]) => b.scheduledRuns - a.scheduledRuns)
      .slice(0, SERVER_RECAP_LIMITS.routines)
      .map(([id, routine]) => ({ id: name(id), ...routine })),
  }));
}
