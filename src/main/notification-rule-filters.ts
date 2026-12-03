import {
  MUTE_EXEMPT_NOTIFICATION_KINDS,
  NEEDS_ME_NOTIFICATION_KINDS,
  NOTIFICATION_AWAY_SECONDS,
  NOTIFICATION_KINDS,
  type NotificationDevice,
  type NotificationRules,
} from "@openbot/contracts/ipc";
import {
  findNotificationException,
  type NotificationTarget,
  notificationAllowed,
} from "@openbot/team-client/notification-rules";

export const LONGEST_AWAY_MS = Math.max(...NOTIFICATION_AWAY_SECONDS) * 1_000;

export function notificationRulesAllow(
  rules: NotificationRules,
  target: NotificationTarget,
  device: NotificationDevice,
  now: number,
  hiddenAgent = false,
): boolean {
  if (!notificationAllowed(rules, target, device, now)) return false;
  if (!hiddenAgent || target.agentId === null) return true;
  const own = findNotificationException(rules, "agent", target.agentId);
  return (own !== undefined && own.level !== "default") || NEEDS_ME_NOTIFICATION_KINDS.includes(target.kind);
}

export function notificationRulesAllowAnything(
  rules: NotificationRules,
  agentId: string | null,
  device: NotificationDevice,
  now: number,
): boolean {
  return NOTIFICATION_KINDS.some((kind) => notificationAllowed(rules, { kind, agentId, channelId: null }, device, now));
}

export function notificationRulesAllowMutableKind(
  rules: NotificationRules,
  agentId: string | null,
  device: NotificationDevice,
  now: number,
): boolean {
  return NOTIFICATION_KINDS.some(
    (kind) =>
      !MUTE_EXEMPT_NOTIFICATION_KINDS.includes(kind) &&
      notificationAllowed(rules, { kind, agentId, channelId: null }, device, now),
  );
}

export function notificationRulesQuietAgents(
  rules: NotificationRules,
  agentIds: Iterable<string>,
  device: NotificationDevice,
  now: number,
): Set<string> {
  const quiet = new Set<string>();
  for (const agentId of agentIds) {
    if (!notificationRulesAllowAnything(rules, agentId, device, now)) quiet.add(agentId);
  }
  return quiet;
}

export function notificationRulesAwayAfterMs(rules: NotificationRules): number | null {
  return rules.defaults.phoneOnlyWhenAway ? rules.defaults.awayAfterSeconds * 1_000 : null;
}
