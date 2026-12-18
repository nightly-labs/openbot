import { readFile } from "node:fs/promises";
import { isAvatarMimeType, isValidAvatarImage } from "@openbot/contracts/avatar-images";
import { AVATAR_IMAGE_LIMITS, INPUT_LIMITS } from "@openbot/contracts/input-limits";
import {
  agentAccessRank,
  CHANNEL_CHATS_CAPABILITY,
  CHANNEL_DELETE_CAPABILITY,
  CHANNEL_PARALLEL_LIMIT_CAPABILITY,
  CHANNEL_TASK_CANCEL_CAPABILITY,
  CHANNEL_TASK_RETRY_CAPABILITY,
  type ChannelCommand,
  type ChannelDraft,
  type ChannelMessage,
  type ChannelPreview,
  type ChannelSummary,
  type ChannelTask,
  type ChannelTaskWait,
  canAdministerServer,
  channelPageTasks,
  isReleasedRoutineSchedule,
  parseChannelCommand,
  parseChannelRead,
  settingLinkEvent,
  type TeamRole,
} from "@openbot/contracts/ipc";
import type { DynamicRecord } from "@openbot/contracts/runtime-values";
import {
  CHANNEL_PICTURE_CAPABILITY,
  CHANNEL_PICTURE_ROUTES,
} from "@openbot/contracts/team-protocol/channel-picture-v1";
import { CHANNEL_TASK_STARTS_CAPABILITY } from "@openbot/contracts/team-protocol/channel-task-starts-v1";
import { CHANNEL_ROUTES, channelRequest, isChannelSettingsRoute } from "@openbot/contracts/team-protocol/channels-v1";
import {
  CHANNEL_PAGE_TASKS_CAPABILITY,
  CHANNEL_SEEN_SUBTASKS_CAPABILITY,
  CHANNEL_TASK_WAITS_CAPABILITY,
  CHANNEL_TASK_WAITS_V2_CAPABILITY,
} from "@openbot/contracts/team-protocol/current";
import { SETTING_LINK_MARKERS_CAPABILITY } from "@openbot/contracts/team-protocol/setting-link-markers-v1";
import { sourceText } from "@openbot/i18n/source";
import { type ChannelService, descendants } from "../../backend/channel-service";
import { runCauseEffect } from "../../backend/effect-boundary";
import {
  parseCreateChannelMemory,
  parseCreateChannelRoutine,
  parseDeleteChannelMemory,
  parseDeleteChannelRoutine,
  parseListChannelRoutineRuns,
  parseTestChannelRoutine,
  parseUpdateChannelMemory,
  parseUpdateChannelRoutine,
} from "../ipc/agent-inputs";
import type { TeamApiAgents } from "./dependencies";
import { HttpError } from "./http-error";
import type { RouteOutcome, TeamApiRequestContext } from "./request-context";
import {
  messageTextCut,
  readBinary,
  readJson,
  requireAgentLevel,
  requireReleasedSchedule,
  stringField,
  WEBRTC_FRAME_BODY_BUDGET,
} from "./request-helpers";

export type ChannelSettingsAgents = Pick<
  TeamApiAgents,
  | "listChannelMemories"
  | "createChannelMemory"
  | "updateChannelMemory"
  | "deleteChannelMemory"
  | "clearChannelMemories"
  | "listChannelRoutines"
  | "createChannelRoutine"
  | "updateChannelRoutine"
  | "deleteChannelRoutine"
  | "testChannelRoutine"
  | "listChannelRoutineRuns"
>;

const DEFAULT_CHANNEL_PAGE_LIMIT = 100;
const REMOTE_INITIAL_CHANNEL_PAGE_LIMIT = 24;

function firstChannelPageLimit(messagesAfterRead: number): number {
  return Math.min(DEFAULT_CHANNEL_PAGE_LIMIT, Math.max(REMOTE_INITIAL_CHANNEL_PAGE_LIMIT, messagesAfterRead + 1));
}

