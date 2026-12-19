import type { RoutineFields, RoutineSchedule } from "@openbot/contracts/ipc";
import type { EventRoutine } from "@openbot/contracts/ipc-events";
import { routineDraftSummary } from "@openbot/ui/features/conversation/routine-schedule-draft";
import { routineScheduleToDraft } from "@openbot/ui/features/conversation/routine-schedule-saved";
import { type RoutineText, routineScheduleSummary } from "@openbot/ui/features/conversation/routine-schedule-ui";
import type { RoutineEditorRecord, RoutineSaveInput } from "./routines-port";

export function isEventRoutine(routine: RoutineEditorRecord): routine is EventRoutine {
  return "owner" in routine;
}

export function routineScheduleOf(routine: RoutineEditorRecord): RoutineSchedule {
  if (isEventRoutine(routine)) {
    return routine.trigger.kind === "schedule" ? routine.trigger.schedule : { kind: "daily", time: "09:00" };
  }
  return routine.trigger.schedule;
}

export function routineActiveSaveInput(routine: RoutineEditorRecord, active: boolean): RoutineSaveInput {
  const schedule = routineScheduleOf(routine);
  return {
    routineId: routine.id,
    name: routine.name,
    instruction: routine.instruction,
    active,
    timezone: routine.timezone,
    schedule,
    trigger:
      isEventRoutine(routine) && routine.trigger.kind === "webhook"
        ? { kind: "webhook", eventType: routine.trigger.eventType, filters: routine.trigger.filters }
        : { kind: "schedule", schedule },
    ...(routine.limitPolicy ? { limitPolicy: routine.limitPolicy } : {}),
    ...(routine.missedPolicy ? { missedPolicy: routine.missedPolicy } : {}),
  };
}

export function routineListSummary(routine: RoutineEditorRecord, text: RoutineText): string {
  if (isEventRoutine(routine) && routine.trigger.kind === "webhook") {
    const eventType = routine.trigger.eventType;
    return eventType
      ? text.t("routine.settings.webhookSummary", { eventType })
      : text.t("routine.settings.webhookSummaryAny");
  }
  const schedule = routineScheduleOf(routine);
  const draft = routineScheduleToDraft(schedule);
  if (draft.kind === "custom") return routineScheduleSummary(schedule, false, text);
  return routineDraftSummary(draft, text);
}

export function routinePausedByRunLabel(
  routine: Pick<RoutineFields, "active" | "timezone" | "pausedByRun">,
  text: RoutineText,
  now = new Date(),
): string | undefined {
  const scheduledFor = routine.active ? undefined : routine.pausedByRun?.scheduledFor;
  if (!scheduledFor) return undefined;
  const time = routineMomentText(scheduledFor, routine, text, now);
  if (!time) return undefined;
  return [text.t("routine.settings.pausedByRun", { time }), routineTimeZoneLabel(routine, text)]
    .filter(Boolean)
    .join(" · ");
}

export function routineEndLabel(
  routine: Pick<RoutineFields, "active" | "endsAt" | "ended">,
  text: RoutineText,
  now = new Date(),
): string | undefined {
  const ended = routine.active ? undefined : routine.ended;
  const at = ended?.at ?? (routine.active ? routine.endsAt : undefined);
  if (!at) return undefined;
  const time = routineMomentText(at, { timezone: localTimeZone() }, text, now);
  if (!time) return undefined;
  if (!ended) return text.t("routine.settings.endsAt", { time });
  return ended.reason === "done"
    ? text.t("routine.settings.endedDone", { time })
    : text.t("routine.settings.endedCutoff", { time });
}

export function routineEndTimePassed(
  routine: { active: boolean; endsAt?: string | null | undefined },
  now = Date.now(),
): boolean {
  return !routine.active && typeof routine.endsAt === "string" && Date.parse(routine.endsAt) <= now;
}

function routineMomentText(
  value: string,
  routine: Pick<RoutineFields, "timezone">,
  text: RoutineText,
  now: Date,
): string | undefined {
  const at = new Date(value);
  if (Number.isNaN(at.getTime())) return undefined;
  const timeZone = knownTimeZone(routine.timezone);
  const day = (date: Date) => text.format.date(date, { year: "numeric", month: "numeric", day: "numeric", timeZone });
  return text.format.date(
    at,
    day(at) === day(now)
      ? { hour: "numeric", minute: "2-digit", timeZone }
      : { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone },
  );
}

export function localTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
}

export function routineTimeZoneLabel(routine: Pick<RoutineFields, "timezone">, text: RoutineText): string | undefined {
  const timeZone = knownTimeZone(routine.timezone);
  if (!timeZone || timeZone === localTimeZone()) return undefined;
  const city = timeZone.split("/").at(-1)?.replaceAll("_", " ");
  return text.t("routine.card.timeZone", { city: city ?? timeZone });
}

export function knownTimeZone(timeZone: string | undefined): string | undefined {
  if (!timeZone) return undefined;
  try {
    new Intl.DateTimeFormat(undefined, { timeZone });
    return timeZone;
  } catch {
    return undefined;
  }
}
