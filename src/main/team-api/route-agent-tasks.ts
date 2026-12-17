import { FEEDBACK_CHECK_CAPABILITY } from "@openbot/contracts/feedback";
import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import {
  AGENT_TASK_LIMIT_MAX,
  type AgentTask,
  type AgentTasksSnapshot,
  type ArchivedAgentTasksPage,
  canAdministerServer,
  type TeamMemberSummary,
} from "@openbot/contracts/ipc";
import { type DynamicRecord, isString } from "@openbot/contracts/runtime-values";
import { AGENT_TASKS_CAPABILITY, AGENT_TASKS_ROUTES } from "@openbot/contracts/team-protocol/agent-tasks-v1";
import { AGENT_THREAD_NAMING_CAPABILITY } from "@openbot/contracts/team-protocol/agent-thread-naming-v1";
import { AGENT_MEET_RECOVERY_CAPABILITY } from "@openbot/contracts/team-protocol/current";
import { QUEUE_HOLD_SIGN_IN_CAPABILITY } from "@openbot/contracts/team-protocol/queue-hold-v1";
import { ROUTINE_CARDS_CAPABILITY, ROUTINE_CARDS_ROUTES } from "@openbot/contracts/team-protocol/routine-cards-v1";
import { sourceText } from "@openbot/i18n/source";
import { runCauseEffect } from "../../backend/effect-boundary";
import { parseStopRoutineRun } from "../ipc/agent-inputs";
import type { TeamApiAgentTasks } from "./dependencies";
import { HttpError } from "./http-error";
import { countSentMessage, type RouteOutcome, type TeamApiRequestContext } from "./request-context";
import {
  conversationSnapshotForCapabilities,
  memberSender,
  readJson,
  requireAgentLevel,
  requireListedAgent,
  stringField,
} from "./request-helpers";

export function agentTaskWire(task: AgentTask, capabilities: ReadonlySet<string>): AgentTask {
  const { naming, liveMeeting, routineId, routineThreadOpened, activeRoutineCards, ...rest } = task;
  const held = task.hold === "sign-in" && !capabilities.has(QUEUE_HOLD_SIGN_IN_CAPABILITY);
  const named = naming === true && capabilities.has(AGENT_THREAD_NAMING_CAPABILITY);
  const meeting = liveMeeting === true && capabilities.has(AGENT_MEET_RECOVERY_CAPABILITY);
  return {
    ...rest,
    ...(routineId && capabilities.has(ROUTINE_CARDS_CAPABILITY)
      ? {
          routineId,
          ...(routineThreadOpened !== undefined ? { routineThreadOpened } : {}),
          ...(activeRoutineCards ? { activeRoutineCards } : {}),
        }
      : {}),
    ...(held ? { hold: "agent-busy" } : {}),
    ...(named ? { naming } : {}),
    ...(meeting ? { liveMeeting } : {}),
  };
}

export function agentTasksWireSnapshot<T extends AgentTasksSnapshot | ArchivedAgentTasksPage>(
  snapshot: T,
  capabilities: ReadonlySet<string>,
  tasks: TeamApiAgentTasks | undefined,
  memberId: string,
): T {
  const cards = capabilities.has(ROUTINE_CARDS_CAPABILITY);
  const view = tasks && cards ? tasks.tasksForReader(snapshot, memberId) : snapshot;
  let visible = view.tasks;
  if (!cards && visible.length > INPUT_LIMITS.agentTasks) {
    const ordinary = visible.filter((task) => !task.routineId);
    visible = [
      ...ordinary,
      ...visible.filter((task) => task.routineId).slice(0, INPUT_LIMITS.agentTasks - ordinary.length),
    ];
  }
  return {
    ...view,
    tasks: visible.map((task) => agentTaskWire(task, capabilities)),
    ...("limit" in view ? { limit: Math.min(view.limit, AGENT_TASK_LIMIT_MAX) } : {}),
  };
}

