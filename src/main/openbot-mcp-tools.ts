import { open } from "node:fs/promises";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import type { AgentSummary, AttachmentSummary, McpServerConfig, QueueDelivery } from "@openbot/contracts/ipc";
import { containsSecret, redactText, toLogValue } from "@openbot/logging";
import { Effect, Result } from "effect";
import { z } from "zod";
import { type McpTaskGrant, permitsMcpTasks } from "../backend/agent/mcp-task-access";
import { type AgentService, userSendKey } from "../backend/agent-service";
import type { MailboxStore } from "../backend/mailbox-store";
import { McpOperationError, mcpCall, mcpSync } from "../backend/mcp-effects";
import { digest, type McpAccess } from "./openbot-mcp-access";
import { type McpActionHost, registerMcpActions } from "./openbot-mcp-actions";

const actionError = z.enum([
  "not_found",
  "workflow_changed",
  "workspace_model_unavailable",
  "unavailable",
  "invalid_column",
  "redacted_value",
  "query_failed",
  "write_failed",
]);
const id = z.string().min(1).max(INPUT_LIMITS.identifier);
const file = z.strictObject({
  name: z
    .string()
    .min(1)
    .max(INPUT_LIMITS.attachmentName)
    .regex(/^[^/\\\p{Cc}]+$/u)
    .refine((name) => name !== "." && name !== ".."),
  mimeType: z.enum(["text/plain", "text/csv", "application/pdf", "image/png", "image/jpeg", "image/webp"]),
  data: z.base64().min(4),
});
const message = {
  text: z.string().trim().min(1).max(INPUT_LIMITS.messageText),
  requestId: id,
  files: z.array(file).min(1).max(INPUT_LIMITS.attachments).optional(),
};
const start = z.strictObject({ agentId: id, ...message, delegated: z.boolean().optional() });
const follow = z.strictObject({ taskRef: id, ...message });
const readOnly = { readOnlyHint: true, openWorldHint: false };
const running = (status: string) => ["queued", "starting", "running"].includes(status);

function askAgentDescription(agent: Pick<AgentSummary, "name" | "title" | "description">): string {
  const about = redactText(agent.description || agent.title);
  const task = `Start a new task with the agent ${redactText(agent.name)}. Use a unique requestId, then call wait_for_task with the returned receipt to read the agent's answer.`;
  return about ? `${task} About this agent: ${about}` : task;
}

export interface OpenBotMcpOptions {
  agents: Pick<
    AgentService,
    | "listAgents"
    | "listQueue"
    | "startTask"
    | "sendMessage"
    | "stopTask"
    | "closeTask"
    | "reopenTask"
    | "taskWaitsForPerson"
    | "on"
    | "off"
  >;
  mailbox: Pick<
    MailboxStore,
    | "getDelivery"
    | "deliveryForKey"
    | "taskIdForDelivery"
    | "senderMember"
    | "deliveriesForMember"
    | "prepareImportedAttachments"
    | "discardDraft"
    | "resolveAttachment"
  >;
  turnAnswer: (agentId: string, turnId: string) => string | null;
  files?: (agentId: string, turnId: string) => AttachmentSummary[];
  cost?: (agentId: string, turnId: string, since: string) => number | null;
  actions?: () => McpActionHost;
  resources?: () => { id: string; name: string; action: string }[];
  cli?: string;
  publicOrigin?: string | undefined;
  savePeer?: AgentService["saveMcpServer"];
  removeServer?: AgentService["removeMcpServer"];
  listServers?: () => McpServerConfig[];
  hostId?: () => string | null;
  linkRequest?: (hostId: string, body: string) => Effect.Effect<McpLinkResponse, unknown>;
}

export type McpLinkResponse = { status: number; body: string };

export interface McpActionContext {
  grant: McpTaskGrant;
  sender: { id: string; name: string };
  register: <S extends z.ZodRawShape>(
    action: string,
    name: string,
    description: string,
    schema: S,
    write: boolean,
    handler: (
      input: z.output<z.ZodObject<S>>,
      requestId: string,
    ) => Effect.Effect<NonNullable<CallToolResult["structuredContent"]>, unknown>,
  ) => void;
}

