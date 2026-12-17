import { isFollowUpPreferences } from "@openbot/contracts/follow-up-preferences";
import { agentAccessRank, isWorkflowBuilderAgentId } from "@openbot/contracts/ipc";
import { isDynamicRecord } from "@openbot/contracts/runtime-values";
import {
  FOLLOW_UP_ROUTES,
  FOLLOW_UPS_CAPABILITY,
  type FollowUpChange,
  type FollowUpSnapshot,
  isFollowUpChange,
  isFollowUpInclusion,
} from "@openbot/contracts/team-protocol/follow-ups-v1";
import { sourceText } from "@openbot/i18n/source";
import type { TeamApiAgents } from "./dependencies";
import { HttpError } from "./http-error";
import type { RouteOutcome, TeamApiRequestContext } from "./request-context";
import { readJson } from "./request-helpers";

export async function routeFollowUps(
  context: TeamApiRequestContext,
  agents: Pick<TeamApiAgents, "followUps" | "listAgents">,
  hidden: ReadonlySet<string>,
): Promise<RouteOutcome> {
  const { method, url, member, capabilities, request, json } = context;
  if (
    method !== "POST" ||
    (url.pathname !== FOLLOW_UP_ROUTES.status &&
      url.pathname !== FOLLOW_UP_ROUTES.server &&
      url.pathname !== FOLLOW_UP_ROUTES.list &&
      url.pathname !== FOLLOW_UP_ROUTES.change)
  )
    return "unmatched";
  const service = agents.followUps;
  if (!service || !capabilities.has(FOLLOW_UPS_CAPABILITY))
    throw new HttpError(400, sourceText("error.agent.followUpsRead"));
  const body = await readJson(request);
  if (url.pathname === FOLLOW_UP_ROUTES.server) {
    if (!isDynamicRecord(body) || (body.change !== null && !isFollowUpInclusion(body.change)))
      throw new HttpError(400, sourceText("error.agent.followUpsChange"));
    const change = body.change;
    return json(
      200,
      mapped(() => service.serverStatus(member.id, change)),
    );
  }
  if (url.pathname === FOLLOW_UP_ROUTES.status) {
    if (!isDynamicRecord(body) || (body.preferences !== null && !isFollowUpPreferences(body.preferences)))
      throw new HttpError(400, sourceText("error.agent.followUpsChange"));
    const preferences = body.preferences;
    return json(
      200,
      mapped(() => service.status(member.id, preferences)),
    );
  }
  const visible = new Set(
    agents
      .listAgents()
      .filter(
        (agent) =>
          !hidden.has(agent.id) &&
          !agent.hiddenAt &&
          !isWorkflowBuilderAgentId(agent.id) &&
          agentAccessRank(context.agentLevel(agent.id)) >= agentAccessRank("chat"),
      )
      .map((agent) => agent.id),
  );
  const shown = (snapshot: FollowUpSnapshot): FollowUpSnapshot => {
    const items = snapshot.items.filter((item) => visible.has(item.agentId));
    const ids = new Set(items.map((item) => item.id));
    const { agentIds, mailAgentId, enabled } = snapshot.settings;
    const shownIds = agentIds?.filter((id) => visible.has(id)) ?? null;
    return {
      ...snapshot,
      agents: snapshot.agents.filter((agent) => visible.has(agent.id)),
      items,
      today: snapshot.today.filter((id) => ids.has(id)),
      settings: {
        ...snapshot.settings,
        enabled: enabled && shownIds?.length !== 0,
        agentIds: shownIds,
        ...(mailAgentId && !visible.has(mailAgentId) ? { mailAgentId: null, mailboxId: null } : {}),
      },
    };
  };
  if (url.pathname === FOLLOW_UP_ROUTES.list) return json(200, shown(mapped(() => service.list(member.id))));
  if (!isFollowUpChange(body)) throw new HttpError(400, sourceText("error.agent.followUpsChange"));
  const withHidden = (change: FollowUpChange): FollowUpChange => {
    if (change.kind === "forget" || change.kind === "review" || change.kind === "unwatch" || change.kind === "watch")
      return change;
    const stored = service.list(member.id);
    if (change.kind !== "settings") {
      const target = stored.items.find((item) => item.id === change.id);
      if (target && !visible.has(target.agentId)) throw new HttpError(403, sourceText("error.agent.followUpsChange"));
      return change;
    }
    const { settings } = change;
    if (
      settings.agentIds?.some((id) => !visible.has(id)) ||
      (settings.mailAgentId && !visible.has(settings.mailAgentId))
    )
      throw new HttpError(403, sourceText("error.agent.followUpsChange"));
    const kept = stored.settings.agentIds?.filter((id) => !visible.has(id)) ?? [];
    const mailAgentId = stored.settings.mailAgentId;
    const keepMail = !settings.mailAgentId && !!mailAgentId && !visible.has(mailAgentId);
    const masked =
      stored.settings.enabled &&
      kept.length > 0 &&
      !stored.settings.agentIds?.some((id) => visible.has(id)) &&
      !settings.enabled &&
      settings.agentIds?.length === 0;
    return {
      ...change,
      settings: {
        ...settings,
        enabled: settings.enabled || masked,
        agentIds: settings.agentIds && [...new Set([...settings.agentIds, ...kept])],
        ...(keepMail ? { mailAgentId, mailboxId: stored.settings.mailboxId } : {}),
      },
    };
  };
  return json(200, shown(mapped(() => service.change(member.id, withHidden(body)))));
}

function mapped<A>(work: () => A): A {
  try {
    return work();
  } catch (error) {
    if (error instanceof HttpError) throw error;
    if (error instanceof Error && error.message === sourceText("error.agent.followUpsStale"))
      throw new HttpError(409, sourceText("error.agent.followUpsStale"));
    throw new HttpError(400, sourceText("error.agent.followUpsChange"));
  }
}
