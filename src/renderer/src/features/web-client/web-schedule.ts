import { CHANNEL_CHATS_CAPABILITY, type RoutineCalendarOwner } from "@openbot/contracts/ipc";
import {
  decodeRoutineCalendarResponse,
  ROUTINE_CALENDAR_CAPABILITY,
  ROUTINE_CALENDAR_ROUTES,
} from "@openbot/contracts/team-protocol/routine-calendar-v1";
import {
  decodeRoutineCalendarWorkflowsResponse,
  ROUTINE_CALENDAR_WORKFLOWS_CAPABILITY,
  ROUTINE_CALENDAR_WORKFLOWS_ROUTES,
} from "@openbot/contracts/team-protocol/routine-calendar-workflows-v1";
import { ROUTINES_ONCE_CAPABILITY } from "@openbot/contracts/team-protocol/routines-once-v1";
import { runTeamEffect } from "@openbot/team-client";
import { buildRoutineCalendar, type RoutineCalendarSource } from "@openbot/team-client/routine-calendar";
import { type TeamApiRequest, TeamRequestError, teamAgentRoutinesApi } from "@openbot/team-client/team-api-requests";
import { Effect } from "effect";
import { changesSchedule, type ScheduleSource } from "../schedule/schedule-port";
import type { WebWorkspace } from "./web-client-context";

export function webScheduleSource(
  workspace: Pick<WebWorkspace, "state" | "runtime" | "onHostEvent" | "onHostResync">,
  hostRequest: (serverId?: string) => TeamApiRequest,
): ScheduleSource {
  const call = <A>(operation: () => Promise<A>) =>
    Effect.tryPromise({ try: operation, catch: (cause) => new TeamRequestError({ cause }) });

  function source(serverId: string): RoutineCalendarSource<TeamRequestError> {
    const agentRoutines = teamAgentRoutinesApi(hostRequest(serverId), undefined, () =>
      workspace.state.capabilities.includes(ROUTINES_ONCE_CAPABILITY),
    );
    const channels = workspace.state.capabilities.includes(CHANNEL_CHATS_CAPABILITY)
      ? workspace.runtime.channels
      : undefined;
    return {
      owners: () =>
        Effect.gen(function* () {
          const [agents, channelList] = yield* Effect.all(
            [call(() => workspace.runtime.listAgents()), call(async () => (channels ? channels.listChannels() : []))],
            { concurrency: "unbounded" },
          );
          return [
            ...agents.map((agent): RoutineCalendarOwner => ({ kind: "agent", agentId: agent.id })),
            ...channelList
              .filter((channel) => !channel.archived)
              .map((channel): RoutineCalendarOwner => ({ kind: "channel", channelId: channel.id })),
          ];
        }),
      routines: (owner) =>
        owner.kind === "agent"
          ? call(() => agentRoutines.listRoutines(owner.agentId))
          : call(async () => (channels ? channels.listChannelRoutines(owner.channelId) : [])),
      runs: (owner, routineId, limit) =>
        owner.kind === "agent"
          ? call(() => agentRoutines.listRoutineRuns({ agentId: owner.agentId, routineId, limit }))
          : call(async () =>
              channels ? channels.listChannelRoutineRuns({ channelId: owner.channelId, routineId, limit }) : [],
            ),
    };
  }

  return {
    calendar: async (input, serverId) => {
      const body = { from: input.from, to: input.to };
      const routines = async () => {
        const fromHost = workspace.state.capabilities.includes(ROUTINE_CALENDAR_CAPABILITY)
          ? await hostRequest(serverId)("POST", ROUTINE_CALENDAR_ROUTES.calendar, decodeRoutineCalendarResponse, body)
          : null;
        return (
          fromHost ??
          runTeamEffect(
            buildRoutineCalendar(
              { from: new Date(input.from), to: new Date(input.to) },
              new Date(),
              source(serverId),
            ).pipe(Effect.mapError((error) => error.cause)),
          )
        );
      };
      const [calendar, workflows] = await Promise.all([
        routines(),
        workspace.state.capabilities.includes(ROUTINE_CALENDAR_WORKFLOWS_CAPABILITY)
          ? hostRequest(serverId)(
              "POST",
              ROUTINE_CALENDAR_WORKFLOWS_ROUTES.workflows,
              decodeRoutineCalendarWorkflowsResponse,
              body,
            )
          : null,
      ]);
      return workflows?.length ? { ...calendar, workflows } : calendar;
    },
    onStale(serverId, stale) {
      const stopEvents = workspace.onHostEvent((event) => {
        if (workspace.state.host?.hostId === serverId && changesSchedule(event)) stale();
      });
      const stopResync = workspace.onHostResync(() => {
        if (workspace.state.host?.hostId === serverId) stale();
      });
      return () => {
        stopEvents();
        stopResync();
      };
    },
  };
}
