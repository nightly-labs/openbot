import { CHANNEL_CHATS_CAPABILITY, canAdministerServer, isReleasedRoutineSchedule } from "@openbot/contracts/ipc";
import { type DynamicRecord, isDynamicRecord, isString } from "@openbot/contracts/runtime-values";
import { ROUTINE_CARDS_CAPABILITY } from "@openbot/contracts/team-protocol/routine-cards-v1";
import { ROUTINES_ONCE_CAPABILITY, ROUTINES_ONCE_ROUTES } from "@openbot/contracts/team-protocol/routines-once-v1";
import { sourceText } from "@openbot/i18n/source";
import { RoutineInputError } from "@openbot/team-client/routine-schedule";
import type { ChannelService } from "../../backend/channel-service";
import {
  parseCreateChannelRoutine,
  parseCreateRoutine,
  parseUpdateChannelRoutine,
  parseUpdateRoutine,
} from "../ipc/agent-inputs";
import type { TeamApiAgents } from "./dependencies";
import { HttpError } from "./http-error";
import type { RouteOutcome, TeamApiRequestContext } from "./request-context";
import { readJson, requireAgentLevel, requireListedAgent } from "./request-helpers";
import { requireVisibleChannel } from "./route-channels";

export type RoutinesOnceAgents = Pick<
  TeamApiAgents,
  | "listAgents"
  | "listRoutines"
  | "mainChatRoutineIds"
  | "createRoutine"
  | "updateRoutine"
  | "listChannelRoutines"
  | "createChannelRoutine"
  | "updateChannelRoutine"
>;

const ROUTE_PATHS: ReadonlySet<string> = new Set(Object.values(ROUTINES_ONCE_ROUTES));

export async function routeRoutinesOnce(
  context: TeamApiRequestContext,
  agents: RoutinesOnceAgents,
  channels: ChannelService | undefined,
  hiddenAgentIds: ReadonlySet<string>,
): Promise<RouteOutcome> {
  const { method, url, capabilities, member, request, json } = context;
  if (method !== "POST" || !ROUTE_PATHS.has(url.pathname)) return "unmatched";
  if (!capabilities.has(ROUTINES_ONCE_CAPABILITY))
    throw new HttpError(400, sourceText("error.team.routinesOnceUnsupported"));
  const body = await readJson(request);
  const owner = ownerOf(body);
  const path = url.pathname;
  try {
    if (owner.kind === "agent") {
      const agentId = owner.id;
      if (hiddenAgentIds.has(agentId) || context.agentLevel(agentId) === "none")
        throw new HttpError(404, sourceText("error.team.agentNotFound"));
      requireListedAgent(agents, agentId);
      const cards = capabilities.has(ROUTINE_CARDS_CAPABILITY);
      if (path === ROUTINES_ONCE_ROUTES.list) {
        const routines = agents.listRoutines(agentId).filter((routine) => !isReleased(routine));
        if (cards) return json(200, { routines });
        const mainChat = agents.mainChatRoutineIds(agentId);
        return json(200, {
          routines: routines.map((routine) => ({ ...routine, runIn: mainChat.has(routine.id) ? "chat" : "thread" })),
        });
      }
      requireAgentLevel(context, agentId, "manage");
      if (path === ROUTINES_ONCE_ROUTES.create) {
        const input = parseCreateRoutine({ ...fieldsOf(body), agentId });
        requireOnce(input.schedule);
        return json(201, { routine: agents.createRoutine(input, cards ? undefined : { legacyChat: true }) });
      }
      const input = parseUpdateRoutine({ ...fieldsOf(body), agentId, routineId: owner.routineId });
      const routine = agents.updateRoutine(input, !cards && input.runIn === "chat" ? { legacyChat: true } : undefined);
      if (cards || input.runIn !== undefined) return json(200, { routine });
      const runIn = agents.mainChatRoutineIds(agentId).has(routine.id) ? "chat" : "thread";
      return json(200, { routine: { ...routine, runIn } });
    }
    if (!channels || !capabilities.has(CHANNEL_CHATS_CAPABILITY))
      throw new HttpError(400, sourceText("error.team.channelsUnsupported"));
    const channelId = owner.id;
    requireVisibleChannel(channels, channelId, canAdministerServer(member.role) ? new Set() : hiddenAgentIds);
    if (path === ROUTINES_ONCE_ROUTES.list)
      return json(200, { routines: agents.listChannelRoutines(channelId).filter((routine) => !isReleased(routine)) });
    if (path === ROUTINES_ONCE_ROUTES.create) {
      const input = parseCreateChannelRoutine({ ...fieldsOf(body), channelId });
      requireOnce(input.schedule);
      return json(201, { routine: agents.createChannelRoutine(input) });
    }
    return json(200, {
      routine: agents.updateChannelRoutine(
        parseUpdateChannelRoutine({ ...fieldsOf(body), channelId, routineId: owner.routineId }),
      ),
    });
  } catch (error) {
    if (error instanceof RoutineInputError) throw new HttpError(400, error.message);
    throw error;
  }
}

function ownerOf(body: DynamicRecord): { kind: "agent" | "channel"; id: string; routineId: string } {
  const { owner } = body;
  if (!isDynamicRecord(owner) || !isString(owner.id) || (owner.kind !== "agent" && owner.kind !== "channel"))
    throw new HttpError(400, sourceText("error.backend.routineScheduleInvalid"));
  return { kind: owner.kind, id: owner.id, routineId: isString(body.id) ? body.id : "" };
}

function fieldsOf(body: DynamicRecord): DynamicRecord {
  return Object.fromEntries(Object.entries(body).filter(([key]) => key !== "owner" && key !== "id"));
}

function isReleased(routine: { trigger: { schedule: unknown } }): boolean {
  return isReleasedRoutineSchedule(routine.trigger.schedule);
}

function requireOnce(schedule: unknown): void {
  if (isReleasedRoutineSchedule(schedule)) throw new HttpError(400, sourceText("error.backend.routineScheduleInvalid"));
}
