import { type ChannelMessage, type ConversationMessage, isAgentAnswer } from "@openbot/contracts/ipc";
import { markdownPreviewSource } from "@openbot/contracts/markdown-preview-text";
import { cleanAgentMessageText } from "@openbot/team-client/agent-message-text";
import { isTurnThought, type TurnStepLine, type TurnStepLines } from "../../workspace/model/turn-step-lines";
import { messageTime } from "./message-time";

export type TurnThinkingStep =
  | { id: string; kind: "thought"; text: string; createdAt: string; streaming: boolean }
  | { id: string; kind: "progress"; text: string };

export function turnThinkingSteps(
  messages: readonly ConversationMessage[],
  turnId: string,
  lines: readonly TurnStepLine[] = [],
): TurnThinkingStep[] {
  const thoughts = messages.filter((message) => message.turnId === turnId && isTurnThought(message));
  const known = new Set(thoughts.map((message) => message.id));
  const byThought = new Map<string | null, TurnThinkingStep[]>();
  for (const line of lines) {
    const after = line.after !== null && known.has(line.after) ? line.after : null;
    const group = byThought.get(after) ?? [];
    group.push({ id: line.id, kind: "progress", text: line.text });
    byThought.set(after, group);
  }
  const linesAfter = (id: string | null) => byThought.get(id) ?? [];
  const steps = [...linesAfter(null)];
  for (const message of thoughts) {
    steps.push({
      id: message.id,
      kind: "thought",
      text: markdownPreviewSource(cleanAgentMessageText(message.text).trim()),
      createdAt: message.createdAt,
      streaming: message.status === "streaming",
    });
    steps.push(...linesAfter(message.id));
  }
  return steps;
}

export function turnStartLoaded(messages: readonly ConversationMessage[], turnId: string): boolean {
  return messages.findIndex((message) => message.turnId === turnId) > 0;
}

interface TurnClock {
  startedAt?: number;
  ownStartedAt?: number;
  measuredStartedAt?: number;
  endedAt?: number;
}

function isIncomingMessage(message: ConversationMessage): boolean {
  return message.author === "user" || message.author === "agent";
}

function tick(clock: TurnClock, message: ConversationMessage, at: number, output: boolean): void {
  clock.startedAt = Math.min(clock.startedAt ?? at, at);
  if (!isIncomingMessage(message)) clock.ownStartedAt = Math.min(clock.ownStartedAt ?? at, at);
  if (output) clock.endedAt = Math.max(clock.endedAt ?? at, at);
  const measured = message.turnStartedAt === undefined ? Number.NaN : messageTime(message.turnStartedAt);
  if (Number.isFinite(measured)) clock.measuredStartedAt = Math.min(clock.measuredStartedAt ?? measured, measured);
}

function clockStart(clock: TurnClock, live: boolean): number | undefined {
  if (clock.measuredStartedAt !== undefined) return clock.measuredStartedAt;
  const ownOutputFirst =
    clock.ownStartedAt !== undefined && clock.endedAt !== undefined && clock.ownStartedAt < clock.endedAt;
  return !live && ownOutputFirst ? clock.ownStartedAt : clock.startedAt;
}

export function turnTimes(
  messages: readonly ConversationMessage[],
  turnId: string,
  live = false,
): { startedAt: number; endedAt: number } | null {
  const clock: TurnClock = {};
  for (const message of messages) {
    if (message.turnId !== turnId) continue;
    const at = messageTime(message.createdAt);
    if (!Number.isFinite(at)) continue;
    tick(clock, message, at, isAgentAnswer(message) || isTurnThought(message));
  }
  const startedAt = clockStart(clock, live);
  return startedAt === undefined ? null : { startedAt, endedAt: Math.max(startedAt, clock.endedAt ?? startedAt) };
}

export interface TurnStepsSummary {
  turnId: string;
  steps: number;
  seconds: number | null;
}

export function thinkingRowId(turnId: string): string {
  return `thinking:${turnId}`;
}

function silentAnswer(message: ConversationMessage): boolean {
  return (
    message.author === "assistant" &&
    message.itemType !== "commentary" &&
    message.status === "completed" &&
    !message.text.trim() &&
    !message.attachments?.length &&
    !message.imageGeneration &&
    !message.videoGeneration &&
    !message.questionPrompt
  );
}

interface TurnTally extends TurnClock {
  thoughts: number;
  thoughtRowId: string;
  answerId: string | null;
  silent: boolean;
}

