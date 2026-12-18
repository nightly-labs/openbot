import {
  NOTIFICATION_AWAY_SECONDS,
  NOTIFICATION_KINDS,
  type NotificationDevice,
  type NotificationRules,
} from "@openbot/contracts/ipc";
import { notificationAllowed, otherMembersAgentMuted } from "@openbot/team-client/notification-rules";

export const LONGEST_AWAY_MS = Math.max(...NOTIFICATION_AWAY_SECONDS) * 1_000;

function notificationRulesAllowAnything(
  rules: NotificationRules,
  agentId: string | null,
  device: NotificationDevice,
  now: number,
): boolean {
  return NOTIFICATION_KINDS.some((kind) => notificationAllowed(rules, { kind, agentId, channelId: null }, device, now));
}

export function notificationRulesQuietAgents(
  rules: NotificationRules,
  agentIds: Iterable<string>,
  device: NotificationDevice,
  now: number,
): Set<string> {
  const quiet = new Set<string>();
  for (const agentId of agentIds) {
    if (otherMembersAgentMuted(rules, agentId) || !notificationRulesAllowAnything(rules, agentId, device, now))
      quiet.add(agentId);
  }
  return quiet;
}

export function notificationRulesAwayAfterMs(rules: NotificationRules): number | null {
  return rules.defaults.phoneOnlyWhenAway ? rules.defaults.awayAfterSeconds * 1_000 : null;
}
