import type { FollowUpPreferences } from "@openbot/contracts/follow-up-preferences";
import {
  decodeFollowUpsResponse,
  FOLLOW_UP_ROUTES,
  FOLLOW_UP_TOPICS,
  type FollowUpChange,
  type FollowUpInclusion,
  type FollowUpItem,
  type FollowUpServerStatus,
  type FollowUpSettings,
  type FollowUpSnapshot,
  type FollowUpTopic,
  isFollowUpDay,
  isFollowUpServerStatus,
  isFollowUpStatus,
} from "@openbot/contracts/team-protocol/follow-ups-v1";
import type { ServerAppearance } from "@openbot/contracts/team-protocol/host-appearance-v1";
import {
  ASSISTANCE_ROUTES,
  type AssistanceChange,
  type AssistanceIssue,
  type AssistanceSettings,
  type AssistanceSnapshot,
  type ContactFrequency,
  decodeAssistanceResponse,
  isAssistanceSettings,
  type OfferKind,
  reserveBlocksReview,
} from "@openbot/contracts/team-protocol/proactive-assistance-v1";
import { decodeTeamProtocolV2Json } from "@openbot/contracts/team-protocol/v2";
import type { AppFormat, AppMessages, Translate } from "@openbot/i18n";
import { routineOnceInstant } from "./routine-schedule";
import type { TeamApiRequest } from "./team-api-requests";

export function requestFollowUpStatus(
  request: TeamApiRequest,
  preferences: FollowUpPreferences | null = null,
): Promise<boolean> {
  return request(
    "POST",
    FOLLOW_UP_ROUTES.status,
    (value) => {
      if (!isFollowUpStatus(value)) throw new Error("Invalid follow-up status.");
      return value.ready;
    },
    decodeTeamProtocolV2Json({ preferences }),
  );
}

export function requestFollowUpServer(
  request: TeamApiRequest,
  change: FollowUpInclusion | null = null,
): Promise<FollowUpServerStatus> {
  return request(
    "POST",
    FOLLOW_UP_ROUTES.server,
    (value) => {
      if (!isFollowUpServerStatus(value)) throw new Error("Invalid follow-up server status.");
      return value;
    },
    decodeTeamProtocolV2Json({ change }),
  );
}

export function requestFollowUps(request: TeamApiRequest, change?: FollowUpChange): Promise<FollowUpSnapshot> {
  const route = change ? FOLLOW_UP_ROUTES.change : FOLLOW_UP_ROUTES.list;
  return request("POST", route, decodeFollowUpsResponse, decodeTeamProtocolV2Json(change ?? {}));
}

export function requestAssistance(request: TeamApiRequest, change?: AssistanceChange): Promise<AssistanceSnapshot> {
  const route = change ? ASSISTANCE_ROUTES.change : ASSISTANCE_ROUTES.list;
  return request("POST", route, decodeAssistanceResponse, decodeTeamProtocolV2Json(change ?? {}));
}

export type FollowUpView = "today" | "following" | "history";
export type SnoozeChoice = "hour" | "tomorrow" | "week";

export function followUpCheckBackAt(item: FollowUpItem): number | null {
  if (
    item.state !== "open" ||
    item.pinned ||
    item.dueAt ||
    item.snoozedUntil ||
    item.topic === "idea" ||
    item.source !== "chat"
  )
    return null;
  return Date.parse(item.updatedAt) + 7 * 86_400_000;
}

export function followUpCheckBack(item: FollowUpItem, now = Date.now()): boolean {
  const time = followUpCheckBackAt(item);
  return time !== null && time <= now && now < time + 86_400_000;
}

