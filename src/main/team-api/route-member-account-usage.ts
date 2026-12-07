import { type AgentStatus, agentNextProviderAccountId, DEFAULT_PROVIDER_ACCOUNT_ID } from "@openbot/contracts/ipc";
import { CLAUDE_API_KEY_ACCOUNT_ID } from "@openbot/contracts/team-protocol/claude-api-key-v1";
import {
  MEMBER_ACCOUNT_USAGE_CAPABILITY,
  MEMBER_ACCOUNT_USAGE_ROUTES,
} from "@openbot/contracts/team-protocol/member-account-usage-v1";
import { sourceText } from "@openbot/i18n/source";
import { runCauseEffect } from "../../backend/effect-boundary";
import type { TeamApiAgents, TeamApiProviderAccounts } from "./dependencies";
import { HttpError } from "./http-error";
import type { RouteOutcome, TeamApiRequestContext } from "./request-context";
import { readJson } from "./request-helpers";

export async function routeMemberAccountUsage(
  context: TeamApiRequestContext,
  agents: Pick<TeamApiAgents, "listAgents" | "getStatus">,
  providerAccounts: Pick<TeamApiProviderAccounts, "usage"> | undefined,
  hiddenAgentIds: ReadonlySet<string>,
): Promise<RouteOutcome> {
  const { method, url, capabilities, request, json } = context;
  if (method !== "POST" || url.pathname !== MEMBER_ACCOUNT_USAGE_ROUTES.list) return "unmatched";
  if (!providerAccounts || !capabilities.has(MEMBER_ACCOUNT_USAGE_CAPABILITY))
    throw new HttpError(400, sourceText("error.team.providersUnsupported"));
  await readJson(request);
  const usable = agentAccounts(
    agents.listAgents().filter((agent) => !hiddenAgentIds.has(agent.id)),
    agents.getStatus(),
  );
  const { limits } = await runCauseEffect(providerAccounts.usage());
  return json(200, {
    limits: limits.filter((limit) => limit.accountId !== undefined && usable(limit.id, limit.accountId)),
  });
}

type AgentAccountChoice = Parameters<typeof agentNextProviderAccountId>[0] & { provider: string };

function agentAccounts(agents: readonly AgentAccountChoice[], status: AgentStatus) {
  const leftOut = new Map<string, readonly string[]>(
    (status.providers ?? []).flatMap((row) => (row.accountPool ? [[row.id, row.accountPool.leftOut] as const] : [])),
  );
  const used = new Set<string>();
  const pooled = new Set<string>();
  for (const agent of agents) {
    used.add(`${agent.provider}\n${agent.providerAccountId ?? DEFAULT_PROVIDER_ACCOUNT_ID}`);
    used.add(
      `${agent.pendingRuntime?.provider ?? agent.provider}\n${agentNextProviderAccountId(agent) ?? DEFAULT_PROVIDER_ACCOUNT_ID}`,
    );
    if (leftOut.has(agent.provider) && agent.providerAccountId !== CLAUDE_API_KEY_ACCOUNT_ID)
      pooled.add(agent.provider);
  }
  return (provider: string, accountId: string) =>
    used.has(`${provider}\n${accountId}`) ||
    (pooled.has(provider) && leftOut.get(provider)?.includes(accountId) === false);
}
