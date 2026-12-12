import {
  type AvatarImageInput,
  type Channel,
  type ChannelCommand,
  type ChannelPage,
  type ChannelSummary,
  closedChannelTaskSequences,
  mergeChannelTasks,
} from "@openbot/contracts/ipc";
import type { AppTextKey } from "@openbot/i18n";
import { mergeChannelPage, restoreChannelHistoryWindow } from "@openbot/team-client/sync-pages";
import type { AgentProfile } from "@openbot/ui/data";
import { currentText } from "@openbot/ui/text";
import { createEffect, createStore, flush, onSettled, reconcile, snapshot, untrack } from "solid-js";
import { actionToast } from "../../action-toast";
import { type DesktopAnalyticsProperties, desktopAnalytics } from "../../analytics";

function takeOlderWindow(target: ChannelPage, source: ChannelPage): void {
  target.olderCursor = source.olderCursor;
  if (source.olderCount === undefined) delete target.olderCount;
  else target.olderCount = source.olderCount;
  if (source.oldestAt === undefined) delete target.oldestAt;
  else target.oldestAt = source.oldestAt;
}

import type { ChannelFoldersMode } from "./channel-folders-port";
import type { ChannelsPort } from "./channels-port";

interface ChannelsState {
  channels: ChannelSummary[];
  listed: boolean;
  selectedId: string | null;
  page: ChannelPage | null;
  loading: boolean;
  pending: boolean;
  error: string | null;
  errorReference: string | null;
  editing: "create" | "settings" | null;
  archived: boolean;
  collapsed: boolean;
}

interface OlderHistoryRestore {
  channelId: string;
  account: string;
  epoch: number;
  historySpan: number;
  resetVersion: number | undefined;
  canRetry: boolean;
  retryAtRevision: number | null;
}

type KeptChannelPage = { page: ChannelPage } | { historySpan: number; resetVersion: number };

export interface ChannelsEnvironment {
  port: () => ChannelsPort;
  agents: () => AgentProfile[];
  scopeKey: () => string;
  readSelection: (scope: string) => string | null;
  writeSelection: (channelId: string | null) => void;
  remote: () => boolean;
  prepareChannelHistory?: (channelId: string) => Promise<void>;
  supported: () => boolean;
  deletionSupported: () => boolean;
  messageDeletionSupported: () => boolean;
  deletesAnyMessage: () => boolean;
  taskCancelSupported: () => boolean;
  isolationSupported: () => boolean;
  browserSupported: () => boolean;
  pictureSupported: () => boolean;
  contextActionsSupported: () => boolean;
  foldersMode: () => ChannelFoldersMode | null;
  beforeOpen: () => void;
  canMarkRead: () => boolean;
  onList?: (channels: ChannelSummary[], scope: string) => void;
}

export type ChannelsController = ReturnType<typeof createChannelsController>;

function failure(error: unknown, fallback: AppTextKey): Pick<ChannelsState, "error" | "errorReference"> {
  const details = currentText().errorDetails(error, currentText().t(fallback));
  return { error: details.message, errorReference: details.reference };
}

type ChannelAction = DesktopAnalyticsProperties<"channel_action">["action"];

function channelAction(input: ChannelCommand, creating: boolean, page: ChannelPage | null): ChannelAction | null {
  if (input.type === "archive") return "archived";
  if (input.type !== "save") return null;
  if (creating) return "created";
  if (page?.channel.id !== input.channelId) return null;
  const members = new Set(page.channel.members.map((member) => member.agentId));
  return input.draft.members.some((member) => !members.has(member.agentId)) ? "member_added" : null;
}

function summaryWith(summary: ChannelSummary, channel: Channel): ChannelSummary {
  const { unreadCount, activeTasks, openTasks, lastMessage, threads } = summary;
  return {
    ...channel,
    unreadCount,
    activeTasks,
    lastMessage,
    ...(openTasks === undefined ? {} : { openTasks }),
    ...(threads === undefined ? {} : { threads }),
  };
}

type CommandRead = "none" | "page" | "all";

function commandRead(input: ChannelCommand, creating: boolean, listed: boolean, selected: boolean): CommandRead {
  if (creating || !listed) return "all";
  if (input.type === "save" || input.type === "archive" || input.type === "restore" || input.type === "read")
    return "none";
  return selected ? "page" : "none";
}

const KEPT_PAGES = 6;
const CHANGE_READ_GAP_MS = 250;
const SENT_MESSAGE_WAIT_MS = 5000;

