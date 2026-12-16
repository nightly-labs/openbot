import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import { type AgentSummary, isWorkflowBuilderAgentId } from "@openbot/contracts/ipc";
import { MCP_GRANT_AGENT_LIMIT } from "@openbot/contracts/openbot-mcp";
import { Effect } from "effect";
import { z } from "zod";
import { mcpCall, mcpSync } from "../mcp-effects";

const PREFIX = "mcp:";

export function mcpTaskSenderId(grantId: string): string {
  return `${PREFIX}${grantId}`;
}

export function isMcpTaskSender(id: string): boolean {
  return id.startsWith(PREFIX);
}

export const mcpActions = [
  "tasks",
  "control",
  "files",
  "publish",
  "delegate",
  "routines",
  "workflows",
  "chats",
  "memory",
  "channels",
  "agents",
  "library",
  "tables",
  "dashboard",
  "crm",
  "admin",
] as const;

export const grantSchema = z.strictObject({
  name: z.string().regex(/^[A-Za-z0-9-]{1,48}$/),
  agentIds: z.array(z.string().min(1).max(INPUT_LIMITS.identifier)).max(MCP_GRANT_AGENT_LIMIT),
  resourceIds: z.array(z.string().min(1).max(INPUT_LIMITS.identifier)).max(1000).default([]),
  actions: z
    .array(z.enum([...mcpActions, "review"]))
    .min(1)
    .default(["tasks", "control"]),
  maxConcurrent: z.int().positive().max(1000).optional(),
  budgetUsd: z.number().positive().optional(),
  remote: z.boolean().optional(),
  remoteOrigin: z.string().max(INPUT_LIMITS.mcpUrl).optional(),
  expiresAt: z.iso.datetime().nullable(),
  oauth: z.literal(true).optional(),
  runsPerHour: z.int().min(1).max(1000).default(30),
  peerHostId: z
    .string()
    .regex(/^[A-Za-z0-9-]{1,64}$/)
    .optional(),
  allAgents: z.literal(true).optional(),
});

export type McpTaskGrant = z.output<typeof grantSchema>;

export function mcpGrantExpired(grant: McpTaskGrant): boolean {
  return grant.expiresAt !== null && Date.parse(grant.expiresAt) <= Date.now();
}

export function permitsMcpTasks(grant: McpTaskGrant, agent: AgentSummary): boolean {
  return (
    (grant.allAgents === true || grant.agentIds.includes(agent.id)) &&
    (grant.peerHostId ? mcpLinkEligible(agent) : mcpEligible(agent))
  );
}

function mcpLinkEligible(agent: AgentSummary): boolean {
  return !agent.hiddenAt && !isWorkflowBuilderAgentId(agent.id);
}

export function mcpEligible(agent: AgentSummary): boolean {
  return (
    mcpLinkEligible(agent) &&
    agent.access === "workspace" &&
    !agent.additionalFolders?.length &&
    agent.computerUse === false
  );
}

export function readMcpTaskGrant(root: string, senderId: string) {
  const grantId = senderId.slice(PREFIX.length);
  if (!isMcpTaskSender(senderId) || !/^[a-f0-9]{64}$/.test(grantId)) return Effect.succeed(null);
  return mcpCall(() => readFile(join(root, "grants", `${grantId}.json`), "utf8")).pipe(
    Effect.flatMap((raw) => mcpSync(() => grantSchema.parse(JSON.parse(raw)))),
    Effect.flatMap((grant) => {
      if (grant.actions.includes("review") || mcpGrantExpired(grant)) return Effect.succeed(null);
      return mcpCall(async () => {
        const token = await readFile(join(root, "clients", grant.name), "utf8");
        return createHash("sha256").update(token.trim()).digest("hex") === grantId ? grant : null;
      });
    }),
    Effect.orElseSucceed(() => null),
  );
}
