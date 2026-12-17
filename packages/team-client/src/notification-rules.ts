import type {
  AgentEvent,
  AgentNotificationLevelsSnapshot,
  NotificationDefaults,
  NotificationDevice,
  NotificationException,
  NotificationKind,
  NotificationRuleLevel,
  NotificationRules,
  NotificationScope,
  ServerNotificationLevel,
} from "@openbot/contracts/ipc";
import {
  ALL_NOTIFICATION_DEVICES,
  DEFAULT_NOTIFICATION_AWAY_SECONDS,
  MUTE_EXEMPT_NOTIFICATION_KINDS,
  NEEDS_ME_NOTIFICATION_KINDS,
  NOTIFICATION_KINDS,
  NOTIFICATION_SERVER_SCOPE_ID,
  notificationScopeKey,
} from "@openbot/contracts/ipc";

export interface NotificationTarget {
  kind: NotificationKind;
  agentId: string | null;
  channelId: string | null;
}

const UPDATE_KINDS: readonly NotificationKind[] = ["reply", "failed", "workflow", "channel", "thread"];

export function kindsForLevel(level: ServerNotificationLevel): NotificationKind[] {
  if (level === "all") return [...NOTIFICATION_KINDS];
  if (level === "needs-me") return [...NEEDS_ME_NOTIFICATION_KINDS];
  return [];
}

export function levelForKinds(kinds: readonly NotificationKind[]): ServerNotificationLevel {
  if (kinds.some((kind) => UPDATE_KINDS.includes(kind))) return "all";
  if (kinds.some((kind) => NEEDS_ME_NOTIFICATION_KINDS.includes(kind))) return "needs-me";
  return "nothing";
}

export function defaultNotificationDefaults(): NotificationDefaults {
  return {
    kinds: [...NOTIFICATION_KINDS],
    phoneOnlyWhenAway: true,
    awayAfterSeconds: DEFAULT_NOTIFICATION_AWAY_SECONDS,
    updatedAt: 0,
  };
}

export function notificationException(
  scope: NotificationScope,
  id: string,
  level: NotificationRuleLevel,
  kinds: readonly NotificationKind[] = [],
): NotificationException {
  return { scope, id, level, kinds: [...kinds], devices: { ...ALL_NOTIFICATION_DEVICES }, mute: null };
}

export function notificationRulesFromLegacy(levels: AgentNotificationLevelsSnapshot | null): NotificationRules {
  const exceptions: NotificationException[] = [];
  if (levels?.server && levels.server !== "all")
    exceptions.push(notificationException("server", NOTIFICATION_SERVER_SCOPE_ID, levels.server));
  for (const entry of levels?.agents ?? []) exceptions.push(notificationException("agent", entry.agentId, entry.level));
  return { saved: false, defaults: defaultNotificationDefaults(), exceptions };
}

export function findNotificationException(
  rules: Pick<NotificationRules, "exceptions">,
  scope: NotificationScope,
  id: string,
): NotificationException | undefined {
  return rules.exceptions.find((exception) => exception.scope === scope && exception.id === id);
}

function exceptionChain(rules: NotificationRules, target: Omit<NotificationTarget, "kind">): NotificationException[] {
  const chain: NotificationException[] = [];
  const channel = target.channelId ? findNotificationException(rules, "channel", target.channelId) : undefined;
  const agent = target.agentId ? findNotificationException(rules, "agent", target.agentId) : undefined;
  const server = findNotificationException(rules, "server", NOTIFICATION_SERVER_SCOPE_ID);
  if (channel) chain.push(channel);
  if (agent) chain.push(agent);
  if (server) chain.push(server);
  return chain;
}

function exceptionKinds(exception: NotificationException): NotificationKind[] | null {
  switch (exception.level) {
    case "default":
      return null;
    case "custom":
      return exception.kinds;
    default:
      return kindsForLevel(exception.level);
  }
}

export function notificationMuteActive(exception: Pick<NotificationException, "mute">, now: number): boolean {
  return exception.mute !== null && (exception.mute.until === null || exception.mute.until > now);
}

export function effectiveNotificationKinds(
  rules: NotificationRules,
  target: Omit<NotificationTarget, "kind">,
): NotificationKind[] {
  for (const exception of exceptionChain(rules, target)) {
    const kinds = exceptionKinds(exception);
    if (kinds) return kinds;
  }
  return rules.defaults.kinds;
}

export function otherMembersAgentMuted(rules: NotificationRules, agentId: string | null): boolean {
  return (
    rules.defaults.onlyMyAgents === true && agentId !== null && (rules.otherMembersAgentIds?.includes(agentId) ?? false)
  );
}

