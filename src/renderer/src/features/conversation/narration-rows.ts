import type { AgentProviderRef } from "@openbot/contracts/agent-providers";
import {
  claudeAsideNotesWithLaterNote,
  isChatProgressItemId,
  isNarrationItemId,
  isProgressBubbleItemId,
  type NarrationItem,
  showsNarration,
  steerAnswerItemIds,
  steerTimesOfTurn,
} from "@openbot/contracts/conversation-narration";
import type { AgentMessage } from "@openbot/ui/data";
import { formatMessageTime } from "../../app-message-projection";
import { liftedVisualIds, sameList, type TurnAnswer, type TurnAnswerLookup, turnAnswers } from "./turn-steps";

export type NarrationItemFilter = (
  item: NarrationItem,
  provider: AgentProviderRef | undefined,
  lifted: ReadonlySet<string>,
  asidesWithLaterNote: ReadonlySet<string>,
  steerAnswers: ReadonlySet<string>,
) => boolean;

const progressNote: NarrationItemFilter = (item, provider) => isProgressBubbleItemId(item.id, provider);

export const visualUpdate: NarrationItemFilter = (item, _provider, lifted) => lifted.has(item.id);

export const progressOrVisualUpdate: NarrationItemFilter = (
  item,
  provider,
  lifted,
  asidesWithLaterNote,
  steerAnswers,
) =>
  progressNote(item, provider, lifted, asidesWithLaterNote, steerAnswers) ||
  visualUpdate(item, provider, lifted, asidesWithLaterNote, steerAnswers);

export const chatProgressOrVisualUpdate: NarrationItemFilter = (
  item,
  provider,
  lifted,
  asidesWithLaterNote,
  steerAnswers,
) =>
  isChatProgressItemId(item.id, provider, asidesWithLaterNote, steerAnswers) ||
  visualUpdate(item, provider, lifted, asidesWithLaterNote, steerAnswers);

export type TurnSteerLookup = ReadonlyMap<string, readonly string[]>;

const NO_TURN_STEERS: TurnSteerLookup = new Map();

export function turnSteers(rows: readonly AgentMessage[]): TurnSteerLookup {
  const turns = new Map<string, { inputTimes: string[]; otherRowTimes: string[] }>();
  for (const row of rows) {
    if (!row.turnId) continue;
    let turn = turns.get(row.turnId);
    if (!turn) {
      turn = { inputTimes: [], otherRowTimes: [] };
      turns.set(row.turnId, turn);
    }
    if ((row.author === "you" || row.exchange?.direction === "incoming") && row.createdAt)
      turn.inputTimes.push(row.createdAt);
    else {
      if (row.createdAt) turn.otherRowTimes.push(row.createdAt);
      for (const at of row.itemCreatedAt ?? []) if (at) turn.otherRowTimes.push(at);
    }
    if (row.turnStartedAt) turn.otherRowTimes.push(row.turnStartedAt);
  }
  const steers = new Map<string, readonly string[]>();
  for (const [turnId, turn] of turns) {
    const times = steerTimesOfTurn(turn.inputTimes, turn.otherRowTimes);
    if (times.length > 0) steers.set(turnId, times);
  }
  return steers;
}

interface NarrationInputs {
  readonly items: readonly string[];
  readonly itemIds: readonly (string | undefined)[];
  readonly itemCreatedAt: readonly (string | undefined)[];
  readonly itemStreaming: readonly (boolean | undefined)[];
  readonly turnId: string | undefined;
  readonly senderAgentId: string | undefined;
  readonly time: string;
  readonly animate: boolean | undefined;
  readonly provider: AgentProviderRef | undefined;
  readonly shownItem: NarrationItemFilter;
  readonly answerTexts: readonly string[];
  readonly answerAt: string | undefined;
  readonly steerTimes: readonly string[];
}

const knownNarration = new WeakMap<AgentMessage, { inputs: NarrationInputs; rows: AgentMessage[] }>();

function narrationInputs(
  thinking: AgentMessage,
  provider: AgentProviderRef | undefined,
  shownItem: NarrationItemFilter,
  answer: TurnAnswer | undefined,
  steerTimes: readonly string[],
): NarrationInputs {
  const items = thinking.items ?? [];
  return {
    items: [...items],
    itemIds: items.map((_, index) => thinking.itemIds?.[index]),
    itemCreatedAt: items.map((_, index) => thinking.itemCreatedAt?.[index]),
    itemStreaming: items.map((_, index) => thinking.itemStreaming?.[index]),
    turnId: thinking.turnId,
    senderAgentId: thinking.senderAgentId,
    time: thinking.time,
    animate: thinking.animate,
    provider,
    shownItem,
    answerTexts: [...(answer?.texts ?? [])],
    answerAt: answer?.at,
    steerTimes,
  };
}

