import type { AgentMessage, ChatActionMarkerModel, RoutineRunMarkerModel } from "@openbot/ui/data";
import { startsDay } from "./agent-message-timeline";

const ACTIVITY_GROUP_MIN_ROWS = 3;
const FINISHED_RUN_STATUSES: ReadonlySet<RoutineRunMarkerModel["status"]> = new Set([
  "succeeded",
  "failed",
  "interrupted",
  "cancelled",
]);

interface ActivityRow {
  message: AgentMessage;
  marker: ChatActionMarkerModel;
}

export function foldActivityRows(
  messages: readonly AgentMessage[],
  openGroupIds: ReadonlySet<string>,
  firstUnreadMessageId?: string | null,
): AgentMessage[] {
  const rows: AgentMessage[] = [];
  let run: ActivityRow[] = [];
  const closeRun = () => {
    const latest = run.at(-1);
    const folded = run.slice(0, -1);
    const first = folded[0];
    const last = folded.at(-1);
    if (!latest || !first || !last || run.length < ACTIVITY_GROUP_MIN_ROWS) {
      rows.push(...run.map((row) => row.message));
      run = [];
      return;
    }
    const groupId = `${first.message.id}:activity-group`;
    const expanded = openGroupIds.has(groupId);
    rows.push(
      {
        ...first.message,
        actionMarker: {
          kind: "activity-group",
          groupId,
          entries: folded.map((row) => ({ id: row.message.id, marker: row.marker })),
          startedAt: activityStart(first.marker),
          timestamp: last.marker.timestamp,
          expanded,
        },
      },
      ...(expanded
        ? folded.map((row, index) => ({
            ...row.message,
            ...(index === 0 ? { id: activityGroupEntryId(row.message.id) } : {}),
            animate: false,
          }))
        : []),
      latest.message,
    );
    run = [];
  };

  for (const message of messages) {
    const marker = activityMarker(message);
    if (!marker) {
      closeRun();
      rows.push(message);
      continue;
    }
    const previous = run.at(-1)?.message;
    if (previous && (message.id === firstUnreadMessageId || startsDay(previous, message))) closeRun();
    run.push({ message, marker });
  }
  closeRun();
  return rows;
}

function activityMarker(message: AgentMessage): ChatActionMarkerModel | null {
  const marker = message.actionMarker;
  if (!marker) return null;
  if (marker.kind === "routine-run")
    return !marker.card && !marker.expanded && FINISHED_RUN_STATUSES.has(marker.status) ? marker : null;
  if (marker.kind === "routine-run-group" || marker.kind === "agent-message-group") return marker;
  if (marker.kind === "agent-message")
    return message.exchange?.direction === "incoming" && (message.attachments?.length ?? 0) > 0 ? null : marker;
  return null;
}

function activityStart(marker: ChatActionMarkerModel): string {
  if (marker.kind === "routine-run-group") return marker.runs[0]?.marker.timestamp ?? marker.timestamp;
  if (marker.kind === "agent-message-group") return marker.messages[0]?.marker.timestamp ?? marker.timestamp;
  return marker.timestamp;
}

function activityGroupEntryId(messageId: string): string {
  return `${messageId}:activity-group-entry`;
}