export async function routeChannels(
  context: TeamApiRequestContext,
  channels: ChannelService | undefined,
  agents: ChannelSettingsAgents,
  hiddenAgentIds: ReadonlySet<string> = new Set(),
): Promise<RouteOutcome> {
  const { method, url, capabilities, member, request, json, empty } = context;
  const list = method === "GET" && url.pathname === CHANNEL_ROUTES.list;
  const read = method === "POST" && url.pathname === CHANNEL_ROUTES.read;
  const command = method === "POST" && url.pathname === CHANNEL_ROUTES.command;
  const remove = method === "POST" && url.pathname === CHANNEL_ROUTES.delete;
  const settings = method === "POST" && isChannelSettingsRoute(url.pathname);
  const image =
    (method === "GET" || method === "PUT" || method === "DELETE") &&
    url.pathname === CHANNEL_PICTURE_ROUTES.image &&
    capabilities.has(CHANNEL_PICTURE_CAPABILITY);
  if (!list && !read && !command && !remove && !settings && !image) return "unmatched";
  if (!channels || !capabilities.has(CHANNEL_CHATS_CAPABILITY))
    throw new HttpError(400, sourceText("error.team.channelsUnsupported"));
  const channelHiddenAgentIds: ReadonlySet<string> = canAdministerServer(member.role) ? new Set() : hiddenAgentIds;
  if (image) return routeChannelImage(context, channels, channelHiddenAgentIds);
  if (list) return json(200, visiblePeerChannels(channels, member, hiddenAgentIds));
  if (read) {
    const input = parseChannelRead(channelRequest(url.pathname, await readJson(request)));
    requireVisibleChannel(channels, input.channelId, channelHiddenAgentIds);
    return json(
      200,
      channelReadPage(channels, input.channelId, input.beforeSequence, {
        capabilities,
        hiddenAgentIds,
        channelHiddenAgentIds,
        memberId: member.id,
      }),
    );
  }
  if (remove) {
    if (!capabilities.has(CHANNEL_DELETE_CAPABILITY))
      throw new HttpError(400, sourceText("error.team.channelDeleteUnsupported"));
    if (!canAdministerServer(member.role))
      throw new HttpError(403, sourceText("error.team.membersCannotDeleteChannels"));
    const body = await readJson(request);
    await runCauseEffect(channels.deleteChannel(channelId(body)));
    return empty(204);
  }
  if (settings) return routeChannelSettings(context, agents, channels, channelHiddenAgentIds);
  const input = parseChannelCommand(await readJson(request));
  requireVisibleChannel(channels, input.channelId, channelHiddenAgentIds);
  if (input.type === "archive" && !canAdministerServer(member.role))
    throw new HttpError(403, sourceText("error.team.membersCannotArchiveChannels"));
  if (input.type === "restore" && !canAdministerServer(member.role))
    throw new HttpError(403, sourceText("error.team.membersCannotRestoreChannels"));
  if (
    (input.type === "set-retry" || input.type === "retry-now" || input.type === "pause-retry") &&
    !capabilities.has(CHANNEL_TASK_RETRY_CAPABILITY)
  )
    throw new HttpError(400, sourceText("error.team.channelsUnsupported"));
  if (input.type === "set-parallel-limit" && !capabilities.has(CHANNEL_PARALLEL_LIMIT_CAPABILITY))
    throw new HttpError(400, sourceText("error.team.channelsUnsupported"));
  if (input.type === "cancel" && !capabilities.has(CHANNEL_TASK_CANCEL_CAPABILITY))
    throw new HttpError(400, sourceText("error.team.channelTaskCancelUnsupported"));
  if (input.type === "save") requireChatForAddedAgents(context, input, channels, hiddenAgentIds);
  if (input.type === "save") requireVisibleNewLeadAndBrowser(input, channels, channelHiddenAgentIds);
  else requireChatForTaskAgents(context, input, channels, channelHiddenAgentIds);
  const channel = await runCauseEffect(
    channels.command(
      input,
      {
        id: member.id,
        name: member.name ?? "Team member",
        unusableAgentIds: agentsWithoutChat(context, channels, input.channelId, channelHiddenAgentIds),
      },
      (queued) =>
        keepLongInstructions(keepHiddenMembers(queued, channels, hiddenAgentIds, channelHiddenAgentIds), channels),
    ),
  );
  if (input.type === "send") context.sentMessage(input.operationId);
  return json(200, peerChannel(channel));
}

