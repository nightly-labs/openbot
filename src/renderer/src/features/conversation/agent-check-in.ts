import type { RoutineSchedule } from "@openbot/contracts/ipc";
import { isEventRoutine, routineScheduleOf } from "./routine-summary";
import type { RoutineEditorRecord, RoutinesPort } from "./routines-port";

export const AGENT_CHECK_IN_INSTRUCTION = [
  "Check in on your own: find what needs the user now.",
  "Read your memories, search your past chats, and use the apps and tools that you can already reach, such as mail, calendar, tasks and files.",
  "Look for a date or a deadline that comes soon, a reply or a promise that waits, a question that is still open, and a change in something that the user cares about.",
  "Only read and check. Do not send, post, pay, buy, delete or change anything outside OpenBot.",
  "When something needs the user, write two or three short sentences: what you found, why it matters now, and what you can do next.",
  "Do not tell the user again about a finding that you already told them, unless it changed.",
  "When a check repeats and a fixed routine can do it better, offer that routine in one sentence.",
  "When nothing needs the user, send nothing.",
].join("\n");

export const AGENT_CHECK_IN_SCHEDULE: RoutineSchedule = { kind: "custom", expression: "0 9-21/4 * * *" };

function isAgentCheckIn(routine: Pick<RoutineEditorRecord, "instruction">): boolean {
  return routine.instruction.trim() === AGENT_CHECK_IN_INSTRUCTION;
}

export function agentCheckInOn(routines: readonly RoutineEditorRecord[]): boolean {
  return routines.some((routine) => routine.active && isAgentCheckIn(routine));
}

async function resumeCheckIn(port: RoutinesPort, routine: RoutineEditorRecord): Promise<void> {
  const schedule = routineScheduleOf(routine);
  await port.save({
    routineId: routine.id,
    name: routine.name,
    instruction: routine.instruction,
    active: true,
    timezone: routine.timezone,
    schedule,
    trigger:
      isEventRoutine(routine) && routine.trigger.kind === "webhook"
        ? { kind: "webhook", eventType: routine.trigger.eventType, filters: routine.trigger.filters }
        : { kind: "schedule", schedule },
    ...(routine.limitPolicy ? { limitPolicy: routine.limitPolicy } : {}),
    ...(routine.missedPolicy ? { missedPolicy: routine.missedPolicy } : {}),
  });
}

export async function setAgentCheckIn(port: RoutinesPort, on: boolean, name: string): Promise<void> {
  const checkIns = (await port.list()).filter(isAgentCheckIn);
  if (!on) {
    for (const routine of checkIns) await port.remove(routine.id);
    return;
  }
  if (checkIns.some((routine) => routine.active)) return;
  const [paused] = checkIns;
  if (paused) {
    await resumeCheckIn(port, paused);
    return;
  }
  await port.save({
    routineId: null,
    name,
    instruction: AGENT_CHECK_IN_INSTRUCTION,
    active: true,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
    schedule: AGENT_CHECK_IN_SCHEDULE,
  });
}
