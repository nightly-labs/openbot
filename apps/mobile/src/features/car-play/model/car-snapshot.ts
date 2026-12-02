import type { AvatarMood } from "@openbot/brand/bloub-avatar-motion";
import type { WorkflowRunStatus, WorkflowSummary } from "@openbot/contracts/ipc";
import type { WatchAgent, WatchChannel, WatchServer, WatchSnapshot } from "@openbot/contracts/watch-protocol";
import type { MobileAgent } from "@/features/workspace/model/workspace-types";
import { formatUpdatedAt } from "@/shared/lib/format-updated-at";
import type { MobileText } from "@/shared/lib/text";
import { type CarLabels, type CarRow, type CarSection, type CarSnapshot, carRowCommand } from "./car-protocol";

export const CAR_ROW_LIMIT = 12;

export interface CarWorkflow extends WorkflowSummary {
  serverId: string;
}

export interface CarTarget {
  kind: "agent" | "channel";
  serverId: string;
  id: string;
}

type ReadyWatchSnapshot = Extract<WatchSnapshot, { state: "ready" }>;

export interface CarSnapshotInput {
  watch: ReadyWatchSnapshot;
  serverId: string;
  workflows: readonly CarWorkflow[];
  workflowsShown: boolean;
  speaking: CarTarget | null;
  agentOf: (serverId: string, agentId: string) => MobileAgent | undefined;
  picture: (agent: MobileAgent | undefined, mood: AvatarMood) => string | null;
  text: MobileText;
}

const WORKFLOW_STATUS_KEYS = {
  running: "mobile.car.workflow.running",
  stopping: "mobile.car.workflow.running",
  approval: "mobile.car.workflow.approval",
  done: "mobile.car.workflow.done",
  failed: "mobile.car.workflow.failed",
  stopped: "mobile.car.workflow.stopped",
} as const satisfies Record<WorkflowRunStatus, string>;

export function carLabels(t: MobileText["t"], empty: "empty" | "signedOut"): CarLabels {
  return {
    agents: t("mobile.car.tab.agents"),
    channels: t("mobile.car.tab.channels"),
    workflows: t("mobile.car.tab.workflows"),
    emptyTitle: [t(empty === "signedOut" ? "mobile.car.signedOut.title" : "mobile.car.empty.title")],
    emptyDetail: [t(empty === "signedOut" ? "mobile.car.signedOut.detail" : "mobile.car.empty.detail")],
    channelsEmpty: [t("mobile.car.channels.empty")],
    workflowsEmpty: [t("mobile.car.workflows.empty")],
    workflowsDetail: [t("mobile.car.workflows.offline")],
    servers: t("mobile.car.servers.title"),
  };
}

export function signedOutCarSnapshot(text: MobileText): CarSnapshot {
  return {
    state: "signedOut",
    labels: carLabels(text.t, "signedOut"),
    server: null,
    servers: [],
    agentSections: [],
    scope: null,
    channels: [],
    workflows: [],
    badges: { agents: false, channels: false },
  };
}

function detail(t: MobileText["t"], first: string, second: string | null | undefined): string {
  return second ? t("mobile.car.row.detail", { first, second }) : first;
}

function waitLabel(t: MobileText["t"], agent: WatchAgent): string {
  if (agent.wait?.kind === "approval") return t("mobile.car.agent.approval");
  if (agent.wait?.kind === "question") return t("mobile.car.agent.question");
  return t("mobile.car.agent.waiting");
}

function agentDetail(input: CarSnapshotInput, agent: WatchAgent): string | null {
  const { t } = input.text;
  if (agent.state === "waiting") return detail(t, t("mobile.car.section.needsYou"), waitLabel(t, agent));
  if (agent.state === "working") return detail(t, t("mobile.car.agent.working"), agent.detail);
  if (agent.unread > 0) return detail(t, t("mobile.car.agent.newReply"), agent.updated);
  return agent.updated;
}

function agentMood(agent: WatchAgent): AvatarMood {
  if (agent.state === "waiting") return "waiting";
  return agent.state === "working" ? "working" : "idle";
}

function agentRow(input: CarSnapshotInput, agent: WatchAgent): CarRow {
  const speaking =
    input.speaking?.kind === "agent" && input.speaking.serverId === agent.serverId && input.speaking.id === agent.id;
  return {
    command: carRowCommand({
      kind: agent.state === "waiting" ? "wait" : "talk",
      serverId: agent.serverId,
      agentId: agent.id,
    }),
    title: agent.name,
    detail: agentDetail(input, agent),
    picture: input.picture(input.agentOf(agent.serverId, agent.id), agentMood(agent)),
    symbol: "person.crop.circle.fill",
    unread: agent.unread > 0 && agent.state !== "waiting",
    speaking,
  };
}

function recency(agent: WatchAgent): number {
  return agent.updatedAt ?? 0;
}

type AgentGroupKey = "needsYou" | "pinned" | "recent";

const AGENT_GROUP_KEYS = {
  needsYou: "mobile.car.section.needsYou",
  pinned: "mobile.car.section.pinned",
  recent: "mobile.car.section.recent",
} as const satisfies Record<AgentGroupKey, string>;

