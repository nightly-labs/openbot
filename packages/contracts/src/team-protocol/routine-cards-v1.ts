import { INPUT_LIMITS } from "../input-limits";
import { isRoutineReportTarget } from "../ipc-agent-events";
import {
  type AgentTask,
  type AgentTasksSnapshot,
  type ArchivedAgentTasksPage,
  isActiveRoutineCard,
  isAgentTask,
  isAgentTasksSnapshot,
  isArchivedAgentTasksPage,
} from "../ipc-agent-tasks";
import { copyJsonValue } from "../json-value";
import { type DynamicRecord, isDynamicRecord } from "../runtime-values";
import { adminRoute, empty, fields, identifier, type OptionalRouteCodec } from "./admin-wire";
import { AGENT_ARCHIVED_THREADS_ROUTES } from "./agent-archived-threads-v1";
import { AGENT_TASKS_ROUTES, agentTaskCodec, agentTasksEvent } from "./agent-tasks-v1";
import type { OptionalTeamEvent } from "./optional-events";
import { teamRoutePathname } from "./route-pathname";
import type { TeamProtocolV2Json } from "./webrtc-framing";

export const ROUTINE_CARDS_CAPABILITY = "routine-cards-v1";

export const ROUTINE_CARDS_ROUTES = {
  stop: "/v1/routine-cards/stop",
} as const;

export const ROUTINE_CARDS_CODECS: ReadonlyMap<string, OptionalRouteCodec> = new Map([
  [
    ROUTINE_CARDS_ROUTES.stop,
    adminRoute(fields({ agentId: identifier, routineId: identifier, runId: identifier }), empty),
  ],
]);

function firstThreadPage(source: unknown): DynamicRecord {
  if (!isDynamicRecord(source) || !Array.isArray(source.tasks)) throw new Error("Invalid routine threads.");
  if (source.tasks.length <= INPUT_LIMITS.agentTasks) return source;
  if (source.tasks.length > INPUT_LIMITS.agentTasks + INPUT_LIMITS.agentRoutines)
    throw new Error("Too many routine threads.");
  return { ...source, tasks: source.tasks.slice(0, INPUT_LIMITS.agentTasks) };
}

export function routineCardThreadInput(path: string, value: unknown): DynamicRecord | null {
  return teamRoutePathname(path) === AGENT_TASKS_ROUTES.list ? firstThreadPage(value) : null;
}

export function routineCardTaskEvent(value: unknown) {
  if (!isDynamicRecord(value) || value.type !== "agent-tasks-changed") return agentTasksEvent(value);
  return agentTasksEvent({ type: value.type, snapshot: firstThreadPage(value.snapshot) });
}

function additionalThread(raw: unknown): AgentTask {
  const task = agentTaskCodec(raw);
  if (!isAgentTask(task)) throw new Error("Invalid routine thread.");
  return task;
}

function withRoutineIds<T extends AgentTasksSnapshot | ArchivedAgentTasksPage>(snapshot: T, source: unknown): T {
  if (!isDynamicRecord(source) || !Array.isArray(source.tasks)) throw new Error("Invalid routine threads.");
  const tasks = source.tasks;
  const result = {
    ...snapshot,
    tasks: tasks.map((raw, index) => {
      const task = snapshot.tasks[index] ?? additionalThread(raw);
      if (!isDynamicRecord(raw) || raw.id !== task.id) throw new Error("Invalid routine thread.");
      if (
        raw.routineThreadOpened !== undefined &&
        (typeof raw.routineThreadOpened !== "boolean" || raw.routineId == null)
      )
        throw new Error("Invalid routine thread.");
      const active = raw.activeRoutineCards;
      if (
        active !== undefined &&
        (raw.routineId == null || !Array.isArray(active) || !active.every(isActiveRoutineCard))
      )
        throw new Error("Invalid active routine cards.");
      return raw.routineId == null
        ? task
        : {
            ...task,
            routineId: identifier(raw.routineId),
            ...(active
              ? {
                  activeRoutineCards: active.map(({ runId, name, createdAt, sourceThreadId, status }) => ({
                    runId,
                    name,
                    createdAt,
                    sourceThreadId,
                    status,
                  })),
                }
              : {}),
            ...(raw.routineThreadOpened !== undefined ? { routineThreadOpened: raw.routineThreadOpened } : {}),
          };
    }),
  };
  if (tasks.length > INPUT_LIMITS.agentTasks && !isAgentTasksSnapshot(result))
    throw new Error("Invalid routine thread count.");
  if ("limit" in result && source.readOnly !== undefined) {
    if (source.readOnly !== true) throw new Error("Invalid thread access.");
    result.readOnly = true;
  }
  return result;
}

export function withRoutineCardThreads(
  path: string,
  projected: TeamProtocolV2Json,
  source: unknown,
): TeamProtocolV2Json {
  const route = teamRoutePathname(path);
  if (route === AGENT_ARCHIVED_THREADS_ROUTES.list) {
    if (!isArchivedAgentTasksPage(projected)) throw new Error("Invalid archived routine threads.");
    return copyJsonValue(withRoutineIds(projected, source));
  }
  if (route !== AGENT_TASKS_ROUTES.list) return projected;
  if (!isAgentTasksSnapshot(projected)) throw new Error("Invalid routine threads.");
  return copyJsonValue(withRoutineIds(projected, source));
}

export function withRoutineCardThreadEvent(event: OptionalTeamEvent, source: unknown): OptionalTeamEvent {
  if (!isDynamicRecord(source)) return event;
  if (event.type === "agent-tasks-changed")
    return { ...event, snapshot: withRoutineIds(event.snapshot, source.snapshot) };
  if (event.type !== "routine-thread-turn-completed" || source.routineReport === undefined) return event;
  if (!isRoutineReportTarget(source.routineReport)) throw new Error("Invalid routine report target.");
  const { threadId, taskId } = source.routineReport;
  return { ...event, routineReport: { threadId, taskId } };
}
