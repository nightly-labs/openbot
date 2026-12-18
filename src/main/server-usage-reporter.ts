import { isDynamicRecord, isString } from "@openbot/contracts/runtime-values";
import { TEAM_CLIENT_KINDS, type TeamClientUseKind } from "@openbot/contracts/team-protocol/client-kind-v1";
import { createOpenBotLogger, toLogValue } from "@openbot/logging";
import { Effect, Exit, Result, Semaphore } from "effect";
import { isMissingFileError } from "../backend/file-errors";
import { readPreferenceFile, writePreferenceFile } from "./preference-file";

export const SERVER_USAGE_PATH = "/v1/me/server-usage";
const KEPT_DAYS = 14;
const DAY_MS = 24 * 60 * 60_000;
const MAX_AI_TASKS = 1_000_000;
const MAX_MEMBERS = 10_000;
const MAX_MESSAGES = 1_000_000;
const CLIENT_USE_KINDS: readonly TeamClientUseKind[] = [...TEAM_CLIENT_KINDS, "other"];
const SAVE_DELAY_MS = 10_000;
const CHECK_INTERVAL_MS = 60 * 60_000;
const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/u;
const DAY_FORMAT = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Warsaw",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const logger = createOpenBotLogger("server-usage");

interface ServerUsageClient {
  activeMembers: number;
  messages: number;
}

type ServerUsageClients = Partial<Record<TeamClientUseKind, ServerUsageClient>>;

export interface ServerUsageDay {
  day: string;
  aiTasks: number;
  activeMembers: number;
  clients: ServerUsageClients;
}

interface ClientCounts {
  members: Set<string>;
  messages: number;
}

interface DayCounts {
  aiTasks: number;
  members: Set<string>;
  clients: Map<TeamClientUseKind, ClientCounts>;
}

interface SavedClient {
  members: string[];
  messages: number;
}

interface SavedDay {
  aiTasks: number;
  members: string[];
  clients: Partial<Record<TeamClientUseKind, SavedClient>>;
}

export interface ServerUsageReporterOptions {
  path: string;
  analyticsOn: boolean;
  canSend: () => boolean;
  send: (report: ServerUsageDay) => Effect.Effect<unknown, unknown>;
  now?: () => number;
  saveDelayMs?: number;
  checkIntervalMs?: number;
}

function usageDay(time: number): string {
  return DAY_FORMAT.format(new Date(time));
}

function isCount(value: unknown, max: number): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= max;
}

function decodeMembers(value: unknown): Set<string> {
  return new Set(Array.isArray(value) ? value.filter(isString).slice(0, MAX_MEMBERS) : []);
}

function decodeSavedClients(value: unknown): Map<TeamClientUseKind, ClientCounts> {
  const clients = new Map<TeamClientUseKind, ClientCounts>();
  if (!isDynamicRecord(value)) return clients;
  for (const kind of CLIENT_USE_KINDS) {
    const saved = value[kind];
    if (!isDynamicRecord(saved)) continue;
    clients.set(kind, {
      members: decodeMembers(saved.members),
      messages: isCount(saved.messages, MAX_MESSAGES) ? saved.messages : 0,
    });
  }
  return clients;
}

function decodeSavedDays(parsed: unknown): Map<string, DayCounts> {
  const days = new Map<string, DayCounts>();
  if (!isDynamicRecord(parsed) || parsed.version !== 1 || !isDynamicRecord(parsed.days)) return days;
  for (const [day, value] of Object.entries(parsed.days)) {
    if (!DAY_PATTERN.test(day) || !isDynamicRecord(value) || !isCount(value.aiTasks, MAX_AI_TASKS)) continue;
    days.set(day, {
      aiTasks: value.aiTasks,
      members: decodeMembers(value.members),
      clients: decodeSavedClients(value.clients),
    });
  }
  return days;
}