function agentGroups(agents: readonly WatchAgent[], room: number): { key: AgentGroupKey; agents: WatchAgent[] }[] {
  const groups: { key: AgentGroupKey; agents: WatchAgent[] }[] = [];
  const used = new Set<string>();
  let left = room;
  const add = (key: AgentGroupKey, list: readonly WatchAgent[]) => {
    const shown: WatchAgent[] = [];
    for (const agent of list) {
      const id = `${agent.serverId}\n${agent.id}`;
      if (left <= 0 || used.has(id)) continue;
      used.add(id);
      shown.push(agent);
      left -= 1;
    }
    if (shown.length > 0) groups.push({ key, agents: shown });
  };
  add(
    "needsYou",
    agents.filter((agent) => agent.state === "waiting"),
  );
  add(
    "pinned",
    agents.filter((agent) => agent.pinned),
  );
  add(
    "recent",
    [...agents].sort((first, second) => recency(second) - recency(first)),
  );
  return groups;
}

function agentSections(input: CarSnapshotInput, agents: readonly WatchAgent[], room: number): CarSection[] {
  const { t } = input.text;
  return agentGroups(agents, room).map((group) => ({
    header: t(AGENT_GROUP_KEYS[group.key]),
    rows: group.agents.map((agent) => agentRow(input, agent)),
  }));
}

export function carServerId(watch: ReadyWatchSnapshot, serverId: string): string {
  return (watch.servers.find((server) => server.id === serverId) ?? watch.servers[0])?.id ?? serverId;
}

export function carShownAgents(watch: ReadyWatchSnapshot, serverId: string): WatchAgent[] {
  const current = carServerId(watch, serverId);
  return agentGroups(
    watch.agents.filter((agent) => agent.serverId === current),
    CAR_ROW_LIMIT,
  ).flatMap((group) => group.agents);
}

function channelRow(input: CarSnapshotInput, channel: WatchChannel): CarRow {
  const { t } = input.text;
  const unread = channel.unread > 0;
  const line = unread
    ? detail(t, t("mobile.car.channel.unread", { count: channel.unread }), channel.author)
    : t("mobile.car.channel.none");
  const speaking =
    input.speaking?.kind === "channel" &&
    input.speaking.serverId === channel.serverId &&
    input.speaking.id === channel.id;
  return {
    command: carRowCommand({ kind: "channel", serverId: channel.serverId, channelId: channel.id }),
    title: channel.name,
    detail: line,
    picture: null,
    symbol: "person.2.fill",
    unread,
    speaking,
  };
}

function workflowRow(input: CarSnapshotInput, workflow: CarWorkflow): CarRow {
  const { t, format } = input.text;
  const run = workflow.lastRun;
  return {
    command: carRowCommand({ kind: "workflow", serverId: workflow.serverId, workflowId: workflow.id }),
    title: workflow.title,
    detail: run
      ? detail(t, t(WORKFLOW_STATUS_KEYS[run.status]), formatUpdatedAt(run.at, format) || null)
      : t("mobile.car.workflow.never"),
    picture: null,
    symbol: "bolt.fill",
    unread: false,
    speaking: false,
  };
}

function lastRunTime(workflow: CarWorkflow): number {
  const at = workflow.lastRun?.at ?? workflow.updatedAt;
  const time = Date.parse(at);
  return Number.isFinite(time) ? time : 0;
}

function serverRow(input: CarSnapshotInput, server: WatchServer, current: boolean): CarRow {
  const { t } = input.text;
  return {
    command: carRowCommand({ kind: "server", serverId: server.id }),
    title: server.name,
    detail: server.online ? null : t("mobile.car.server.offline"),
    picture: null,
    symbol: current ? "checkmark.circle.fill" : "server.rack",
    unread: false,
    speaking: false,
  };
}

function currentServerRow(input: CarSnapshotInput, server: WatchServer): CarRow {
  const { t } = input.text;
  return {
    command: carRowCommand({ kind: "server", serverId: server.id }),
    title: server.name,
    detail: server.online
      ? t("mobile.car.server.change")
      : detail(t, t("mobile.car.server.offline"), t("mobile.car.server.change")),
    picture: null,
    symbol: "server.rack",
    unread: false,
    speaking: false,
  };
}

export function buildCarSnapshot(input: CarSnapshotInput): CarSnapshot {
  const { watch, text } = input;
  const current = watch.servers.find((server) => server.id === input.serverId) ?? watch.servers[0];
  const serverId = current?.id ?? input.serverId;
  const choosing = watch.servers.length > 1 && current !== undefined;
  const agents = watch.agents.filter((agent) => agent.serverId === serverId);
  const channels = (watch.channels ?? []).filter((channel) => channel.serverId === serverId);
  const workflows = input.workflowsShown
    ? input.workflows
        .filter((workflow) => workflow.serverId === serverId && !workflow.paused)
        .sort((first, second) => lastRunTime(second) - lastRunTime(first))
        .slice(0, CAR_ROW_LIMIT)
        .map((workflow) => workflowRow(input, workflow))
    : [];
  return {
    state: watch.agents.length > 0 || choosing ? "ready" : "empty",
    labels: carLabels(text.t, "empty"),
    server: choosing ? currentServerRow(input, current) : null,
    servers: choosing
      ? watch.servers.slice(0, CAR_ROW_LIMIT).map((server) => serverRow(input, server, server.id === serverId))
      : [],
    agentSections: agentSections(input, agents, choosing ? CAR_ROW_LIMIT - 1 : CAR_ROW_LIMIT),
    scope: choosing ? current.name : null,
    channels: channels.slice(0, CAR_ROW_LIMIT).map((channel) => channelRow(input, channel)),
    workflows,
    badges: {
      agents: agents.some((agent) => agent.state === "waiting"),
      channels: channels.some((channel) => channel.unread > 0),
    },
  };
}
