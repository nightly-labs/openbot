import type { AgentProviderRef } from "./agent-providers";
import { isChatChartLanguage, parseChatChart } from "./chat-chart";
import { chatPreviewKind } from "./chat-preview";

const NARRATION_ITEM_ID = /:(?:narration:\d+|assistant(?::\d+)?|text:\d+)$/u;

const CODEX_MESSAGE_ITEM_ID = /^msg_[0-9a-f]+$/u;

const CLAUDE_ASIDE_ITEM_ID = /:narration:\d+:aside$/u;

export function isNarrationItemId(id: string | undefined, provider: AgentProviderRef | undefined): boolean {
  if (id === undefined) return false;
  if (NARRATION_ITEM_ID.test(id)) return true;
  return provider === "codex" && CODEX_MESSAGE_ITEM_ID.test(id);
}

const ACP_TEXT_BEFORE_STEP_ITEM_ID = /:assistant:\d+$/u;

const TURN_ANSWER_ITEM_ID = /:assistant$/u;

export function isProgressBubbleItemId(id: string | undefined, provider: AgentProviderRef | undefined): boolean {
  if (id === undefined || !isNarrationItemId(id, provider) || ACP_TEXT_BEFORE_STEP_ITEM_ID.test(id)) return false;
  return provider === "claude" || !TURN_ANSWER_ITEM_ID.test(id);
}

const CLAUDE_ASIDE_NOTE_PARTS = /^(.*):narration:(\d+):aside$/u;

const CLAUDE_NOTE_PARTS = /^(.*):narration:(\d+)$/u;

export function claudeAsideNotesWithLaterNote(ids: Iterable<string | undefined>): ReadonlySet<string> {
  const lastNote = new Map<string, number>();
  const asides: { id: string; turn: string; index: number }[] = [];
  for (const id of ids) {
    if (id === undefined) continue;
    const aside = CLAUDE_ASIDE_NOTE_PARTS.exec(id);
    if (aside) {
      asides.push({ id, turn: aside[1] ?? "", index: Number(aside[2]) });
      continue;
    }
    const note = CLAUDE_NOTE_PARTS.exec(id);
    if (note) lastNote.set(note[1] ?? "", Math.max(lastNote.get(note[1] ?? "") ?? -1, Number(note[2])));
  }
  return new Set(asides.filter((aside) => (lastNote.get(aside.turn) ?? -1) > aside.index).map((aside) => aside.id));
}

export function isChatProgressItemId(
  id: string | undefined,
  provider: AgentProviderRef | undefined,
  asidesWithLaterNote: ReadonlySet<string>,
): boolean {
  if (isProgressBubbleItemId(id, provider)) return true;
  return provider === "claude" && id !== undefined && asidesWithLaterNote.has(id);
}

const CONTENT_CHARACTER = /[\p{L}\p{N}]/gu;

export function narrationKey(text: string): string {
  return text.replace(/\s+/gu, " ").trim();
}

export function showsNarration(text: string, shown: Set<string>): boolean {
  const key = narrationKey(text);
  if ((key.match(CONTENT_CHARACTER)?.length ?? 0) < 2 || shown.has(key)) return false;
  shown.add(key);
  return true;
}

export interface NarrationItem {
  readonly id: string;
  readonly text: string;
  readonly streaming: boolean;
}

export type TurnTimelineEntry =
  | { readonly kind: "input"; readonly turnId: string; readonly createdAt: string; readonly steered: boolean }
  | {
      readonly kind: "note";
      readonly turnId: string;
      readonly createdAt: string;
      readonly id: string;
      readonly text: string;
      readonly streaming: boolean;
    };

function isSteerAnswerNote(id: string): boolean {
  return [NARRATION_ITEM_ID, CODEX_MESSAGE_ITEM_ID, CLAUDE_ASIDE_ITEM_ID].some((pattern) => pattern.test(id));
}

export function steerAnswerNoteIds(entries: Iterable<TurnTimelineEntry>): ReadonlySet<string> {
  const turns = new Map<
    string,
    { inputs: Extract<TurnTimelineEntry, { kind: "input" }>[]; notes: Extract<TurnTimelineEntry, { kind: "note" }>[] }
  >();
  for (const entry of entries) {
    if (entry.kind === "note" && !isSteerAnswerNote(entry.id)) continue;
    const turn = turns.get(entry.turnId) ?? { inputs: [], notes: [] };
    if (entry.kind === "input") turn.inputs.push(entry);
    else turn.notes.push(entry);
    turns.set(entry.turnId, turn);
  }
  const answers = new Set<string>();
  for (const { inputs, notes } of turns.values()) {
    const steers = [...inputs]
      .sort((left, right) => left.createdAt.localeCompare(right.createdAt))
      .flatMap((input, index) => (input.steered || index > 0 ? [input.createdAt] : []));
    const timed = [...notes].sort((left, right) => left.createdAt.localeCompare(right.createdAt));
    for (const [index, steerAt] of steers.entries()) {
      const nextSteerAt = steers[index + 1];
      const answer = timed.find(
        (note) =>
          note.createdAt >= steerAt &&
          (nextSteerAt === undefined || note.createdAt < nextSteerAt) &&
          (note.streaming || (narrationKey(note.text).match(CONTENT_CHARACTER)?.length ?? 0) >= 2),
      );
      if (answer && !answer.streaming) answers.add(answer.id);
    }
  }
  return answers;
}

const CODE_FENCE_OPENING = /^ {0,3}(`{3,})([^`]*)$/u;

function drawsVisual(language: string, code: string): boolean {
  if (isChatChartLanguage(language)) return parseChatChart(code, language) !== null;
  return chatPreviewKind(language) !== null;
}

function visualBlocks(text: string): string[] {
  const lines = text.split("\n");
  const blocks: string[] = [];
  for (let start = 0; start < lines.length; start += 1) {
    const opening = CODE_FENCE_OPENING.exec(lines[start] ?? "");
    if (!opening) continue;
    const closing = new RegExp(`^ {0,3}\`{${opening[1]?.length ?? 3},}\\s*$`, "u");
    const end = lines.findIndex((line, index) => index > start && closing.test(line));
    if (end < 0) break;
    const language = opening[2]?.trim().split(/\s+/u)[0] ?? "";
    const code = lines.slice(start + 1, end).join("\n");
    if (code.trim() && drawsVisual(language, code)) blocks.push(code);
    start = end;
  }
  return blocks;
}

export function liftsVisualBlock(item: NarrationItem, shown: ReadonlySet<string>): boolean {
  if (item.streaming || !item.text.includes("```")) return false;
  if (![NARRATION_ITEM_ID, CODEX_MESSAGE_ITEM_ID, CLAUDE_ASIDE_ITEM_ID].some((pattern) => pattern.test(item.id)))
    return false;
  const known = [...shown];
  return visualBlocks(item.text).some((code) => {
    const key = narrationKey(code);
    return !known.some((text) => text.includes(key));
  });
}

export interface TimedNarrationItem extends NarrationItem {
  readonly createdAt: string | undefined;
}

export function liftedVisualItemIds(
  items: readonly TimedNarrationItem[],
  answers: Iterable<string>,
  answeredAt: string | undefined,
): Set<string> {
  const shown = new Set(answers);
  const lifted = new Set<string>();
  for (const item of items) {
    const beforeAnswer = !answeredAt || !item.createdAt || item.createdAt <= answeredAt;
    if (beforeAnswer && liftsVisualBlock(item, shown) && showsNarration(item.text, shown)) lifted.add(item.id);
  }
  return lifted;
}