export function notificationAllowed(
  rules: NotificationRules,
  target: NotificationTarget,
  device: NotificationDevice,
  now: number,
): boolean {
  if (target.kind !== "channel" && otherMembersAgentMuted(rules, target.agentId)) return false;
  const chain = exceptionChain(rules, target);
  if (chain.some((exception) => !exception.devices[device])) return false;
  if (
    !MUTE_EXEMPT_NOTIFICATION_KINDS.includes(target.kind) &&
    chain.some((exception) => notificationMuteActive(exception, now))
  )
    return false;
  return effectiveNotificationKinds(rules, target).includes(target.kind);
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

function legacyLevelOf(exception: NotificationException): ServerNotificationLevel | null {
  const kinds = exceptionKinds(exception);
  return kinds ? levelForKinds(kinds) : null;
}

export function legacyLevelsFromNotificationRules(rules: NotificationRules): AgentNotificationLevelsSnapshot {
  const server = findNotificationException(rules, "server", NOTIFICATION_SERVER_SCOPE_ID);
  return {
    server: (server && legacyLevelOf(server)) ?? levelForKinds(rules.defaults.kinds),
    agents: rules.exceptions.flatMap((exception) => {
      if (exception.scope !== "agent") return [];
      const level = legacyLevelOf(exception);
      return level ? [{ agentId: exception.id, level }] : [];
    }),
  };
}

function withoutDefaultException(exceptions: NotificationException[], updated: NotificationException) {
  const others = exceptions.filter((exception) => notificationScopeKey(exception) !== notificationScopeKey(updated));
  const plain =
    updated.level === "default" && updated.mute === null && updated.devices.computer && updated.devices.phone;
  return plain ? others : [...others, updated];
}

export function applyLegacyNotificationLevel(
  rules: NotificationRules,
  scope: Extract<NotificationScope, "server" | "agent">,
  id: string,
  level: ServerNotificationLevel | null,
): NotificationRules {
  const current = findNotificationException(rules, scope, id) ?? notificationException(scope, id, "default");
  const updated: NotificationException = { ...current, level: level ?? "default", kinds: [] };
  return { ...rules, saved: true, exceptions: withoutDefaultException(rules.exceptions, updated) };
}

export function putNotificationException(
  rules: NotificationRules,
  exception: NotificationException,
): NotificationRules {
  const others = rules.exceptions.filter((entry) => notificationScopeKey(entry) !== notificationScopeKey(exception));
  return { ...rules, saved: true, exceptions: [...others, exception] };
}

export function removeNotificationException(
  rules: NotificationRules,
  scope: NotificationScope,
  id: string,
): NotificationRules {
  return {
    ...rules,
    saved: true,
    exceptions: rules.exceptions.filter((entry) => entry.scope !== scope || entry.id !== id),
  };
}

export function newestNotificationDefaults(
  candidates: readonly (NotificationDefaults | null | undefined)[],
): NotificationDefaults | null {
  let newest: NotificationDefaults | null = null;
  for (const candidate of candidates) {
    if (candidate && (newest === null || candidate.updatedAt > newest.updatedAt)) newest = candidate;
  }
  return newest;
}

export interface NotificationDefaultsSource {
  defaults: NotificationDefaults | null | undefined;
  keepsOnlyMyAgents: boolean;
}

export function newestNotificationDefaultsOf(
  sources: readonly NotificationDefaultsSource[],
): NotificationDefaults | null {
  const newest = newestNotificationDefaults(sources.map((source) => source.defaults));
  if (!newest) return null;
  const { onlyMyAgents: _newestOnlyMyAgents, ...shared } = newest;
  const keeping = newestNotificationDefaults(
    sources.filter((source) => source.keepsOnlyMyAgents).map((source) => source.defaults),
  );
  return keeping?.onlyMyAgents ? { ...shared, onlyMyAgents: true } : shared;
}

export function showsOnlyMyAgents(rules: NotificationRules | null | undefined): boolean {
  return (rules?.otherMembersAgentIds?.length ?? 0) > 0 || rules?.defaults.onlyMyAgents === true;
}

export function sameNotificationDefaults(left: NotificationDefaults, right: NotificationDefaults): boolean {
  return (
    left.phoneOnlyWhenAway === right.phoneOnlyWhenAway &&
    left.awayAfterSeconds === right.awayAfterSeconds &&
    left.kinds.length === right.kinds.length &&
    left.kinds.every((kind) => right.kinds.includes(kind))
  );
}

export function notificationKindForAgentEvent(
  event: AgentEvent,
  options: { sideThread?: boolean } = {},
): NotificationKind | null {
  switch (event.type) {
    case "prompt":
      return "input";
    case "approval":
      return "approval";
    case "browser-takeover-requested":
      return "browser";
    case "turn-completed":
      if (event.status === "failed") return "failed";
      if (event.status !== "completed") return null;
      return options.sideThread ? "thread" : "reply";
    case "subagent-failed":
      return "failed";
    case "error":
      return event.agentId === undefined ? null : "failed";
    default:
      return null;
  }
}

export function notificationTargetForAgentEvent(
  event: AgentEvent,
  agentId: string | null,
  options: { sideThread?: boolean } = {},
): NotificationTarget | null {
  const kind = notificationKindForAgentEvent(event, options);
  return kind ? { kind, agentId, channelId: null } : null;
}