export function channelReadPage(
  channels: Pick<ChannelService, "store" | "taskWaits" | "startingTaskIds">,
  channelId: string,
  beforeSequence: number | undefined,
  viewer: {
    capabilities: ReadonlySet<string>;
    hiddenAgentIds: ReadonlySet<string>;
    channelHiddenAgentIds: ReadonlySet<string>;
    memberId?: string;
  },
) {
  const { capabilities, hiddenAgentIds, channelHiddenAgentIds, memberId } = viewer;
  const seenSubtasks = capabilities.has(CHANNEL_SEEN_SUBTASKS_CAPABILITY);
  const taskWaits = capabilities.has(CHANNEL_TASK_WAITS_CAPABILITY) && beforeSequence === undefined;
  const taskStarts = capabilities.has(CHANNEL_TASK_STARTS_CAPABILITY) && beforeSequence === undefined;
  const settingLinks = capabilities.has(SETTING_LINK_MARKERS_CAPABILITY);
  const pageTasksOnly = capabilities.has(CHANNEL_PAGE_TASKS_CAPABILITY);
  const initialLimit =
    beforeSequence === undefined && memberId !== undefined
      ? firstChannelPageLimit(channels.store.messagesAfterRead(channelId, memberId, DEFAULT_CHANNEL_PAGE_LIMIT))
      : DEFAULT_CHANNEL_PAGE_LIMIT;
  const newest = channels.store.pageWithoutExtent(channelId, beforeSequence, initialLimit);
  const tasks = visibleTasks(
    channels,
    channelId,
    seenSubtasks && beforeSequence === undefined
      ? channels.store.withSeenDependencies(channelId, newest.tasks)
      : newest.tasks,
    channelHiddenAgentIds,
  );
  const waits = taskWaits
    ? visibleWaits(
        channels,
        channels.taskWaits(channelId, newest.tasks),
        hiddenAgentIds,
        channelHiddenAgentIds,
        capabilities.has(CHANNEL_TASK_WAITS_V2_CAPABILITY),
        taskStarts,
      )
    : [];
  const starting = taskStarts
    ? channels
        .startingTaskIds(channelId, newest.tasks)
        .filter((taskId) =>
          newest.tasks.some((task) => task.id === taskId && !hiddenAgentIds.has(task.ownerAgentId ?? "")),
        )
    : [];
  const withWaits = <Page extends { tasks: ChannelTask[] }>(
    value: Page,
  ): Page & { waits?: ChannelTaskWait[]; startingTaskIds?: string[] } => {
    const kept = waits.filter((wait) => value.tasks.some((task) => task.id === wait.taskId));
    const startingTaskIds = starting.filter((taskId) => value.tasks.some((task) => task.id === taskId));
    return {
      ...value,
      ...(kept.length ? { waits: kept } : {}),
      ...(startingTaskIds.length ? { startingTaskIds } : {}),
    };
  };
  for (let limit = initialLimit; ; limit = Math.floor(limit / 2)) {
    const messages = newest.messages.slice(-limit);
    const hasOlder = newest.olderCursor !== null || newest.messages.length > limit;
    const olderCursor = hasOlder ? (messages[0]?.sequence ?? null) : null;
    const shown = messages.filter((item) => shownChannelMessage(item, hiddenAgentIds, settingLinks));
    const base = {
      ...newest,
      tasks: pageTasksOnly ? channelPageTasks(tasks, shown) : tasks,
      olderCursor,
      channel: peerChannel(newest.channel),
      messages: shown,
    };
    let extent: { olderCount: number; oldestAt?: string } | undefined;
    const sized = <Page extends typeof base>(value: Page) => {
      if (olderCursor !== null) extent ??= channels.store.olderExtent(channelId, olderCursor);
      const page = extent ? { ...value, ...extent } : value;
      return { body: page, bytes: Buffer.byteLength(JSON.stringify(page)) };
    };
    let body = withWaits(base);
    let bytes = Buffer.byteLength(JSON.stringify(body));
    if (bytes <= WEBRTC_FRAME_BODY_BUDGET) ({ body, bytes } = sized(body));
    if (bytes > WEBRTC_FRAME_BODY_BUDGET) {
      body = withWaits({ ...base, tasks: channelPageTasks(base.tasks, base.messages) });
      bytes = Buffer.byteLength(JSON.stringify(body));
      if (bytes <= WEBRTC_FRAME_BODY_BUDGET || limit === 1) ({ body, bytes } = sized(body));
    }
    if (bytes <= WEBRTC_FRAME_BODY_BUDGET) return body;
    if (limit === 1) {
      const cut = messageTextCut(
        body.messages.map((item) => item.message),
        bytes - WEBRTC_FRAME_BODY_BUDGET,
      );
      return { ...body, messages: body.messages.map((item) => ({ ...item, message: cut(item.message) })) };
    }
  }
}

