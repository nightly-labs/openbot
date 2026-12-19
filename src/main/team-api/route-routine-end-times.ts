import { canAdministerServer, isReleasedRoutineSchedule, isRoutineEndTime } from "@openbot/contracts/ipc";
import {
  ROUTINE_END_TIMES_CAPABILITY,
  ROUTINE_END_TIMES_ROUTES,
  type RoutineEndTimeEntry,
  routineEndTimeWire,
} from "@openbot/contracts/team-protocol/routine-end-times-v1";
import { sourceText } from "@openbot/i18n/source";
import { RoutineInputError } from "@openbot/team-client/routine-schedule";
import type { OwnedRoutineRecord } from "../../backend/routine-store";
import type { TeamApiAgents, TeamApiRoutineRunPlaces } from "./dependencies";
import { HttpError } from "./http-error";
import type { RouteOutcome, TeamApiRequestContext } from "./request-context";
import {
  readJson,
  requireAgentLevel,
  requireListedAgent,
  requireVisibleBodyAgent,
  stringField,
} from "./request-helpers";

export async function routeRoutineEndTimes(
  context: TeamApiRequestContext,
  agents: Pick<TeamApiAgents, "listAgents" | "updateRoutine">,
  records: TeamApiRoutineRunPlaces | undefined,
  hiddenAgentIds: ReadonlySet<string>,
): Promise<RouteOutcome> {
  const { method, url, capabilities, member, request, json } = context;
  if (method !== "POST" || !Object.values(ROUTINE_END_TIMES_ROUTES).some((path) => path === url.pathname))
    return "unmatched";
  if (!records || !capabilities.has(ROUTINE_END_TIMES_CAPABILITY))
    throw new HttpError(400, sourceText("error.team.routineEndTimesUnsupported"));
  const body = await readJson(request);
  requireVisibleBodyAgent(body, hiddenAgentIds);
  const agentId = stringField(body, "agentId");
  if (context.agentLevel(agentId) === "none") throw new HttpError(404, sourceText("error.team.agentNotFound"));
  requireListedAgent(agents, agentId);
  const owner = { kind: "agent", id: agentId } as const;
  const admin = canAdministerServer(member.role);
  const shown = (routine: OwnedRoutineRecord) =>
    routine.trigger.kind === "schedule" ? isReleasedRoutineSchedule(routine.trigger.schedule) : admin;
  if (url.pathname === ROUTINE_END_TIMES_ROUTES.list) {
    return json(200, {
      routines: records
        .list(owner)
        .flatMap((routine) =>
          shown(routine) && (routine.endsAt || routine.ended)
            ? [routineEndTimeWire(endTimeEntry(routine.id, routine))]
            : [],
        ),
    });
  }
  requireAgentLevel(context, agentId, "manage");
  const routineId = stringField(body, "routineId");
  const endsAt = body.endsAt === null ? null : isRoutineEndTime(body.endsAt) ? body.endsAt : undefined;
  if (endsAt === undefined) throw new HttpError(400, sourceText("error.backend.routineEndTimeInvalid"));
  const current = records.get(owner, routineId);
  if (!current || !shown(current)) throw new HttpError(404, sourceText("error.backend.routineGone"));
  const saved = setEndTime(records, current, endsAt);
  return json(200, routineEndTimeWire(endTimeEntry(routineId, saved)));

  function setEndTime(
    store: TeamApiRoutineRunPlaces,
    current: OwnedRoutineRecord,
    endsAt: string | null,
  ): Pick<OwnedRoutineRecord, "endsAt" | "ended"> {
    try {
      if (current.trigger.kind === "schedule") {
        return agents.updateRoutine({ agentId, routineId, endsAt }, { recordConversationEvent: false });
      }
      return store.save(owner, routineId, {
        name: current.name,
        instruction: current.instruction,
        active: current.active,
        timezone: current.timezone,
        ...(current.limitPolicy === undefined ? {} : { limitPolicy: current.limitPolicy }),
        ...(current.missedPolicy === undefined ? {} : { missedPolicy: current.missedPolicy }),
        ...(current.runIn === undefined ? {} : { runIn: current.runIn }),
        endsAt,
        trigger: {
          kind: "webhook",
          eventType: current.trigger.eventType,
          filters: current.trigger.filters,
          secretCiphertext: null,
        },
      });
    } catch (error) {
      if (error instanceof RoutineInputError) throw new HttpError(400, error.message);
      throw error;
    }
  }
}

function endTimeEntry(routineId: string, routine: Pick<OwnedRoutineRecord, "endsAt" | "ended">): RoutineEndTimeEntry {
  return {
    routineId,
    ...(routine.endsAt ? { endsAt: routine.endsAt } : {}),
    ...(routine.ended ? { ended: routine.ended } : {}),
  };
}