function clientReport(clients: Map<TeamClientUseKind, ClientCounts>): ServerUsageClients {
  const report: ServerUsageClients = {};
  for (const kind of CLIENT_USE_KINDS) {
    const counts = clients.get(kind);
    if (counts) report[kind] = { activeMembers: counts.members.size, messages: counts.messages };
  }
  return report;
}

function addMember(members: Set<string>, memberId: string): boolean {
  if (members.has(memberId) || members.size >= MAX_MEMBERS) return false;
  members.add(memberId);
  return true;
}

export class ServerUsageReporter {
  readonly #path: string;
  readonly #canSend: () => boolean;
  #analyticsOn: boolean;
  readonly #send: ServerUsageReporterOptions["send"];
  readonly #now: () => number;
  readonly #saveDelayMs: number;
  readonly #checkIntervalMs: number;
  readonly #days = new Map<string, DayCounts>();
  readonly #writes = Semaphore.makeUnsafe(1);
  readonly #sends = Semaphore.makeUnsafe(1);
  #today: string;
  #dirty = false;
  #stopped = false;
  #saveTimer: ReturnType<typeof setTimeout> | null = null;
  #checkTimer: ReturnType<typeof setInterval> | null = null;

  constructor(options: ServerUsageReporterOptions) {
    this.#path = options.path;
    this.#canSend = options.canSend;
    this.#analyticsOn = options.analyticsOn;
    this.#send = options.send;
    this.#now = options.now ?? Date.now;
    this.#saveDelayMs = options.saveDelayMs ?? SAVE_DELAY_MS;
    this.#checkIntervalMs = options.checkIntervalMs ?? CHECK_INTERVAL_MS;
    this.#today = usageDay(this.#now());
  }

