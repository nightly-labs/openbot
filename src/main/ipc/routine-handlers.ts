import {
  CHANNEL_CHATS_CAPABILITY,
  type CreateRoutineInput,
  canAdministerServer,
  decodeChannelRoutineRuns,
  decodeChannelRoutines,
  decodeChannelSummaries,
  type Routine,
  type RoutineCalendarOwner,
  type RoutineRunPlace,
  type UpdateRoutineInput,
} from "@openbot/contracts/ipc";
import { TEAM_API_ROUTES } from "@openbot/contracts/team-api-routes";
import { CHANNEL_ROUTES } from "@openbot/contracts/team-protocol/channels-v1";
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
import { ROUTINE_CARDS_CAPABILITY, ROUTINE_CARDS_ROUTES } from "@openbot/contracts/team-protocol/routine-cards-v1";
import {
  decodeRemovedRoutineCheckScript,
  decodeRoutineCheckScripts,
  ROUTINE_CHECK_SCRIPTS_CAPABILITY,
  ROUTINE_CHECK_SCRIPTS_ROUTES,
} from "@openbot/contracts/team-protocol/routine-check-scripts-v1";
import {
  decodeRoutineEndTime,
  decodeRoutineEndTimes,
  ROUTINE_END_TIMES_CAPABILITY,
  ROUTINE_END_TIMES_ROUTES,
  type RoutineEndTimeEntry,
} from "@openbot/contracts/team-protocol/routine-end-times-v1";
import {
  decodeRoutinePauseReasons,
  ROUTINE_PAUSE_REASONS_CAPABILITY,
  ROUTINE_PAUSE_REASONS_ROUTES,
} from "@openbot/contracts/team-protocol/routine-pause-reasons-v1";
import {
  decodeRoutineRunCommandResponse,
  ROUTINE_RUN_COMMAND_CAPABILITY,
  ROUTINE_RUN_COMMAND_ROUTES,
} from "@openbot/contracts/team-protocol/routine-run-command-v1";
import {
  decodeRoutineRunPlace,
  decodeRoutineRunPlaces,
  ROUTINE_RUN_PLACE_CAPABILITY,
  ROUTINE_RUN_PLACE_ROUTES,
} from "@openbot/contracts/team-protocol/routine-run-place-v1";
import {
  decodeOnceAgentRoutines,
  decodeOnceChannelRoutines,
  ROUTINES_ONCE_CAPABILITY,
  ROUTINES_ONCE_ROUTES,
} from "@openbot/contracts/team-protocol/routines-once-v1";
import { sourceText } from "@openbot/i18n/source";
import { createOpenBotLogger } from "@openbot/logging";
import { buildRoutineCalendar, type RoutineCalendarSource } from "@openbot/team-client/routine-calendar";
import {
  createOnceAgentRoutine,
  isOnceSchedule,
  listOnceAgentRoutines,
  type RoutinesOncePost,
  requireReleasedScheduleOn,
  updateAgentRoutineOnce,
} from "@openbot/team-client/routines-once";
import {
  withRoutineCheckScripts,
  withRoutineEndTime,
  withRoutineEndTimes,
  withRoutinePauseReasons,
  withRoutineRunPlaces,
} from "@openbot/team-client/team-api-requests";
import { Effect } from "effect";
import type { AgentService } from "../../backend/agent-service";
import { runCauseEffect } from "../../backend/effect-boundary";
import type { WorkflowsHandle } from "../../backend/workflows/workflows";
import { localRoutineCalendarSource, localWorkflowCalendar } from "../local-routine-calendar";
import {
  decodeAgentSummaries,
  decodeRoutine,
  decodeRoutineRun,
  decodeRoutineRuns,
  decodeRoutines,
} from "../remote-agent-decoding";
import { acceptEmpty, decodeVoid } from "../remote-host-decoding";
import type { RemoteServerManager } from "../remote-server-manager";
import type { RemoteWorkflowError } from "../remote-service-effects";
import {
  parseAgentId,
  parseDeleteRoutine,
  parseListRoutineRuns,
  parseLocalCreateRoutine,
  parseLocalUpdateRoutine,
  parseRoutineCalendar,
  parseStopRoutineRun,
  parseTestRoutine,
} from "./agent-inputs";
import type { IpcGroupHandlers } from "./define-ipc-group";
import { scopedHandler } from "./scoped-handler";

const runPlaceLogger = createOpenBotLogger("routine-run-place");

