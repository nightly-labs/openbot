import { createSignal } from "solid-js";
import { z } from "zod";

const AWAITING_REPLY_DISMISSALS_KEY = "openbot:awaiting-reply-dismissals:v1";
const MAX_DISMISSALS = 200;

const dismissalsSchema = z.array(z.string().min(1)).max(MAX_DISMISSALS);

function readDismissals(): string[] {
  try {
    const parsed = dismissalsSchema.safeParse(
      JSON.parse(window.localStorage.getItem(AWAITING_REPLY_DISMISSALS_KEY) ?? "[]"),
    );
    return parsed.success ? parsed.data : [];
  } catch {
    return [];
  }
}

function dismissalEntry(serverId: string, rowId: string): string {
  return `${serverId}/${rowId}`;
}

const [dismissals, setDismissals] = createSignal<readonly string[]>(readDismissals());

export function dismissedAwaitingReplyIds(serverId: string): ReadonlySet<string> {
  const prefix = dismissalEntry(serverId, "");
  return new Set(
    dismissals()
      .filter((entry) => entry.startsWith(prefix))
      .map((entry) => entry.slice(prefix.length)),
  );
}

export function dismissAwaitingReplyRows(serverId: string, rowIds: readonly string[]): void {
  const added = rowIds.map((rowId) => dismissalEntry(serverId, rowId));
  if (added.length === 0) return;
  const known = new Set([...readDismissals(), ...dismissals()]);
  const next = [...known]
    .filter((entry) => !added.includes(entry))
    .concat(added)
    .slice(-MAX_DISMISSALS);
  setDismissals(next);
  try {
    window.localStorage.setItem(AWAITING_REPLY_DISMISSALS_KEY, JSON.stringify(next));
  } catch {}
}
