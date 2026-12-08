import {
  decodeHealthWriteAnswer,
  encodeHealthReadAnswer,
  encodeHealthWriteAnswer,
  HEALTH_LIMITS,
  type HealthReadAnswer,
  type HealthReadRequest,
  type HealthWriteEntry,
  type HealthWriteRequest,
  healthTypesOf,
  parseHealthReadAnswer,
  type UiBlockHealthRequest,
} from "@openbot/contracts/health";
import type { ConversationUiBlock } from "@openbot/contracts/ui-blocks";
import { type NativeHealthWriteEntry, nativeHealth } from "./health-native";

export type HealthOutcome =
  | { status: "answered"; text: string; denied: boolean; saved: boolean }
  | { status: "unavailable" | "needsPermission" | "failed" };

type AnsweredHealth = Extract<HealthOutcome, { status: "answered" }>;

const writtenAnswers = new Map<string, AnsweredHealth>();

function writtenKey(serverId: string, messageId: string): string {
  return `${serverId}\n${messageId}`;
}

export function writtenHealthAnswer(serverId: string, messageId: string | undefined): AnsweredHealth | undefined {
  return messageId ? writtenAnswers.get(writtenKey(serverId, messageId)) : undefined;
}

export async function answerHealthRequest(
  serverId: string,
  messageId: string | undefined,
  request: UiBlockHealthRequest,
  mayAsk: boolean,
): Promise<HealthOutcome> {
  const written = writtenHealthAnswer(serverId, messageId);
  if (written) return written;
  const outcome = await runHealthRequest(request, mayAsk);
  if (request.action === "write" && outcome.status === "answered" && messageId)
    writtenAnswers.set(writtenKey(serverId, messageId), outcome);
  return outcome;
}

export function healthRequestOf(block: ConversationUiBlock | undefined): UiBlockHealthRequest | null {
  return block?.health && block.spec.type === "form" ? block.health : null;
}

export function healthAvailable(): boolean {
  try {
    return nativeHealth?.isAvailable() === true;
  } catch {
    return false;
  }
}

function fitted(answer: HealthReadAnswer): string | null {
  const workouts = [...(answer.workouts ?? [])];
  let current: HealthReadAnswer = answer;
  let text = encodeHealthReadAnswer(current);
  while (text.length > HEALTH_LIMITS.answer && workouts.length > 0) {
    workouts.pop();
    current = { ...answer, workouts, moreWorkouts: true };
    text = encodeHealthReadAnswer(current);
  }
  return text.length > HEALTH_LIMITS.answer ? null : text;
}

async function readHealth(request: HealthReadRequest): Promise<HealthOutcome> {
  if (!nativeHealth) return { status: "unavailable" };
  const raw = await nativeHealth.read({
    types: request.types,
    start: Date.parse(request.start),
    end: Date.parse(request.end),
    interval: request.interval,
  });
  const answer = parseHealthReadAnswer(JSON.parse(raw));
  const text = answer ? fitted(answer) : null;
  return text ? { status: "answered", text, denied: false, saved: true } : { status: "failed" };
}

function nativeEntry(entry: HealthWriteEntry): NativeHealthWriteEntry {
  const start = Date.parse(entry.start);
  if (entry.type === "workouts")
    return {
      type: entry.type,
      activity: entry.activity,
      start,
      end: Date.parse(entry.end),
      ...(entry.energyKcal === undefined ? {} : { energyKcal: entry.energyKcal }),
      ...(entry.distanceMeters === undefined ? {} : { distanceMeters: entry.distanceMeters }),
    };
  if ("value" in entry)
    return {
      type: entry.type,
      value: entry.value,
      start,
      ...(entry.end === undefined ? {} : { end: Date.parse(entry.end) }),
    };
  return { type: entry.type, start, end: Date.parse(entry.end) };
}

async function writeHealth(request: HealthWriteRequest): Promise<HealthOutcome> {
  if (!nativeHealth) return { status: "unavailable" };
  const results = await nativeHealth.write(request.entries.map(nativeEntry));
  const answer = decodeHealthWriteAnswer(JSON.stringify({ v: 1, results }), request.entries.length);
  if (!answer) return { status: "failed" };
  return {
    status: "answered",
    text: encodeHealthWriteAnswer(answer),
    denied: answer.results.includes("denied"),
    saved: answer.results.includes("saved"),
  };
}

export async function runHealthRequest(request: UiBlockHealthRequest, mayAsk: boolean): Promise<HealthOutcome> {
  if (!nativeHealth || !healthAvailable()) return { status: "unavailable" };
  const types = healthTypesOf(request);
  const read = request.action === "read" ? types : [];
  const write = request.action === "write" ? types : [];
  try {
    if (await nativeHealth.needsAuthorization(read, write)) {
      if (!mayAsk) return { status: "needsPermission" };
      await nativeHealth.requestAuthorization(read, write);
    }
    return request.action === "read" ? await readHealth(request) : await writeHealth(request);
  } catch {
    return { status: "failed" };
  }
}