function visibleTasks(
  channels: Pick<ChannelService, "store">,
  channelId: string,
  tasks: readonly ChannelTask[],
  hiddenAgentIds: ReadonlySet<string>,
): ChannelTask[] {
  if (hiddenAgentIds.size === 0) return [...tasks];
  const hidden = (agentId: string | null | undefined) => agentId != null && hiddenAgentIds.has(agentId);
  const listed = new Map(tasks.map((task) => [task.id, task]));
  const parentOwner = (parentTaskId: string) =>
    (listed.get(parentTaskId) ?? channels.store.task(channelId, parentTaskId))?.ownerAgentId;
  const hiddenRequests = new Set(
    channels.store
      .messagesById(
        channelId,
        tasks.map((task) => task.requestMessageId),
      )
      .filter((message) => hiddenAuthor(message, hiddenAgentIds))
      .map((message) => message.id),
  );
  const writtenByHiddenAgent = (task: ChannelTask) =>
    (task.parentTaskId !== null && hidden(parentOwner(task.parentTaskId))) || hiddenRequests.has(task.requestMessageId);
  return tasks.flatMap((task) => {
    if (hidden(task.ownerAgentId)) return [];
    if (!writtenByHiddenAgent(task)) return [task];
    return [{ ...task, instruction: "", expectedResult: "", error: task.error === null ? null : "" }];
  });
}

export function visiblePeerChannels(
  channels: Pick<ChannelService, "store">,
  member: { id: string; role: TeamRole | null },
  hiddenAgentIds: ReadonlySet<string>,
) {
  const hidden = channelHiddenAgentIdsOf(member, hiddenAgentIds);
  return visibleOf(channels.store, channels.store.list(member.id, false, hidden), hidden);
}

export function visiblePeerChannelsByIds(
  channels: Pick<ChannelService, "store">,
  member: { id: string; role: TeamRole | null },
  hiddenAgentIds: ReadonlySet<string>,
  channelIds: readonly string[],
) {
  const hidden = channelHiddenAgentIdsOf(member, hiddenAgentIds);
  return visibleOf(channels.store, channels.store.summaries(member.id, channelIds, hidden), hidden);
}

function channelHiddenAgentIdsOf(
  member: { role: TeamRole | null },
  hiddenAgentIds: ReadonlySet<string>,
): ReadonlySet<string> {
  return canAdministerServer(member.role) ? new Set() : hiddenAgentIds;
}

function visibleOf(
  store: ChannelService["store"],
  summaries: readonly ChannelSummary[],
  channelHiddenAgentIds: ReadonlySet<string>,
) {
  return summaries
    .filter((channel) => seesChannel(channel.members, channelHiddenAgentIds))
    .map((channel) =>
      peerChannel(
        withVisiblePreview(channel, channelHiddenAgentIds, (channelId, agentIds) =>
          store.latestPreviewWithoutAgents(channelId, agentIds),
        ),
      ),
    );
}

export function withVisiblePreview(
  summary: ChannelSummary,
  hiddenAgentIds: ReadonlySet<string>,
  latestPreview: (channelId: string, hiddenAgentIds: ReadonlySet<string>) => ChannelPreview | null,
): ChannelSummary {
  const author = summary.lastMessage?.author;
  if (author?.kind !== "agent" || !hiddenAgentIds.has(author.id)) return summary;
  return { ...summary, lastMessage: latestPreview(summary.id, hiddenAgentIds) };
}

export function seesChannel(members: readonly { agentId: string }[], hiddenAgentIds: ReadonlySet<string>): boolean {
  return members.length === 0 || members.some((item) => !hiddenAgentIds.has(item.agentId));
}

