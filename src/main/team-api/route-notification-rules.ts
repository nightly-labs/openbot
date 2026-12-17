import {
  type NotificationRules,
  type NotificationScope,
  parseRemoveNotificationExceptionInput,
  parseSetNotificationDefaultsInput,
  parseSetNotificationExceptionInput,
} from "@openbot/contracts/ipc";
import {
  NOTIFICATION_ONLY_MY_AGENTS_CAPABILITY,
  NOTIFICATION_RULES_CAPABILITY,
  NOTIFICATION_RULES_ROUTES,
} from "@openbot/contracts/team-protocol/notification-rules-v1";
import { sourceText } from "@openbot/i18n/source";
import type { ChannelService } from "../../backend/channel-service";
import { runCauseEffect } from "../../backend/effect-boundary";
import type { TeamApiAgents, TeamApiNotificationRules } from "./dependencies";
import { HttpError } from "./http-error";
import type { RouteOutcome, TeamApiRequestContext } from "./request-context";
import { readJson } from "./request-helpers";
import { visiblePeerChannels } from "./route-channels";

export interface NotificationRulesRouteDependencies {
  rules: TeamApiNotificationRules | undefined;
  agents: Pick<TeamApiAgents, "listAgents">;
  channels: Pick<ChannelService, "store"> | undefined;
  hiddenAgentIds: ReadonlySet<string>;
}

export async function routeNotificationRules(
  context: TeamApiRequestContext,
  { rules, agents, channels, hiddenAgentIds }: NotificationRulesRouteDependencies,
): Promise<RouteOutcome> {
  const { method, url, capabilities, request, json, member } = context;
  if (method !== "POST" || !Object.values(NOTIFICATION_RULES_ROUTES).some((path) => path === url.pathname))
    return "unmatched";
  if (!rules || !capabilities.has(NOTIFICATION_RULES_CAPABILITY))
    throw new HttpError(400, sourceText("error.team.notificationRulesUnsupported"));
  const body = await readJson(request);
  const visibleChannelIds = () =>
    new Set(channels ? visiblePeerChannels(channels, member, hiddenAgentIds).map((channel) => channel.id) : []);
  const visible = (current: NotificationRules) => visibleNotificationRules(current, hiddenAgentIds, visibleChannelIds);
  if (url.pathname === NOTIFICATION_RULES_ROUTES.read) return json(200, visible(rules.rules(member.id)));
  if (url.pathname === NOTIFICATION_RULES_ROUTES.defaults) {
    const { defaults } = parseSetNotificationDefaultsInput(body);
    const keepsOnlyMyAgents =
      !capabilities.has(NOTIFICATION_ONLY_MY_AGENTS_CAPABILITY) &&
      rules.rules(member.id).defaults.onlyMyAgents === true;
    const saved = keepsOnlyMyAgents ? { ...defaults, onlyMyAgents: true } : defaults;
    return json(200, visible(await runCauseEffect(rules.setDefaults(member.id, saved))));
  }
  if (url.pathname === NOTIFICATION_RULES_ROUTES.exception) {
    const { exception } = parseSetNotificationExceptionInput(body);
    requireVisibleTarget(exception.scope, exception.id, agents, hiddenAgentIds, visibleChannelIds);
    return json(200, visible(await runCauseEffect(rules.setException(member.id, exception))));
  }
  if (url.pathname === NOTIFICATION_RULES_ROUTES.removeException) {
    const input = parseRemoveNotificationExceptionInput(body);
    if (input.scope === "agent" && hiddenAgentIds.has(input.id))
      throw new HttpError(404, sourceText("error.team.agentNotFound"));
    if (input.scope === "channel" && !visibleChannelIds().has(input.id))
      throw new HttpError(404, sourceText("error.backend.channelNotFound"));
    return json(200, visible(await runCauseEffect(rules.removeException(member.id, input))));
  }
  return "unmatched";
}

function requireVisibleTarget(
  scope: NotificationScope,
  id: string,
  agents: Pick<TeamApiAgents, "listAgents">,
  hiddenAgentIds: ReadonlySet<string>,
  visibleChannelIds: () => ReadonlySet<string>,
): void {
  if (scope === "agent" && (hiddenAgentIds.has(id) || !agents.listAgents().some((agent) => agent.id === id)))
    throw new HttpError(404, sourceText("error.team.agentNotFound"));
  if (scope === "channel" && !visibleChannelIds().has(id))
    throw new HttpError(404, sourceText("error.backend.channelNotFound"));
}

export function visibleNotificationRules(
  rules: NotificationRules,
  hiddenAgentIds: ReadonlySet<string>,
  visibleChannelIds: () => ReadonlySet<string>,
): NotificationRules {
  const hasChannels = rules.exceptions.some((exception) => exception.scope === "channel");
  const channelIds = hasChannels ? visibleChannelIds() : new Set<string>();
  const otherMembersAgentIds = rules.otherMembersAgentIds?.filter((agentId) => !hiddenAgentIds.has(agentId));
  return {
    ...rules,
    ...(otherMembersAgentIds === undefined ? {} : { otherMembersAgentIds }),
    exceptions: rules.exceptions.filter((exception) => {
      if (exception.scope === "agent") return !hiddenAgentIds.has(exception.id);
      if (exception.scope === "channel") return channelIds.has(exception.id);
      return true;
    }),
  };
}