export function followUpRank(item: FollowUpItem, now: number, day: string) {
  if (item.state !== "open" || (item.snoozedUntil && Date.parse(item.snoozedUntil) > now)) return 0;
  if (item.pinned) return 9;
  const returned = item.resumedAt && now - Date.parse(item.resumedAt) < 86_400_000 ? 6 : 0;
  if (item.dueAt) {
    if (item.dueAt.length === 10) {
      const days = (Date.parse(item.dueAt) - Date.parse(day)) / 86_400_000;
      if (days === 0) return 6;
      if (days === 1) return Math.max(returned, 5);
      return Math.max(returned, days < 0 && days >= -7 ? 4 : 0);
    }
    const left = Date.parse(item.dueAt) - now;
    if (left > 86_400_000) return returned;
    if (left > 0) return left <= 4 * 3_600_000 ? 8 : 7;
    if (returned) return returned;
    if (left >= -86_400_000) return 5;
    return left > -7 * 86_400_000 ? 4 : 0;
  }
  if (returned) return returned;
  if (now - Date.parse(item.updatedAt) >= 2 * 86_400_000 && !followUpCheckBack(item, now)) return 0;
  if (item.source === "github") return 6;
  if (item.topic === "idea") return 1;
  return item.topic === "goal" ? 2 : 3;
}

export function followUpOrderAt(item: FollowUpItem, timezone: string): number {
  const date = item.snoozedUntil ?? item.dueAt;
  if (!date) return Number.POSITIVE_INFINITY;
  if (date.length !== 10) return Date.parse(date);
  return routineOnceInstant({ kind: "once", date, time: "00:00" }, timezone).getTime();
}

function followUpItems(snapshot: FollowUpSnapshot, view: FollowUpView): FollowUpItem[] {
  if (view === "today") return snapshot.today.flatMap((id) => snapshot.items.find((item) => item.id === id) ?? []);
  return snapshot.items.filter((item) => (view === "history" ? item.state !== "open" : item.state === "open"));
}

export function followUpLocalDate(instant: string, timezone: string): string {
  if (instant.length === 10) return instant;
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).formatToParts(new Date(instant));
  const read = (key: string) => parts.find((part) => part.type === key)?.value;
  return `${read("year")}-${read("month")}-${read("day")}T${read("hour")}:${read("minute")}`;
}

export function followUpInstant(value: string, timezone: string): string | null {
  if (value.length === 10) return isFollowUpDay(value) ? value : null;
  if (!isFollowUpDay(value.slice(0, 10)) || !/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d$/.test(value)) return null;
  try {
    const instant = routineOnceInstant(
      { kind: "once", date: value.slice(0, 10), time: value.slice(11) },
      timezone,
    ).toISOString();
    return followUpLocalDate(instant, timezone) === value ? instant : null;
  } catch {
    return null;
  }
}

function followUpDeadline(instant: string, timezone: string, now: number) {
  const localDay = followUpLocalDate(new Date(now).toISOString(), timezone).slice(0, 10);
  const day = followUpLocalDate(instant, timezone).slice(0, 10);
  if (instant.length === 10 ? day < localDay : Date.parse(instant) < now) return "overdue";
  if (day === localDay) return "today";
  if (Date.parse(day) - Date.parse(localDay) === 86_400_000) return "tomorrow";
  return "later";
}

type FollowUpTranslate = Translate<
  Pick<AppMessages, Extract<keyof AppMessages, `followUps.${string}` | "error.agent.followUpsRead">>
>;

export function followUpDueText(
  instant: string,
  timezone: string,
  t: FollowUpTranslate,
  format: AppFormat,
  now = Date.now(),
) {
  return dueText(instant, timezone, t, format, now, false);
}

export function followUpTopicTime(row: FollowUpListRow, t: FollowUpTranslate, format: AppFormat, now = Date.now()) {
  const { dueAt } = row.item;
  return dueAt ? dueText(dueAt, row.snapshot.settings.timezone, t, format, now, true) : null;
}

function dueText(
  instant: string,
  timezone: string,
  t: FollowUpTranslate,
  format: AppFormat,
  now: number,
  compact: boolean,
) {
  const relative = followUpDeadline(instant, timezone, now);
  const at = new Date(instant);
  if (relative === "today" || relative === "tomorrow") {
    const day = compact
      ? t(relative === "today" ? "followUps.today" : "followUps.tomorrow")
      : t(relative === "today" ? "followUps.dueToday" : "followUps.dueTomorrow");
    if (instant.length === 10) return day;
    const time = format.date(at, { timeZone: timezone, hour: "numeric", minute: "2-digit" });
    return compact ? `${day}, ${time}` : `${day} · ${time}`;
  }
  const time = format.date(at, followUpDateFormat(instant, timezone));
  return t(relative === "overdue" ? "followUps.overdue" : "followUps.due", { time });
}