function visibleWaits(
  channels: Pick<ChannelService, "store">,
  waits: readonly ChannelTaskWait[],
  hiddenAgentIds: ReadonlySet<string>,
  channelHiddenAgentIds: ReadonlySet<string>,
  blockers: boolean,
  agentWorking: boolean,
): ChannelTaskWait[] {
  return waits.flatMap((wait): ChannelTaskWait[] => {
    if (hiddenAgentIds.has(wait.agentId)) return [];
    if (wait.reason === "agent-working") return agentWorking ? [wait] : [];
    if (wait.reason === "agent-busy") {
      if (seesChannel(channels.store.get(wait.channelId).members, channelHiddenAgentIds)) return [wait];
      return agentWorking ? [{ taskId: wait.taskId, agentId: wait.agentId, reason: "agent-working" }] : [];
    }
    if (wait.reason === "channel-full") {
      const { workingAgentIds, ...rest } = wait;
      const working = workingAgentIds?.filter((id) => !hiddenAgentIds.has(id)) ?? [];
      return [blockers && working.length ? { ...rest, workingAgentIds: working } : rest];
    }
    if (!blockers) return [];
    const { holderAgentId, ...rest } = wait;
    return [holderAgentId && !hiddenAgentIds.has(holderAgentId) ? wait : rest];
  });
}

export function requireVisibleChannel(
  channels: Pick<ChannelService, "store">,
  channelId: string,
  hiddenAgentIds: ReadonlySet<string>,
): void {
  if (!channelVisible(channels, channelId, hiddenAgentIds))
    throw new HttpError(404, sourceText("error.backend.channelNotFound"));
}

export function channelVisible(
  channels: Pick<ChannelService, "store">,
  channelId: string,
  hiddenAgentIds: ReadonlySet<string>,
): boolean {
  if (hiddenAgentIds.size === 0 || !channels.store.exists(channelId)) return true;
  return seesChannel(channels.store.get(channelId).members, hiddenAgentIds);
}

export function hiddenAuthor(message: ChannelMessage, hiddenAgentIds: ReadonlySet<string>): boolean {
  return message.author.kind === "agent" && hiddenAgentIds.has(message.author.id);
}

export function shownChannelMessage(
  item: ChannelMessage,
  hiddenAgentIds: ReadonlySet<string>,
  settingLinks: boolean,
): boolean {
  return !hiddenAuthor(item, hiddenAgentIds) && (settingLinks || settingLinkEvent(item.message) === null);
}

function keepHiddenMembers(
  input: ChannelCommand,
  channels: ChannelService,
  hiddenAgentIds: ReadonlySet<string>,
  channelHiddenAgentIds: ReadonlySet<string>,
): ChannelCommand {
  if (input.type !== "save" || hiddenAgentIds.size === 0 || !channels.store.exists(input.channelId)) return input;
  const stored = channels.store.get(input.channelId);
  const named = new Set(input.draft.members.map((item) => item.agentId));
  const kept = stored.members.filter((item) => hiddenAgentIds.has(item.agentId) && !named.has(item.agentId));
  const keepsLead =
    stored.leadAgentId !== null &&
    (channelHiddenAgentIds.has(stored.leadAgentId) ||
      (input.draft.leadAgentId === null && hiddenAgentIds.has(stored.leadAgentId)));
  const leadAgentId = keepsLead ? stored.leadAgentId : input.draft.leadAgentId;
  const storedBrowser = browserAgentId(stored);
  const browser =
    storedBrowser !== null && channelHiddenAgentIds.has(storedBrowser) ? stored.browser : input.draft.browser;
  if (kept.length === 0 && leadAgentId === input.draft.leadAgentId && browser === input.draft.browser) return input;
  return {
    ...input,
    draft: { ...input.draft, members: [...input.draft.members, ...kept], leadAgentId, ...(browser ? { browser } : {}) },
  };
}

function peerInstructions(text: string): string {
  if (text.length <= INPUT_LIMITS.agentDescription) return text;
  const cut = text.slice(0, INPUT_LIMITS.agentDescription);
  return /[\uD800-\uDBFF]$/.test(cut) ? cut.slice(0, -1) : cut;
}

export function peerChannel<T extends { instructions: string }>(channel: T): T {
  const instructions = peerInstructions(channel.instructions);
  return instructions === channel.instructions ? channel : { ...channel, instructions };
}

function keepLongInstructions(input: ChannelCommand, channels: ChannelService): ChannelCommand {
  if (input.type !== "save" || !channels.store.exists(input.channelId)) return input;
  const stored = channels.store.get(input.channelId).instructions;
  if (stored.length <= INPUT_LIMITS.agentDescription || input.draft.instructions !== peerInstructions(stored))
    return input;
  return { ...input, draft: { ...input.draft, instructions: stored } };
}

