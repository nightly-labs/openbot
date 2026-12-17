import { FEEDBACK_CHECK_CAPABILITY } from "@openbot/contracts/feedback";
import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import {
  AGENT_TASK_LIMIT_MAX,
  type AgentTask,
  type AgentTasksSnapshot,
  canAdministerServer,
  type TeamMemberSummary,
} from "@openbot/contracts/ipc";
import { type DynamicRecord, isString } from "@openbot/contracts/runtime-values";
import { AGENT_TASKS_CAPABILITY, AGENT_TASKS_ROUTES } from "@openbot/contracts/team-protocol/agent-tasks-v1";
import { AGENT_THREAD_NAMING_CAPABILITY } from "@openbot/contracts/team-protocol/agent-thread-naming-v1";
import { AGENT_MEET_RECOVERY_CAPABILITY } from "@openbot/contracts/team-protocol/current";
import { QUEUE_HOLD_SIGN_IN_CAPABILITY } from "@openbot/contracts/team-protocol/queue-hold-v1";
import { sourceText } from "@openbot/i18n/source";
import { runCauseEffect } from "../../backend/effect-boundary";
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
  const { naming, liveMeeting, ...rest } = task;
  const held = task.hold === "sign-in" && !capabilities.has(QUEUE_HOLD_SIGN_IN_CAPABILITY);
  const named = naming === true && capabilities.has(AGENT_THREAD_NAMING_CAPABILITY);
  const meeting = liveMeeting === true && capabilities.has(AGENT_MEET_RECOVERY_CAPABILITY);
  return {
    ...rest,
    ...(held ? { hold: "agent-busy" } : {}),
    ...(named ? { naming } : {}),
    ...(meeting ? { liveMeeting } : {}),
  };
}

export function agentTasksWireSnapshot(
  snapshot: AgentTasksSnapshot,
  capabilities: ReadonlySet<string>,
): AgentTasksSnapshot {
  return {
    ...snapshot,
    tasks: snapshot.tasks.map((task) => agentTaskWire(task, capabilities)),
    limit: Math.min(snapshot.limit, AGENT_TASK_LIMIT_MAX),
  };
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
  if (url.pathname === AGENT_TASKS_ROUTES.list)
    return json(200, agentTasksWireSnapshot(tasks.listTasks(agentId), capabilities));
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
            capabilities.has(FEEDBACK_CHECK_CAPABILITY) && url.searchParams.get("chat") === "1" ? "chat" : "background",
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
