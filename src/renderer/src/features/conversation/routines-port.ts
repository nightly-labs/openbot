import {
  LOCAL_SERVER_ID,
  type OpenBotDesktopApi,
  type RoutineFields,
  type RoutineLimitPolicy,
  type RoutineMissedPolicy,
  type RoutineResultConnectionOption,
  type RoutineResultDelivery,
  type RoutineResultDestination,
  type RoutineResultRoutineInput,
  type RoutineRunFields,
  type RoutineRunPlace,
  type RoutineSchedule,
  type SetRoutineResultDestinationInput,
  type TestRoutineInput,
} from "@openbot/contracts/ipc";
import type { EventRoutine, EventRoutineOwner, EventRoutineTriggerInput } from "@openbot/contracts/ipc-events";
import { ROUTINES_SYNC_COLLECTION } from "@openbot/contracts/team-protocol/sync-collections";
import { parseSyncName } from "@openbot/contracts/team-protocol/sync-v1";
import type { EventRoutinesApi, RoutineWebhooksApi } from "./routine-webhooks-api";

export interface RoutineSaveInput {
  routineId: string | null;
  name: string;
  instruction: string;
  active: boolean;
  timezone: string;
  schedule: RoutineSchedule;
  limitPolicy?: RoutineLimitPolicy;
  missedPolicy?: RoutineMissedPolicy;
  runIn?: RoutineRunPlace;
  trigger?: EventRoutineTriggerInput;
  endsAt?: string | null;
}

export type RoutineEditorRecord = RoutineFields | (EventRoutine & Pick<RoutineFields, "checkScript">);

interface RoutineSaveResult {
  routine: RoutineEditorRecord;
  secret: string | null;
  urlToken?: string | undefined;
}

interface RoutineResultsPort {
  options: () => Promise<RoutineResultConnectionOption[]>;
  destination: (routineId: string) => Promise<RoutineResultDestination | null>;
  setDestination: (
    routineId: string,
    destination: { connectionId: string; placeId: string; placeName: string } | null,
  ) => Promise<RoutineResultDestination | null>;
  deliveries?: (routineId: string) => Promise<RoutineResultDelivery[]>;
  resend?: (runId: string) => Promise<void>;
}

export interface RoutinesPort {
  ownerId: string;
  ownerNoun: "agent" | "channel";
  limitPolicy: boolean;
  missedPolicy: boolean;
  onceSchedule: boolean;
  runIn: boolean;
  routineCards?: boolean | undefined;
  checkScripts: boolean;
  endTimes: boolean;
  endTimeInSave?: boolean;
  list: () => Promise<RoutineEditorRecord[]>;
  listRuns: (routineId: string, limit: number) => Promise<RoutineRunFields[]>;
  save: (input: RoutineSaveInput) => Promise<RoutineSaveResult>;
  remove: (routineId: string) => Promise<void>;
  test: (routineId: string) => Promise<void>;
  removeCheckScript?: (routineId: string) => Promise<void>;
  setEndTime?: (routineId: string, endsAt: string | null) => Promise<void>;
  runCommand?: (routineId: string) => Promise<string>;
  subscribe: (reload: () => void) => () => void;
  events?: { owner: EventRoutineOwner; api: RoutineWebhooksApi };
  results?: RoutineResultsPort;
}

export interface RoutineResultsCalls {
  options: () => Promise<RoutineResultConnectionOption[]>;
  destination: (input: RoutineResultRoutineInput) => Promise<RoutineResultDestination | null>;
  setDestination: (input: SetRoutineResultDestinationInput) => Promise<RoutineResultDestination | null>;
}

function agentRoutineResults(agentId: string, serverId?: string | RoutineResultsCalls): RoutineResultsPort {
  if (typeof serverId === "object")
    return {
      options: () => serverId.options(),
      destination: (routineId) => serverId.destination({ agentId, routineId }),
      setDestination: (routineId, destination) => serverId.setDestination({ agentId, routineId, destination }),
    };
  const api = window.openbot.routineResults;
  const server = serverId ?? LOCAL_SERVER_ID;
  const destinations: RoutineResultsPort = {
    options: () => api.options(server),
    destination: (routineId) => api.destination({ agentId, routineId }, server),
    setDestination: (routineId, destination) => api.setDestination({ agentId, routineId, destination }, server),
  };
  if (serverId) return destinations;
  return {
    ...destinations,
    deliveries: (routineId) => api.deliveries({ agentId, routineId }),
    resend: (runId) => api.resend({ agentId, runId }),
  };
}