function requireChatForAddedAgents(
  context: TeamApiRequestContext,
  input: Extract<ChannelCommand, { type: "save" }>,
  channels: ChannelService,
  hiddenAgentIds: ReadonlySet<string>,
): void {
  const stored = new Set(
    channels.store.exists(input.channelId)
      ? channels.store.get(input.channelId).members.map((item) => item.agentId)
      : [],
  );
  for (const { agentId } of input.draft.members) {
    if (stored.has(agentId)) continue;
    if (hiddenAgentIds.has(agentId)) throw new HttpError(404, sourceText("error.team.agentNotFound"));
    requireAgentLevel(context, agentId, "chat");
  }
}

function requireChatForTaskAgents(
  context: TeamApiRequestContext,
  input: Exclude<ChannelCommand, { type: "save" }>,
  channels: ChannelService,
  hiddenAgentIds: ReadonlySet<string>,
): void {
  const agentIds: (string | null)[] = [];
  if (input.type === "send" || input.type === "request" || input.type === "reassign")
    agentIds.push(input.recipientAgentId);
  if (input.type === "send" || input.type === "request")
    agentIds.push(...channels.namedAgents(input.channelId, input.text));
  if (input.type === "set-retry" || input.type === "set-parallel-limit")
    agentIds.push(...channels.store.get(input.channelId).members.map((member) => member.agentId));
  if (input.type === "retry-now" || input.type === "pause-retry")
    agentIds.push(channels.store.task(input.channelId, input.taskId)?.ownerAgentId ?? null);
  if (input.type === "stop" || input.type === "resume" || input.type === "reassign" || input.type === "cancel") {
    const tasks = channels.store.tasks(input.channelId);
    const selected = tasks.find((task) => task.id === input.taskId);
    if (selected) {
      const branch = descendants(tasks, input.type === "cancel" ? selected.rootTaskId : selected.id);
      agentIds.push(selected.ownerAgentId, ...branch.map((task) => task.ownerAgentId));
    }
  }
  for (const agentId of agentIds) if (agentId !== null) requireChatAgent(context, agentId, hiddenAgentIds);
}

function agentsWithoutChat(
  context: TeamApiRequestContext,
  channels: ChannelService,
  channelId: string,
  hiddenAgentIds: ReadonlySet<string>,
): ReadonlySet<string> {
  if (!channels.store.exists(channelId)) return new Set();
  return new Set(
    channels.store
      .get(channelId)
      .members.map((item) => item.agentId)
      .filter(
        (agentId) =>
          hiddenAgentIds.has(agentId) || agentAccessRank(context.agentLevel(agentId)) < agentAccessRank("chat"),
      ),
  );
}

function requireChatAgent(context: TeamApiRequestContext, agentId: string, hiddenAgentIds: ReadonlySet<string>): void {
  if (hiddenAgentIds.has(agentId)) throw new HttpError(404, sourceText("error.team.agentNotFound"));
  requireAgentLevel(context, agentId, "chat");
}

function requireChatLead(
  context: TeamApiRequestContext,
  channels: ChannelService,
  channelId: string,
  hiddenAgentIds: ReadonlySet<string>,
): void {
  const lead = channels.store.exists(channelId) ? channels.store.get(channelId).leadAgentId : null;
  if (lead !== null) requireChatAgent(context, lead, hiddenAgentIds);
}

function requireVisibleNewLeadAndBrowser(
  input: Extract<ChannelCommand, { type: "save" }>,
  channels: ChannelService,
  hiddenAgentIds: ReadonlySet<string>,
): void {
  if (hiddenAgentIds.size === 0) return;
  const stored = channels.store.exists(input.channelId) ? channels.store.get(input.channelId) : null;
  const lead = input.draft.leadAgentId;
  const browser = browserAgentId(input.draft);
  if (
    (lead !== null && lead !== stored?.leadAgentId && hiddenAgentIds.has(lead)) ||
    (browser !== null && browser !== (stored ? browserAgentId(stored) : null) && hiddenAgentIds.has(browser))
  )
    throw new HttpError(404, sourceText("error.team.agentNotFound"));
}

function browserAgentId(channel: Pick<ChannelDraft, "browser">): string | null {
  return channel.browser?.kind === "member" ? channel.browser.agentId : null;
}

