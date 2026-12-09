import type { RoutineCalendar, RoutineCalendarRoutine, RoutineCalendarRun } from "@openbot/contracts/ipc";
import type { WatchAgent, WatchSnapshot, WatchWait } from "@openbot/contracts/watch-protocol";
import type { MobileText } from "@/shared/lib/text";
import {
  type WidgetComposeAction,
  widgetChatUrl,
  widgetComposeUrl,
  widgetHomeUrl,
  widgetRoutinesUrl,
  widgetShortcutSettingsUrl,
} from "./widget-links";

type WidgetStatus = "ready" | "locked" | "signedOut";
type WidgetAgentState = "waiting" | "working" | "idle";

interface WidgetNotice {
  title: string;
  detail: string;
}

interface WidgetCommonProps {
  status: WidgetStatus;
  notice?: WidgetNotice;
  dir: string;
  updated: string;
  homeUrl: string;
}

export interface WidgetAgent {
  key: string;
  name: string;
  server: string;
  avatar: string;
  photo: boolean;
  corner: string;
  color: string;
  state: WidgetAgentState;
  label: string;
  text: string;
  at: number;
  time: string;
  url: string;
}

interface NeedsYouProps extends WidgetCommonProps {
  kind: "needsYou";
  title: string;
  inline: string;
  clear: string;
  clearDetail: string;
  more: string;
  agents: WidgetAgent[];
}

interface FavoriteAgentsProps extends WidgetCommonProps {
  kind: "favoriteAgents";
  title: string;
  empty: string;
  attention: string;
  attentionUrl: string;
  agents: WidgetAgent[];
}

interface RecentChatsProps extends WidgetCommonProps {
  kind: "recentChats";
  title: string;
  empty: string;
  agents: WidgetAgent[];
}

export interface WidgetRoutine {
  key: string;
  name: string;
  owner: string;
  avatar: string;
  photo: boolean;
  corner: string;
  color: string;
  at: number;
  time: string;
  day: string;
  url: string;
}

export interface RoutinesProps extends WidgetCommonProps {
  kind: "routines";
  title: string;
  next: string;
  empty: string;
  failed: string;
  failedUrl: string;
  routines: WidgetRoutine[];
}

interface WidgetActionsAgent {
  name: string;
  avatar: string;
  photo: boolean;
  color: string;
  ask: string;
  askUrl: string;
  cameraUrl: string;
  photosUrl: string;
  dictateUrl: string;
  voiceUrl: string;
}

interface AgentActionsProps extends WidgetCommonProps {
  kind: "agentActions";
  agent: WidgetActionsAgent | null;
  choose: WidgetNotice;
  chooseUrl: string;
  camera: string;
  photos: string;
  dictate: string;
  voice: string;
}

export type WidgetProps = NeedsYouProps | FavoriteAgentsProps | RecentChatsProps | RoutinesProps | AgentActionsProps;

export interface WidgetPropsSet {
  needsYou: NeedsYouProps;
  favoriteAgents: FavoriteAgentsProps;
  recentChats: RecentChatsProps;
  routines: RoutinesProps;
  agentActions: AgentActionsProps;
}

const WIDGET_AGENT_LIMIT = 12;
const WIDGET_ROUTINE_LIMIT = 6;
const WIDGET_ATTENTION_NAMES = 3;
const WIDGET_NEEDS_YOU_ROWS = 3;
const WIDGET_TEXT_LIMIT = 240;

interface WidgetAvatarSource {
  serverId: string;
  agentId: string;
}

export interface WidgetPicture {
  file: string;
  photo: boolean;
  corner: string;
}

export interface ServerRoutines {
  serverId: string;
  serverName: string;
  calendar: RoutineCalendar;
  channelName: (channelId: string) => string | null;
}

interface WidgetShortcutAgent {
  serverId: string;
  agentId: string;
  name: string;
  color: string;
}

export interface WidgetPropsInput {
  status: WidgetStatus;
  snapshot: WatchSnapshot | null;
  shortcutAgent: WidgetShortcutAgent | null;
  shortcutAgentChoosable: boolean;
  routines: readonly ServerRoutines[];
  picture: (source: WidgetAvatarSource) => WidgetPicture | null;
  dir: string;
  now: number;
  text: MobileText;
  accent: string;
}