export type AgentRoutinesApi = Pick<
  OpenBotDesktopApi["agent"],
  "listRoutines" | "listRoutineRuns" | "createRoutine" | "updateRoutine" | "deleteRoutine" | "testRoutine" | "onEvent"
> &
  Partial<Pick<OpenBotDesktopApi["agent"], "onSyncChanged">>;

interface AgentRoutinesOptions {
  runCommand?: ((input: TestRoutineInput) => Promise<string>) | undefined;
  localHost?: boolean | undefined;
  api?: AgentRoutinesApi | undefined;
  runPlace?: boolean | undefined;
  resultsServerId?: string | RoutineResultsCalls | undefined;
  onceSchedule?: boolean | undefined;
  checkScripts?: boolean | undefined;
  endTimes?: boolean | undefined;
  routineCards?: boolean | undefined;
}

export function agentRoutinesPort(agentId: string, options: AgentRoutinesOptions = {}): RoutinesPort {
  const { localHost = false, api = window.openbot.agent, runCommand, resultsServerId } = options;
  const runPlace = localHost || options.runPlace === true;
  const checkScripts = localHost || options.checkScripts === true;
  const endTimes = localHost || options.endTimes === true;
  const results = localHost || resultsServerId ? agentRoutineResults(agentId, resultsServerId) : undefined;
  return {
    ownerId: agentId,
    ownerNoun: "agent",
    limitPolicy: localHost,
    missedPolicy: localHost,
    onceSchedule: localHost || options.onceSchedule === true,
    runIn: runPlace,
    routineCards: localHost || options.routineCards === true,
    checkScripts,
    endTimes,
    list: () => api.listRoutines(agentId),
    listRuns: (routineId, limit) => api.listRoutineRuns({ agentId, routineId, limit }),
    endTimeInSave: localHost,
    save: ({ routineId, name, instruction, active, timezone, schedule, limitPolicy, missedPolicy, runIn, endsAt }) => {
      const policy = {
        ...(localHost && limitPolicy ? { limitPolicy } : {}),
        ...(localHost && missedPolicy ? { missedPolicy } : {}),
        ...(runPlace && runIn ? { runIn } : {}),
      };
      return (
        routineId
          ? api.updateRoutine({
              agentId,
              routineId,
              name,
              instruction,
              active,
              schedule,
              ...policy,
              ...(localHost && endsAt !== undefined ? { endsAt } : {}),
            })
          : api.createRoutine({
              agentId,
              name,
              instruction,
              active,
              timezone,
              schedule,
              ...policy,
              ...(localHost && endsAt ? { endsAt } : {}),
            })
      ).then((routine) => ({ routine, secret: null }));
    },
    remove: (routineId) => api.deleteRoutine({ agentId, routineId }),
    test: async (routineId) => {
      await api.testRoutine({ agentId, routineId });
    },
    ...(checkScripts
      ? {
          removeCheckScript: async (routineId: string) => {
            await api.updateRoutine({ agentId, routineId, checkScript: null });
          },
        }
      : {}),
    ...(endTimes
      ? {
          setEndTime: async (routineId: string, endsAt: string | null) => {
            await api.updateRoutine({ agentId, routineId, endsAt });
          },
        }
      : {}),
    ...(runCommand ? { runCommand: (routineId: string) => runCommand({ agentId, routineId }) } : {}),
    ...(results ? { results } : {}),
    subscribe: (reload) => {
      const stopEvents = api.onEvent((event) => {
        if (event.type === "routines-changed" && event.agentId === agentId) reload();
      });
      const stopSync = api.onSyncChanged?.((change) => {
        const synced = parseSyncName(change.name);
        if (synced?.base === ROUTINES_SYNC_COLLECTION.name && synced.param === agentId) reload();
      });
      return () => {
        stopEvents();
        stopSync?.();
      };
    },
  };
}

export type ChannelRoutinesApi = Pick<
  OpenBotDesktopApi["agent"],
  | "listChannelRoutines"
  | "listChannelRoutineRuns"
  | "createChannelRoutine"
  | "updateChannelRoutine"
  | "deleteChannelRoutine"
  | "testChannelRoutine"
  | "onEvent"
>;