export function followUpDateFormat(instant: string, timezone: string): Intl.DateTimeFormatOptions {
  return instant.length === 10
    ? { timeZone: "UTC", month: "short", day: "numeric" }
    : { timeZone: timezone, month: "short", day: "numeric", hour: "numeric", minute: "2-digit" };
}

export function snoozeUntil(settings: FollowUpSettings, choice: SnoozeChoice, now = new Date()): string {
  if (choice === "hour") return new Date(now.getTime() + 3_600_000).toISOString();
  const day = followUpLocalDate(now.toISOString(), settings.timezone).slice(0, 10);
  const date = new Date(Date.parse(day) + (choice === "week" ? 7 : 1) * 86_400_000).toISOString().slice(0, 10);
  return routineOnceInstant(
    { kind: "once", date, time: `${String(settings.startHour).padStart(2, "0")}:00` },
    settings.timezone,
  ).toISOString();
}

export const topicLabel = {
  commitment: "followUps.commitment",
  waiting: "followUps.waiting",
  goal: "followUps.goal",
  idea: "followUps.idea",
} as const satisfies Record<FollowUpTopic, string>;

export const topicDescription = {
  commitment: "followUps.commitmentDetail",
  waiting: "followUps.waitingDetail",
  goal: "followUps.goalDetail",
  idea: "followUps.ideaDetail",
} as const satisfies Record<FollowUpTopic, keyof AppMessages>;

export function followUpDescription(preferences: FollowUpPreferences) {
  if (!preferences.enabled) return "followUps.paused";
  return preferences.alerts && preferences.topics.some((topic) => topic !== "idea")
    ? "followUps.intro"
    : "followUps.silent";
}

export function withFollowUpTopic(
  preferences: FollowUpPreferences,
  topic: FollowUpTopic,
  checked: boolean,
): FollowUpPreferences {
  const topics = FOLLOW_UP_TOPICS.filter((candidate) =>
    candidate === topic ? checked : preferences.enabled && preferences.topics.includes(candidate),
  );
  return { ...preferences, enabled: topics.length > 0, topics: topics.length ? topics : preferences.topics };
}

export const issueLabel = {
  provider: "followUps.provider",
  budget: "followUps.spendingPause",
  capacity: "followUps.capacity",
  mail: "followUps.mailIssue",
  github: "followUps.gitIssue",
} as const;

export const followUpViews = ["today", "following", "history"] as const;
export const viewLabel = {
  today: "followUps.today",
  following: "followUps.following",
  history: "followUps.history",
} as const;
export const snoozeChoices = ["hour", "tomorrow", "week"] as const;
export const snoozeLabel = { hour: "followUps.hour", tomorrow: "followUps.tomorrow", week: "followUps.week" } as const;

export function toggleChoice<T>(choices: readonly T[], choice: T): T[] {
  return choices.includes(choice) ? choices.filter((value) => value !== choice) : [...choices, choice];
}

export function followUpMailAgent(settings: FollowUpSettings, agents: readonly { id: string; name: string }[]) {
  const allowed = agents.filter((agent) => settings.agentIds === null || settings.agentIds.includes(agent.id));
  return (
    allowed.find((agent) => agent.id === settings.mailAgentId) ??
    allowed.find((agent) => agent.id === settings.agentIds?.[0]) ??
    allowed[0]
  );
}

export function removeUnusedSources(
  settings: FollowUpSettings,
  agents: readonly { id: string; name: string }[],
): FollowUpSettings {
  const agentId = settings.mailboxId ? followUpMailAgent(settings, agents)?.id : null;
  return { ...settings, mailAgentId: agentId ?? null, mailboxId: agentId ? settings.mailboxId : null };
}

export function removesScope(before: FollowUpSettings, after: FollowUpSettings): boolean {
  return (
    (after.agentIds !== null &&
      (before.agentIds === null || before.agentIds.some((id) => !after.agentIds?.includes(id)))) ||
    (before.github && !after.github) ||
    (!!before.mailboxId && (before.mailboxId !== after.mailboxId || before.mailAgentId !== after.mailAgentId))
  );
}

export interface FollowUpServer {
  id: string;
  name: string;
  online: boolean;
  unavailable?: "signIn" | "update" | "connecting" | "offline" | undefined;
  appearance?: ServerAppearance | null | undefined;
  logoUrl?: string | null | undefined;
}