function short(value: string | null | undefined): string {
  const text = value?.replace(/\s+/gu, " ").trim() ?? "";
  return text.length <= WIDGET_TEXT_LIMIT ? text : `${text.slice(0, WIDGET_TEXT_LIMIT - 1)}…`;
}

function clock(at: number, text: MobileText, now: number): string {
  if (at <= 0) return "";
  const date = new Date(at);
  if (date.toDateString() === new Date(now).toDateString()) {
    return text.format.date(date, { hour: "2-digit", minute: "2-digit" });
  }
  return text.format.date(date, { month: "short", day: "numeric" });
}

function waitKind(wait: WatchWait): "approval" | "question" | "takeover" {
  return wait.kind === "phone" ? wait.reason : wait.kind;
}

function waitLabel(wait: WatchWait, t: MobileText["t"]): string {
  switch (waitKind(wait)) {
    case "approval":
      return t("mobile.widget.state.approval");
    case "question":
      return t("mobile.widget.state.question");
    case "takeover":
      return t("mobile.widget.state.takeover");
  }
}

function waitText(wait: WatchWait, t: MobileText["t"]): string {
  if (wait.kind === "approval") return short(wait.body.split("\n")[0] || wait.title);
  if (wait.kind === "question") return short(wait.questions[0]?.question);
  if (wait.text) return short(wait.text);
  switch (wait.reason) {
    case "approval":
      return t("mobile.agent.list.waiting.state.approval");
    case "question":
      return t("mobile.agent.list.waiting.state.question");
    case "takeover":
      return t("mobile.agent.list.waiting.state.takeover");
  }
}

function widgetAgent(input: WidgetPropsInput, agent: WatchAgent, servers: number, noReply: string): WidgetAgent {
  const { t } = input.text;
  const picture = input.picture({ serverId: agent.serverId, agentId: agent.id });
  const at = agent.updatedAt ?? 0;
  const label = agent.wait
    ? waitLabel(agent.wait, t)
    : agent.state === "working"
      ? t("mobile.widget.state.working")
      : t("mobile.widget.state.idle");
  const text = agent.wait
    ? waitText(agent.wait, t)
    : agent.state === "working"
      ? short(agent.detail)
      : short(agent.reply) || noReply;
  return {
    key: `${agent.serverId}/${agent.id}`,
    name: agent.name,
    server: servers > 1 ? agent.server : "",
    avatar: picture?.file ?? "",
    photo: picture?.photo ?? false,
    corner: picture?.corner ?? "",
    color: agent.color,
    state: agent.state,
    label,
    text,
    at,
    time: clock(at, input.text, input.now),
    url: widgetChatUrl(agent.serverId, agent.id),
  };
}

function notice(status: WidgetStatus, t: MobileText["t"]): Pick<WidgetCommonProps, "notice"> {
  if (status === "locked") {
    return { notice: { title: t("mobile.widget.locked.title"), detail: t("mobile.widget.locked.detail") } };
  }
  if (status === "signedOut") {
    return { notice: { title: t("mobile.widget.signedOut.title"), detail: t("mobile.widget.signedOut.detail") } };
  }
  return {};
}

function routineDay(at: number, text: MobileText, now: number): string {
  const date = new Date(at);
  if (date.toDateString() === new Date(now).toDateString()) return "";
  const days = (at - now) / 86_400_000;
  return days < 6
    ? text.format.date(date, { weekday: "short" })
    : text.format.date(date, { month: "short", day: "numeric" });
}

const UPCOMING = new Set(["scheduled", "queued"]);

type UpcomingRun = {
  server: ServerRoutines;
  run: RoutineCalendarRun;
  routine: RoutineCalendarRoutine;
  at: number;
};