interface RoutineIpcDependencies {
  service: AgentService;
  remoteServers: RemoteServerManager;
  workflows: Pick<WorkflowsHandle, "scheduledTriggers">;
}

export function routineIpcHandlers({
  service,
  remoteServers,
  workflows,
}: RoutineIpcDependencies): Pick<IpcGroupHandlers, "agentRoutines"> {
  return {
    agentRoutines: {
      listRoutines: scopedHandler(parseAgentId, {
        local: (agentId) => service.listRoutines(agentId),
        remote: (agentId, serverId) => remoteRoutines(remoteServers, serverId, agentId),
      }),
      createRoutine: scopedHandler(parseLocalCreateRoutine, {
        local: (parsed) => service.createRoutine(parsed),
        remote: async ({ endsAt, ...input }, serverId) => {
          requireRemoteEndTimes(remoteServers, serverId, endsAt);
          const created = await createReleasedRemoteRoutine(remoteServers, serverId, input);
          if (endsAt === undefined) return created;
          try {
            return withRoutineEndTime(
              created,
              await setRemoteEndTime(remoteServers, serverId, {
                agentId: created.agentId,
                routineId: created.id,
                endsAt,
              }),
            );
          } catch (error) {
            await runCauseEffect(
              remoteServers.request(serverId, TEAM_API_ROUTES.agent.routine(created.agentId, created.id), decodeVoid, {
                method: "DELETE",
              }),
            ).catch(() => undefined);
            throw error;
          }
        },
      }),
      updateRoutine: scopedHandler(parseLocalUpdateRoutine, {
        local: (parsed) => service.updateRoutine(parsed),
        remote: (input, serverId) => updateRemoteRoutine(remoteServers, serverId, input),
      }),
      deleteRoutine: scopedHandler(parseDeleteRoutine, {
        local: (parsed) => runCauseEffect(service.deleteRoutine(parsed)),
        remote: (parsed, serverId) =>
          runCauseEffect(
            remoteServers.request(
              serverId,
              TEAM_API_ROUTES.agent.routine(parsed.agentId, parsed.routineId),
              decodeVoid,
              {
                method: "DELETE",
              },
            ),
          ),
      }),
      stopRoutineRun: scopedHandler(parseStopRoutineRun, {
        local: (parsed) => runCauseEffect(service.stopRoutineRun(parsed)),
        remote: (parsed, serverId) => {
          if (!remoteServers.supportsCapability(serverId, ROUTINE_CARDS_CAPABILITY))
            throw new Error(sourceText("error.backend.threadRemoteUnsupported"));
          return runCauseEffect(
            remoteServers.request(serverId, ROUTINE_CARDS_ROUTES.stop, acceptEmpty, {
              method: "POST",
              body: { ...parsed },
            }),
          );
        },
      }),
      testRoutine: scopedHandler(parseTestRoutine, {
        local: (parsed) => runCauseEffect(service.testRoutine(parsed)),
        remote: (parsed, serverId) =>
          runCauseEffect(
            remoteServers.request(
              serverId,
              TEAM_API_ROUTES.agent.routineTest(parsed.agentId, parsed.routineId),
              decodeRoutineRun,
              { method: "POST" },
            ),
          ),
      }),
      listRoutineRuns: scopedHandler(parseListRoutineRuns, {
        local: (parsed) => service.listRoutineRuns(parsed, true),
        remote: (parsed, serverId) =>
          runCauseEffect(
            remoteServers.request(
              serverId,
              `${TEAM_API_ROUTES.agent.routineRuns(parsed.agentId, parsed.routineId)}?limit=${parsed.limit}`,
              decodeRoutineRuns,
            ),
          ),
      }),
      automationRunCommand: scopedHandler(parseTestRoutine, {
        local: (parsed) => service.automationRunCommand(parsed),
        remote: (parsed, serverId) => {
          if (!remoteServers.supportsCapability(serverId, ROUTINE_RUN_COMMAND_CAPABILITY))
            throw new Error(sourceText("error.team.routineRunCommandUnsupported"));
          return runCauseEffect(
            remoteServers.request(serverId, ROUTINE_RUN_COMMAND_ROUTES.command, decodeRoutineRunCommandResponse, {
              method: "POST",
              body: { agentId: parsed.agentId, routineId: parsed.routineId },
            }),
          );
        },
      }),
      routineCalendar: scopedHandler(parseRoutineCalendar, {
        local: (input) => calendar(input, localRoutineCalendarSource(service)),
        remote: async (input, serverId) => {
          const fromHost = remoteServers.supportsCapability(serverId, ROUTINE_CALENDAR_CAPABILITY)
            ? await runCauseEffect(
                remoteServers.request(serverId, ROUTINE_CALENDAR_ROUTES.calendar, decodeRoutineCalendarResponse, {
                  method: "POST",
                  body: { from: input.from, to: input.to },
                }),
              )
            : null;
          return fromHost ?? calendar(input, remoteCalendarSource(remoteServers, serverId));
        },
      }),
      routineCalendarWorkflows: scopedHandler(parseRoutineCalendar, {
        local: (input) => runCauseEffect(localWorkflowCalendar(workflows, input)),
        remote: async (input, serverId) =>
          remoteServers.supportsCapability(serverId, ROUTINE_CALENDAR_WORKFLOWS_CAPABILITY)
            ? ((await runCauseEffect(
                remoteServers.request(
                  serverId,
                  ROUTINE_CALENDAR_WORKFLOWS_ROUTES.workflows,
                  decodeRoutineCalendarWorkflowsResponse,
                  { method: "POST", body: { from: input.from, to: input.to } },
                ),
              )) ?? [])
            : [],
      }),
    },
  };
}