export interface FollowUpGroup extends FollowUpServer {
  hasAssistance?: boolean;
  assistance?: AssistanceSnapshot | null;
  status?: FollowUpServerStatus | null;
  snapshot: FollowUpSnapshot | null;
  failed: boolean;
}

export function followUpScope(groups: readonly FollowUpGroup[], serverId: string) {
  return serverId ? groups.filter((group) => group.id === serverId) : groups;
}

export interface FollowUpListRow {
  key: string;
  serverId: string;
  serverName: string;
  snapshot: FollowUpSnapshot;
  item: FollowUpItem;
}

export interface FollowUpMove {
  serverId: string;
  id: string;
  state: "done" | "dismissed" | "snoozed";
}

export function followUpMove(serverId: string, command: FollowUpChange): FollowUpMove | null {
  if (command.kind === "snooze") return { serverId, id: command.id, state: "snoozed" };
  if (command.kind !== "item" || (command.action !== "done" && command.action !== "dismiss")) return null;
  return { serverId, id: command.id, state: command.action === "done" ? "done" : "dismissed" };
}

export function movedFollowUp(groups: readonly FollowUpGroup[], move: FollowUpMove | null, view: FollowUpView) {
  if (!move || view === "history" || (move.state === "snoozed" && view !== "today")) return null;
  const server = groups.find((group) => group.id === move.serverId && group.online && !group.failed);
  const item = server?.snapshot?.items.find((value) => value.id === move.id);
  if (!item || (move.state === "snoozed" ? !item.snoozedUntil || item.state !== "open" : item.state !== move.state))
    return null;
  const action = move.state === "snoozed" ? "unsnooze" : "reopen";
  return {
    item,
    serverId: move.serverId,
    reverse: { kind: "item", id: item.id, action } satisfies FollowUpChange,
  };
}

export function followUpRows(
  groups: readonly FollowUpGroup[],
  view: FollowUpView,
  now = Date.now(),
): FollowUpListRow[] {
  const rows = groups.flatMap((group) => {
    const snapshot = group.snapshot;
    if (!group.online || group.failed || !snapshot || (view === "today" && !snapshot.included)) return [];
    const day = followUpLocalDate(new Date(now).toISOString(), snapshot.settings.timezone).slice(0, 10);
    return followUpItems(snapshot, view).map((item, position) => ({
      position,
      key: JSON.stringify([group.id, item.id]),
      serverId: group.id,
      serverName: group.name,
      item,
      snapshot,
      score: view === "today" ? followUpRank(item, now, day) : 0,
      order: view === "history" ? 0 : followUpOrderAt(item, snapshot.settings.timezone),
    }));
  });
  rows.sort((a, b) => {
    const recent = b.item.updatedAt.localeCompare(a.item.updatedAt);
    if (view === "history") return recent;
    return (
      b.score - a.score ||
      Number(!!a.item.snoozedUntil) - Number(!!b.item.snoozedUntil) ||
      Number(b.item.pinned) - Number(a.item.pinned) ||
      a.order - b.order ||
      (view === "today" && !a.item.dueAt && !a.item.pinned ? a.position - b.position : 0) ||
      recent ||
      a.key.localeCompare(b.key)
    );
  });
  return view === "today" ? rows.slice(0, 3) : rows;
}

function connectedSnapshots(groups: readonly FollowUpGroup[]) {
  return groups.flatMap((server) => (server.online && !server.failed && server.snapshot ? [server.snapshot] : []));
}

export function followUpTopics(groups: readonly FollowUpGroup[], preferences: FollowUpPreferences, now = Date.now()) {
  const previews: Partial<Record<FollowUpTopic, FollowUpListRow>> = {};
  const open = followUpRows(groups, "following", now);
  const today = followUpRows(groups, "today", now);
  for (const row of [...today, ...open]) {
    const { item, snapshot } = row;
    if (!snapshot.included || item.state !== "open" || item.snoozedUntil || !preferences.topics.includes(item.topic))
      continue;
    previews[item.topic] ??= row;
  }
  const snapshots = connectedSnapshots(groups);
  const views: FollowUpView[] = [];
  if (today.some(({ item }) => item.pinned)) views.push("today");
  if (
    open.length > Object.keys(previews).length ||
    snapshots.some((snapshot) => snapshot.watches.length || snapshot.unwatched.length)
  )
    views.push("following");
  if (snapshots.some((snapshot) => snapshot.items.some((item) => item.state !== "open"))) views.push("history");
  return { previews, views, count: open.length };
}