async function routeChannelSettings(
  context: TeamApiRequestContext,
  agents: ChannelSettingsAgents,
  channels: ChannelService,
  hiddenAgentIds: ReadonlySet<string>,
): Promise<RouteOutcome> {
  const { url, request, json, empty } = context;
  const body = await readJson(request);
  requireVisibleChannel(channels, channelId(body), hiddenAgentIds);
  switch (url.pathname) {
    case CHANNEL_ROUTES.memories:
      return json(200, agents.listChannelMemories(channelId(body)));
    case CHANNEL_ROUTES.memoryCreate:
      return json(201, agents.createChannelMemory(parseCreateChannelMemory(body)));
    case CHANNEL_ROUTES.memoryUpdate:
      return json(200, agents.updateChannelMemory(parseUpdateChannelMemory(body)));
    case CHANNEL_ROUTES.memoryDelete:
      agents.deleteChannelMemory(parseDeleteChannelMemory(body));
      return empty(204);
    case CHANNEL_ROUTES.memoryClear:
      agents.clearChannelMemories(channelId(body));
      return empty(204);
    case CHANNEL_ROUTES.routines:
      return json(
        200,
        agents
          .listChannelRoutines(channelId(body))
          .filter((routine) => isReleasedRoutineSchedule(routine.trigger.schedule)),
      );
    case CHANNEL_ROUTES.routineCreate: {
      const input = parseCreateChannelRoutine(body);
      requireChatLead(context, channels, input.channelId, hiddenAgentIds);
      requireReleasedSchedule(input.schedule);
      return json(201, agents.createChannelRoutine(input));
    }
    case CHANNEL_ROUTES.routineUpdate: {
      const input = parseUpdateChannelRoutine(body);
      requireReleasedSchedule(input.schedule);
      if (input.active !== false) requireChatLead(context, channels, input.channelId, hiddenAgentIds);
      const hidden = agents
        .listChannelRoutines(input.channelId)
        .some((routine) => routine.id === input.routineId && !isReleasedRoutineSchedule(routine.trigger.schedule));
      if (hidden) throw new HttpError(404, sourceText("error.backend.routineGone"));
      return json(200, agents.updateChannelRoutine(input));
    }
    case CHANNEL_ROUTES.routineDelete:
      agents.deleteChannelRoutine(parseDeleteChannelRoutine(body));
      return empty(204);
    case CHANNEL_ROUTES.routineTest: {
      const input = parseTestChannelRoutine(body);
      requireChatLead(context, channels, input.channelId, hiddenAgentIds);
      return json(201, await runCauseEffect(agents.testChannelRoutine(input)));
    }
    default:
      return json(200, agents.listChannelRoutineRuns(parseListChannelRoutineRuns(body)));
  }
}

async function routeChannelImage(
  context: TeamApiRequestContext,
  channels: ChannelService,
  hiddenAgentIds: ReadonlySet<string>,
): Promise<RouteOutcome> {
  const { method, url, request, response, json } = context;
  const id = url.searchParams.get("channelId") ?? "";
  if (!id || id.length > INPUT_LIMITS.identifier) throw new HttpError(400, "channelId is required.");
  if (!channels.store.exists(id)) throw new HttpError(404, sourceText("error.backend.channelNotFound"));
  requireVisibleChannel(channels, id, hiddenAgentIds);
  if (method === "GET") {
    const file = channels.images.resolve(channels.store.get(id));
    if (!file || file.version !== url.searchParams.get("v"))
      throw new HttpError(404, sourceText("error.team.avatarNotFound"));
    const bytes = await readFile(file.path);
    response.writeHead(200, {
      "Content-Type": file.mimeType,
      "Content-Length": String(bytes.length),
      "Cache-Control": "private, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    });
    response.end(bytes);
    return "handled";
  }
  if (method === "DELETE") return json(200, peerChannel(await runCauseEffect(channels.setImage(id, null))));
  const mimeType = request.headers["content-type"]?.split(";", 1)[0]?.trim() ?? "";
  if (!isAvatarMimeType(mimeType)) throw new HttpError(415, sourceText("error.team.avatarType"));
  const bytes = await readBinary(request, AVATAR_IMAGE_LIMITS.storedBytes);
  if (!isValidAvatarImage(mimeType, bytes)) throw new HttpError(400, sourceText("error.team.logoInvalid"));
  return json(200, peerChannel(await runCauseEffect(channels.setImage(id, { mimeType, bytes }))));
}

function channelId(body: DynamicRecord): string {
  return stringField(body, "channelId");
}
