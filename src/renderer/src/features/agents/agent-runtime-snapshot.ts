import type { AgentApproval, AgentEvent, AgentRuntimePrompt, AgentRuntimeSnapshot } from "@openbot/contracts/ipc";
import {
  isSamePromptRequest,
  keepWholeApprovals,
  reconcilePendingRequests,
  withWholePromptText,
} from "@openbot/team-client/runtime-attention";
import { promptRequestKey } from "../conversation/conversation-keys";

type PromptEvent = Extract<AgentEvent, { type: "prompt" }>;
type BrowserTakeoverEvent = Extract<AgentEvent, { type: "browser-takeover-requested" }>;

type AttentionEvent = PromptEvent | BrowserTakeoverEvent;

export type PendingAttentionPrompts = Record<string, AttentionEvent | undefined>;

export function attentionKey(agentId: string, threadId: string | null): string {
  return `${agentId}\u0000${threadId ?? ""}`;
}

function promptAnswerInFlight(
  prompt: { agentId: string; threadId: string; turnId: string; requestId: string | number },
  submittedRequests: Record<string, string | undefined>,
): boolean {
  const key = promptRequestKey(prompt.turnId, prompt.requestId);
  return (
    key === submittedRequests[prompt.agentId] ||
    key === submittedRequests[attentionKey(prompt.agentId, prompt.threadId)]
  );
}

export function attentionEventKey(event: AttentionEvent): string {
  return event.type === "prompt"
    ? attentionKey(event.agentId, event.threadId)
    : attentionKey(event.request.agentId, event.request.threadId);
}

export function attentionAgentId(event: AttentionEvent): string {
  return event.type === "prompt" ? event.agentId : event.request.agentId;
}

export function attentionOfAgent(prompts: PendingAttentionPrompts, agentId: string): AttentionEvent[] {
  return Object.values(prompts).filter(
    (event): event is AttentionEvent => event !== undefined && attentionAgentId(event) === agentId,
  );
}

export function withoutAttention(
  prompts: PendingAttentionPrompts,
  matches: (event: AttentionEvent) => boolean,
): PendingAttentionPrompts {
  const kept = Object.entries(prompts).filter(([, event]) => event !== undefined && !matches(event));
  return kept.length === Object.keys(prompts).length ? prompts : Object.fromEntries(kept);
}

export function shownAttention(prompts: PendingAttentionPrompts): AttentionEvent[] {
  return Object.entries(prompts).flatMap(([key, event]) => (event && key === attentionEventKey(event) ? [event] : []));
}

export function openPromptOf(
  prompts: PendingAttentionPrompts,
  agentId: string,
  threadId: string | null,
  requestId: string | number,
): PromptEvent | undefined {
  const key = attentionKey(agentId, threadId);
  return Object.values(prompts).find(
    (event): event is PromptEvent =>
      event?.type === "prompt" && attentionEventKey(event) === key && String(event.requestId) === String(requestId),
  );
}

export function otherPromptWaits(prompts: PendingAttentionPrompts, prompt: PromptEvent | undefined): boolean {
  if (!prompt) return false;
  const key = attentionEventKey(prompt);
  return Object.values(prompts).some(
    (event) =>
      event?.type === "prompt" &&
      attentionEventKey(event) === key &&
      String(event.requestId) !== String(prompt.requestId),
  );
}

export function attentionByAgent(
  prompts: PendingAttentionPrompts,
  agents: readonly { id: string; threadId: string | null }[],
): PendingAttentionPrompts {
  const byAgent: PendingAttentionPrompts = {};
  for (const event of shownAttention(prompts)) byAgent[attentionAgentId(event)] = event;
  for (const agent of agents) {
    const own = prompts[attentionKey(agent.id, agent.threadId)];
    if (own) byAgent[agent.id] = own;
  }
  return byAgent;
}