export function channelRoutinesPort(
  channelId: string,
  api: ChannelRoutinesApi = window.openbot.agent,
  localHost = false,
  onceSchedule = localHost,
): RoutinesPort {
  return {
    ownerId: channelId,
    ownerNoun: "channel",
    limitPolicy: localHost,
    missedPolicy: localHost,
    onceSchedule,
    runIn: false,
    checkScripts: false,
    endTimes: false,
    list: () => api.listChannelRoutines(channelId),
    listRuns: (routineId, limit) => api.listChannelRoutineRuns({ channelId, routineId, limit }),
    save: ({ routineId, name, instruction, active, timezone, schedule, limitPolicy, missedPolicy }) => {
      const policy = localHost
        ? { ...(limitPolicy ? { limitPolicy } : {}), ...(missedPolicy ? { missedPolicy } : {}) }
        : {};
      return (
        routineId
          ? api.updateChannelRoutine({ channelId, routineId, name, instruction, active, schedule, ...policy })
          : api.createChannelRoutine({ channelId, name, instruction, active, timezone, schedule, ...policy })
      ).then((routine) => ({ routine, secret: null }));
    },
    remove: (routineId) => api.deleteChannelRoutine({ channelId, routineId }),
    test: async (routineId) => {
      await api.testChannelRoutine({ channelId, routineId });
    },
    subscribe: (reload) =>
      api.onEvent((event) => {
        if (event.type === "channel-routines-changed" && event.channelId === channelId) reload();
      }),
  };
}

export function eventRoutinesPort(
  owner: EventRoutineOwner,
  api: EventRoutinesApi,
  legacy: Pick<
    RoutinesPort,
    | "list"
    | "listRuns"
    | "subscribe"
    | "runCommand"
    | "missedPolicy"
    | "onceSchedule"
    | "runIn"
    | "routineCards"
    | "checkScripts"
    | "removeCheckScript"
    | "setEndTime"
    | "endTimeInSave"
    | "results"
  >,
): RoutinesPort {
  const { runCommand, results } = legacy;
  const removeCheckScript = legacy.checkScripts && owner.kind === "agent" ? legacy.removeCheckScript : undefined;
  const checkScripts = removeCheckScript !== undefined;
  const setEndTime = owner.kind === "agent" ? legacy.setEndTime : undefined;
  const endTimeInSave = setEndTime !== undefined && legacy.endTimeInSave === true;
  const recoveryRuns = api.listRuns;
  const missedPolicyKept = legacy.missedPolicy || recoveryRuns !== undefined;
  return {
    ownerId: owner.id,
    ownerNoun: owner.kind,
    limitPolicy: true,
    missedPolicy: missedPolicyKept,
    onceSchedule: legacy.onceSchedule,
    runIn: legacy.runIn,
    routineCards: legacy.routineCards,
    checkScripts,
    endTimes: setEndTime !== undefined,
    list: checkScripts
      ? async () => {
          const [routines, scripted] = await Promise.all([api.listRoutines({ owner }), legacy.list().catch(() => [])]);
          return withCheckScripts(routines, scripted);
        }
      : () => api.listRoutines({ owner }),
    listRuns: recoveryRuns
      ? async (routineId, limit) => {
          const runs = await recoveryRuns({ owner, routineId, limit });
          return owner.kind === "agent"
            ? runs.map(({ deliveryId, ...run }) => ({ ...run, agentId: owner.id, deliveryId: deliveryId ?? null }))
            : runs;
        }
      : legacy.listRuns,
    events: { owner, api },
    endTimeInSave,
    save: ({
      routineId,
      name,
      instruction,
      active,
      timezone,
      schedule,
      trigger,
      limitPolicy,
      missedPolicy,
      runIn,
      endsAt,
    }) =>
      api.saveRoutine({
        ...(routineId ? { id: routineId } : {}),
        owner,
        name,
        instruction,
        active,
        timezone,
        trigger: trigger ?? { kind: "schedule", schedule },
        ...(limitPolicy ? { limitPolicy } : {}),
        ...(missedPolicyKept && missedPolicy ? { missedPolicy } : {}),
        ...(legacy.runIn && runIn ? { runIn } : {}),
        ...(endTimeInSave && endsAt !== undefined ? { endsAt } : {}),
      }),
    remove: (routineId) => api.deleteRoutine({ id: routineId, owner }),
    test: (routineId) => api.testRoutine({ id: routineId, owner }),
    ...(runCommand ? { runCommand } : {}),
    ...(removeCheckScript ? { removeCheckScript } : {}),
    ...(setEndTime ? { setEndTime } : {}),
    ...(results ? { results } : {}),
    subscribe: legacy.subscribe,
  };
}

function withCheckScripts(routines: EventRoutine[], scripted: RoutineEditorRecord[]): RoutineEditorRecord[] {
  const scriptOf = new Map(
    scripted.flatMap(({ id, checkScript }) => (checkScript ? [[id, checkScript] as const] : [])),
  );
  return routines.map((routine) => {
    const checkScript = scriptOf.get(routine.id);
    return checkScript ? { ...routine, checkScript } : routine;
  });
}