function tallyTurns<T>(
  items: readonly T[],
  read: (item: T) => { rowId: string; message: ConversationMessage } | null,
): Map<string, TurnTally> {
  const turns = new Map<string, TurnTally>();
  for (const item of items) {
    const entry = read(item);
    const turnId = entry?.message.turnId;
    if (!entry || !turnId) continue;
    const { message } = entry;
    const thought = isTurnThought(message);
    const answer = !thought && isAgentAnswer(message);
    let turn = turns.get(turnId);
    if (!turn) {
      turn = { thoughts: 0, thoughtRowId: "", answerId: null, silent: false };
      turns.set(turnId, turn);
    }
    if (thought) {
      if (turn.thoughts === 0) turn.thoughtRowId = entry.rowId;
      turn.thoughts += 1;
    } else if (answer) turn.answerId ??= entry.rowId;
    else if (silentAnswer(message)) turn.silent = true;
    const at = messageTime(message.createdAt);
    if (!Number.isFinite(at)) continue;
    tick(turn, message, at, thought || answer);
  }
  return turns;
}

function turnSeconds(turn: TurnTally): number | null {
  const start = clockStart(turn, false);
  return start === undefined ? null : Math.round((Math.max(start, turn.endedAt ?? 0) - start) / 1000);
}

export function finishedTurnSummaries(
  messages: readonly ConversationMessage[],
  activeTurnId: string | null,
  lines: TurnStepLines,
  previous?: ReadonlyMap<string, TurnStepsSummary>,
): ReadonlyMap<string, TurnStepsSummary> {
  return turnSummaries(messages, activeTurnId, false, lines, previous);
}

export function chatTurnSummaries(
  messages: readonly ConversationMessage[],
  activeTurnId: string | null,
  lines: TurnStepLines,
  previous?: ReadonlyMap<string, TurnStepsSummary>,
): ReadonlyMap<string, TurnStepsSummary> {
  return turnSummaries(messages, activeTurnId, true, lines, previous);
}

function turnSummaries(
  messages: readonly ConversationMessage[],
  activeTurnId: string | null,
  withLiveAnswer: boolean,
  lines: TurnStepLines,
  previous: ReadonlyMap<string, TurnStepsSummary> | undefined,
): ReadonlyMap<string, TurnStepsSummary> {
  const turns = tallyTurns(messages, (message) =>
    !withLiveAnswer && message.turnId === activeTurnId ? null : { rowId: message.id, message },
  );
  const summaries = new Map<string, TurnStepsSummary>();
  for (const [turnId, turn] of turns) {
    const steps = turn.thoughts + (lines[turnId]?.length ?? 0);
    if (steps === 0) continue;
    if (turnId === activeTurnId) {
      if (turn.answerId) summaries.set(turn.answerId, { turnId, steps, seconds: null });
      continue;
    }
    const rowId = turn.answerId ?? (turn.thoughts > 0 && !turn.silent ? thinkingRowId(turnId) : null);
    if (rowId) summaries.set(rowId, { turnId, steps, seconds: turnSeconds(turn) });
  }
  return keptSummaries(summaries, previous);
}

export function answerlessTurnSummaries(
  summaries: ReadonlyMap<string, TurnStepsSummary> | undefined,
): ReadonlyMap<string, TurnStepsSummary> | undefined {
  if (!summaries) return undefined;
  return new Map([...summaries].filter(([rowId, summary]) => rowId === thinkingRowId(summary.turnId)));
}

export function channelTurnSummaries(
  messages: readonly ChannelMessage[],
  running: (turnId: string, agentId: string) => boolean,
  withAnswers: boolean,
  previous?: ReadonlyMap<string, TurnStepsSummary>,
): ReadonlyMap<string, TurnStepsSummary> {
  const authors = new Map<string, string>();
  const turns = tallyTurns(messages, (entry) => {
    if (entry.author.kind !== "agent" || (entry.superseded && entry.message.itemType === "commentary")) return null;
    if (entry.message.turnId) authors.set(entry.message.turnId, entry.author.id);
    return { rowId: entry.id, message: entry.message };
  });
  const summaries = new Map<string, TurnStepsSummary>();
  for (const [turnId, turn] of turns) {
    const agentId = authors.get(turnId);
    if (turn.thoughts === 0 || !agentId) continue;
    const live = running(turnId, agentId);
    const rowId = turn.answerId ? (withAnswers ? turn.answerId : null) : turn.silent || live ? null : turn.thoughtRowId;
    if (rowId) summaries.set(rowId, { turnId, steps: turn.thoughts, seconds: live ? null : turnSeconds(turn) });
  }
  return keptSummaries(summaries, previous);
}

function keptSummaries(
  summaries: ReadonlyMap<string, TurnStepsSummary>,
  previous: ReadonlyMap<string, TurnStepsSummary> | undefined,
): ReadonlyMap<string, TurnStepsSummary> {
  const same =
    previous?.size === summaries.size &&
    [...summaries].every(([id, summary]) => {
      const kept = previous.get(id);
      return kept?.turnId === summary.turnId && kept.steps === summary.steps && kept.seconds === summary.seconds;
    });
  return same && previous ? previous : summaries;
}