function queuedPromptKey(prompt: { agentId: string; threadId: string; requestId: string | number }): string {
  return `${attentionKey(prompt.agentId, prompt.threadId)}\u0000${String(prompt.requestId)}`;
}

function samePromptRequest(left: AttentionEvent | undefined, right: PromptEvent): left is PromptEvent {
  return left?.type === "prompt" && isSamePromptRequest(left, right);
}

function placePrompt(next: PendingAttentionPrompts, prompt: PromptEvent): void {
  const key = attentionEventKey(prompt);
  const shown = next[key];
  if (shown !== undefined && !samePromptRequest(shown, prompt)) {
    next[queuedPromptKey(prompt)] = prompt;
    return;
  }
  next[key] = prompt;
  delete next[queuedPromptKey(prompt)];
}

function placeTakeover(next: PendingAttentionPrompts, event: BrowserTakeoverEvent): void {
  const key = attentionEventKey(event);
  const shown = next[key];
  if (shown?.type !== "prompt") {
    next[key] = event;
    return;
  }
  const entries = Object.entries(next);
  for (const [entryKey] of entries) delete next[entryKey];
  for (const [entryKey, entry] of entries) {
    if (entryKey !== key) next[entryKey] = entry;
    else {
      next[key] = event;
      next[queuedPromptKey(shown)] = shown;
    }
  }
}

export function withPendingAttention(current: PendingAttentionPrompts, event: AttentionEvent): PendingAttentionPrompts {
  const next = { ...current };
  if (event.type === "prompt") placePrompt(next, event);
  else placeTakeover(next, event);
  return next;
}

export function withNextPromptShown(prompts: PendingAttentionPrompts): PendingAttentionPrompts {
  let next = prompts;
  for (const [key, event] of Object.entries(prompts)) {
    if (event?.type !== "prompt") continue;
    const slot = attentionEventKey(event);
    const shown = next[slot];
    if (key === slot || (shown !== undefined && !samePromptRequest(shown, event))) continue;
    if (next === prompts) next = { ...prompts };
    delete next[key];
    if (shown === undefined) next[slot] = event;
  }
  return next;
}

function hasPromptRequest(prompts: PendingAttentionPrompts, prompt: AgentRuntimePrompt): boolean {
  return Object.values(prompts).some(
    (event) =>
      event?.type === "prompt" &&
      event.agentId === prompt.agentId &&
      String(event.requestId) === String(prompt.requestId),
  );
}

export function reconcileAttentionPrompts(
  current: PendingAttentionPrompts,
  snapshot: Pick<AgentRuntimeSnapshot, "attentionComplete" | "pendingPrompts" | "pendingBrowserTakeovers">,
  submittedRequests: Record<string, string | undefined>,
): PendingAttentionPrompts {
  const next: PendingAttentionPrompts = snapshot.attentionComplete ? {} : { ...current };
  const listed = snapshot.pendingPrompts
    .filter((prompt) => !promptAnswerInFlight(prompt, submittedRequests))
    .map((prompt): PromptEvent => {
      const event: PromptEvent = { type: "prompt", ...prompt };
      const known = [current[attentionEventKey(event)], current[queuedPromptKey(event)]].find((candidate) =>
        samePromptRequest(candidate, event),
      );
      return known?.type === "prompt" ? withWholePromptText(event, known.questions) : event;
    });
  const shown = (prompt: PromptEvent) => samePromptRequest(current[attentionEventKey(prompt)], prompt);
  for (const prompt of [...listed.filter(shown), ...listed.filter((prompt) => !shown(prompt))])
    placePrompt(next, prompt);
  for (const request of snapshot.pendingBrowserTakeovers)
    placeTakeover(next, { type: "browser-takeover-requested", request });
  return keepEqualRecord(current, withNextPromptShown(next));
}