function sameNarrationInputs(left: NarrationInputs, right: NarrationInputs): boolean {
  return (
    left.turnId === right.turnId &&
    left.senderAgentId === right.senderAgentId &&
    left.time === right.time &&
    left.animate === right.animate &&
    left.provider === right.provider &&
    left.shownItem === right.shownItem &&
    left.answerAt === right.answerAt &&
    sameList(left.items, right.items) &&
    sameList(left.itemIds, right.itemIds) &&
    sameList(left.itemCreatedAt, right.itemCreatedAt) &&
    sameList(left.itemStreaming, right.itemStreaming) &&
    sameList(left.answerTexts, right.answerTexts) &&
    sameList(left.steerTimes, right.steerTimes)
  );
}

export function narrationRows(
  thinking: AgentMessage,
  provider: AgentProviderRef | undefined,
  shownItem: NarrationItemFilter = progressNote,
  answers?: TurnAnswerLookup,
  steers: TurnSteerLookup = NO_TURN_STEERS,
): AgentMessage[] {
  const steerTimes = (thinking.turnId === undefined ? undefined : steers.get(thinking.turnId)) ?? [];
  if (answers === undefined) return freshNarrationRows(thinking, provider, shownItem, answers, steerTimes);
  const answer = thinking.turnId === undefined ? undefined : answers.get(thinking.turnId);
  const inputs = narrationInputs(thinking, provider, shownItem, answer, steerTimes);
  const known = knownNarration.get(thinking);
  if (known && sameNarrationInputs(known.inputs, inputs)) return known.rows;
  const fresh = freshNarrationRows(thinking, provider, shownItem, answers, steerTimes);
  const rows = known && sameRows(known.rows, fresh) ? known.rows : fresh;
  knownNarration.set(thinking, { inputs, rows });
  return rows;
}

function sameRow(left: AgentMessage, right: AgentMessage | undefined): boolean {
  return (
    right !== undefined &&
    left.id === right.id &&
    left.turnId === right.turnId &&
    left.senderAgentId === right.senderAgentId &&
    left.body === right.body &&
    left.time === right.time &&
    left.createdAt === right.createdAt &&
    left.streaming === right.streaming &&
    left.animate === right.animate
  );
}

function sameRows(left: readonly AgentMessage[], right: readonly AgentMessage[]): boolean {
  return left.length === right.length && left.every((row, index) => sameRow(row, right[index]));
}

function freshNarrationRows(
  thinking: AgentMessage,
  provider: AgentProviderRef | undefined,
  shownItem: NarrationItemFilter,
  answers: TurnAnswerLookup | undefined,
  steerTimes: readonly string[],
): AgentMessage[] {
  const items = thinking.items ?? [];
  const rows: AgentMessage[] = [];
  const answer = thinking.turnId === undefined ? undefined : answers?.get(thinking.turnId);
  const shown = new Set<string>(answer?.texts);
  const lifted = answers === undefined ? new Set<string>() : liftedVisualIds(thinking, answer);
  const asidesWithLaterNote = claudeAsideNotesWithLaterNote(thinking.itemIds ?? []);
  const steerAnswers = steerAnswerItemIds(
    items.flatMap((text, index) => {
      const id = thinking.itemIds?.[index];
      return id
        ? [
            {
              id,
              text,
              streaming: thinking.itemStreaming?.[index] === true,
              createdAt: thinking.itemCreatedAt?.[index],
            },
          ]
        : [];
    }),
    steerTimes,
    provider,
  );
  for (const [index, body] of items.entries()) {
    const id = thinking.itemIds?.[index];
    if (!id) continue;
    const item = { id, text: body, streaming: thinking.itemStreaming?.[index] === true };
    if (!shownItem(item, provider, lifted, asidesWithLaterNote, steerAnswers) || !showsNarration(body, shown)) continue;
    const createdAt = thinking.itemCreatedAt?.[index];
    rows.push({
      id,
      ...(thinking.turnId === undefined ? {} : { turnId: thinking.turnId }),
      author: "agent",
      ...(thinking.senderAgentId === undefined ? {} : { senderAgentId: thinking.senderAgentId }),
      body,
      time: createdAt ? formatMessageTime(createdAt) : thinking.time,
      ...(createdAt ? { createdAt } : {}),
      streaming: thinking.itemStreaming?.[index] === true,
      itemType: "commentary",
      kind: "text",
      animate: thinking.animate,
    });
  }
  return rows;
}

export function questionContextRows(thinking: AgentMessage, provider: AgentProviderRef | undefined): AgentMessage[] {
  return narrationRows(thinking, provider, (item, itemProvider) => isNarrationItemId(item.id, itemProvider));
}

function threadRows(
  messages: readonly AgentMessage[],
  provider: AgentProviderRef | undefined,
  shownItem: NarrationItemFilter,
): AgentMessage[] {
  const turns: AgentMessage[][] = [];
  const answers = turnAnswers(messages);
  const steers = turnSteers(messages);
  const listed = messages.flatMap((message) => {
    if (message.kind !== "thinking") return [message];
    const rows = [...narrationRows(message, provider, shownItem, answers, steers), message];
    turns.push(rows);
    return rows;
  });
  return placeUpdatesAfterSteers(listed, turns);
}