  readonly start = Effect.fn("ServerUsageReporter.start")(function* (this: ServerUsageReporter) {
    const loaded = yield* Effect.result(readPreferenceFile(this.#path, decodeSavedDays));
    if (Result.isSuccess(loaded)) this.#merge(loaded.success);
    else if (!isMissingFileError(loaded.failure.cause) && !(loaded.failure.cause instanceof SyntaxError))
      logger.warn("The server usage counts could not be read.", toLogValue(loaded.failure));
    this.#checkTimer = setInterval(() => this.#check(), this.#checkIntervalMs);
    this.#checkTimer.unref?.();
    yield* this.sendClosedDays();
  });

  setAnalyticsOn(enabled: boolean): void {
    this.#analyticsOn = enabled;
  }

  aiTask(): void {
    if (!this.#analyticsOn) return;
    const counts = this.#current();
    if (counts.aiTasks >= MAX_AI_TASKS) return;
    counts.aiTasks += 1;
    this.#changed();
  }

  memberUsed(memberId: string, client: TeamClientUseKind | undefined): void {
    if (!this.#analyticsOn) return;
    const counts = this.#current();
    const addedToDay = addMember(counts.members, memberId);
    const addedToClient = client !== undefined && addMember(this.#client(counts, client).members, memberId);
    if (addedToDay || addedToClient) this.#changed();
  }

  clientMessage(client: TeamClientUseKind): void {
    if (!this.#analyticsOn) return;
    const counts = this.#client(this.#current(), client);
    if (counts.messages >= MAX_MESSAGES) return;
    counts.messages += 1;
    this.#changed();
  }

  readonly sendClosedDays = Effect.fn("ServerUsageReporter.sendClosedDays")(function* (this: ServerUsageReporter) {
    yield* this.#sends.withPermit(
      Effect.gen({ self: this }, function* () {
        this.#prune();
        const today = usageDay(this.#now());
        const closed = [...this.#days.keys()].filter((day) => day < today).sort();
        for (const day of closed) {
          const counts = this.#days.get(day);
          if (counts && !this.#analyticsOn) {
            this.#days.delete(day);
            this.#dirty = true;
            continue;
          }
          if (!counts || !this.#canSend()) break;
          const sent = yield* Effect.exit(
            this.#send({
              day,
              aiTasks: counts.aiTasks,
              activeMembers: counts.members.size,
              clients: clientReport(counts.clients),
            }),
          );
          if (Exit.isFailure(sent)) break;
          this.#days.delete(day);
          this.#dirty = true;
        }
      }),
    );
    yield* this.save();
  });

  readonly save = Effect.fn("ServerUsageReporter.save")(function* (this: ServerUsageReporter) {
    yield* this.#writes.withPermit(
      Effect.suspend(() => {
        if (!this.#dirty) return Effect.void;
        this.#dirty = false;
        return writePreferenceFile(this.#path, { version: 1, days: this.#serialize() }).pipe(
          Effect.tapError(() =>
            Effect.sync(() => {
              this.#dirty = true;
            }),
          ),
        );
      }),
    );
  });

  readonly stop = Effect.fn("ServerUsageReporter.stop")(function* (this: ServerUsageReporter) {
    this.#stopped = true;
    if (this.#checkTimer) clearInterval(this.#checkTimer);
    if (this.#saveTimer) clearTimeout(this.#saveTimer);
    this.#checkTimer = null;
    this.#saveTimer = null;
    yield* this.save();
  });

  #current(): DayCounts {
    const today = usageDay(this.#now());
    if (today !== this.#today) {
      this.#today = today;
      this.#check();
    }
    let counts = this.#days.get(today);
    if (!counts) {
      counts = { aiTasks: 0, members: new Set(), clients: new Map() };
      this.#days.set(today, counts);
    }
    return counts;
  }

  #client(day: DayCounts, client: TeamClientUseKind): ClientCounts {
    let counts = day.clients.get(client);
    if (!counts) {
      counts = { members: new Set(), messages: 0 };
      day.clients.set(client, counts);
    }
    return counts;
  }

  #merge(saved: Map<string, DayCounts>): void {
    for (const [day, counts] of saved) {
      const current = this.#days.get(day);
      if (!current) {
        this.#days.set(day, counts);
        continue;
      }
      current.aiTasks = Math.min(MAX_AI_TASKS, current.aiTasks + counts.aiTasks);
      for (const member of counts.members) addMember(current.members, member);
      for (const [kind, saved] of counts.clients) {
        const client = this.#client(current, kind);
        client.messages = Math.min(MAX_MESSAGES, client.messages + saved.messages);
        for (const member of saved.members) addMember(client.members, member);
      }
      this.#dirty = true;
    }
  }

  #prune(): void {
    const today = usageDay(this.#now());
    const oldest = new Date(Date.parse(`${today}T00:00:00Z`) - KEPT_DAYS * DAY_MS).toISOString().slice(0, 10);
    for (const day of [...this.#days.keys()]) {
      if (day >= oldest) continue;
      this.#days.delete(day);
      this.#dirty = true;
    }
  }

  #serialize(): Record<string, SavedDay> {
    const days: Record<string, SavedDay> = {};
    for (const [day, counts] of this.#days) {
      const clients: SavedDay["clients"] = {};
      for (const [kind, client] of counts.clients)
        clients[kind] = { members: [...client.members], messages: client.messages };
      days[day] = { aiTasks: counts.aiTasks, members: [...counts.members], clients };
    }
    return days;
  }

  #changed(): void {
    this.#dirty = true;
    if (this.#saveTimer || this.#stopped) return;
    this.#saveTimer = setTimeout(() => {
      this.#saveTimer = null;
      this.#run(this.save(), "The server usage counts could not be saved.");
    }, this.#saveDelayMs);
    this.#saveTimer.unref?.();
  }

  #check(): void {
    if (this.#stopped) return;
    this.#run(this.sendClosedDays(), "The server usage counts could not be sent.");
  }

  #run(effect: Effect.Effect<void, unknown>, message: string): void {
    Effect.runFork(effect.pipe(Effect.catch((error) => Effect.sync(() => logger.warn(message, toLogValue(error))))));
  }
}