export function followUpCoverage(
  groups: readonly Pick<FollowUpGroup, "online" | "status" | "failed">[],
  t: FollowUpTranslate,
  format: AppFormat,
) {
  if (!groups.length || groups.some((server) => server.online && !server.failed && !server.status)) return null;
  const included = groups.filter((server) => server.online && !server.failed && server.status?.included).length;
  return t("followUps.serverCount", { included: format.number(included), total: format.number(groups.length) });
}

export function followUpMailboxes(snapshot: FollowUpSnapshot, t: FollowUpTranslate, format: AppFormat) {
  const boxes = snapshot.mailboxes;
  return boxes.map(({ id, address }) => {
    const masked =
      !address.trim() ||
      /\[redacted[^\]]*\]/iu.test(address) ||
      boxes.some((box) => box.id !== id && box.address === address);
    if (!masked) return { id, name: address };
    const position =
      boxes
        .map((box) => box.id)
        .sort()
        .indexOf(id) + 1;
    return { id, name: `${t("followUps.mailbox")} ${format.number(position)}` };
  });
}

export function unavailableReason(server: Pick<FollowUpServer, "unavailable">) {
  if (server.unavailable === "signIn") return "followUps.signIn";
  if (server.unavailable === "update") return "followUps.updateServer";
  if (server.unavailable === "connecting") return "common.connecting";
  return "followUps.serverOffline";
}

export function followUpSourceStatus(group: FollowUpGroup, t: FollowUpTranslate, format: AppFormat, now = Date.now()) {
  const { snapshot, assistance } = group;
  if (!snapshot || group.failed || !group.online) return null;
  if (!snapshot.included || !snapshot.settings.enabled) return t("followUps.paused");
  if (snapshot.issue) return t(issueLabel[snapshot.issue]);
  if (assistance?.issue && assistance.settings.agentId) return t(assistanceIssueLabel[assistance.issue]);
  if (group.hasAssistance && !assistance) return t("error.agent.followUpsRead");
  if (snapshot.reviewing) return t("followUps.reviewing");
  if (snapshot.pending) return t("followUps.pending", { total: format.number(snapshot.pending) });
  const { lastCheckedAt } = snapshot;
  if (!lastCheckedAt) return t("followUps.readyForMessages");
  const checked = Date.parse(lastCheckedAt);
  const minutes = Math.max(0, Math.floor((now - checked) / 60000));
  const lastCheck = () => {
    if (!minutes) return t("followUps.justChecked");
    const time =
      minutes < 1440 && typeof Intl.RelativeTimeFormat === "function"
        ? new Intl.RelativeTimeFormat(format.locale, { numeric: "auto" }).format(
            minutes < 60 ? -minutes : -Math.floor(minutes / 60),
            minutes < 60 ? "minute" : "hour",
          )
        : format.date(checked, followUpDateFormat(lastCheckedAt, snapshot.settings.timezone));
    return t("followUps.checked", { time });
  };
  const last = lastCheck();
  return snapshot.today.length || assistance?.offers.length || minutes >= 1440
    ? last
    : `${last} · ${t("followUps.clear")}`;
}

export function followUpHours(preferences: FollowUpPreferences, format: AppFormat) {
  if (!preferences.enabled || !preferences.alerts) return null;
  const digits = (value: number) => format.number(value, { minimumIntegerDigits: 2 });
  const hour = (value: number) => `${digits(value)}:${digits(0)}`;
  return `${hour(preferences.startHour)} – ${hour(preferences.endHour)}`;
}

