import { isDynamicRecord } from "@openbot/contracts/runtime-values";
import { File, Paths } from "expo-file-system";

export interface LiveActivityFailure {
  serverId: string;
  agentId: string;
  turnId: string;
}

export interface LiveActivityUnread {
  serverId: string;
  agentId: string;
  count: number;
  firstMessageId: string | null;
}

export interface LiveActivityDismissals {
  shown: { failure: LiveActivityFailure; startedAt: number } | null;
  dismissed: LiveActivityFailure[];
  shownUnread: { unread: LiveActivityUnread[]; startedAt: number } | null;
  dismissedUnread: LiveActivityUnread[];
  adoptUnread: boolean;
}

const FILE_NAME = "live-activity-dismissals.json";

export function emptyLiveActivityDismissals(): LiveActivityDismissals {
  return { shown: null, dismissed: [], shownUnread: null, dismissedUnread: [], adoptUnread: false };
}

export function loadLiveActivityDismissals(): LiveActivityDismissals {
  try {
    const file = new File(Paths.document, FILE_NAME);
    if (!file.exists) return emptyLiveActivityDismissals();
    const saved = JSON.parse(file.textSync());
    if (!isDynamicRecord(saved)) return emptyLiveActivityDismissals();
    const shown = isDynamicRecord(saved.shown) ? saved.shown : null;
    const shownUnread = isDynamicRecord(saved.shownUnread) ? saved.shownUnread : null;
    return {
      shown:
        shown && isFailure(shown.failure) && typeof shown.startedAt === "number"
          ? { failure: shown.failure, startedAt: shown.startedAt }
          : null,
      dismissed: Array.isArray(saved.dismissed) ? saved.dismissed.filter(isFailure) : [],
      shownUnread:
        shownUnread && Array.isArray(shownUnread.unread) && typeof shownUnread.startedAt === "number"
          ? { unread: shownUnread.unread.filter(isUnread), startedAt: shownUnread.startedAt }
          : null,
      dismissedUnread: Array.isArray(saved.dismissedUnread) ? saved.dismissedUnread.filter(isUnread) : [],
      adoptUnread: saved.adoptUnread === true,
    };
  } catch {
    return emptyLiveActivityDismissals();
  }
}

export function saveLiveActivityDismissals(dismissals: LiveActivityDismissals): void {
  try {
    const file = new File(Paths.document, FILE_NAME);
    const empty =
      !dismissals.shown &&
      dismissals.dismissed.length === 0 &&
      !dismissals.shownUnread &&
      dismissals.dismissedUnread.length === 0 &&
      !dismissals.adoptUnread;
    if (empty) {
      if (file.exists) file.delete();
      return;
    }
    file.writeSync(JSON.stringify(dismissals));
  } catch {}
}

export function sameLiveActivityFailure(left: LiveActivityFailure, right: LiveActivityFailure): boolean {
  return left.serverId === right.serverId && left.agentId === right.agentId && left.turnId === right.turnId;
}

export function stillDismissedUnread(
  dismissed: readonly LiveActivityUnread[],
  current: readonly LiveActivityUnread[],
): LiveActivityUnread[] {
  return dismissed.filter((entry) => {
    const now = current.find((other) => sameUnreadAgent(other, entry));
    return !now || now.firstMessageId === entry.firstMessageId;
  });
}

export function withCurrentUnread(
  dismissed: readonly LiveActivityUnread[],
  current: readonly LiveActivityUnread[],
): LiveActivityUnread[] {
  return [...dismissed.filter((entry) => !current.some((other) => sameUnreadAgent(other, entry))), ...current];
}

export function unreadAllDismissed(
  dismissed: readonly LiveActivityUnread[],
  current: readonly LiveActivityUnread[],
): boolean {
  return (
    current.length > 0 &&
    current.every((entry) =>
      dismissed.some(
        (other) =>
          sameUnreadAgent(other, entry) && other.firstMessageId === entry.firstMessageId && other.count >= entry.count,
      ),
    )
  );
}

function sameUnreadAgent(left: LiveActivityUnread, right: LiveActivityUnread): boolean {
  return left.serverId === right.serverId && left.agentId === right.agentId;
}

function isFailure(value: unknown): value is LiveActivityFailure {
  return (
    isDynamicRecord(value) &&
    typeof value.serverId === "string" &&
    typeof value.agentId === "string" &&
    typeof value.turnId === "string"
  );
}

function isUnread(value: unknown): value is LiveActivityUnread {
  return (
    isDynamicRecord(value) &&
    typeof value.serverId === "string" &&
    typeof value.agentId === "string" &&
    typeof value.count === "number" &&
    (typeof value.firstMessageId === "string" || value.firstMessageId === null)
  );
}