export function createChannelsController(env: ChannelsEnvironment) {
  const [state, setState] = createStore<ChannelsState>({
    channels: [],
    listed: false,
    selectedId: null,
    page: null,
    loading: false,
    pending: false,
    error: null,
    errorReference: null,
    editing: null,
    archived: false,
    collapsed: false,
  });
  let disposed = false;
  let pendingCommands = 0;
  let refreshId = 0;
  let failedCommand: ChannelCommand | null = null;
  const readThrough = new Map<string, number>();
  let visitRead: string | null = null;
  const keptPages = new Map<string, KeptChannelPage>();
  const channelResetVersions = new Map<string, number>();
  let reopenWindow: { channelId: string; historySpan: number } | null = null;
  let olderHistoryRestore: OlderHistoryRestore | null = null;
  let verifiedOlderBoundary: number | undefined;
  let historyEpoch = 0;
  let replaceLoadedPage = false;
  let prefetchEpoch = 0;
  const prefetching = new Map<string, number>();
  const changeListeners = new Set<(channelId: string | null) => void>();
  function announce(channelId: string | null): void {
    for (const listener of changeListeners) listener(channelId);
  }
  function keepPage(page: ChannelPage | null, channelId = page?.channel.id ?? null): void {
    if (!channelId) return;
    const displayed = page?.channel.id === channelId ? page : null;
    let kept: KeptChannelPage;
    if (env.prepareChannelHistory) {
      const pending =
        olderHistoryRestore?.channelId === channelId
          ? olderHistoryRestore.historySpan
          : reopenWindow?.channelId === channelId
            ? reopenWindow.historySpan
            : undefined;
      if (!displayed && pending === undefined) return;
      const through = displayed?.throughSequence ?? 0;
      const oldest = displayed?.olderCursor ?? displayed?.messages[0]?.sequence ?? through;
      const resetVersion = channelResetVersions.get(channelId) ?? displayed?.syncResetVersion ?? 0;
      const previous = keptPages.get(channelId);
      const saved =
        previous && "historySpan" in previous && previous.resetVersion === resetVersion ? previous.historySpan : 0;
      kept = {
        historySpan: Math.max(through - oldest, pending ?? 0, saved),
        resetVersion,
      };
    } else {
      if (!displayed) return;
      kept = { page: snapshot(displayed) };
    }
    keptPages.delete(channelId);
    keptPages.set(channelId, kept);
    for (const id of keptPages.keys()) {
      if (keptPages.size <= KEPT_PAGES) break;
      keptPages.delete(id);
    }
  }

  const supported = env.supported;
  let reading: Promise<void> | null = null;
  let readAgain = false;
  let readAgainPage = false;
  let readAgainList = false;
  let readToken = 0;
  let laterRead: Promise<void> | null = null;
  let settleLaterRead: (() => void) | null = null;
  let readStartedAt = 0;
  let endWaitingGap: (() => void) | null = null;
  function refresh(selectedOverride?: string | null, withPage = true, withList = true): Promise<void> {
    if (reading && selectedOverride === undefined) {
      readAgain = true;
      readAgainPage ||= withPage;
      readAgainList ||= withList;
      return reading;
    }
    const token = ++readToken;
    readStartedAt = Date.now();
    const run = read(selectedOverride, withPage, withList).finally(() => {
      if (token !== readToken) return;
      reading = null;
      const settle = settleLaterRead;
      laterRead = null;
      settleLaterRead = null;
      if (readAgain && !disposed) {
        const page = readAgainPage;
        const list = readAgainList;
        readAgain = false;
        readAgainPage = false;
        readAgainList = false;
        const gap = settle ? 0 : CHANGE_READ_GAP_MS - (Date.now() - readStartedAt);
        if (gap <= 0) void refresh(undefined, page, list).finally(() => settle?.());
        else readAfterGap(gap, page, list);
      } else settle?.();
    });
    reading = run;
    return run;
  }
  function readAfterGap(gap: number, page: boolean, list: boolean): void {
    const held = new Promise<void>((resolve) => {
      const timer = setTimeout(resolve, gap);
      endWaitingGap = () => {
        clearTimeout(timer);
        resolve();
      };
    }).then(() => {
      endWaitingGap = null;
      if (reading !== held) return;
      reading = null;
      if (disposed) return;
      const withPage = page || readAgainPage;
      const withList = list || readAgainList;
      readAgain = false;
      readAgainPage = false;
      readAgainList = false;
      return refresh(undefined, withPage, withList);
    });
    reading = held;
  }
  function refreshAfter(withList = true): Promise<void> {
    if (!reading) return refresh(undefined, true, withList);
    readAgain = true;
    readAgainPage = true;
    readAgainList ||= withList;
    laterRead ??= new Promise<void>((resolve) => {
      settleLaterRead = resolve;
    });
    endWaitingGap?.();
    return laterRead;
  }
  function clearUnread(channelId: string): void {
    setState((state) => {
      const listed = state.channels.find((channel) => channel.id === channelId);
      if (listed && listed.unreadCount > 0) listed.unreadCount = 0;
    });
  }
  function applyChannel(channel: Channel): boolean {
    let listed = false;
    setState((state) => {
      const current = state.channels.find((item) => item.id === channel.id);
      listed = current !== undefined;
      if (current && channel.revision >= current.revision)
        reconcile(
          snapshot(state.channels).map((item) => (item.id === channel.id ? summaryWith(item, channel) : item)),
          "id",
        )(state.channels);
      const page = state.page;
      if (page?.channel.id === channel.id && channel.revision >= page.channel.revision) page.channel = channel;
    });
    return listed;
  }
  async function markRead(channelId: string, throughSequence: number, id: number, account: string): Promise<void> {
    try {
      await env.port().agent.channelCommand({
        type: "read",
        channelId,
        throughSequence,
        operationId: crypto.randomUUID(),
      });
      if (!disposed && account === env.scopeKey()) clearUnread(channelId);
    } catch (error) {
      if (readThrough.get(channelId) === throughSequence) readThrough.delete(channelId);
      if (!disposed && account === env.scopeKey() && id === refreshId)
        setState((state) => {
          Object.assign(state, {
            ...failure(error, "channel.error.load"),
            loading: false,
          });
        });
    }
  }
  async function read(selectedOverride?: string | null, withPage = true, withList = true) {
    if (!supported()) return;
    const id = ++refreshId;
    const account = env.scopeKey();
    const selected = selectedOverride === undefined ? state.selectedId : selectedOverride;
    const opening = reopenWindow?.channelId === selected ? reopenWindow : null;
    const epoch = historyEpoch;
    const resetVersion = selected === null ? 0 : (channelResetVersions.get(selected) ?? 0);
    const isCurrent = () =>
      !disposed && account === env.scopeKey() && id === refreshId && selected === state.selectedId;
    if (selected && withPage && state.page?.channel.id !== selected)
      setState((state) => {
        state.loading = true;
        if (!failedCommand) Object.assign(state, { error: null, errorReference: null });
      });
    try {
      if (opening && withPage) {
        await env.prepareChannelHistory?.(opening.channelId);
        if (!isCurrent() || epoch !== historyEpoch) return;
      }
      const known = selected !== null && state.listed && state.channels.some((channel) => channel.id === selected);
      const listing = withList || !known ? env.port().agent.listChannels() : null;
      const pageRead = selected !== null && withPage ? env.port().agent.readChannel({ channelId: selected }) : null;
      if (listing) void pageRead?.catch(() => undefined);
      const channels = listing ? await listing : null;
      const selectedExists =
        selected !== null && (channels ?? state.channels).some((channel) => channel.id === selected);
      const page = selectedExists && pageRead ? await pageRead : null;
      if (!isCurrent()) return;
      const announcedReset = selected === null ? 0 : (channelResetVersions.get(selected) ?? 0);
      if (withPage && selectedExists && announcedReset > Math.max(resetVersion, page?.syncResetVersion ?? 0)) return;
      if (opening && epoch !== historyEpoch) return;
      if (channels) env.onList?.(channels, account);
      let closed: number[] = [];
      const readNow = selected !== null && selected === visitRead && env.canMarkRead();
      const listed =
        channels && readNow
          ? channels.map((channel) =>
              channel.id === selected && channel.unreadCount > 0 ? { ...channel, unreadCount: 0 } : channel,
            )
          : channels;
      setState((state) => {
        if (listed) {
          reconcile(listed, "id")(state.channels);
          state.listed = true;
        } else if (readNow) {
          const current = state.channels.find((channel) => channel.id === selected);
          if (current && current.unreadCount > 0) current.unreadCount = 0;
        }
        if (selected && !selectedExists) {
          state.selectedId = null;
          state.editing = null;
          readThrough.delete(selected);
          keptPages.delete(selected);
          if (failedCommand?.channelId === selected) failedCommand = null;
        }
        if (page && state.page?.channel.id === page.channel.id) {
          const merged = mergeChannelPage(
            state.page,
            page,
            replaceLoadedPage && state.page.channel.revision !== page.channel.revision,
            verifiedOlderBoundary,
          );
          const kept = merged.messages.slice(0, merged.messages.length - page.messages.length);
          const held = snapshot(state.page.tasks);
          const tasks = mergeChannelTasks(page.tasks, held, kept);
          closed = closedChannelTaskSequences(page.tasks, held, kept);
          reconcile(merged.messages, "id")(state.page.messages);
          reconcile(tasks, "id")(state.page.tasks);
          Object.assign(state.page, { channel: page.channel, throughSequence: page.throughSequence });
          if (page.syncResetVersion !== undefined) state.page.syncResetVersion = page.syncResetVersion;
          if (page.waits === undefined) delete state.page.waits;
          else state.page.waits = page.waits;
          if (page.startingTaskIds === undefined) delete state.page.startingTaskIds;
          else state.page.startingTaskIds = page.startingTaskIds;
          if (merged.takeFetchedCursor) {
            verifiedOlderBoundary = undefined;
            takeOlderWindow(state.page, page);
          }
        } else if (withPage || !selectedExists) state.page = page;
        if (withPage || !selectedExists) state.loading = false;
        if (!failedCommand && withPage) state.error = null;
      });
      if (page) replaceLoadedPage = false;
      if (page && opening) {
        reopenWindow = null;
        const restore: OlderHistoryRestore = {
          channelId: opening.channelId,
          account,
          epoch,
          historySpan: opening.historySpan,
          resetVersion: page.syncResetVersion,
          canRetry: true,
          retryAtRevision: null,
        };
        olderHistoryRestore = restore;
        flush();
        void restoreOlderHistory(page, restore);
      } else if (page && olderHistoryRestore && olderHistoryRestore.retryAtRevision !== null) {
        const restore = olderHistoryRestore;
        flush();
        retryOlderHistory(restore);
      }
      if (selected && closed.length) void loadClosedTasks(selected, closed, account);
      if (selected && !selectedExists) env.writeSelection(null);
      if (selected && page && env.canMarkRead()) visitRead = selected;
      if (selected && page && env.canMarkRead() && page.throughSequence > (readThrough.get(selected) ?? 0)) {
        readThrough.set(selected, page.throughSequence);
        void markRead(selected, page.throughSequence, id, account);
      }
    } catch (error) {
      if (isCurrent() && (!opening || epoch === historyEpoch))
        setState((state) => {
          Object.assign(state, {
            ...failure(error, "channel.error.load"),
            loading: false,
          });
        });
    }
  }
  function currentHistoryPage(restore: OlderHistoryRestore): ChannelPage | null {
    const page = state.page;
    return !disposed &&
      olderHistoryRestore === restore &&
      restore.account === env.scopeKey() &&
      restore.epoch === historyEpoch &&
      state.selectedId === restore.channelId &&
      page?.channel.id === restore.channelId &&
      page.syncResetVersion === restore.resetVersion
      ? page
      : null;
  }
  function retryOlderHistory(restore: OlderHistoryRestore): boolean {
    const current = currentHistoryPage(restore);
    if (!current || restore.retryAtRevision === null || current.channel.revision < restore.retryAtRevision)
      return false;
    restore.retryAtRevision = null;
    void restoreOlderHistory(snapshot(current), restore);
    return true;
  }
  async function restoreOlderHistory(latest: ChannelPage, restore: OlderHistoryRestore) {
    if (!currentHistoryPage(restore)) return;
    const { channelId, historySpan } = restore;
    const revision = latest.channel.revision;
    const boundary = latest.olderCursor;
    const oldestLoaded = Math.max(0, latest.throughSequence - historySpan);
    if (boundary === null || boundary <= oldestLoaded) {
      olderHistoryRestore = null;
      return;
    }
    let observedRevision = revision;
    const matchesWindow = (page: ChannelPage | null) =>
      page?.channel.revision === revision && page.olderCursor === boundary;
    const restored = await restoreChannelHistoryWindow(
      latest,
      oldestLoaded,
      async (beforeSequence) => {
        const older = await env.port().agent.readChannel({ channelId, beforeSequence });
        if (older.channel.id === channelId) observedRevision = Math.max(observedRevision, older.channel.revision);
        return older;
      },
      () => matchesWindow(currentHistoryPage(restore)),
    ).catch(() => null);
    const current = currentHistoryPage(restore);
    if (!current) return;
    const nextRevision = Math.max(current.channel.revision, observedRevision);
    if (restore.canRetry && nextRevision > revision) {
      restore.canRetry = false;
      restore.retryAtRevision = nextRevision;
      if (!retryOlderHistory(restore)) void refreshAfter(false);
      return;
    }
    olderHistoryRestore = null;
    if (!restored || restored.olderCursor === boundary || !matchesWindow(current)) return;
    setState((state) => {
      const page = state.page;
      if (!page) return;
      const older = restored.messages.filter((message) => message.sequence < boundary);
      reconcile([...older, ...page.messages], "id")(page.messages);
      reconcile(mergeChannelTasks(snapshot(page.tasks), restored.tasks, older), "id")(page.tasks);
      takeOlderWindow(page, restored);
      verifiedOlderBoundary = boundary;
    });
  }
  async function open(channelId: string) {
    if (!supported()) return;
    env.beforeOpen();
    env.writeSelection(channelId);
    keepPage(state.page, state.selectedId);
    visitRead = null;
    const kept = keptPages.get(channelId) ?? null;
    keptPages.delete(channelId);
    historyEpoch += 1;
    olderHistoryRestore = null;
    reopenWindow = kept && "historySpan" in kept ? { channelId, historySpan: kept.historySpan } : null;
    verifiedOlderBoundary = undefined;
    const restored = kept && "page" in kept ? kept.page : null;
    replaceLoadedPage = restored !== null;
    flush(() =>
      setState((state) => {
        Object.assign(state, { selectedId: channelId, page: restored, editing: null, loading: restored === null });
        if (!failedCommand) Object.assign(state, { error: null, errorReference: null });
      }),
    );
    await refresh(channelId);
  }
  async function perform(action: () => Promise<void>): Promise<boolean> {
    const account = env.scopeKey();
    try {
      await action();
      if (!disposed && account === env.scopeKey()) await refreshAfter();
      return !disposed && account === env.scopeKey();
    } catch (error) {
      if (!disposed && account === env.scopeKey())
        setState((state) => {
          Object.assign(state, failure(error, "channel.error.action"));
        });
      return false;
    }
  }
  async function command(input: ChannelCommand, onAccepted?: (accepted: ChannelCommand) => void): Promise<boolean> {
    const account = env.scopeKey();
    const creating = input.type === "save" && state.editing === "create";
    const selectedBefore = state.selectedId;
    const action = channelAction(input, creating, state.page);
    let accepted = false;
    if (
      state.pending &&
      input.type !== "stop" &&
      input.type !== "archive" &&
      input.type !== "restore" &&
      input.type !== "save"
    )
      return false;
    pendingCommands += 1;
    const attempt =
      failedCommand &&
      JSON.stringify({ ...failedCommand, operationId: null }) === JSON.stringify({ ...input, operationId: null })
        ? failedCommand
        : input;
    flush(() =>
      setState((state) => {
        Object.assign(state, { pending: true, error: null });
      }),
    );
    try {
      const channel = await env.port().agent.channelCommand(attempt);
      accepted = true;
      if (action) desktopAnalytics.track("channel_action", { action, result: "succeeded" });
      if (disposed || account !== env.scopeKey()) {
        onAccepted?.(attempt);
        return false;
      }
      failedCommand = null;
      if (creating && state.selectedId === selectedBefore) {
        env.beforeOpen();
        env.writeSelection(input.channelId);
        flush(() =>
          setState((state) => {
            state.selectedId = input.channelId;
            if (state.editing === "create") state.editing = null;
          }),
        );
      }
      const listed = applyChannel(channel);
      if (attempt.type === "read") clearUnread(attempt.channelId);
      const after = commandRead(attempt, creating, listed, attempt.channelId === state.selectedId);
      if (after !== "none") await refreshAfter(after === "all");
      onAccepted?.(attempt);
      return true;
    } catch (error) {
      if (action && !accepted) desktopAnalytics.track("channel_action", { action, result: "failed" });
      if (!disposed && account === env.scopeKey()) {
        failedCommand = attempt;
        setState((state) => {
          Object.assign(state, failure(error, "channel.error.update"));
        });
      }
      return false;
    } finally {
      if (!disposed && account === env.scopeKey())
        setState((state) => {
          pendingCommands -= 1;
          state.pending = pendingCommands > 0;
        });
    }
  }
  async function send(input: Extract<ChannelCommand, { type: "send" }>): Promise<ChannelPage> {
    const account = env.scopeKey();
    const port = env.port();
    const before = state.page?.channel.id === input.channelId ? state.page.throughSequence : null;
    const channel = await port.agent.channelCommand(input);
    if (disposed || account !== env.scopeKey()) return port.agent.readChannel({ channelId: input.channelId });
    const listed = applyChannel(channel);
    if (!listed) await refreshAfter();
    else if (state.selectedId === input.channelId) await refreshAfter(false);
    const page = state.page;
    return page?.channel.id === input.channelId && (before === null || page.throughSequence > before)
      ? page
      : port.agent.readChannel({ channelId: input.channelId });
  }
  function laterSentMessage(channelId: string, find: (page: ChannelPage) => string | null): Promise<string | null> {
    const account = env.scopeKey();
    const port = env.port();
    return new Promise((resolve) => {
      let done = false;
      let checking = false;
      let checkAgain = false;
      const finish = (messageId: string | null) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        changeListeners.delete(onChanged);
        resolve(messageId);
      };
      const check = () => {
        if (done) return;
        if (disposed || account !== env.scopeKey()) {
          finish(null);
          return;
        }
        if (checking) {
          checkAgain = true;
          return;
        }
        checking = true;
        checkAgain = false;
        void port.agent
          .readChannel({ channelId })
          .then(find, () => null)
          .then((messageId) => {
            checking = false;
            if (messageId) finish(messageId);
            else if (checkAgain) check();
          });
      };
      const onChanged = (changed: string | null) => {
        if (changed === null || changed === channelId) check();
      };
      const timer = setTimeout(() => finish(null), SENT_MESSAGE_WAIT_MS);
      changeListeners.add(onChanged);
      check();
    });
  }
  async function loadClosedTasks(channelId: string, sequences: readonly number[], account: string) {
    const resetVersion = state.page?.syncResetVersion;
    const epoch = historyEpoch;
    let covered = Number.POSITIVE_INFINITY;
    for (const sequence of sequences) {
      if (sequence >= covered) continue;
      const fetched = await env
        .port()
        .agent.readChannel({ channelId, beforeSequence: sequence + 1 })
        .catch(() => null);
      if (
        !fetched ||
        disposed ||
        historyEpoch !== epoch ||
        account !== env.scopeKey() ||
        state.page?.channel.id !== channelId ||
        state.page.syncResetVersion !== resetVersion
      )
        return;
      covered = fetched.messages[0]?.sequence ?? sequence;
      setState((state) => {
        const page = state.page;
        if (!page || page.channel.id !== channelId) return;
        reconcile(mergeChannelTasks(snapshot(page.tasks), fetched.tasks, snapshot(page.messages)), "id")(page.tasks);
      });
    }
  }
  async function loadOlder() {
    const channelId = state.selectedId;
    const beforeSequence = state.page?.olderCursor;
    const resetVersion = state.page?.syncResetVersion;
    const epoch = historyEpoch;
    const account = env.scopeKey();
    if (!channelId || !beforeSequence) return;
    olderHistoryRestore = null;
    try {
      const older = await env.port().agent.readChannel({ channelId, beforeSequence });
      if (!disposed && historyEpoch === epoch && account === env.scopeKey() && state.selectedId === channelId)
        setState((state) => {
          const page = state.page;
          if (!page || page.olderCursor !== beforeSequence || page.syncResetVersion !== resetVersion) return;
          const ids = new Set(page.messages.map((item) => item.id));
          const added = older.messages.filter((item) => !ids.has(item.id));
          const tasks = mergeChannelTasks(snapshot(page.tasks), older.tasks, added);
          reconcile([...added, ...page.messages], "id")(page.messages);
          reconcile(tasks, "id")(page.tasks);
          takeOlderWindow(page, older);
        });
    } catch (error) {
      if (!disposed && historyEpoch === epoch && account === env.scopeKey() && state.selectedId === channelId)
        setState((state) => {
          Object.assign(state, failure(error, "channel.error.loadOlder"));
        });
    }
  }
  createEffect(
    () => ({ scope: env.scopeKey(), supported: supported() }),
    (next, previous) => {
      if (next.scope !== previous?.scope) {
        const selected = next.supported ? env.readSelection(next.scope) : null;
        refreshId += 1;
        historyEpoch += 1;
        reopenWindow = null;
        olderHistoryRestore = null;
        verifiedOlderBoundary = undefined;
        readThrough.clear();
        keptPages.clear();
        channelResetVersions.clear();
        replaceLoadedPage = false;
        prefetchEpoch += 1;
        prefetching.clear();
        visitRead = null;
        failedCommand = null;
        pendingCommands = 0;
        flush(() =>
          setState((state) => {
            Object.assign(state, {
              channels: [],
              listed: false,
              selectedId: selected,
              page: null,
              loading: selected !== null,
              pending: false,
              error: null,
              errorReference: null,
              editing: null,
            });
          }),
        );
        if (next.supported) void untrack(() => refresh(selected));
        return;
      }
      if (!next.supported || previous.supported) return;
      const saved = state.selectedId === null ? env.readSelection(next.scope) : null;
      if (saved === null) {
        void refresh();
        return;
      }
      env.beforeOpen();
      flush(() =>
        setState((state) => {
          Object.assign(state, { selectedId: saved, page: null, editing: null, loading: true });
        }),
      );
      void refresh(saved);
    },
  );
  createEffect(
    () => ({
      scope: env.scopeKey(),
      remote: env.remote(),
      supported: supported(),
      listed: state.listed,
      channelIds: state.channels
        .filter((channel) => !channel.archived)
        .map((channel) => channel.id)
        .join("\0"),
    }),
    ({ scope, remote, supported, listed, channelIds }) => {
      if (!remote || !supported || !listed || !channelIds || typeof window.requestIdleCallback !== "function") return;
      const selected = untrack(() => state.selectedId);
      const remaining = Math.max(0, KEPT_PAGES - keptPages.size - prefetching.size);
      if (remaining === 0) return;
      const candidates = channelIds
        .split("\0")
        .filter((id) => id !== selected && !keptPages.has(id) && !prefetching.has(id))
        .slice(0, remaining);
      if (candidates.length === 0) return;
      let stopped = false;
      let idle: number | undefined;
      function next(): void {
        const channelId = candidates.shift();
        if (stopped || disposed || !channelId) return;
        idle = window.requestIdleCallback(() => {
          if (stopped || disposed || scope !== env.scopeKey()) return;
          if (keptPages.size + prefetching.size >= KEPT_PAGES) return;
          if (keptPages.has(channelId) || prefetching.has(channelId) || untrack(() => state.selectedId) === channelId) {
            next();
            return;
          }
          const epoch = prefetchEpoch;
          prefetching.set(channelId, epoch);
          void env
            .port()
            .agent.readChannel({ channelId })
            .then((page) => {
              if (
                !disposed &&
                epoch === prefetchEpoch &&
                scope === env.scopeKey() &&
                untrack(() => state.selectedId) !== channelId &&
                !keptPages.has(channelId) &&
                keptPages.size < KEPT_PAGES
              ) {
                keepPage(page);
              }
            })
            .catch(() => undefined)
            .finally(() => {
              if (prefetching.get(channelId) === epoch) prefetching.delete(channelId);
              next();
            });
        });
      }
      next();
      return () => {
        stopped = true;
        if (idle !== undefined) window.cancelIdleCallback(idle);
      };
    },
  );
  onSettled(() => {
    const focus = () => {
      void refresh();
    };
    window.addEventListener("focus", focus);
    return () => {
      disposed = true;
      window.removeEventListener("focus", focus);
    };
  });
  function markAllRead(): Promise<boolean> {
    const unread = state.channels.filter((channel) => channel.unreadCount > 0).map((channel) => channel.id);
    const account = env.scopeKey();
    return perform(async () => {
      const results = await Promise.allSettled(
        unread.map(async (channelId) => {
          const page = await env.port().agent.readChannel({ channelId });
          if (disposed || account !== env.scopeKey()) return;
          await env.port().agent.channelCommand({
            type: "read",
            channelId,
            throughSequence: page.throughSequence,
            operationId: crypto.randomUUID(),
          });
        }),
      );
      const failure = results.find((result) => result.status === "rejected");
      if (failure) {
        await refreshAfter();
        throw failure.reason;
      }
    });
  }
  const messageDeletionSupported = () =>
    supported() && env.messageDeletionSupported() && env.port().agent.deleteChannelMessage !== undefined;
  async function deleteMessage(channelId: string, messageId: string): Promise<void> {
    const remove = env.port().agent.deleteChannelMessage;
    if (!remove || !messageDeletionSupported()) throw new Error(currentText().t("error.team.messageDeleteUnsupported"));
    const account = env.scopeKey();
    await remove({ channelId, messageId });
    if (disposed || account !== env.scopeKey()) return;
    setState((state) => {
      if (state.page?.channel.id !== channelId) return;
      state.page.messages = state.page.messages.filter((message) => message.id !== messageId);
    });
  }
  return {
    state,
    port: env.port,
    hasUnread: () => state.channels.some((channel) => channel.unreadCount > 0),
    markAllRead,
    agents: env.agents,
    supported,
    deletionSupported: () => supported() && env.deletionSupported(),
    taskCancelSupported: () => supported() && env.taskCancelSupported(),
    isolationSupported: () => supported() && env.isolationSupported(),
    browserSupported: () => supported() && env.browserSupported(),
    messageDeletionSupported,
    deletesAnyMessage: env.deletesAnyMessage,
    deleteMessage,
    pictureSupported: () => supported() && env.pictureSupported() && env.port().agent.setChannelImage !== undefined,
    foldersMode: () => (supported() && env.port().agent.listChannelFolders !== undefined ? env.foldersMode() : null),
    setImage: (channelId: string, image: AvatarImageInput | null) =>
      perform(async () => {
        const setChannelImage = env.port().agent.setChannelImage;
        if (!setChannelImage) throw new Error(currentText().t("channel.error.update"));
        await setChannelImage({ channelId, image });
      }),
    contextActionsSupported: () =>
      supported() &&
      env.contextActionsSupported() &&
      env.port().agent.clearChannelContext !== undefined &&
      env.port().agent.compactChannelContext !== undefined,
    clearContext: async (channelId: string) => {
      const clearChannelContext = env.port().agent.clearChannelContext;
      if (!clearChannelContext) throw new Error(currentText().t("channel.error.action"));
      await clearChannelContext(channelId);
      await refreshAfter();
    },
    historyDeletionSupported: () =>
      supported() &&
      env.contextActionsSupported() &&
      env.deletesAnyMessage() &&
      env.port().agent.deleteChannelHistory !== undefined,
    deleteHistory: async (channelId: string) => {
      const deleteChannelHistory = env.port().agent.deleteChannelHistory;
      if (!deleteChannelHistory) throw new Error(currentText().t("channel.error.action"));
      await deleteChannelHistory(channelId);
      keptPages.delete(channelId);
      await refreshAfter();
    },
    compactContext: async (channelId: string) => {
      const compactChannelContext = env.port().agent.compactChannelContext;
      if (!compactChannelContext) throw new Error(currentText().t("channel.error.action"));
      await compactChannelContext(channelId);
    },
    compactAvailable: async (channelId: string) => {
      const channelCompactAvailability = env.port().agent.channelCompactAvailability;
      return channelCompactAvailability ? (await channelCompactAvailability(channelId)).available : true;
    },
    refresh,
    retry: async (onAccepted?: (accepted: ChannelCommand) => void) => {
      const previous = failedCommand;
      if (previous) return (await command(previous, onAccepted)) ? previous : null;
      await refresh();
      return null;
    },
    open,
    editChannel: async (channelId: string) => {
      if (!supported()) return;
      if (state.selectedId !== channelId) await open(channelId);
      if (state.page?.channel.id !== channelId || state.page.channel.archived) return;
      setState((state) => {
        state.editing = "settings";
      });
    },
    remove: async (channelId: string) => {
      if (await command({ type: "archive", channelId, operationId: crypto.randomUUID() })) return;
      const message = state.error ?? currentText().t("channel.error.delete");
      if (failedCommand?.type === "archive" && failedCommand.channelId === channelId) {
        failedCommand = null;
        setState((state) => {
          Object.assign(state, { error: null, errorReference: null });
        });
      }
      throw new Error(message);
    },
    restore: async (channelId: string) => {
      if (await command({ type: "restore", channelId, operationId: crypto.randomUUID() })) return;
      if (failedCommand?.type !== "restore" || failedCommand.channelId !== channelId) return;
      const message = state.error ?? currentText().t("channel.error.update");
      failedCommand = null;
      setState((state) => {
        Object.assign(state, { error: null, errorReference: null });
      });
      actionToast.error(message, { report: { operation: "other", source: "action", cause_code: "unknown" } });
    },
    changed: (channelId: string, resetVersion?: number, withList = true) => {
      if (resetVersion !== undefined && resetVersion > (channelResetVersions.get(channelId) ?? 0)) {
        channelResetVersions.set(channelId, resetVersion);
        const kept = keptPages.get(channelId);
        if (kept && ("page" in kept ? (kept.page.syncResetVersion ?? 0) : kept.resetVersion) < resetVersion)
          keptPages.delete(channelId);
        prefetchEpoch += 1;
        if (channelId === state.selectedId) {
          historyEpoch += 1;
          reopenWindow = null;
          olderHistoryRestore = null;
          verifiedOlderBoundary = undefined;
        }
        setState((state) => {
          if (state.page?.channel.id === channelId && (state.page.syncResetVersion ?? 0) < resetVersion) {
            state.page = null;
            state.loading = true;
          }
        });
      }
      announce(channelId);
      return refresh(undefined, channelId === state.selectedId, withList);
    },
    resync: () => {
      announce(null);
      return refresh();
    },
    onChange: (listener: (channelId: string | null) => void) => {
      changeListeners.add(listener);
      return () => {
        changeListeners.delete(listener);
      };
    },
    command,
    send,
    laterSentMessage,
    perform,
    loadOlder,
    close: () => {
      env.writeSelection(null);
      keepPage(state.page, state.selectedId);
      historyEpoch += 1;
      reopenWindow = null;
      olderHistoryRestore = null;
      verifiedOlderBoundary = undefined;
      setState((state) => {
        Object.assign(state, { selectedId: null, page: null, editing: null, loading: false });
      });
    },
    edit: () =>
      setState((state) => {
        if (!state.page?.channel.archived) Object.assign(state, { editing: "settings" });
      }),
    closeEditor: () =>
      setState((state) => {
        state.editing = null;
      }),
    create: () => {
      if (!supported()) return;
      setState((state) => {
        state.editing = "create";
        state.error = null;
      });
    },
    toggleArchived: () =>
      setState((state) => {
        Object.assign(state, { archived: !state.archived });
      }),
    toggleCollapsed: () =>
      setState((state) => {
        Object.assign(state, { collapsed: !state.collapsed });
      }),
  };
}