async function remoteRoutines(remoteServers: RemoteServerManager, serverId: string, agentId: string) {
  const [routines, endTimes, checkScripts] = await Promise.all([
    withOnceRoutines(
      remoteServers,
      serverId,
      Effect.gen(function* () {
        const routines = remoteServers.sync.settledOrRequest(
          serverId,
          "workspace",
          "routines",
          () => remoteServers.sync.routines.values(serverId, agentId),
          () => remoteServers.request(serverId, TEAM_API_ROUTES.agent.routines(agentId), decodeRoutines),
        );
        const runPlaces = remoteServers.supportsCapability(serverId, ROUTINE_RUN_PLACE_CAPABILITY);
        const pauseReasons = remoteServers.supportsCapability(serverId, ROUTINE_PAUSE_REASONS_CAPABILITY);
        if (!runPlaces && !pauseReasons) return yield* routines;
        const [list, places, reasons] = yield* Effect.all(
          [
            routines,
            runPlaces
              ? remoteServers.request(serverId, ROUTINE_RUN_PLACE_ROUTES.list, decodeRoutineRunPlaces, {
                  method: "POST",
                  body: { agentId },
                })
              : Effect.succeed([]),
            pauseReasons
              ? remoteServers.request(serverId, ROUTINE_PAUSE_REASONS_ROUTES.list, decodeRoutinePauseReasons, {
                  method: "POST",
                  body: { agentId },
                })
              : Effect.succeed([]),
          ],
          { concurrency: "unbounded" },
        );
        return withRoutinePauseReasons(withRoutineRunPlaces(list, places), reasons);
      }),
      (send) => listOnceAgentRoutines(send, agentId),
    ),
    remoteServers.supportsCapability(serverId, ROUTINE_END_TIMES_CAPABILITY)
      ? runCauseEffect(
          remoteServers
            .request(serverId, ROUTINE_END_TIMES_ROUTES.list, decodeRoutineEndTimes, {
              method: "POST",
              body: { agentId },
            })
            .pipe(Effect.catch(() => Effect.succeed([]))),
        )
      : Promise.resolve([]),
    remoteServers.supportsCapability(serverId, ROUTINE_CHECK_SCRIPTS_CAPABILITY) &&
    canAdministerServer(remoteServers.list().find((server) => server.id === serverId)?.role)
      ? runCauseEffect(
          remoteServers
            .request(serverId, ROUTINE_CHECK_SCRIPTS_ROUTES.list, decodeRoutineCheckScripts, {
              method: "POST",
              body: { agentId },
            })
            .pipe(Effect.catch(() => Effect.succeed([]))),
        )
      : Promise.resolve([]),
  ]);
  return withRoutineCheckScripts(withRoutineEndTimes(routines, endTimes), checkScripts);
}