export function naturalThreadRows(
  messages: readonly AgentMessage[],
  provider: AgentProviderRef | undefined,
  held: (message: AgentMessage) => boolean,
): AgentMessage[] {
  return threadRows(messages, provider, chatProgressOrVisualUpdate).filter((message) => !held(message));
}

export function classicThreadRows(
  messages: readonly AgentMessage[],
  provider: AgentProviderRef | undefined,
): AgentMessage[] {
  return threadRows(messages, provider, visualUpdate);
}

export function placeTurnRowsByTime(rows: readonly AgentMessage[], turns: readonly AgentMessage[][]): AgentMessage[] {
  const timed = turns.flatMap((turn) => {
    let at = "";
    return turn.map((row) => {
      if (row.kind !== "thinking" || !at) at = row.createdAt ?? at;
      return { row, at };
    });
  });
  if (timed.length === 0) return [...rows];
  timed.sort((left, right) => (left.at < right.at ? -1 : left.at > right.at ? 1 : 0));
  const placed: AgentMessage[] = [];
  let next = 0;
  for (const row of rows) {
    const at = row.createdAt;
    for (let update = timed[next]; at && update && update.at < at; update = timed[++next]) placed.push(update.row);
    placed.push(row);
  }
  for (const { row } of timed.slice(next)) placed.push(row);
  return placed;
}

export function placeUpdatesAfterSteers(rows: AgentMessage[], turns: readonly AgentMessage[][]): AgentMessage[] {
  const steerTimes = turnSteerTimes(rows);
  const moved = new Map<string, { row: AgentMessage; at: string }[]>();
  for (const turn of turns) {
    const turnId = turn[0]?.turnId;
    const steerAt = turnId ? steerTimes.get(turnId) : undefined;
    if (!turnId || steerAt === undefined) continue;
    const later = turn.flatMap((row) =>
      row.kind !== "thinking" && row.createdAt && row.createdAt >= steerAt ? [{ row, at: row.createdAt }] : [],
    );
    const last = later.at(-1);
    if (!last) continue;
    const steps = turn.at(-1);
    if (steps?.kind === "thinking") later.push({ row: steps, at: last.at });
    moved.set(turnId, later);
  }
  if (moved.size === 0) return rows;
  const movedRows = new Set([...moved.values()].flat().map(({ row }) => row));
  const kept = rows.filter((row) => !movedRows.has(row));
  const lastOfTurn = new Map(kept.flatMap((row, index) => (row.turnId ? [[row.turnId, index] as const] : [])));
  const placed: AgentMessage[] = [];
  for (const [index, row] of kept.entries()) {
    const waiting = row.turnId ? moved.get(row.turnId) : undefined;
    const createdAt = row.createdAt;
    if (waiting && createdAt) {
      const newer = waiting.findIndex(({ at }) => at >= createdAt);
      placed.push(...waiting.splice(0, newer < 0 ? waiting.length : newer).map((update) => update.row));
    }
    placed.push(row);
    if (waiting && lastOfTurn.get(row.turnId ?? "") === index) placed.push(...waiting.splice(0).map(({ row }) => row));
  }
  return placed;
}

function turnSteerTimes(rows: readonly AgentMessage[]): Map<string, string> {
  const firstTimes = new Map<string, string>();
  const inputs = new Map<string, AgentMessage[]>();
  const questions = new Map<string, string>();
  for (const row of rows) {
    if (!row.turnId || !row.createdAt) continue;
    const first = firstTimes.get(row.turnId);
    if (first === undefined || row.createdAt < first) firstTimes.set(row.turnId, row.createdAt);
    const asked = questions.get(row.turnId);
    if (row.questionPrompt && (asked === undefined || row.createdAt < asked)) questions.set(row.turnId, row.createdAt);
    if (row.author !== "you" && row.exchange?.direction !== "incoming") continue;
    inputs.set(row.turnId, [...(inputs.get(row.turnId) ?? []), row]);
  }
  const steerTimes = new Map(questions);
  for (const [turnId, turnInputs] of inputs) {
    const second = turnInputs.map((row) => row.createdAt ?? "").sort()[1];
    const first = firstTimes.get(turnId) ?? "";
    const steers = turnInputs.flatMap((row) =>
      row.steered && row.createdAt && row.createdAt > first ? [row.createdAt] : [],
    );
    const asked = questions.get(turnId);
    const steerAt = [
      ...(second === undefined ? [] : [second]),
      ...steers,
      ...(asked === undefined ? [] : [asked]),
    ].sort()[0];
    if (steerAt !== undefined) steerTimes.set(turnId, steerAt);
  }
  return steerTimes;
}