function result(value: NonNullable<CallToolResult["structuredContent"]>): CallToolResult {
  return { content: [{ type: "text", text: JSON.stringify(value) }], structuredContent: value };
}

function refused(code: string): CallToolResult {
  return { isError: true, content: [{ type: "text", text: code }] };
}

export class OpenBotMcpTools {
  readonly #access: McpAccess;

  constructor(access: McpAccess) {
    this.#access = access;
  }

  server(grant: McpTaskGrant, senderId: string, active: () => Effect.Effect<boolean>, label = grant.name) {
    const server = new McpServer({ name: "openbot", version: "1.1.0" });
    const access = this.#access;
    const { agents, mailbox, turnAnswer, files, actions } = access.options;
    const sender = { id: senderId, name: `MCP · ${redactText(label).slice(0, 256)}` };
    const has = (action: string) => grant.actions.some((entry) => entry === action);
    const visible = () => agents.listAgents().filter((agent) => permitsMcpTasks(grant, agent));
    const allowed = (agentId: string) => visible().some((agent) => agent.id === agentId);
    const owned = (receipt: string) => {
      const delivery = mailbox.getDelivery(receipt)?.delivery;
      if (
        !delivery ||
        mailbox.senderMember(delivery.messageId)?.id !== sender.id ||
        !allowed(delivery.recipientAgentId)
      )
        return null;
      const taskId = mailbox.taskIdForDelivery(receipt);
      return taskId ? { agentId: delivery.recipientAgentId, taskId, delivery } : null;
    };
    const state = (delivery: QueueDelivery, taskId: string) => {
      if (
        delivery.status === "running" &&
        delivery.turnId &&
        agents.taskWaitsForPerson(delivery.recipientAgentId, taskId, delivery.turnId)
      )
        return "waiting_for_person";
      return delivery.status;
    };
    const run = <E>(name: string, operation: Effect.Effect<CallToolResult, E>, write = false, signal?: AbortSignal) => {
      const checked = Effect.gen(function* () {
        if (!(yield* active())) return refused("access_denied");
        const response = yield* operation;
        return (yield* active()) ? response : refused("access_denied");
      });
      return Effect.runPromise(
        (write ? access.writes.withPermit(checked) : checked).pipe(
          Effect.catchCause(() => Effect.succeed(refused("operation_failed"))),
          Effect.tap((response) =>
            access
              .audit(
                grant.name,
                name,
                response.isError ? (response.content[0]?.type === "text" ? response.content[0].text : "denied") : "ok",
              )
              .pipe(Effect.ignore),
          ),
        ),
        signal ? { signal } : undefined,
      );
    };
    const register: McpActionContext["register"] = (action, name, description, shape, write, handler) => {
      if (!has(action)) return;
      const schema = z.strictObject(shape);
      const inputSchema = write ? z.strictObject({ ...shape, requestId: id }) : schema;
      server.registerTool(
        name,
        {
          description: write
            ? `${description} Use a unique requestId. Reuse it only for identical retries.`
            : description,
          inputSchema,
          ...(write ? {} : { annotations: readOnly }),
        },
        (input: unknown) =>
          run(
            name,
            Effect.gen(function* () {
              const { requestId, ...params } = z.looseObject({ requestId: id.optional() }).parse(input);
              const args = schema.parse(params);
              const key = digest(JSON.stringify([senderId, name, requestId]));
              const hash = digest(JSON.stringify(args));
              if (typeof params.agentId === "string" && !allowed(params.agentId)) return refused("not_found");
              if (write) {
                const prior = yield* access.previous(key);
                if (prior)
                  return prior.hash !== hash
                    ? refused("request_conflict")
                    : prior.done
                      ? result({ alreadyApplied: true })
                      : refused("outcome_unknown");
                yield* access.record(key, hash, false);
              }
              const response = yield* Effect.result(handler(args, write ? key : ""));
              if (Result.isFailure(response)) {
                const error = response.failure;
                if (!(error instanceof McpOperationError)) return refused("operation_failed");
                const code = actionError.safeParse(error.cause);
                if (!code.success) return refused("operation_failed");
                if (write && code.data !== "write_failed") yield* access.forgetPending(key);
                return refused(code.data);
              }
              if (write) yield* access.record(key, hash, true);
              const safe = toLogValue(response.success);
              return result(safe && typeof safe === "object" && !Array.isArray(safe) ? safe : { value: safe });
            }),
            write,
          ),
      );
    };
    if (actions)
      registerMcpActions(actions(), {
        grant: { ...grant, agentIds: visible().map((agent) => agent.id) },
        sender,
        register,
      });
    if (!has("tasks")) return server;
    const submit = Effect.fn("OpenBotMcp.submit")(function* (request: z.infer<typeof start> | z.infer<typeof follow>) {
      const { text, requestId } = request;
      const existing = "taskRef" in request ? owned(request.taskRef) : null;
      const target = "agentId" in request ? request.agentId : existing?.agentId;
      if (!target || !allowed(target)) return refused("not_found");
      if (request.files && !has("files")) return refused("access_denied");
      const clientMessageId = digest(JSON.stringify([existing?.taskId ?? null, requestId]));
      const key = userSendKey(sender, target, clientMessageId);
      const recordKey = digest(key);
      const hash = digest(JSON.stringify([text, request.files, "delegated" in request && request.delegated === true]));
      const prior = yield* access.previous(recordKey);
      if (prior && prior.hash !== hash) return refused("request_conflict");
      const old = prior?.receipt ? owned(prior.receipt)?.delivery : mailbox.deliveryForKey(key)?.delivery;
      if (old && old.text !== text) return refused("request_conflict");
      if (!old) {
        if (prior) return refused("outcome_unknown");
        if (existing && agents.taskWaitsForPerson(target, existing.taskId)) return refused("waiting_for_person");
        const usage = access.usage(senderId);
        if (usage.used >= grant.runsPerHour) return refused("rate_limited");
        if (usage.active >= (grant.maxConcurrent ?? grant.runsPerHour)) return refused("concurrency_limited");
        if (grant.budgetUsd !== undefined && (usage.unknown || usage.costUsd >= grant.budgetUsd || usage.active > 0))
          return refused("budget_limited");
        const attachments =
          request.files?.map(({ name, mimeType, data }) => ({ name, mimeType, bytes: Buffer.from(data, "base64") })) ??
          [];
        if (attachments.some((item) => containsSecret(item.name) || containsSecret(item.bytes.toString("utf8"))))
          return refused("sensitive_attachment");
        const drafts = yield* mailbox.prepareImportedAttachments([], attachments);
        const input = { agentId: target, text, clientMessageId, attachmentDraftIds: drafts.map((draft) => draft.id) };
        const delegated = existing
          ? mailbox.senderMember(existing.delivery.messageId)?.name.startsWith("MCP ↳ ")
          : "delegated" in request && request.delegated;
        const requester = delegated ? { ...sender, name: `MCP ↳ ${grant.name}` } : sender;
        yield* Effect.gen(function* () {
          yield* access.record(recordKey, hash, false);
          if (existing)
            yield* agents.sendMessage({ ...input, taskId: existing.taskId }, requester, undefined, false, false);
          else yield* agents.startTask(input, requester);
        }).pipe(
          Effect.onError(() =>
            Effect.forEach(drafts, (draft) => mailbox.discardDraft(draft.id).pipe(Effect.ignore), { discard: true }),
          ),
        );
      }
      const receipt = old?.id ?? mailbox.deliveryForKey(key)?.delivery.id;
      const item = receipt && owned(receipt);
      if (!receipt || !item) return refused("not_found");
      if (!prior?.done) yield* access.record(recordKey, hash, true, receipt);
      return result({
        taskRef: "taskRef" in request ? request.taskRef : receipt,
        receipt,
        state: state(item.delivery, item.taskId),
      });
    });
    server.registerTool(
      "list_agents",
      {
        description: "Search permitted agents by name, title, description or published skill.",
        inputSchema: z.strictObject({ query: z.string().max(256).optional() }),
        annotations: readOnly,
      },
      ({ query }) =>
        run(
          "list_agents",
          mcpSync(() => {
            const pending = mailbox.deliveriesForMember(senderId).filter((entry) => running(entry.status));
            const rows = visible().map((agent) => ({
              id: agent.id,
              name: redactText(agent.name),
              title: redactText(agent.title),
              description: redactText(agent.description),
              skills: agent.marketplaceSource?.skillIds ?? [],
              busy: agents.listQueue(agent.id).deliveries.some((item) => running(item.status)),
              activeTasks: pending.filter((item) => item.recipientAgentId === agent.id).length,
            }));
            return result({
              agents: rows.filter((row) => !query || JSON.stringify(row).toLowerCase().includes(query.toLowerCase())),
            });
          }),
        ),
    );
    server.registerTool(
      "start_task",
      {
        description:
          "Start a new task. Use a unique requestId. Retry with the same arguments after a connection failure.",
        inputSchema: start,
      },
      (input) => run("start_task", submit(input), true),
    );
    server.registerTool(
      "send_task_message",
      {
        description: "Continue your task. Use a new requestId and read the reply with the returned receipt.",
        inputSchema: follow,
      },
      (input) => run("send_task_message", submit(input), true),
    );
    if (has("publish"))
      for (const agent of visible()) {
        const slug = redactText(agent.name)
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "_")
          .slice(0, 40);
        const name = `ask_${slug}_${digest(agent.id).slice(0, 10)}`;
        server.registerTool(
          name,
          {
            description: askAgentDescription(agent),
            inputSchema: z.strictObject(message),
          },
          (input) => run(name, submit({ ...input, agentId: agent.id }), true),
        );
      }
    server.registerTool(
      "list_tasks",
      {
        description: "List your task messages, newest first. Resume a task with its taskRef.",
        inputSchema: z.strictObject({
          offset: z.int().nonnegative().default(0),
          limit: z.int().min(1).max(100).default(25),
          query: z.string().max(256).optional(),
        }),
        annotations: readOnly,
      },
      ({ offset, limit, query }) =>
        run(
          "list_tasks",
          mcpSync(() => {
            const tasks = [];
            for (const row of mailbox.deliveriesForMember(senderId).reverse()) {
              const item = owned(row.id);
              if (!item) continue;
              const text = redactText(item.delivery.text);
              if (query && !text.toLowerCase().includes(query.toLowerCase())) continue;
              tasks.push({
                receipt: row.id,
                taskRef: row.id,
                agentId: item.agentId,
                state: state(item.delivery, item.taskId),
                createdAt: row.createdAt,
                text: text.slice(0, 500),
              });
              if (tasks.length >= offset + limit) break;
            }
            return result({ tasks: tasks.slice(offset) });
          }),
        ),
    );
    server.registerTool(
      "get_usage",
      {
        description: "Read task activity, hourly quota and estimated spend for this connection.",
        inputSchema: z.strictObject({}),
        annotations: readOnly,
      },
      () =>
        run(
          "get_usage",
          mcpSync(() =>
            result({
              ...access.usage(senderId),
              runsPerHour: grant.runsPerHour,
              maxConcurrent: grant.maxConcurrent,
              budgetUsd: grant.budgetUsd,
            }),
          ),
        ),
    );
    const outputFiles = (entry: QueueDelivery) =>
      has("files") && entry.status === "completed" && entry.turnId
        ? (files?.(entry.recipientAgentId, entry.turnId) ?? [])
        : [];
    const answer = (receipt: string) => {
      const item = owned(receipt);
      if (!item) return refused("not_found");
      const { delivery, taskId, agentId } = item;
      const text = delivery.status === "completed" && delivery.turnId ? turnAnswer(agentId, delivery.turnId) : null;
      return result({
        receipt,
        state: state(delivery, taskId),
        answer: text === null ? null : redactText(text),
        files: outputFiles(delivery).map(({ id, name, mimeType, size }) => ({
          id,
          name: redactText(name),
          mimeType,
          size,
        })),
      });
    };
    server.registerTool(
      "get_task_result",
      {
        description: "Read task status, answer and available output files.",
        inputSchema: z.strictObject({ receipt: id }),
        annotations: readOnly,
      },
      ({ receipt }) =>
        run(
          "get_task_result",
          mcpSync(() => answer(receipt)),
        ),
    );
    server.registerTool(
      "wait_for_task",
      {
        description: "Wait for a final answer or a request for human input, up to 25 seconds.",
        inputSchema: z.strictObject({ receipt: id, seconds: z.int().min(1).max(25).default(25) }),
        annotations: readOnly,
      },
      ({ receipt, seconds }, extra) =>
        run(
          "wait_for_task",
          Effect.callback<void>((resume) => {
            const check = () => {
              const item = owned(receipt);
              if (!item || !running(state(item.delivery, item.taskId))) {
                agents.off("event", check);
                resume(Effect.void);
              }
            };
            agents.on("event", check);
            check();
            return Effect.sync(() => {
              agents.off("event", check);
            });
          }).pipe(
            Effect.timeoutOption(seconds * 1000),
            Effect.andThen(mcpSync(() => answer(receipt))),
            Effect.tap((response) => {
              const progressToken = extra._meta?.progressToken;
              const status = response.structuredContent?.state;
              if (progressToken === undefined || typeof status !== "string") return Effect.void;
              return active().pipe(
                Effect.flatMap((ok) =>
                  ok
                    ? mcpCall(() =>
                        extra.sendNotification({
                          method: "notifications/progress",
                          params: { progressToken, progress: running(status) ? 0 : 1, total: 1, message: status },
                        }),
                      ).pipe(Effect.ignore)
                    : Effect.void,
                ),
              );
            }),
          ),
          false,
          extra.signal,
        ),
    );
    if (has("files"))
      server.registerTool(
        "read_task_file",
        {
          description: "Read a completed reply attachment as base64. Maximum 4 MiB.",
          inputSchema: z.strictObject({ receipt: id, fileId: id }),
          annotations: readOnly,
        },
        ({ receipt, fileId }) =>
          run(
            "read_task_file",
            Effect.gen(function* () {
              const item = owned(receipt);
              const output = item && outputFiles(item.delivery).find((entry) => entry.id === fileId);
              if (!output || output.size > 4194304) return refused("not_found");
              const source = yield* mailbox.resolveAttachment(output.id);
              if (!source) return refused("not_found");
              const data = yield* mcpCall(async () => {
                const handle = await open(source.path, "r");
                try {
                  if ((await handle.stat()).size !== output.size) return null;
                  const bytes = Buffer.alloc(output.size);
                  const read = await handle.read(bytes);
                  if (read.bytesRead !== bytes.length || containsSecret(bytes.toString("utf8"))) return null;
                  return bytes.toString("base64");
                } finally {
                  await handle.close();
                }
              });
              return data === null
                ? refused("file_unavailable")
                : result({ name: redactText(output.name), mimeType: output.mimeType, data });
            }),
          ),
      );
    if (has("control"))
      for (const [name, description] of [
        ["stop_task", "Stop the current work and cancel queued messages in your task."],
        ["close_task", "Stop and close your task. You can reopen it later."],
        ["reopen_task", "Reopen your closed task for follow-up messages."],
      ] as const) {
        server.registerTool(name, { description, inputSchema: z.strictObject({ taskRef: id }) }, ({ taskRef }) =>
          run(
            name,
            Effect.gen(function* () {
              const item = owned(taskRef);
              if (!item) return refused("not_found");
              const input = { agentId: item.agentId, taskId: item.taskId };
              if (name === "stop_task") yield* agents.stopTask(input);
              else if (name === "close_task") yield* agents.closeTask(input);
              else agents.reopenTask(input);
              return result({ taskRef, accepted: true });
            }),
            true,
          ),
        );
      }
    return server;
  }
}