function upcomingRuns(input: WidgetPropsInput): UpcomingRun[] {
  const runs: UpcomingRun[] = [];
  for (const server of input.routines) {
    const routines = new Map(
      server.calendar.routines.filter((routine) => routine.active).map((routine) => [routine.id, routine]),
    );
    for (const run of server.calendar.runs) {
      const routine = routines.get(run.routineId);
      const at = Date.parse(run.at);
      if (!routine || !UPCOMING.has(run.status) || !Number.isFinite(at) || at < input.now) continue;
      runs.push({ server, run, routine, at });
    }
  }
  return runs.sort((left, right) => left.at - right.at).slice(0, WIDGET_ROUTINE_LIMIT);
}

function upcomingRoutines(input: WidgetPropsInput, agents: readonly WatchAgent[]): WidgetRoutine[] {
  return upcomingRuns(input).map(({ server, run, routine, at }) => {
    const owner = routine.owner;
    const agent =
      owner.kind === "agent"
        ? agents.find((item) => item.serverId === server.serverId && item.id === owner.agentId)
        : undefined;
    const picture =
      owner.kind === "agent" ? input.picture({ serverId: server.serverId, agentId: owner.agentId }) : null;
    return {
      key: `${server.serverId}/${run.id}`,
      name: routine.name,
      owner: (owner.kind === "agent" ? agent?.name : server.channelName(owner.channelId)) ?? server.serverName,
      avatar: picture?.file ?? "",
      photo: picture?.photo ?? false,
      corner: picture?.corner ?? "",
      color: agent?.color ?? input.accent,
      at,
      time: input.text.format.date(new Date(at), { hour: "2-digit", minute: "2-digit" }),
      day: routineDay(at, input.text, input.now),
      url: widgetRoutinesUrl(server.serverId),
    };
  });
}

function lastFailure(input: WidgetPropsInput): { name: string; url: string } | null {
  let latest: { name: string; url: string; at: number } | null = null;
  for (const server of input.routines) {
    const names = new Map(server.calendar.routines.map((routine) => [routine.id, routine.name]));
    const newest = new Map<string, { at: number; failed: boolean }>();
    for (const run of server.calendar.runs) {
      const at = Date.parse(run.at);
      if (!Number.isFinite(at) || at > input.now) continue;
      const known = newest.get(run.routineId);
      if (!known || at > known.at) newest.set(run.routineId, { at, failed: run.status === "failed" });
    }
    for (const [routineId, run] of newest) {
      const name = names.get(routineId);
      if (!run.failed || !name) continue;
      if (!latest || run.at > latest.at) latest = { name, url: widgetRoutinesUrl(server.serverId), at: run.at };
    }
  }
  return latest ? { name: latest.name, url: latest.url } : null;
}

function actionsAgent(input: WidgetPropsInput, agent: WidgetShortcutAgent): WidgetActionsAgent {
  const picture = input.picture({ serverId: agent.serverId, agentId: agent.agentId });
  const url = (action: WidgetComposeAction) => widgetComposeUrl(agent.serverId, agent.agentId, action);
  return {
    name: agent.name,
    avatar: picture?.file ?? "",
    photo: picture?.photo ?? false,
    color: agent.color,
    ask: input.text.t("mobile.widget.actions.ask", { name: agent.name }),
    askUrl: url("ask"),
    cameraUrl: url("camera"),
    photosUrl: url("photos"),
    dictateUrl: url("dictate"),
    voiceUrl: url("voice"),
  };
}