function createReleasedRemoteRoutine(
  remoteServers: RemoteServerManager,
  serverId: string,
  input: Omit<CreateRoutineInput, "endsAt">,
): Promise<Routine> {
  if (isOnceSchedule(input.schedule)) {
    const once = remoteServers.supportsCapability(serverId, ROUTINES_ONCE_CAPABILITY);
    requireReleasedScheduleOn(input.schedule, once);
    return createOnceAgentRoutine(remoteOnceSend(remoteServers, serverId), input);
  }
  const { runIn, ...parsed } = input;
  return runCauseEffect(
    remoteServers
      .request(serverId, TEAM_API_ROUTES.agent.routines(parsed.agentId), decodeRoutine, {
        method: "POST",
        body: parsed,
      })
      .pipe(Effect.flatMap((routine) => withRemoteRunPlace(remoteServers, serverId, routine, runIn, true))),
  );
}

function requireRemoteEndTimes(
  remoteServers: RemoteServerManager,
  serverId: string,
  endsAt: string | null | undefined,
) {
  if (endsAt !== undefined && !remoteServers.supportsCapability(serverId, ROUTINE_END_TIMES_CAPABILITY))
    throw new Error(sourceText("error.team.routineEndTimesUnsupported"));
}

function setRemoteEndTime(
  remoteServers: RemoteServerManager,
  serverId: string,
  body: { agentId: string; routineId: string; endsAt: string | null },
): Promise<RoutineEndTimeEntry> {
  return runCauseEffect(
    remoteServers.request(serverId, ROUTINE_END_TIMES_ROUTES.set, decodeRoutineEndTime, { method: "POST", body }),
  );
}

async function removeRemoteCheckScript(
  remoteServers: RemoteServerManager,
  serverId: string,
  input: { agentId: string; routineId: string },
): Promise<void> {
  if (!remoteServers.supportsCapability(serverId, ROUTINE_CHECK_SCRIPTS_CAPABILITY))
    throw new Error(sourceText("error.team.routineCheckScriptsUnsupported"));
  await runCauseEffect(
    remoteServers.request(serverId, ROUTINE_CHECK_SCRIPTS_ROUTES.remove, decodeRemovedRoutineCheckScript, {
      method: "POST",
      body: { agentId: input.agentId, routineId: input.routineId },
    }),
  );
}

async function updateRemoteRoutine(
  remoteServers: RemoteServerManager,
  serverId: string,
  { checkScript, endsAt, ...input }: UpdateRoutineInput,
): Promise<Routine> {
  requireRemoteEndTimes(remoteServers, serverId, endsAt);
  const endTime =
    endsAt === undefined
      ? undefined
      : await setRemoteEndTime(remoteServers, serverId, {
          agentId: input.agentId,
          routineId: input.routineId,
          endsAt,
        });
  if (checkScript === null) await removeRemoteCheckScript(remoteServers, serverId, input);
  if (Object.keys(input).length === 2) {
    const routine = (await remoteRoutines(remoteServers, serverId, input.agentId)).find(
      (candidate) => candidate.id === input.routineId,
    );
    if (!routine) throw new Error(sourceText("error.backend.routineGone"));
    return routine;
  }
  const released = await updateReleasedRemoteRoutine(remoteServers, serverId, input);
  const updated = endTime ? withRoutineEndTime(released, endTime) : released;
  if (checkScript !== null) return updated;
  const { checkScript: _removed, ...rest } = updated;
  return rest;
}

function updateReleasedRemoteRoutine(
  remoteServers: RemoteServerManager,
  serverId: string,
  input: UpdateRoutineInput,
): Promise<Routine> {
  if (remoteServers.supportsCapability(serverId, ROUTINES_ONCE_CAPABILITY))
    return updateAgentRoutineOnce(remoteOnceSend(remoteServers, serverId), input);
  requireReleasedScheduleOn(input.schedule, false);
  const { runIn, ...parsed } = input;
  return runCauseEffect(
    remoteServers
      .request(serverId, TEAM_API_ROUTES.agent.routine(parsed.agentId, parsed.routineId), decodeRoutine, {
        method: "PATCH",
        body: parsed,
      })
      .pipe(Effect.flatMap((routine) => withRemoteRunPlace(remoteServers, serverId, routine, runIn))),
  );
}

function withRemoteRunPlace(
  remoteServers: RemoteServerManager,
  serverId: string,
  routine: Routine,
  runIn: RoutineRunPlace | undefined,
  created = false,
) {
  if (!runIn || !remoteServers.supportsCapability(serverId, ROUTINE_RUN_PLACE_CAPABILITY))
    return Effect.succeed(routine);
  const placed = remoteServers
    .request(serverId, ROUTINE_RUN_PLACE_ROUTES.set, decodeRoutineRunPlace, {
      method: "POST",
      body: { agentId: routine.agentId, routineId: routine.id, runIn },
    })
    .pipe(Effect.map((place): Routine => ({ ...routine, runIn: place.runIn })));
  if (!created) return placed;
  return placed.pipe(
    Effect.catch(() =>
      Effect.sync((): Routine => {
        runPlaceLogger.warn("The run place of a new remote routine was not set. The routine runs in the chat.");
        return { ...routine, runIn: "chat" };
      }),
    ),
  );
}