export function followUpOverview(groups: readonly FollowUpGroup[], view: FollowUpView, now = Date.now()) {
  const current = followUpRows(groups, view, now);
  const snapshots = connectedSnapshots(groups);
  const open = snapshots.reduce(
    (total, snapshot) => total + snapshot.items.filter((item) => item.state === "open").length,
    0,
  );
  const upcoming =
    view === "today" && !current.length && open > 0
      ? followUpRows(groups, "following", now).find(
          ({ item, snapshot }) =>
            snapshot.included &&
            snapshot.settings.enabled &&
            !item.snoozedUntil &&
            item.dueAt &&
            followUpDeadline(item.dueAt, snapshot.settings.timezone, now) !== "overdue",
        )
      : undefined;
  const rows = upcoming ? [upcoming] : current;
  const hasWatches = snapshots.some((snapshot) => snapshot.watches.length || snapshot.unwatched.length);
  const views = followUpViews.filter((tab) => {
    if (tab === "today" || tab === view) return true;
    if (tab === "history") return snapshots.some((snapshot) => snapshot.items.some((item) => item.state !== "open"));
    return hasWatches || open > (view === "today" ? rows.length : 0);
  });
  const hasContent = rows.length > 0 || (view === "following" && hasWatches);
  return { rows, views, hasContent, title: upcoming ? "followUps.upcoming" : viewLabel[view] } as const;
}

export function followUpSummary(groups: readonly FollowUpGroup[]) {
  const snapshots = connectedSnapshots(groups);
  const last = snapshots
    .flatMap((snapshot) => snapshot.lastCheckedAt ?? [])
    .sort()
    .at(-1);
  const next = snapshots
    .flatMap((snapshot) =>
      snapshot.nextCheckAt &&
      (snapshot.watches.length ||
        snapshot.pending ||
        snapshot.items.some((item) => item.source === "email" && item.state === "open"))
        ? [snapshot.nextCheckAt]
        : [],
    )
    .sort()
    .at(0);
  return {
    active: snapshots.filter((snapshot) => snapshot.settings.enabled).length,
    open: snapshots.some((snapshot) => snapshot.items.some((item) => item.state === "open")),
    loading: groups.some((server) => server.online && !server.failed && !server.snapshot),
    failed: groups.some((server) => server.failed),
    incomplete:
      groups.some((server) => server.failed || !server.online) ||
      snapshots.some((snapshot) => snapshot.settings.enabled && snapshot.issue),
    reviewing: snapshots.some((snapshot) => snapshot.reviewing),
    pending: snapshots.reduce((n, s) => n + s.pending, 0),
    last,
    next,
  };
}

export const assistanceIssueLabel = {
  access: "followUps.modelPause",
  model: "followUps.modelPause",
  provider: "followUps.reviewFailed",
  paused: "followUps.paused",
  capacity: "followUps.capacity",
  pricing: "followUps.spendingPause",
  usage: "followUps.spendingPause",
  limit: "followUps.spendingPause",
  reserve: "followUps.reservePause",
  mail: "followUps.mailIssue",
} as const satisfies Record<AssistanceIssue, keyof AppMessages>;

export const offerLabel = {
  conflict: "followUps.conflict",
  unblocked: "followUps.unblocked",
  nextStep: "followUps.action",
} as const satisfies Record<OfferKind, keyof AppMessages>;

export const frequencyLabel = {
  quiet: "followUps.quiet",
  normal: "followUps.normal",
  active: "followUps.active",
} as const satisfies Record<ContactFrequency, keyof AppMessages>;

export function assistanceDraft(snapshot: AssistanceSnapshot) {
  const { revision, settings } = snapshot;
  return { revision, settings, limit: String(settings.dailyLimitCents ?? "") };
}

export type AssistanceDraft = ReturnType<typeof assistanceDraft>;

export function editedAssistance(snapshot: AssistanceSnapshot, draft: AssistanceDraft): AssistanceDraft | null {
  const initial = assistanceDraft(snapshot);
  return draft.revision === initial.revision &&
    draft.limit === initial.limit &&
    JSON.stringify(draft.settings) === JSON.stringify(initial.settings)
    ? null
    : draft;
}

export function primarySelection(snapshot: AssistanceSnapshot, selection: string): Partial<AssistanceSettings> {
  const choice = snapshot.choices.find((entry) => entry.selection === selection);
  return {
    agentId: choice?.agentId ?? null,
    selection: choice?.selection ?? null,
    allowUnpriced: false,
    contact: false,
  };
}

export function assistanceLimit(value: string) {
  const text = value.trim();
  if (!text) return null;
  const amount = Number(text);
  return /^\d+$/.test(text) && amount >= 1 && amount <= 1_000_000 ? amount : undefined;
}

