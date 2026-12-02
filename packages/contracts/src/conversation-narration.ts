import type { AgentProviderRef } from "./agent-providers";

const NARRATION_ITEM_ID = /:(?:narration:\d+|assistant(?::\d+)?|text:\d+)$/u;

const CODEX_MESSAGE_ITEM_ID = /^msg_[0-9a-f]+$/u;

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