export function buildWidgetProps(input: WidgetPropsInput): WidgetPropsSet {
  const { t } = input.text;
  const status =
    input.snapshot?.state === "ready" ? input.status : input.status === "ready" ? "signedOut" : input.status;
  const ready = status === "ready" && input.snapshot?.state === "ready" ? input.snapshot : null;
  const generatedAt = ready?.generatedAt ?? input.now;
  const common: WidgetCommonProps = {
    status,
    ...notice(status, t),
    dir: input.dir,
    updated: t("mobile.widget.updated", {
      time: input.text.format.date(new Date(generatedAt), { hour: "2-digit", minute: "2-digit" }),
    }),
    homeUrl: widgetHomeUrl(),
  };
  const agents = ready?.agents ?? [];
  const servers = ready?.servers.length ?? 0;
  const noReply = t("mobile.widget.chats.noReply");
  const toWidget = (agent: WatchAgent) => widgetAgent(input, agent, servers, noReply);
  const waiting = agents.filter((agent) => agent.wait !== null);
  const favorites = [...agents.filter((agent) => agent.pinned), ...agents.filter((agent) => !agent.pinned)];
  const recent = agents
    .filter((agent) => agent.updatedAt !== undefined || agent.state === "working")
    .sort((left, right) => (right.updatedAt ?? input.now) - (left.updatedAt ?? input.now));
  const failure = ready ? lastFailure(input) : null;
  const firstFavorite = favorites[0];
  const actionsTarget =
    input.shortcutAgent ??
    (input.shortcutAgentChoosable || !firstFavorite
      ? null
      : {
          serverId: firstFavorite.serverId,
          agentId: firstFavorite.id,
          name: firstFavorite.name,
          color: firstFavorite.color,
        });
  return {
    needsYou: {
      ...common,
      kind: "needsYou",
      title: t("mobile.widget.needsYou.title"),
      inline: t("mobile.widget.needsYou.inline", { number: input.text.format.number(waiting.length) }),
      clear: t("mobile.widget.needsYou.clear"),
      clearDetail: t("mobile.widget.needsYou.clearDetail"),
      more:
        waiting.length > WIDGET_NEEDS_YOU_ROWS
          ? t("mobile.liveActivity.moreChats", { count: waiting.length - WIDGET_NEEDS_YOU_ROWS })
          : "",
      agents: waiting.slice(0, WIDGET_AGENT_LIMIT).map(toWidget),
    },
    favoriteAgents: {
      ...common,
      kind: "favoriteAgents",
      title: t("mobile.widget.agents.title"),
      empty: t("mobile.widget.agents.empty"),
      attention: waiting.length
        ? t("mobile.widget.agents.waiting", {
            names: input.text.format.list(waiting.slice(0, WIDGET_ATTENTION_NAMES).map((agent) => agent.name)),
          })
        : t("mobile.widget.needsYou.clear"),
      attentionUrl: waiting[0] ? widgetChatUrl(waiting[0].serverId, waiting[0].id) : common.homeUrl,
      agents: favorites.slice(0, WIDGET_AGENT_LIMIT).map(toWidget),
    },
    recentChats: {
      ...common,
      kind: "recentChats",
      title: t("mobile.widget.chats.title"),
      empty: t("mobile.widget.agents.empty"),
      agents: recent.slice(0, WIDGET_AGENT_LIMIT).map(toWidget),
    },
    routines: {
      ...common,
      kind: "routines",
      title: t("mobile.widget.routines.title"),
      next: t("mobile.widget.routines.next"),
      empty: t("mobile.widget.routines.empty"),
      failed: failure ? t("mobile.widget.routines.failed", { name: failure.name }) : "",
      failedUrl: failure?.url ?? common.homeUrl,
      routines: ready ? upcomingRoutines(input, agents) : [],
    },
    agentActions: {
      ...common,
      kind: "agentActions",
      agent: ready && actionsTarget ? actionsAgent(input, actionsTarget) : null,
      choose: input.shortcutAgentChoosable
        ? { title: t("mobile.widget.actions.choose.title"), detail: t("mobile.widget.actions.choose.detail") }
        : { title: t("mobile.widget.agents.empty"), detail: "" },
      chooseUrl: input.shortcutAgentChoosable ? widgetShortcutSettingsUrl() : common.homeUrl,
      camera: t("mobile.widget.actions.camera"),
      photos: t("mobile.widget.actions.photos"),
      dictate: t("mobile.widget.actions.dictate"),
      voice: t("mobile.widget.actions.voice"),
    },
  };
}

export function routineTimeline(props: RoutinesProps, now: number): { date: Date; props: RoutinesProps }[] {
  const entries = [{ date: new Date(now), props }];
  props.routines.forEach((routine, index) => {
    entries.push({
      date: new Date(routine.at + 1_000),
      props: { ...props, routines: props.routines.slice(index + 1) },
    });
  });
  return entries;
}