export async function routeRoutineCards(
  context: TeamApiRequestContext,
  tasks: TeamApiAgentTasks | undefined,
  hiddenAgentIds: ReadonlySet<string>,
): Promise<RouteOutcome> {
  const { method, url, capabilities, request, json } = context;
  if (method !== "POST" || url.pathname !== ROUTINE_CARDS_ROUTES.stop) return "unmatched";
  if (!tasks || !capabilities.has(ROUTINE_CARDS_CAPABILITY))
    throw new HttpError(400, sourceText("error.backend.threadRemoteUnsupported"));
  const input = parseStopRoutineRun(await readJson(request));
  if (hiddenAgentIds.has(input.agentId) || context.agentLevel(input.agentId) === "none")
    throw new HttpError(404, sourceText("error.team.agentNotFound"));
  requireListedAgent(tasks, input.agentId);
  requireAgentLevel(context, input.agentId, "chat");
  await runCauseEffect(tasks.stopRoutineRun(input));
  return json(200, {});
}

export async function routeAgentTasks(
  context: TeamApiRequestContext,
  tasks: TeamApiAgentTasks | undefined,
  hiddenAgentIds: ReadonlySet<string>,
): Promise<RouteOutcome> {
  const { method, url, capabilities, request, json, member } = context;
  if (method !== "POST" || !Object.values(AGENT_TASKS_ROUTES).some((path) => path === url.pathname)) return "unmatched";
  if (!tasks || !capabilities.has(AGENT_TASKS_CAPABILITY))
    throw new HttpError(400, sourceText("error.backend.threadRemoteUnsupported"));
  const body = await readJson(request);
  const agentId = stringField(body, "agentId");
  if (hiddenAgentIds.has(agentId)) throw new HttpError(404, sourceText("error.team.agentNotFound"));
  requireListedAgent(tasks, agentId);
  if (url.pathname === AGENT_TASKS_ROUTES.list) {
    const snapshot = agentTasksWireSnapshot(tasks.listTasks(agentId), capabilities, tasks, member.id);
    if (capabilities.has(ROUTINE_CARDS_CAPABILITY) && context.agentLevel(agentId) === "view") snapshot.readOnly = true;
    return json(200, snapshot);
  }
  if (url.pathname !== AGENT_TASKS_ROUTES.read) requireAgentLevel(context, agentId, "chat");
  if (url.pathname === AGENT_TASKS_ROUTES.start)
    return json(
      200,
      agentTaskWire(
        countSentMessage(context, body, await startTask(tasks, agentId, body, member, context.fromChrome)),
        capabilities,
      ),
    );
  const taskId = stringField(body, "taskId");
  switch (url.pathname) {
    case AGENT_TASKS_ROUTES.read:
      return json(
        200,
        conversationSnapshotForCapabilities(
          tasks.readTask(
            agentId,
            taskId,
            (capabilities.has(FEEDBACK_CHECK_CAPABILITY) || capabilities.has(ROUTINE_CARDS_CAPABILITY)) &&
              url.searchParams.get("chat") === "1"
              ? "chat"
              : "background",
            member.id,
          ),
          capabilities,
        ),
      );
    case AGENT_TASKS_ROUTES.send:
      return json(
        202,
        countSentMessage(
          context,
          body,
          await runCauseEffect(
            tasks.sendMessage(
              {
                agentId,
                taskId,
                text: stringField(body, "text", false, INPUT_LIMITS.messageText),
                ...clientMessageId(body),
              },
              memberSender(member),
              undefined,
              context.fromChrome,
              canAdministerServer(member.role),
            ),
          ),
        ),
      );
    case AGENT_TASKS_ROUTES.stop:
      await runCauseEffect(tasks.stopTask({ agentId, taskId }));
      return json(200, {});
    case AGENT_TASKS_ROUTES.close:
      await runCauseEffect(tasks.closeTask({ agentId, taskId }));
      return json(200, {});
    case AGENT_TASKS_ROUTES.reopen:
      tasks.reopenTask({ agentId, taskId });
      return json(200, {});
  }
  return "unmatched";
}

function startTask(
  tasks: TeamApiAgentTasks,
  agentId: string,
  body: DynamicRecord,
  member: TeamMemberSummary,
  fromChrome: boolean,
) {
  return runCauseEffect(
    tasks.startTask(
      { agentId, text: stringField(body, "text", false, INPUT_LIMITS.messageText), ...clientMessageId(body) },
      memberSender(member),
      undefined,
      fromChrome,
    ),
  );
}

function clientMessageId(body: DynamicRecord): { clientMessageId?: string } {
  return isString(body.clientMessageId) ? { clientMessageId: body.clientMessageId } : {};
}
