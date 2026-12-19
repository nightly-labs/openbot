import { createHash } from "node:crypto";
import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import {
  type AgentSummary,
  type Channel,
  CRM_LIMITS,
  type CrmCustomer,
  type CrmCustomerPage,
  DASHBOARD_LIMITS,
  graphAgentIds,
  LIBRARY_FOLDER_LIMITS,
  type Routine,
  type RoutineRun,
} from "@openbot/contracts/ipc";
import { Effect } from "effect";
import { z } from "zod";
import { WorkspaceModelUnavailable } from "../backend/agent/agent-settings-refused";
import { permitsMcpTasks } from "../backend/agent/mcp-task-access";
import type { AgentTables } from "../backend/agent-data/agent-tables";
import type { AgentService } from "../backend/agent-service";
import { mcpCall, mcpFailure, mcpSync } from "../backend/mcp-effects";
import { routineScheduleZodSchema } from "../backend/routine-tool-schema";
import type { WorkflowStore } from "../backend/workflows/workflow-store";
import type { AgentInstructionsFiles } from "./agent-instructions-files";
import type { DashboardService } from "./dashboard-service";
import type { HostReleaseService } from "./host-release-service";
import type { HostService } from "./host-service";
import type { McpActionContext } from "./openbot-mcp-tools";
import type { RequestedUpdate } from "./requested-update";
import type { TeamApiCrm, TeamApiLibraryFolders, TeamApiWorkflows } from "./team-api/dependencies";

export interface McpActionHost {
  agents: Pick<
    AgentService,
    | "listAgents"
    | "agentModels"
    | "createAgentProfile"
    | "updateAgent"
    | "listMemories"
    | "createMemory"
    | "updateMemory"
    | "deleteMemory"
    | "listRoutines"
    | "createRoutine"
    | "listRoutineRuns"
    | "testRoutine"
    | "stopRoutineRun"
    | "updateRoutine"
    | "searchConversationMessages"
    | "sendMessage"
    | "channels"
    | "listTables"
  >;
  workflows: Pick<TeamApiWorkflows, "startRun" | "run" | "runs" | "workflowOf" | "stopRun" | "setPaused">;
  workflowStore: Pick<WorkflowStore, "detail" | "list">;
  team: Pick<HostService, "listMembers" | "updateMember">;
  update: () => Pick<RequestedUpdate, "snapshot" | "requestWhenIdle" | "cancel">;
  routineAnswer: (run: RoutineRun) => string | null;
  release: Pick<HostReleaseService, "snapshot" | "check">;
  library: Pick<TeamApiLibraryFolders, "snapshot" | "change">;
  dashboard: Pick<DashboardService, "snapshot" | "change" | "forAgents">;
  instructions: Pick<AgentInstructionsFiles, "read" | "save">;
  tables: Pick<AgentTables, "query" | "execute">;
  crm: Pick<TeamApiCrm, "customers" | "customersByIds" | "settings" | "apply">;
}

const id = z.string().min(1).max(INPUT_LIMITS.identifier);
const agent = { agentId: id };
const text = z.string().trim().min(1).max(INPUT_LIMITS.messageText);
const memory = z.string().trim().min(1).max(INPUT_LIMITS.agentMemoryText);
const limit = z.int().min(1).max(50).default(20);
const routine = { ...agent, routineId: id };
const workflow = { workflowId: id };
const channel = { channelId: id };
const name = z.string().trim().min(1).max(INPUT_LIMITS.agentName);
const description = z.string().trim().max(INPUT_LIMITS.agentDescription);
const title = z.string().trim().max(INPUT_LIMITS.agentTitle);

function check(allowed: boolean) {
  if (!allowed) throw mcpFailure("not_found");
}

function profile({ id, name, title, description, model, provider }: AgentSummary) {
  return { id, name, title, description, model, provider };
}

function schedule({ id, name, active, timezone, trigger }: Routine) {
  return { id, name, active, timezone, schedule: trigger.schedule, nextRunAt: active ? trigger.nextRunAt : null };
}

function runSummary({ id, status, scheduledFor, updatedAt }: RoutineRun) {
  return { id, status, scheduledFor, updatedAt };
}

function workflowToolName(workflowId: string) {
  const suffix = /^[a-zA-Z0-9_-]{1,48}$/.test(workflowId)
    ? workflowId
    : createHash("sha256").update(workflowId).digest("hex").slice(0, 32);
  return `run_workflow_${suffix}`;
}