export function withListedPrompts(
  current: PendingAttentionPrompts,
  prompts: readonly AgentRuntimePrompt[],
  submittedRequests: Record<string, string | undefined>,
  askedDuringRead: ReadonlySet<string>,
): PendingAttentionPrompts {
  const listedRequests = new Set(prompts.map((prompt) => String(prompt.requestId)));
  const listedThreads = new Set(prompts.map((prompt) => attentionKey(prompt.agentId, prompt.threadId)));
  const next: PendingAttentionPrompts = {
    ...withoutAttention(
      current,
      (event) =>
        event.type === "prompt" &&
        listedThreads.has(attentionEventKey(event)) &&
        !listedRequests.has(String(event.requestId)) &&
        !askedDuringRead.has(String(event.requestId)),
    ),
  };
  for (const prompt of prompts) {
    if (!hasPromptRequest(next, prompt) && !promptAnswerInFlight(prompt, submittedRequests))
      placePrompt(next, { type: "prompt", ...prompt });
  }
  return keepEqualRecord(current, withNextPromptShown(next));
}

export function sameData(left: unknown, right: unknown): boolean {
  if (left === right) return true;
  if (typeof left !== "object" || typeof right !== "object" || left === null || right === null) return false;
  if (Array.isArray(left) || Array.isArray(right)) {
    if (!Array.isArray(left) || !Array.isArray(right) || left.length !== right.length) return false;
    return left.every((item, index) => sameData(item, right[index]));
  }
  const leftEntries = Object.entries(left);
  const rightEntries = Object.entries(right);
  return (
    leftEntries.length === rightEntries.length &&
    leftEntries.every(([key, value], index) => {
      const other = rightEntries[index];
      return other !== undefined && other[0] === key && sameData(value, other[1]);
    })
  );
}

export function keepEqualRecord<Value>(
  current: Record<string, Value>,
  next: Record<string, Value>,
): Record<string, Value> {
  const currentKeys = Object.keys(current);
  const nextKeys = Object.keys(next);
  let changed = currentKeys.length !== nextKeys.length;
  for (const [index, key] of nextKeys.entries()) {
    const previous = current[key];
    if (Object.hasOwn(current, key) && sameData(previous, next[key])) {
      if (previous !== undefined) next[key] = previous;
      if (currentKeys[index] !== key) changed = true;
    } else changed = true;
  }
  return changed ? next : current;
}

export function keepEqualList<Item>(current: Item[], next: Item[]): Item[] {
  let changed = current.length !== next.length;
  for (const [index, item] of next.entries()) {
    const previous = current[index];
    if (index < current.length && sameData(previous, item)) {
      if (previous !== undefined) next[index] = previous;
    } else changed = true;
  }
  return changed ? next : current;
}

export function seededAttentionPrompts(
  seed: PendingAttentionPrompts | undefined,
  presentedResolutions: Record<string, string | undefined>,
  submittedRequests: Record<string, string | undefined>,
): PendingAttentionPrompts {
  if (!seed) return {};
  const next: PendingAttentionPrompts = {};
  const entries = Object.entries(seed).flatMap(([key, entry]) => (entry ? [{ key, entry }] : []));
  const shownFirst = [
    ...entries.filter(({ key, entry }) => key === attentionEventKey(entry)),
    ...entries.filter(({ key, entry }) => key !== attentionEventKey(entry)),
  ];
  for (const { entry } of shownFirst) {
    if (entry.type !== "prompt") {
      placeTakeover(next, entry);
      continue;
    }
    const key = promptRequestKey(entry.turnId, entry.requestId);
    if (key === presentedResolutions[entry.agentId] || promptAnswerInFlight(entry, submittedRequests)) continue;
    placePrompt(next, entry);
  }
  return withNextPromptShown(next);
}

export function reconcileAttentionApprovals(
  current: readonly AgentApproval[],
  snapshot: Pick<AgentRuntimeSnapshot, "attentionComplete" | "pendingApprovals">,
): AgentApproval[] {
  return reconcilePendingRequests(
    current,
    keepWholeApprovals(current, snapshot.pendingApprovals),
    snapshot.attentionComplete,
  );
}