export function assistanceUpdate(snapshot: AssistanceSnapshot, draft: AssistanceDraft): AssistanceChange | null {
  const { revision, limit } = draft;
  const settings = { ...draft.settings, dailyLimitCents: assistanceLimit(limit) };
  if (revision !== snapshot.revision || !isAssistanceSettings(settings)) return null;
  if (settings.agentId) {
    const choice = snapshot.choices.find(
      (entry) => entry.selection === settings.selection && entry.agentId === settings.agentId,
    );
    if (!choice || (!choice.priced && (!settings.allowUnpriced || settings.dailyLimitCents !== null))) return null;
  }
  return { kind: "settings", settings, revision };
}

export function assistanceCosts(
  usage: Pick<AssistanceSnapshot["usage"], "costMicros" | "reservedMicros" | "unknown">,
  t: FollowUpTranslate,
  format: AppFormat,
) {
  const amount = (micros: number) => format.currencyUsd(micros / 1_000_000, { maximumFractionDigits: 6 });
  const result = [t("followUps.cost", { cost: amount(usage.costMicros), held: amount(usage.reservedMicros) })];
  if (usage.unknown) result.push(t("followUps.unknown", { count: format.number(usage.unknown) }));
  return result;
}

export function assistanceStatus(
  snapshot: AssistanceSnapshot,
  timezone: string,
  t: FollowUpTranslate,
  format: AppFormat,
  settings = snapshot.settings,
  showTimes = true,
) {
  const { issue, lastCheckedAt, nextCheckAt, pending } = snapshot;
  const date = (time: string) => format.date(new Date(time), followUpDateFormat(time, timezone));
  const result: string[] = [];
  if (issue && issue !== "reserve") result.push(t(assistanceIssueLabel[issue]));
  const choice = snapshot.choices.find((entry) => entry.selection === settings.selection);
  if (choice && reserveBlocksReview(choice.remainingPercent, settings.reservePercent)) {
    result.push(t(choice.remainingPercent === null ? "followUps.reserveUnknown" : "followUps.reservePause"));
  }
  if (pending) result.push(t("followUps.pending", { total: format.number(pending) }));
  if (showTimes && lastCheckedAt) result.push(t("followUps.checked", { time: date(lastCheckedAt) }));
  if (showTimes && nextCheckAt) result.push(t("followUps.next", { time: date(nextCheckAt) }));
  return result;
}

export function assistanceReport(
  snapshot: AssistanceSnapshot,
  timezone: string,
  t: FollowUpTranslate,
  format: AppFormat,
) {
  const { usage } = snapshot;
  return [
    t("followUps.smartUsage", {
      reviews: format.number(usage.reviews),
      checks: format.number(usage.investigations),
      tokens: format.number(usage.tokens),
    }),
    ...assistanceCosts(usage, t, format),
    t("followUps.reset", { time: format.date(new Date(usage.resetAt), followUpDateFormat(usage.resetAt, timezone)) }),
  ];
}

export const alertHours = Array.from({ length: 25 }, (_, hour) => hour);
export function formatAlertHour(hour: number, format: AppFormat) {
  return format.date(new Date(Date.UTC(2026, 0, 1, hour)), { hour: "numeric", minute: "2-digit", timeZone: "UTC" });
}

export const AGENT_CHECK_IN_INSTRUCTION = [
  "Check in on your own: find what needs the user now.",
  "Read your memories, search your past chats, and use the apps and tools that you can already reach, such as mail, calendar, tasks and files.",
  "Look for a date or a deadline that comes soon, a reply or a promise that waits, a question that is still open, and a change in something that the user cares about.",
  "Only read and check. Do not send, post, pay, buy, delete or change anything outside OpenBot.",
  "When something needs the user, write two or three short sentences: what you found, why it matters now, and what you can do next.",
  "Do not tell the user again about a finding that you already told them, unless it changed.",
  "When a check repeats and a fixed routine can do it better, offer that routine in one sentence.",
  "When nothing needs the user, send nothing.",
].join("\n");

export const AGENT_CHECK_IN_SCHEDULE = { kind: "custom", expression: "0 9-21/4 * * *" } as const;