export function registerMcpActions(host: McpActionHost, { grant, sender, register }: McpActionContext) {
  const { agents, workflows, workflowStore, team, library, dashboard, tables, crm } = host;
  const linked = grant.peerHostId !== undefined;
  const selected = new Set(grant.resourceIds);
  const resources = { has: (id: string) => linked || selected.has(id) };
  const visibleAgents = () => agents.listAgents().filter((item) => permitsMcpTasks(grant, item));
  const requireAgent = (agentId: string) => {
    const target = visibleAgents().find((item) => item.id === agentId);
    if (!target) throw mcpFailure("not_found");
    return target;
  };
  const requireRoutine = (agentId: string, routineId: string) => {
    requireAgent(agentId);
    check(resources.has(routineId) && agents.listRoutines(agentId).some((item) => item.id === routineId));
  };
  register(
    "routines",
    "list_routines",
    "List shared routines and their schedules for an agent.",
    agent,
    false,
    ({ agentId }) =>
      mcpSync(() => {
        requireAgent(agentId);
        return {
          routines: agents
            .listRoutines(agentId)
            .filter((item) => resources.has(item.id))
            .map(schedule),
        };
      }),
  );
  register(
    "routines",
    "create_routine",
    "Create a schedule for a shared agent. Grant access to the new routine separately.",
    {
      ...agent,
      name: z.string().trim().min(1).max(INPUT_LIMITS.routineName),
      instruction: z.string().trim().min(1).max(INPUT_LIMITS.routineInstruction),
      timezone: z.string().min(1).max(128),
      schedule: routineScheduleZodSchema,
      active: z.boolean().default(false),
    },
    true,
    (input) =>
      mcpSync(() => {
        requireAgent(input.agentId);
        return { routine: schedule(agents.createRoutine(input)) };
      }),
  );
  register("routines", "run_routine", "Start a manual run of a shared routine.", routine, true, (input) =>
    Effect.gen(function* () {
      yield* mcpSync(() => requireRoutine(input.agentId, input.routineId));
      return { run: runSummary(yield* agents.testRoutine(input)) };
    }),
  );
  register(
    "routines",
    "list_routine_runs",
    "List recent runs of a shared routine.",
    { ...routine, limit },
    false,
    (input) =>
      mcpSync(() => {
        requireRoutine(input.agentId, input.routineId);
        return { runs: agents.listRoutineRuns(input, true).map(runSummary) };
      }),
  );
  register(
    "routines",
    "get_routine_result",
    "Read the answer from a shared routine run.",
    { ...routine, runId: id },
    false,
    ({ agentId, routineId, runId }) =>
      mcpSync(() => {
        requireRoutine(agentId, routineId);
        const run = agents.listRoutineRuns({ agentId, routineId, limit: 100 }, true).find((row) => row.id === runId);
        if (!run) throw mcpFailure("not_found");
        return { ...runSummary(run), answer: run.status === "succeeded" ? host.routineAnswer(run) : null };
      }),
  );
  register(
    "routines",
    "stop_routine_run",
    "Stop a run of a shared routine.",
    { ...routine, runId: id },
    true,
    (input) =>
      Effect.gen(function* () {
        yield* mcpSync(() => requireRoutine(input.agentId, input.routineId));
        yield* agents.stopRoutineRun(input);
        return { runId: input.runId };
      }),
  );
  register(
    "routines",
    "set_routine_active",
    "Pause or resume a shared routine.",
    { ...routine, active: z.boolean() },
    true,
    (input) =>
      mcpSync(() => {
        requireRoutine(input.agentId, input.routineId);
        return { routine: schedule(agents.updateRoutine(input)) };
      }),
  );
  register(
    "routines",
    "schedule_routine",
    "Change a shared routine's schedule in its current time zone.",
    { ...routine, schedule: routineScheduleZodSchema },
    true,
    (input) =>
      mcpSync(() => {
        requireRoutine(input.agentId, input.routineId);
        return { routine: schedule(agents.updateRoutine(input)) };
      }),
  );

  const visibleWorkflows = () => {
    const ids = new Set(visibleAgents().map((item) => item.id));
    const workflowIds = linked ? workflowStore.list().map((item) => item.id) : [...selected];
    return workflowIds.flatMap((workflowId) => {
      const detail = workflowStore.detail(workflowId);
      if (!detail || detail.needsNewerApp || !graphAgentIds(detail.graph).every((target) => ids.has(target))) return [];
      return [{ ...detail.summary, revision: detail.revision, tool: workflowToolName(workflowId) }];
    });
  };
  const requireWorkflow = (workflowId: string, revision?: number) => {
    check(resources.has(workflowId));
    const detail = workflowStore.detail(workflowId);
    if (!detail || detail.needsNewerApp) throw mcpFailure("not_found");
    if (revision !== undefined && detail.revision !== revision) throw mcpFailure("workflow_changed");
    for (const target of graphAgentIds(detail.graph)) requireAgent(target);
  };
  const start = (workflowId: string, revision: number, requestId: string, input?: string) =>
    Effect.gen(function* () {
      yield* mcpSync(() => requireWorkflow(workflowId, revision));
      const { run } = yield* workflows.startRun({ workflowId, requestId }, input);
      return { id: run.id, workflowId, status: run.status };
    });
  const revision = z.int().nonnegative().describe("Use the revision from list_workflows.");
  const workflowInput = { input: z.string().max(INPUT_LIMITS.workflowStepInput).optional() };
  register("workflows", "list_workflows", "List shared workflows and their tool names.", {}, false, () =>
    mcpSync(() => ({ workflows: visibleWorkflows() })),
  );
  register(
    "workflows",
    "run_workflow",
    "Run a shared workflow.",
    { ...workflow, revision, ...workflowInput },
    true,
    ({ workflowId, revision, input }, key) => start(workflowId, revision, key, input),
  );
  if (grant.actions.includes("workflows")) {
    for (const item of visibleWorkflows()) {
      register(
        "workflows",
        item.tool,
        "Run this shared workflow. Use list_workflows to find its title.",
        { ...workflowInput, revision: z.literal(item.revision).default(item.revision) },
        true,
        ({ input, revision }, key) => start(item.id, revision, key, input),
      );
    }
  }
  register(
    "workflows",
    "list_workflow_runs",
    "List recent runs of a shared workflow.",
    { ...workflow, limit, before: id.optional() },
    false,
    ({ workflowId, limit, before }) =>
      Effect.gen(function* () {
        yield* mcpSync(() => requireWorkflow(workflowId));
        const page = yield* workflows.runs({ workflowId, limit, ...(before ? { before } : {}) });
        return {
          runs: page.runs.map(({ run }) => ({
            id: run.id,
            status: run.status,
            startedAt: run.startedAt,
            endedAt: run.endedAt,
          })),
          nextBefore: page.nextBefore,
        };
      }),
  );
  register(
    "workflows",
    "get_workflow_result",
    "Read output from a shared workflow run.",
    { ...workflow, runId: id },
    false,
    ({ workflowId, runId }) =>
      Effect.gen(function* () {
        yield* mcpSync(() => requireWorkflow(workflowId));
        const ref = yield* workflows.workflowOf({ runId });
        if (!ref || ref.workflowId !== workflowId) return yield* mcpFailure("not_found");
        yield* mcpSync(() => {
          for (const agentId of ref.agentIds) requireAgent(agentId);
        });
        const detail = yield* workflows.run(runId);
        if (!detail || detail.run.workflowId !== workflowId) return yield* mcpFailure("not_found");
        return {
          runId,
          status: detail.run.status,
          steps: detail.steps
            .slice(-30)
            .map(({ nodeId, status, output }) => ({ nodeId, status, output: output?.slice(0, 8000) ?? null })),
        };
      }),
  );
  register(
    "workflows",
    "stop_workflow_run",
    "Stop a run of a shared workflow.",
    { ...workflow, runId: id },
    true,
    ({ workflowId, runId }) =>
      Effect.gen(function* () {
        yield* mcpSync(() => requireWorkflow(workflowId));
        const ref = yield* workflows.workflowOf({ runId });
        yield* mcpSync(() => {
          if (!ref || ref.workflowId !== workflowId) throw mcpFailure("not_found");
          for (const target of ref.agentIds) requireAgent(target);
        });
        yield* workflows.stopRun(runId);
        return { runId };
      }),
  );
  register(
    "workflows",
    "set_workflow_paused",
    "Pause or resume a shared workflow.",
    { ...workflow, revision, paused: z.boolean() },
    true,
    (input) =>
      Effect.gen(function* () {
        yield* mcpSync(() => requireWorkflow(input.workflowId, input.revision));
        return { workflow: yield* workflows.setPaused({ workflowId: input.workflowId, paused: input.paused }) };
      }),
  );

  register(
    "chats",
    "search_chat",
    "Search the main chat of a shared agent.",
    { ...agent, query: z.string().trim().min(1).max(500), cursor: id.optional(), limit },
    false,
    ({ agentId, query, cursor, limit }) =>
      Effect.gen(function* () {
        yield* mcpSync(() => requireAgent(agentId));
        const page = yield* agents.searchConversationMessages(query, agentId, cursor, limit);
        return {
          results: page.results
            .filter((item) => item.agentId === agentId && !item.taskId)
            .map(({ message }) => ({
              id: message.id,
              author: message.author,
              text: message.text,
              createdAt: message.createdAt,
            })),
          nextCursor: page.nextCursor,
        };
      }),
  );
  register(
    "chats",
    "send_chat_message",
    "Send a message or follow-up to a shared agent's main chat.",
    { ...agent, text, replyToMessageId: id.optional() },
    true,
    ({ agentId, text, replyToMessageId }, key) =>
      Effect.gen(function* () {
        yield* mcpSync(() => requireAgent(agentId));
        const receipt = yield* agents.sendMessage(
          { agentId, text, replyToMessageId: replyToMessageId ?? null, clientMessageId: key },
          sender,
          undefined,
          false,
          false,
        );
        return { messageId: receipt.messageId, deliveries: receipt.deliveries };
      }),
  );

  register("memory", "list_memories", "List memories of a shared agent.", agent, false, ({ agentId }) =>
    mcpSync(() => {
      requireAgent(agentId);
      return { memories: agents.listMemories(agentId).map(({ id, text, origin }) => ({ id, text, origin })) };
    }),
  );
  register("memory", "create_memory", "Add a memory to a shared agent.", { ...agent, text: memory }, true, (input) =>
    mcpSync(() => {
      requireAgent(input.agentId);
      return { memoryId: agents.createMemory(input).id };
    }),
  );
  register(
    "memory",
    "update_memory",
    "Edit a shared agent's memory.",
    { ...agent, memoryId: id, text: memory },
    true,
    (input) =>
      mcpSync(() => {
        requireAgent(input.agentId);
        return { memoryId: agents.updateMemory(input).id };
      }),
  );
  register("memory", "delete_memory", "Remove a shared agent's memory.", { ...agent, memoryId: id }, true, (input) =>
    mcpSync(() => {
      requireAgent(input.agentId);
      agents.deleteMemory(input);
      return { memoryId: input.memoryId };
    }),
  );
  const allowedChannel = (item: Channel) => {
    if (!resources.has(item.id) || item.archived) return false;
    const ids = new Set(visibleAgents().map((entry) => entry.id));
    return item.members.every((member) => ids.has(member.agentId));
  };
  const requireChannel = (channelId: string, recipient?: string) => {
    check(resources.has(channelId));
    const item = agents.channels.store.get(channelId);
    check(allowedChannel(item));
    if (recipient) check(item.members.some((member) => member.agentId === recipient));
  };
  register("channels", "list_channels", "List shared channels and their agents.", {}, false, () =>
    mcpSync(() => {
      const channelIds = linked ? agents.channels.store.ids() : [...selected];
      const channels = agents.channels.store.summaries(sender.id, channelIds);
      return {
        channels: channels
          .filter(allowedChannel)
          .map(({ id, name, title, members, leadAgentId }) => ({ id, name, title, members, leadAgentId })),
      };
    }),
  );
  register(
    "channels",
    "read_channel",
    "Read a page of messages and task threads in a shared channel. Use olderCursor as beforeSequence.",
    { ...channel, beforeSequence: z.int().positive().optional(), limit },
    false,
    ({ channelId, beforeSequence, limit }) =>
      mcpSync(() => {
        requireChannel(channelId);
        const page = agents.channels.store.pageWithoutExtent(channelId, beforeSequence, limit);
        const messages = page.messages.map(({ id, sequence, author, taskId, message }) => ({
          id,
          sequence,
          author: author.name,
          taskId,
          replyToMessageId: message.replyToMessageId,
          text: message.text,
          createdAt: message.createdAt,
        }));
        const threads = new Set(messages.map((message) => message.taskId));
        return {
          messages,
          olderCursor: page.olderCursor,
          tasks: page.tasks
            .filter((item) => threads.has(item.id))
            .map(({ id, ownerAgentId, state, rootTaskId, parentTaskId }) => ({
              id,
              ownerAgentId,
              state,
              rootTaskId,
              parentTaskId,
            })),
        };
      }),
  );
  register(
    "channels",
    "post_channel_message",
    "Post to a shared channel or reply to a message. Specify a recipient to assign the work.",
    { ...channel, text, recipientAgentId: id.optional(), replyToMessageId: id.optional() },
    true,
    ({ channelId, text, recipientAgentId, replyToMessageId }, key) =>
      Effect.gen(function* () {
        const result = yield* agents.channels.command(
          {
            type: "send",
            operationId: key,
            channelId,
            text,
            recipientAgentId: recipientAgentId ?? null,
            replyToMessageId: replyToMessageId ?? null,
            attachmentDraftIds: [],
          },
          sender,
          (command) => {
            requireChannel(channelId, recipientAgentId);
            if (replyToMessageId) check(agents.channels.store.message(channelId, replyToMessageId) !== null);
            return command;
          },
        );
        return { channelId: result.id, revision: result.revision };
      }),
  );
  register(
    "channels",
    "assign_channel_task",
    "Reassign an existing channel task to a member.",
    { ...channel, taskId: id, recipientAgentId: id },
    true,
    ({ channelId, taskId, recipientAgentId }, key) =>
      Effect.gen(function* () {
        yield* agents.channels.command(
          { type: "reassign", operationId: key, channelId, taskId, recipientAgentId },
          sender,
          (command) => {
            requireChannel(channelId, recipientAgentId);
            check(agents.channels.store.task(channelId, taskId) !== null);
            return command;
          },
        );
        return { channelId, taskId, recipientAgentId };
      }),
  );

  const models = (entry: AgentSummary) =>
    agents.agentModels(entry).filter((model) => model.provider === entry.provider && !model.workspaceOnlyUnavailable);
  register(
    "agents",
    "list_agent_models",
    "List available models for the agent's current provider.",
    agent,
    false,
    ({ agentId }) =>
      mcpSync(() => {
        const current = requireAgent(agentId);
        return { provider: current.provider, models: models(current).map(({ id, name }) => ({ id, name })) };
      }),
  );
  register(
    "agents",
    "set_agent_model",
    "Switch models on the agent's current provider.",
    { ...agent, provider: id, model: z.string().min(1).max(INPUT_LIMITS.modelName) },
    true,
    ({ agentId, provider, model }) =>
      Effect.gen(function* () {
        const current = yield* mcpSync(() => requireAgent(agentId));
        const selected = models(current).find((item) => item.id === model);
        if (!selected || provider !== current.provider || current.pendingRuntime) return yield* mcpFailure("not_found");
        const updated = yield* agents.updateAgent({
          agentId,
          model,
          reasoningEffort: selected.supportedReasoningEfforts.includes(current.reasoningEffort)
            ? current.reasoningEffort
            : selected.defaultReasoningEffort,
        });
        return { agent: profile(updated), pendingModel: updated.pendingRuntime?.model };
      }),
  );
  register(
    "agents",
    "read_agent_instructions",
    "Read a shared agent's instruction file.",
    agent,
    false,
    ({ agentId }) =>
      Effect.gen(function* () {
        yield* mcpSync(() => requireAgent(agentId));
        const { fileName, exists, text } = yield* mcpCall(() => host.instructions.read(agentId));
        return { fileName, exists, text };
      }),
  );
  register(
    "agents",
    "save_agent_instructions",
    "Replace a shared agent's instructions. Supply the original text as expected. A changed or masked file cannot be overwritten.",
    {
      ...agent,
      expected: z.string().max(INPUT_LIMITS.agentInstructionsFile),
      text: z.string().max(INPUT_LIMITS.agentInstructionsFile),
    },
    true,
    (input) =>
      Effect.gen(function* () {
        yield* mcpSync(() => requireAgent(input.agentId));
        const { fileName, exists } = yield* mcpCall(() => host.instructions.save(input));
        return { fileName, exists };
      }),
  );
  register("agents", "read_agent", "Read a shared agent's profile.", agent, false, ({ agentId }) =>
    mcpSync(() => ({ agent: profile(requireAgent(agentId)) })),
  );
  register(
    "agents",
    "create_agent",
    "Create a workspace-only agent. If the default provider cannot run it, OpenBot selects another available provider. Tell the user which provider and model were selected. On workspace_model_unavailable, ask the owner to connect a compatible provider in Server settings > Providers and retry. The owner must grant access to this new agent separately.",
    { name, title: title.default(""), description: description.default("") },
    true,
    (input, key) =>
      Effect.gen(function* () {
        const created = yield* agents
          .createAgentProfile({
            ...input,
            avatarSeed: key,
            avatarHue: null,
            workspaceOnly: true,
          })
          .pipe(
            Effect.mapError((failure) =>
              failure.cause instanceof WorkspaceModelUnavailable ? mcpFailure("workspace_model_unavailable") : failure,
            ),
          );
        return { agent: profile(created) };
      }),
  );
  register(
    "agents",
    "update_agent",
    "Change the name, title or description of a shared agent.",
    { ...agent, name: name.optional(), title: title.optional(), description: description.optional() },
    true,
    ({ agentId, name, title, description }) =>
      Effect.gen(function* () {
        yield* mcpSync(() => {
          requireAgent(agentId);
          check(name !== undefined || title !== undefined || description !== undefined);
        });
        const updated = yield* agents.updateAgent({
          agentId,
          ...(name === undefined ? {} : { name }),
          ...(title === undefined ? {} : { title }),
          ...(description === undefined ? {} : { description }),
        });
        return { agent: profile(updated) };
      }),
  );

  register(
    "library",
    "list_library_folders",
    "List shared Library folders for an agent.",
    agent,
    false,
    ({ agentId }) =>
      mcpSync(() => {
        requireAgent(agentId);
        const folders = library.snapshot().folders.filter((item) => item.agentId === agentId && resources.has(item.id));
        return {
          folders: folders.map(({ id, name, parentId }) => ({
            id,
            name,
            ...(parentId && resources.has(parentId) ? { parentId } : {}),
          })),
        };
      }),
  );
  register(
    "library",
    "rename_library_folder",
    "Rename a shared Library folder.",
    { ...agent, folderId: id, name: z.string().trim().min(1).max(LIBRARY_FOLDER_LIMITS.name) },
    true,
    ({ agentId, folderId, name }) =>
      Effect.gen(function* () {
        yield* mcpSync(() => {
          requireAgent(agentId);
          check(
            resources.has(folderId) &&
              library.snapshot().folders.some((item) => item.id === folderId && item.agentId === agentId),
          );
        });
        yield* library.change({ type: "rename", folderId, name }, ({ agentIds }) =>
          check(agentIds.size === 1 && agentIds.has(agentId)),
        );
        return { folderId, name };
      }),
  );
  const visibleTables = () =>
    agents.listTables().pipe(
      Effect.map((items) => {
        const ids = new Set(visibleAgents().map((item) => item.id));
        return items.filter(
          ({ name, ownerAgentId }) => resources.has(name) && (ownerAgentId === null || ids.has(ownerAgentId)),
        );
      }),
    );
  register("tables", "list_tables", "List shared table names and row counts.", {}, false, () =>
    visibleTables().pipe(Effect.map((tables) => ({ tables }))),
  );
  register(
    "tables",
    "read_table",
    "Read a page of rows from a shared table.",
    { name: z.string().min(1).max(INPUT_LIMITS.sharedTableName), limit, offset: z.int().nonnegative().default(0) },
    false,
    ({ name, limit, offset }) =>
      Effect.gen(function* () {
        if (!(yield* visibleTables()).some((item) => item.name === name)) return yield* mcpFailure("not_found");
        const page = yield* tables.query(`SELECT * FROM "${name.replaceAll('"', '""')}" LIMIT ? OFFSET ?`, [
          limit,
          offset,
        ]);
        if (!page.ok) return yield* mcpFailure("query_failed");
        const { columns, rows, truncated } = page.value;
        return {
          columns,
          rows: rows.map((row) => Object.fromEntries(columns.map((column, index) => [column, row[index]]))),
          truncated,
        };
      }),
  );
  const cell = z.union([z.string().max(4096), z.number(), z.null()]);
  const columnName = z.string().regex(/^[A-Za-z_][A-Za-z0-9_]{0,127}$/);
  register(
    "tables",
    "update_table_cell",
    "Change a cell in an agent-owned shared table. Supply a unique key and the current value.",
    {
      ...agent,
      name: z.string().min(1).max(INPUT_LIMITS.sharedTableName),
      keyColumn: columnName,
      keyValue: cell,
      column: columnName,
      expected: cell,
      value: cell,
    },
    true,
    ({ agentId, name, keyColumn, keyValue, column, expected, value }) =>
      Effect.gen(function* () {
        yield* mcpSync(() => requireAgent(agentId));
        if (!(yield* visibleTables()).some((item) => item.name === name && item.ownerAgentId === agentId))
          return yield* mcpFailure("not_found");
        const table = `"${name.replaceAll('"', '""')}"`;
        const fields = yield* tables.query(`SELECT * FROM ${table} LIMIT 0`, []);
        if (
          !fields.ok ||
          !fields.value.columns.includes(keyColumn) ||
          !fields.value.columns.includes(column) ||
          column === keyColumn
        )
          return yield* mcpFailure("invalid_column");
        if (
          [keyValue, expected].some(
            (value) => typeof value === "string" && /\[redacted(?:-email|-unscanned)?\]/u.test(value),
          )
        )
          return yield* mcpFailure("redacted_value");
        const change = yield* tables.execute(
          agentId,
          `UPDATE ${table} SET "${column}" = ? WHERE "${keyColumn}" IS ? AND "${column}" IS ? AND (SELECT COUNT(*) FROM ${table} WHERE "${keyColumn}" IS ?) = 1 AND NOT EXISTS (SELECT 1 FROM sqlite_schema WHERE type = 'trigger' AND tbl_name = ? COLLATE NOCASE)`,
          [value, keyValue, expected, keyValue, name],
        );
        if (!change.ok) return yield* mcpFailure("write_failed");
        return { updated: change.value.changes === 1 };
      }),
  );
  register(
    "dashboard",
    "list_dashboard_cards",
    "Read shared dashboard cards for an agent.",
    agent,
    false,
    ({ agentId }) =>
      mcpSync(() => {
        requireAgent(agentId);
        return {
          cards: dashboard
            .snapshot()
            .cards.filter((item) => item.agentId === agentId && resources.has(item.id))
            .map(({ id, title, body, cols, rows, updatedAt }) => ({ id, title, body, cols, rows, updatedAt })),
        };
      }),
  );
  register(
    "dashboard",
    "update_dashboard_text",
    "Replace text on an existing shared text card. Use the updatedAt value from list_dashboard_cards.",
    { ...agent, cardId: id, updatedAt: z.iso.datetime(), text: z.string().trim().min(1).max(DASHBOARD_LIMITS.text) },
    true,
    ({ agentId, cardId, updatedAt, text }) =>
      Effect.gen(function* () {
        yield* mcpSync(() => {
          requireAgent(agentId);
          check(
            resources.has(cardId) &&
              dashboard
                .snapshot()
                .cards.some(
                  (card) =>
                    card.agentId === agentId &&
                    card.id === cardId &&
                    card.updatedAt === updatedAt &&
                    card.body.kind === "text" &&
                    !card.refresh,
                ),
          );
        });
        const updated = yield* dashboard
          .forAgents()
          .mutate({ type: "update", cardId, patch: { body: { kind: "text", text } } });
        return { cardId, revision: updated.revision };
      }),
  );
  register(
    "dashboard",
    "resize_dashboard_card",
    "Resize a shared dashboard card.",
    {
      ...agent,
      cardId: id,
      cols: z.int().min(1).max(DASHBOARD_LIMITS.columns),
      rows: z.int().min(1).max(DASHBOARD_LIMITS.rows),
    },
    true,
    ({ agentId, cardId, cols, rows }) =>
      Effect.gen(function* () {
        if (!resources.has(cardId)) return yield* mcpFailure("not_found");
        const updated = yield* dashboard.change({ type: "resize", cardId, cols, rows }, ({ card }) => {
          requireAgent(agentId);
          check(card.agentId === agentId);
        });
        return { cardId, revision: updated.revision };
      }),
  );
  const allCustomers = Effect.fn("OpenBotMcp.allCustomers")(function* () {
    const customers: CrmCustomer[] = [];
    let after: number | null = null;
    do {
      const page: CrmCustomerPage = yield* crm.customers(after === null ? {} : { after });
      customers.push(...page.customers);
      after = page.next;
    } while (after !== null);
    return customers;
  });
  register("crm", "list_customers", "List shared CRM customer names and statuses.", {}, false, () =>
    Effect.gen(function* () {
      if (!(yield* crm.settings()).enabled || (!linked && !selected.size)) return { customers: [] };
      const customers = linked ? yield* allCustomers() : yield* crm.customersByIds([...selected]);
      const ids = new Set(visibleAgents().map((item) => item.id));
      return {
        customers: customers
          .filter((item) => resources.has(item.id) && (item.ownerAgentId === null || ids.has(item.ownerAgentId)))
          .map(({ id, name, number, statusId, revision }) => ({ id, name, number, statusId, revision })),
      };
    }),
  );
  register(
    "crm",
    "rename_customer",
    "Rename a shared CRM customer at the listed revision.",
    { customerId: id, revision: z.int().nonnegative(), name: z.string().trim().min(1).max(CRM_LIMITS.name) },
    true,
    ({ customerId, revision, name }) =>
      Effect.gen(function* () {
        if (!resources.has(customerId) || !(yield* crm.settings()).enabled) return yield* mcpFailure("not_found");
        const [customer] = yield* crm.customersByIds([customerId]);
        if (!customer || customer.id !== customerId || customer.revision !== revision)
          return yield* mcpFailure("not_found");
        const owner = customer.ownerAgentId;
        if (owner !== null) yield* mcpSync(() => requireAgent(owner));
        yield* crm.apply(
          { kind: "customer-update", customerId, baseRevision: revision, patch: { name } },
          { kind: "person", ...sender },
        );
        return { customerId, name };
      }),
  );
  register("admin", "get_server_version", "Read the server version and the last update check.", {}, false, () =>
    mcpSync(() => {
      const { availableVersion, phase, remoteUpdates, restart } = host.update().snapshot();
      return { release: host.release.snapshot(), availableVersion, phase, remoteUpdates, scheduled: restart !== null };
    }),
  );
  register("admin", "check_server_update", "Check for a newer server release without installing it.", {}, true, () =>
    host.release.check().pipe(Effect.map((release) => ({ release }))),
  );
  register(
    "admin",
    "schedule_server_update",
    "Install the specified staged version when the host is idle.",
    { version: id },
    true,
    ({ version }) =>
      Effect.gen(function* () {
        const update = host.update();
        const status = update.snapshot();
        if (
          status.availableVersion !== version ||
          status.remoteUpdates !== "allowed" ||
          status.phase !== "ready" ||
          status.restart
        )
          return yield* mcpFailure("unavailable");
        const next = yield* update.requestWhenIdle(sender);
        return { version, scheduled: next.restart !== null };
      }),
  );
  register(
    "admin",
    "cancel_server_update",
    "Cancel a scheduled installation of the specified version.",
    { version: id },
    true,
    ({ version }) =>
      mcpSync(() => {
        const update = host.update();
        const status = update.snapshot();
        check(status.availableVersion === version && status.remoteUpdates === "allowed" && status.restart !== null);
        return { version, scheduled: update.cancel().restart !== null };
      }),
  );
  register("admin", "list_team_members", "List shared team members and their roles.", {}, false, () =>
    Effect.gen(function* () {
      const members = yield* team.listMembers();
      return {
        members: members
          .filter((item) => resources.has(item.id))
          .map(({ id, name, role, disabled }) => ({ id, name, role, disabled })),
      };
    }),
  );
  register(
    "admin",
    "set_member_role",
    "Change a shared team member's role. Owners cannot change roles here.",
    { memberId: id, role: z.enum(["admin", "member"]) },
    true,
    ({ memberId, role }) =>
      Effect.gen(function* () {
        if (!resources.has(memberId)) return yield* mcpFailure("not_found");
        const member = (yield* team.listMembers()).find((item) => item.id === memberId);
        if (!member || member.role === "owner" || member.disabled) return yield* mcpFailure("not_found");
        const updated = yield* team.updateMember({ memberId, role }, sender);
        return { memberId: updated.id, role: updated.role };
      }),
  );
}
