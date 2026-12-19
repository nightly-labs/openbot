import { createHash } from "node:crypto";
import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import { sourceText } from "@openbot/i18n/source";
import { redactText } from "@openbot/logging";
import { Effect } from "effect";
import { z } from "zod";
import type { AgentStore } from "../agent-store";
import type { MailboxStore } from "../mailbox-store";
import type { DynamicToolCallParams } from "../protocol";
import { permitsMcpTasks, readMcpTaskGrant } from "./mcp-task-access";
import type { AgentMcpServers } from "./mcp-tools";
import { openBotToolFailure, openBotToolResult } from "./routine-tools";

const task = z.strictObject({
  recipientAgentIds: z.tuple([z.string()]),
  text: z.string().trim().min(1).max(INPUT_LIMITS.messageText),
});
const accepted = z.object({ structuredContent: z.object({ receipt: z.string().min(1).max(INPUT_LIMITS.identifier) }) });
const reply = z.object({ structuredContent: z.object({ state: z.string().max(64), answer: z.string().nullable() }) });
const roster = z.object({
  structuredContent: z.object({
    agents: z.array(z.object({ id: z.string(), name: z.string(), description: z.string().optional() })),
  }),
});

const failed = () => openBotToolFailure(sourceText("error.agent.toolRequestInvalid"));

export const delegateMcpTask = Effect.fn("OpenBotMcp.delegate")(function* (
  store: AgentStore,
  mailbox: MailboxStore,
  servers: AgentMcpServers,
  agentId: string,
  senderId: string,
  params: DynamicToolCallParams,
) {
  if (params.namespace !== "openbot" || !["list_agents", "send_message"].includes(params.tool)) return null;
  const grant = yield* readMcpTaskGrant(store.mcpRoot, senderId);
  const agent = store.get(agentId);
  if (!grant?.actions.includes("delegate") || !agent || !permitsMcpTasks(grant, agent)) return null;
  const deliveries = mailbox.findDeliveriesByTurn(agentId, params.turnId);
  const [delivery] = deliveries;
  if (!delivery || deliveries.length !== 1 || !mailbox.taskIdForDelivery(delivery.delivery.id)) return null;
  const sender = mailbox.senderMember(delivery.delivery.messageId);
  if (sender?.id !== senderId || sender.name !== `MCP · ${grant.name}`) return null;
  const [peer, other] = servers
    .forAgent(agentId)
    .filter(
      (config) =>
        config.enabled &&
        config.transport === "http" &&
        (config.url.startsWith("https://") || /^http:\/\/127\.0\.0\.1:\d+\/mcp$/.test(config.url)) &&
        config.url.endsWith("/mcp") &&
        config.name.startsWith("peer-") &&
        grant.resourceIds.includes(config.id) &&
        servers.allowsAgent(config.id, agentId),
    );
  const [target, second] = grant.resourceIds.filter((id) => id.startsWith("agent-"));
  if (!peer || other || !target || second || target === agentId) return null;
  if (params.tool === "list_agents") {
    const response = yield* servers.callTool(peer, "list_agents", {}, agentId);
    if ("error" in response) return failed();
    const listed = roster.safeParse(response.result);
    const match = listed.success && listed.data.structuredContent.agents.find((item) => item.id === target);
    return match
      ? openBotToolResult({
          agents: [{ id: target, name: redactText(match.name), description: redactText(match.description ?? "") }],
        })
      : failed();
  }
  const input = task.safeParse(params.arguments);
  if (!input.success || input.data.recipientAgentIds[0] !== target) return failed();
  const requestId = createHash("sha256")
    .update(JSON.stringify([senderId, delivery.delivery.id]))
    .digest("hex");
  const started = yield* servers.callTool(
    peer,
    "start_task",
    { agentId: target, requestId, delegated: true, text: redactText(input.data.text) },
    agentId,
  );
  if ("error" in started) return failed();
  const parsed = accepted.safeParse(started.result);
  if (!parsed.success) return failed();
  const latest = yield* readMcpTaskGrant(store.mcpRoot, senderId);
  if (
    !latest?.actions.includes("delegate") ||
    !latest.resourceIds.includes(peer.id) ||
    !latest.resourceIds.includes(target)
  )
    return failed();
  const answer = yield* servers.callTool(
    peer,
    "wait_for_task",
    { receipt: parsed.data.structuredContent.receipt, seconds: 20 },
    agentId,
  );
  if ("error" in answer) return failed();
  const result = reply.safeParse(answer.result);
  if (!result.success || !(yield* readMcpTaskGrant(store.mcpRoot, senderId))) return failed();
  const { state, answer: text } = result.data.structuredContent;
  return openBotToolResult({ state: redactText(state), answer: text === null ? null : redactText(text) });
});
