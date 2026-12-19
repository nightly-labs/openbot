import { AGENT_CHECK_IN_INSTRUCTION, AGENT_CHECK_IN_SCHEDULE } from "@openbot/team-client/follow-ups";
import { localTimeZone, routineActiveSaveInput } from "./routine-summary";
import type { RoutineEditorRecord, RoutinesPort } from "./routines-port";

function isAgentCheckIn(routine: Pick<RoutineEditorRecord, "instruction">): boolean {
  return routine.instruction.trim() === AGENT_CHECK_IN_INSTRUCTION;
}

export function agentCheckInOn(routines: readonly RoutineEditorRecord[]): boolean {
  return routines.some((routine) => routine.active && isAgentCheckIn(routine));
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
    await port.save(routineActiveSaveInput(paused, true));
    return;
  }
  await port.save({
    routineId: null,
    name,
    instruction: AGENT_CHECK_IN_INSTRUCTION,
    active: true,
    timezone: localTimeZone(),
    schedule: AGENT_CHECK_IN_SCHEDULE,
  });
}