export function remoteOnceSend(remoteServers: RemoteServerManager, serverId: string): RoutinesOncePost {
  return (path, decode, body) =>
    runCauseEffect(remoteServers.request(serverId, path, decode, { method: "POST", body }));
}

export async function withOnceRoutines<R>(
  remoteServers: RemoteServerManager,
  serverId: string,
  released: Effect.Effect<R[], RemoteWorkflowError>,
  listOnce: (send: RoutinesOncePost) => Promise<R[]>,
): Promise<R[]> {
  if (!remoteServers.supportsCapability(serverId, ROUTINES_ONCE_CAPABILITY)) return runCauseEffect(released);
  const [list, once] = await Promise.all([runCauseEffect(released), listOnce(remoteOnceSend(remoteServers, serverId))]);
  return [...list, ...once];
}

function calendar(input: { from: string; to: string }, source: RoutineCalendarSource<RemoteWorkflowError>) {
  return runCauseEffect(
    buildRoutineCalendar({ from: new Date(input.from), to: new Date(input.to) }, new Date(), source),
  );
}

function remoteCalendarSource(
  remoteServers: RemoteServerManager,
  serverId: string,
): RoutineCalendarSource<RemoteWorkflowError> {
  const once = remoteServers.supportsCapability(serverId, ROUTINES_ONCE_CAPABILITY);
  const withOnce = <R extends { id: string }>(
    released: Effect.Effect<R[], RemoteWorkflowError>,
    path: string,
    decode: (value: unknown) => R[],
    owner: { kind: "agent" | "channel"; id: string },
  ): Effect.Effect<R[], RemoteWorkflowError> =>
    once
      ? Effect.all([released, remoteServers.request(serverId, path, decode, { method: "POST", body: { owner } })], {
          concurrency: "unbounded",
        }).pipe(Effect.map(([list, extra]) => [...list, ...extra]))
      : released;
  return {
    owners: () =>
      Effect.gen(function* () {
        const [agents, channels] = yield* Effect.all(
          [
            remoteServers.request(serverId, TEAM_API_ROUTES.agents.all, decodeAgentSummaries),
            remoteServers.supportsCapability(serverId, CHANNEL_CHATS_CAPABILITY)
              ? remoteServers.request(serverId, CHANNEL_ROUTES.list, decodeChannelSummaries)
              : Effect.succeed([]),
          ],
          { concurrency: "unbounded" },
        );
        return [
          ...agents.map((agent): RoutineCalendarOwner => ({ kind: "agent", agentId: agent.id })),
          ...channels
            .filter((channel) => !channel.archived)
            .map((channel): RoutineCalendarOwner => ({ kind: "channel", channelId: channel.id })),
        ];
      }),
    routines: (owner) =>
      owner.kind === "agent"
        ? withOnce(
            remoteServers.request(serverId, TEAM_API_ROUTES.agent.routines(owner.agentId), decodeRoutines),
            ROUTINES_ONCE_ROUTES.list,
            (value) => decodeOnceAgentRoutines(value, owner.agentId),
            { kind: "agent", id: owner.agentId },
          )
        : withOnce(
            remoteServers.request(serverId, CHANNEL_ROUTES.routines, decodeChannelRoutines, {
              method: "POST",
              body: { channelId: owner.channelId },
            }),
            ROUTINES_ONCE_ROUTES.list,
            (value) => decodeOnceChannelRoutines(value, owner.channelId),
            { kind: "channel", id: owner.channelId },
          ),
    runs: (owner, routineId, limit) =>
      owner.kind === "agent"
        ? remoteServers.request(
            serverId,
            `${TEAM_API_ROUTES.agent.routineRuns(owner.agentId, routineId)}?limit=${limit}`,
            decodeRoutineRuns,
          )
        : remoteServers.request(serverId, CHANNEL_ROUTES.routineRuns, decodeChannelRoutineRuns, {
            method: "POST",
            body: { channelId: owner.channelId, routineId, limit },
          }),
  };
}
