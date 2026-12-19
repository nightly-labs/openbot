import { createScrollFades } from "@openbot/ui/components/createScrollFades";
import type { AgentMessage } from "@openbot/ui/data";
import type {
  ActivityGroupMarkerModel,
  RoutineRunToggleMarkerModel,
} from "@openbot/ui/features/conversation/ChatActionMarker";
import { groupedMessageIds, groupRoutineCards } from "@openbot/ui/features/conversation/chat-grouping";
import {
  calculateChatScrollMargin,
  chatHistoryBoundaryReached,
  createChatVirtualizer,
} from "@openbot/ui/features/conversation/createChatVirtualizer";
import { scrollToLatestMessage } from "@openbot/ui/features/conversation/MessageNavigation";
import {
  anchorNewMessages,
  countableTimelineMessage,
  type NewMessageTally,
  silentAgentAnswer,
  tallyNewMessages,
} from "@openbot/ui/features/conversation/new-message-tally";
import {
  scrollToUnreadBoundary,
  unreadMessagesDividerIsVisible,
} from "@openbot/ui/features/conversation/UnreadMessages";
import { currentText } from "@openbot/ui/text";
import type { VirtualItem } from "@tanstack/virtual-core";
import { createEffect, createMemo, createSignal, mapArray, onCleanup, untrack } from "solid-js";
import { useShowAcpNotes } from "../../../acp-notes-preference";
import { foldActivityRows } from "../activity-group-timeline";
import {
  groupAgentMessageMarkers,
  groupMeetTranscripts,
  isMeetSpeech,
  markOpenAgentMessages,
  teammateTurnAnswers,
} from "../agent-message-timeline";
import type { ConversationProps, ConversationTarget } from "../conversation-types";
import { summarizeHostedSiteMessages } from "../hosted-site-timeline";
import {
  agentChatUpdate,
  type NarrationItemFilter,
  narrationRows,
  placeTurnRowsByTime,
  placeUpdatesAfterSteers,
  progressOrVisualUpdate,
  questionContextRows,
  visualUpdate,
} from "../narration-rows";
import {
  expandRoutineRunGroups,
  groupRoutineRunMarkers,
  placeRoutineRunTurns,
  quietRunStepsRow,
  type RoutineRunOpenState,
  routineRunToggleKey,
  routineRunTurnMessages,
  summarizeRoutineRunMessages,
} from "../routine-run-timeline";
import { groupSkillInstallMarkers } from "../skill-install-timeline";
import { createTurnAnswers, isTurnAnswer, sameList } from "../turn-steps";
import { createTurnStreamHold, heldWhileWritten } from "../turn-stream-hold";
import { conversationOwnerId } from "./composer-store";

const PROMPT_SEND_HOLD_MS = 2000;
const LATEST_REST_MS = 1500;

interface ScrollElements {
  scrollElement: () => HTMLDivElement | undefined;
  virtualRoot: () => HTMLDivElement | undefined;
  unreadMessagesDivider: () => HTMLDivElement | undefined;
}

interface ScrollStickyState {
  getStickToLatest: () => boolean;
  setStickToLatest: (value: boolean) => void;
  getCurrentUnreadCount: () => number;
  followLatest: (element: HTMLDivElement) => void;
  followReaderScroll: (element: HTMLDivElement) => void;
}

export interface ScrollStoreDeps {
  props: ConversationProps;
  markingRead: () => boolean;
  setMarkingRead: (reading: boolean) => void;
  setComposerError: (error: string | null, targetOverride?: ConversationTarget) => void;
  pendingMessages: () => AgentMessage[];
  arrivalPlacedSendIds: () => ReadonlySet<string>;
  ownSendTimes: () => ReadonlyMap<string, number>;
  handedOverRowKeys: () => ReadonlyMap<string, string>;
  elements: ScrollElements;
  sticky: ScrollStickyState;
  drawLatestFirst: () => boolean;
  keepsLoadedRows: () => boolean;
}

const ROW_ARRIVALS_SLACK = 200;

export function createScrollStore(deps: ScrollStoreDeps) {
  const scrollFades = createScrollFades();
  const [virtualScrollMargin, setVirtualScrollMargin] = createSignal(0);
  const [showScrollToLatest, setShowScrollToLatest] = createSignal(false);
  const [latestScrollAt, setLatestScrollAt] = createSignal<number | null>(null);
  const [atHistoryBoundary, setAtHistoryBoundary] = createSignal(false);
  const [unreadDividerVisible, setUnreadDividerVisible] = createSignal<boolean>();
  const [newMessageCount, setNewMessageCount] = createSignal(0);
  const [usedPageIds, setUsedPageIds] = createSignal<ReadonlySet<string>>(new Set());
  let unreadVisibilityFrame: number | undefined;
  let firstRenderedIndex = 0;
  let newMessages: NewMessageTally = { count: 0, anchorId: undefined };
  let talliedConversationIdentity: string | undefined;

  const [openRoutineRuns, setOpenRoutineRuns] = createSignal<RoutineRunOpenState>(new Map());
  const chatMessages = createMemo(() => groupMeetTranscripts(deps.props.messages, deps.props.discontinuous));
  const answeredTurns = createMemo(
    () => new Set(chatMessages().flatMap((message) => (isTurnAnswer(message) ? [message.turnId] : []))),
  );
  const thinkingRowHiddenTurns = createMemo(
    () =>
      new Set([
        ...answeredTurns(),
        ...chatMessages().flatMap((message) =>
          message.kind === "memory-changes" || silentAgentAnswer(message) ? [message.turnId] : [],
        ),
        deps.props.activeTurnId ?? undefined,
        ...(deps.props.channel?.workingTurns() ?? []),
      ]),
  );
  const channelAnswerTimes = createMemo(() => {
    const times = new Map<string, string>();
    if (!deps.props.channel) return times;
    for (const message of chatMessages())
      if (
        message.turnId &&
        message.createdAt &&
        message.body.trim() &&
        isTurnAnswer(message) &&
        !times.has(message.turnId)
      )
        times.set(message.turnId, message.createdAt);
    return times;
  });
  const answerTexts = createTurnAnswers(chatMessages);
  const progressRows = (thinking: AgentMessage, shownItem: NarrationItemFilter): AgentMessage[] => {
    const channel = deps.props.channel;
    if (!channel) return narrationRows(thinking, deps.props.agent?.provider, shownItem, answerTexts);
    const answeredAt = thinking.turnId ? channelAnswerTimes().get(thinking.turnId) : undefined;
    return turnNarration(thinking, shownItem).filter(
      (row) => !answeredAt || !row.createdAt || row.createdAt <= answeredAt,
    );
  };
  const turnProvider = (thinking: AgentMessage) =>
    deps.props.channel ? deps.props.channel.author(thinking).agent?.provider : deps.props.agent?.provider;
  const turnNarration = (thinking: AgentMessage, shownItem: NarrationItemFilter): AgentMessage[] =>
    narrationRows(thinking, turnProvider(thinking), shownItem, answerTexts);
  const turnQuestionContext = (thinking: AgentMessage): AgentMessage[] =>
    questionContextRows(thinking, turnProvider(thinking));
  const channelWriters = createMemo(() => new Set(deps.props.channel?.workers().map((worker) => worker.id) ?? []));
  const turnHeld = createTurnStreamHold(() => deps.props.activeTurnId);
  const held = (message: AgentMessage): boolean =>
    deps.props.channel
      ? heldWhileWritten(message) && message.senderAgentId !== undefined && channelWriters().has(message.senderAgentId)
      : turnHeld(message, deps.props.agent?.provider);
  const updateAnswers = createMemo(() => teammateTurnAnswers(chatMessages()));
  const foldedAnswerIds = createMemo(
    () => new Set([...updateAnswers().values()].flatMap((answers) => answers.map((answer) => answer.id))),
  );
  const showAcpNotes = useShowAcpNotes();
  const shownUpdate = (progressUpdates: boolean): NarrationItemFilter => {
    if (!progressUpdates) return visualUpdate;
    return deps.props.channel ? progressOrVisualUpdate : agentChatUpdate(showAcpNotes());
  };
  const shownProgressRows = (message: AgentMessage) =>
    progressRows(message, shownUpdate(deps.props.responseStyle === "natural"));
  const rowNarration = mapArray(chatMessages, (message) =>
    createMemo(() => (message.kind === "thinking" ? shownProgressRows(message) : undefined), {
      equals: (previous, next) => previous === next || (!!previous && !!next && sameList(previous, next)),
    }),
  );
  const shownMessages = createMemo(() => {
    const progressUpdates = deps.props.responseStyle === "natural";
    const narration = rowNarration();
    const turnRowsList: AgentMessage[][] = [];
    const listed = chatMessages().flatMap((message, index) => {
      if (message.kind === "thinking") {
        const rows = narration[index]?.() ?? shownProgressRows(message);
        const showsSteps =
          message.turnId &&
          !thinkingRowHiddenTurns().has(message.turnId) &&
          (message.items?.some((item) => item.trim()) || quietRunStepsRow(message));
        const turnRows = showsSteps ? [...rows, message] : rows;
        turnRowsList.push(turnRows);
        return deps.props.channel ? [] : turnRows;
      }
      if (message.kind === "memory-changes" && answeredTurns().has(message.turnId)) return [];
      return silentAgentAnswer(message) || foldedAnswerIds().has(message.id) ? [] : [message];
    });
    const shown = deps.props.channel
      ? placeTurnRowsByTime(listed, turnRowsList)
      : placeUpdatesAfterSteers(listed, turnRowsList);
    const complete = progressUpdates ? shown.filter((message) => !held(message)) : shown;
    return summarizeHostedSiteMessages(
      withQuestionContext(complete, chatMessages(), deps.props.prompt?.turnId, turnQuestionContext),
    );
  });
  const routineRunTurns = createMemo(() => routineRunTurnMessages(chatMessages(), shownMessages()));
  const userRowSeenAt = new Map<string, number>();
  let waitingQuestion:
    | { key: string; owner: string; turnId: string; requestId: string; at: number; closedAt: number | undefined }
    | undefined;
  const [promptHoldClock, setPromptHoldClock] = createSignal(0);
  const promptHold = createMemo(() => {
    promptHoldClock();
    const held = new Set<string>();
    let revealAt: number | undefined;
    const now = Date.now();
    const owner = `${deps.props.server?.id ?? "local"}:${conversationOwnerId(deps.props) ?? ""}`;
    const prompt = deps.props.channel ? undefined : deps.props.prompt;
    const closesForMessage = prompt !== undefined && !prompt.detached && prompt.turnId === deps.props.activeTurnId;
    if (waitingQuestion?.owner !== owner) waitingQuestion = undefined;
    if (prompt && closesForMessage) {
      const key = JSON.stringify([prompt.turnId, String(prompt.requestId)]);
      if (waitingQuestion?.key !== key)
        waitingQuestion = {
          key,
          owner,
          turnId: prompt.turnId,
          requestId: String(prompt.requestId),
          at: now,
          closedAt: undefined,
        };
    } else if (prompt) waitingQuestion = undefined;
    else if (waitingQuestion) waitingQuestion.closedAt ??= now;
    const waiting = waitingQuestion;
    if (!waiting) {
      userRowSeenAt.clear();
      return { held, revealAt };
    }
    const question = deps.props.messages.find(
      (message) => message.turnId === waiting.turnId && String(message.questionPrompt?.requestId) === waiting.requestId,
    );
    const rowDone = Boolean(question?.questionPrompt?.resolution);
    const closedLongAgo = waiting.closedAt !== undefined && now - waiting.closedAt >= PROMPT_SEND_HOLD_MS;
    if (!prompt && (rowDone || closedLongAgo)) {
      waitingQuestion = undefined;
      userRowSeenAt.clear();
      return { held, revealAt };
    }
    const rows = [...shownMessages(), ...deps.pendingMessages()].filter((message) => message.author === "you");
    for (const message of rows) {
      if (!userRowSeenAt.has(message.id)) userRowSeenAt.set(message.id, now);
      const seenAt = userRowSeenAt.get(message.id) ?? now;
      const until = seenAt + PROMPT_SEND_HOLD_MS;
      const beforeQuestion =
        question?.createdAt !== undefined && message.createdAt !== undefined && message.createdAt <= question.createdAt;
      if (beforeQuestion || seenAt <= waiting.at || until <= now) continue;
      held.add(message.id);
      revealAt = Math.min(revealAt ?? until, until);
    }
    return { held, revealAt };
  });
  createEffect(
    () => promptHold().revealAt,
    (revealAt) => {
      if (revealAt === undefined) return;
      const timer = setTimeout(() => setPromptHoldClock((tick) => tick + 1), Math.max(0, revealAt - Date.now()));
      return () => clearTimeout(timer);
    },
  );
  const rowArrivals = new Map<string, number>();
  let rowArrivalOwner: string | undefined;
  let rowArrivalsLoaded = false;
  const drawnMessages = createMemo(() => {
    const { held } = promptHold();
    const rows = placeRoutineRunTurns(
      summarizeRoutineRunMessages(shownMessages()),
      routineRunTurns(),
      openRoutineRuns(),
    );
    const pending = deps.pendingMessages();
    const owner = `${deps.props.server?.id ?? "local"}:${conversationOwnerId(deps.props) ?? ""}`;
    if (owner !== rowArrivalOwner) {
      rowArrivalOwner = owner;
      rowArrivals.clear();
      rowArrivalsLoaded = false;
    }
    const known = rows.some((row) => rowArrivals.has(row.id));
    const lastEarlier = rows.findLastIndex((row) => rowArrivals.get(row.id) === 0);
    const appends = rowArrivalsLoaded && pending.length > 0 && (known || rowArrivals.size === 0);
    const now = Date.now();
    rows.forEach((row, index) => {
      if (!rowArrivals.has(row.id)) rowArrivals.set(row.id, appends && index > lastEarlier ? now : 0);
    });
    if (rowArrivals.size > rows.length + ROW_ARRIVALS_SLACK) {
      const shown = new Set(rows.map((row) => row.id));
      for (const id of rowArrivals.keys()) if (!shown.has(id)) rowArrivals.delete(id);
    }
    if (deps.props.loaded) rowArrivalsLoaded = true;
    const placedIds = deps.arrivalPlacedSendIds();
    const placed = pending.filter((message) => placedIds.has(message.id));
    const drawn = [
      ...placePendingByArrival(rows, placed, rowArrivals, deps.ownSendTimes()),
      ...pending.filter((message) => !placedIds.has(message.id)),
    ];
    return held.size === 0 ? drawn : drawn.filter((message) => !held.has(message.id));
  });
  function toggleRoutineRun(marker: RoutineRunToggleMarkerModel): void {
    const key = routineRunToggleKey(marker);
    setOpenRoutineRuns((open) => new Map(open).set(key, marker.expanded !== true));
  }
  const [openActivityGroups, setOpenActivityGroups] = createSignal<ReadonlySet<string>>(new Set());
  function toggleActivityGroup(marker: ActivityGroupMarkerModel): void {
    setOpenActivityGroups((open) => {
      const next = new Set(open);
      if (!next.delete(marker.groupId)) next.add(marker.groupId);
      return next;
    });
  }
  const [openAgentMessages, setOpenAgentMessages] = createSignal<ReadonlySet<string>>(new Set());
  function toggleAgentMessage(messageId: string): void {
    setOpenAgentMessages((open) => {
      const next = new Set(open);
      if (!next.delete(messageId)) next.add(messageId);
      return next;
    });
  }
  const visitUnread = createMemo<{ identity: string; messageId: string | null }>((previous) => {
    const identity = `${deps.props.server?.id ?? "local"}:${conversationOwnerId(deps.props) ?? ""}`;
    const messageId = deps.props.firstUnreadMessageId;
    if (previous?.identity === identity && !messageId) return previous;
    return { identity, messageId };
  });
  const unreadBoundaryMessageId = createMemo(() => {
    const firstUnreadMessageId = visitUnread().messageId;
    if (!firstUnreadMessageId) return firstUnreadMessageId;
    const start = deps.props.messages.findIndex((message) => message.id === firstUnreadMessageId);
    if (start < 0) return firstUnreadMessageId;
    const rows = drawnMessages();
    const meeting = rows.find((row) => row.meetTranscript?.ids.includes(firstUnreadMessageId));
    if (meeting) return meeting.id;
    const index = rows.findIndex((row) => row.id === firstUnreadMessageId);
    const answer = rows[index];
    if (answer?.turnId && isTurnAnswer(answer)) {
      let boundary = answer;
      for (let i = index - 1; i >= 0; i--) {
        const update = rows[i];
        if (update?.itemType !== "commentary" || update.turnId !== answer.turnId) break;
        boundary = update;
      }
      return boundary.id;
    }
    const drawn = new Set(rows.map((message) => message.id));
    return deps.props.messages.slice(start).find((message) => drawn.has(message.id))?.id ?? null;
  });
  const timelineMessages = createMemo(() => {
    const boundaryId = unreadBoundaryMessageId();
    const group = (messages: readonly AgentMessage[]) => {
      const cards = groupRoutineCards(messages, boundaryId);
      const agentMessages = groupAgentMessageMarkers(cards, boundaryId);
      const routines = groupRoutineRunMarkers(agentMessages, boundaryId);
      const skills = groupSkillInstallMarkers(routines, boundaryId);
      return foldActivityRows(skills, openActivityGroups(), boundaryId);
    };
    const state = deps.props.contextState;
    const startedAt =
      state?.agentId === deps.props.agent?.id && state?.threadId === deps.props.agent?.threadId
        ? state?.compaction?.startedAt
        : undefined;
    const messages = markOpenAgentMessages(drawnMessages(), openAgentMessages(), updateAnswers());
    const boundary =
      startedAt === undefined
        ? -1
        : messages.findIndex((message) => message.createdAt && Date.parse(message.createdAt) > startedAt);
    const rows =
      boundary < 0 ? group(messages) : [...group(messages.slice(0, boundary)), ...group(messages.slice(boundary))];
    return expandRoutineRunGroups(rows, messages, routineRunTurns(), openRoutineRuns());
  });
  const rowKey = (message: AgentMessage): string =>
    message.meetTranscript ? message.id : (deps.handedOverRowKeys().get(message.id) ?? message.id);
  const timelineIndexById = createMemo(() => {
    const indexes = new Map<VirtualItem["key"], number>();
    timelineMessages().forEach((message, index) => {
      indexes.set(message.id, index);
      for (const id of message.meetTranscript?.ids ?? []) indexes.set(id, index);
      indexes.set(rowKey(message), index);
      if (message.actionMarker?.kind === "routine-run-cards") {
        for (const run of message.actionMarker.runs) indexes.set(run.id, index);
      }
    });
    timelineMessages().forEach((message, index) => {
      for (const id of groupedMessageIds(message)?.split(" ") ?? []) if (!indexes.has(id)) indexes.set(id, index);
    });
    return indexes;
  });
  const timelineRows = createMemo(() =>
    chatMessages()
      .filter((message) => !message.meetTranscript && message.itemType !== "call-status")
      .map((message) => ({ id: message.id, countable: countableTimelineMessage(message) })),
  );

  function clearNewMessages(): void {
    newMessages = anchorNewMessages(timelineRows());
    setNewMessageCount(0);
  }

  createEffect(
    () => {
      const rows = timelineRows();
      return {
        identity: `${deps.props.server?.id ?? "local"}:${conversationOwnerId(deps.props) ?? ""}`,
        rows,
        length: rows.length,
        lastId: rows.at(-1)?.id,
      };
    },
    ({ identity, rows }) => {
      if (identity !== talliedConversationIdentity) {
        talliedConversationIdentity = identity;
        newMessages = anchorNewMessages(rows);
        setNewMessageCount(0);
        setUsedPageIds(new Set<string>());
        return;
      }
      newMessages = tallyNewMessages(newMessages, rows, deps.sticky.getStickToLatest());
      setNewMessageCount(newMessages.count);
    },
  );

  createEffect(
    () =>
      deps.props.loaded &&
      (timelineMessages().length === 0 || atHistoryBoundary()) &&
      deps.props.hasOlder &&
      !deps.props.loadingOlder &&
      !deps.props.olderError,
    (needsOlderPage) => {
      if (!needsOlderPage) return;
      if (untrack(() => timelineMessages().length) > 0 && !updateHistoryBoundary()) return;
      deps.props.onLoadOlder?.();
    },
  );

  function keepPageDrawn(messageId: string): void {
    if (untrack(usedPageIds).has(messageId)) return;
    setUsedPageIds((ids) => new Set([...ids, messageId]));
  }
  const usedPageIndexes = createMemo(
    () => {
      const indexes = timelineIndexById();
      return [...usedPageIds()].flatMap((id) => indexes.get(id) ?? []);
    },
    { equals: (left, right) => left.length === right.length && left.every((index, at) => index === right[at]) },
  );

  const rowEstimate = untrack(() => deps.props.channel) ? 84 : 128;
  const messageVirtualizer = createChatVirtualizer<HTMLDivElement, HTMLDivElement>({
    count: () => timelineMessages().length,
    getScrollElement: () => deps.elements.scrollElement() ?? null,
    estimateSize: () => rowEstimate,
    getItemKey: (index) => {
      const message = timelineMessages()[index];
      return message ? rowKey(message) : index;
    },
    scrollMargin: virtualScrollMargin,
    keptIndexes: usedPageIndexes,
    stickToLatest: deps.sticky.getStickToLatest,
    followLatest: deps.sticky.followLatest,
    drawLatestFirst: deps.drawLatestFirst,
    onRowsDrawn: deps.sticky.followReaderScroll,
    onChange: (instance) => {
      const first = instance.getVirtualItems()[0];
      if (!first) return;
      firstRenderedIndex = first.index;
      updateHistoryBoundary();
    },
  });

  function updateHistoryBoundary(element = deps.elements.scrollElement()): boolean {
    const followsLatest = deps.sticky.getStickToLatest();
    const firstRow = Math.max(firstRenderedIndex, messageVirtualizer.firstDrawnIndex());
    const reached =
      chatHistoryBoundaryReached(element, firstRow, followsLatest) && (!followsLatest || currentRowsRendered(element));
    setAtHistoryBoundary(reached);
    return reached;
  }

  function currentRowsRendered(element: HTMLElement | undefined): boolean {
    const messages = untrack(timelineMessages);
    if (!element || messages.length === 0) return true;
    const marks = element.querySelectorAll("[data-chat-search-message]");
    const lastId = marks[marks.length - 1]?.getAttribute("data-chat-search-message");
    if (!lastId) return element.querySelector(".virtual-chat-row") !== null;
    return messages.findLastIndex((message) => message.id === lastId) !== -1;
  }

  function oldestMessageNearView(element = deps.elements.scrollElement()): string | undefined {
    if (!element) return undefined;
    const keepFrom = element.getBoundingClientRect().top - element.clientHeight;
    const rows = untrack(timelineMessages);
    const storedIds = new Set(deps.props.messages.map((message) => message.id));
    let first = rows.length;
    for (const row of element.querySelectorAll<HTMLElement>(".virtual-chat-row[data-index]")) {
      const index = Number(row.dataset.index);
      if (Number.isInteger(index) && index < first && row.getBoundingClientRect().bottom > keepFrom) first = index;
    }
    return rows.slice(first).find((message) => storedIds.has(message.id))?.id;
  }

  function updateScrollFade(element = deps.elements.scrollElement()) {
    if (!element) return;
    scrollFades.measure();
    updateHistoryBoundary(element);
    const remaining = element.scrollHeight - element.scrollTop - element.clientHeight;
    setShowScrollToLatest(remaining > 80 && !deps.sticky.getStickToLatest());
    setLatestScrollAt(remaining <= 80 && deps.sticky.getStickToLatest() ? performance.now() : null);
    if (remaining <= 80) clearNewMessages();
  }

  createEffect(
    () =>
      deps.props.loaded &&
      !deps.props.activeTurnId &&
      !deps.props.loadingOlder &&
      !deps.props.discontinuous &&
      !deps.keepsLoadedRows() &&
      !deps.props.messages.slice(-50).some(isMeetSpeech)
        ? latestScrollAt()
        : null,
    (scrolledAt) => {
      if (scrolledAt === null) return;
      const timer = setTimeout(() => {
        if (deps.sticky.getStickToLatest()) {
          deps.props.onRestAtLatest?.(deps.sticky.getStickToLatest, oldestMessageNearView());
        }
      }, LATEST_REST_MS);
      return () => clearTimeout(timer);
    },
  );

  function updateVirtualScrollMargin(): void {
    setVirtualScrollMargin(calculateChatScrollMargin(deps.elements.scrollElement(), deps.elements.virtualRoot()));
  }

  function updateUnreadDividerVisibility(): void {
    if (deps.sticky.getCurrentUnreadCount() === 0) {
      setUnreadDividerVisible(undefined);
      return;
    }
    const scrollElement = deps.elements.scrollElement();
    const unreadMessagesDivider = deps.elements.unreadMessagesDivider();
    setUnreadDividerVisible(
      Boolean(
        scrollElement && unreadMessagesDivider && unreadMessagesDividerIsVisible(scrollElement, unreadMessagesDivider),
      ),
    );
  }

  function scheduleUnreadDividerVisibilityUpdate(): void {
    if (unreadVisibilityFrame !== undefined) return;
    unreadVisibilityFrame = requestAnimationFrame(() => {
      unreadVisibilityFrame = undefined;
      updateUnreadDividerVisibility();
    });
  }

  onCleanup(() => {
    if (unreadVisibilityFrame !== undefined) cancelAnimationFrame(unreadVisibilityFrame);
    unreadVisibilityFrame = undefined;
  });

  async function markUnreadMessages(): Promise<void> {
    if (deps.markingRead()) return;
    const agentId = conversationOwnerId(deps.props);
    const target = agentId ? { agentId, serverId: deps.props.server?.id ?? "local" } : undefined;
    deps.setMarkingRead(true);
    deps.setComposerError(null, target);
    try {
      await deps.props.onMarkRead();
    } catch (error) {
      deps.setComposerError(currentText().errorMessage(error, currentText().t("chat.unread.markReadFailed")), target);
    } finally {
      deps.setMarkingRead(false);
    }
  }

  async function jumpToUnreadMessages(): Promise<void> {
    const scrollElement = deps.elements.scrollElement();
    const unreadMessagesDivider = deps.elements.unreadMessagesDivider();
    if (!scrollElement) return;
    const unreadBoundary = unreadBoundaryMessageId();
    if (!unreadBoundary) {
      if (deps.props.firstUnreadMessageId) await markUnreadMessages();
      return;
    }
    if (!unreadMessagesDivider && deps.props.onOpenSearchMessage) {
      await deps.props.onOpenSearchMessage(unreadBoundary);
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    }
    if (!unreadMessagesDivider) return;
    const divider = unreadMessagesDivider;
    const firstUnreadMessage = divider.nextElementSibling instanceof HTMLElement ? divider.nextElementSibling : divider;
    deps.sticky.setStickToLatest(false);
    scrollToUnreadBoundary(scrollElement, firstUnreadMessage);
    await markUnreadMessages();
    requestAnimationFrame(() => {
      if (!scrollElement) return;
      const settledBoundary = divider.isConnected ? divider : firstUnreadMessage;
      if (settledBoundary.isConnected) {
        scrollToUnreadBoundary(scrollElement, settledBoundary);
      }
    });
  }

  async function jumpToLatestMessage(): Promise<void> {
    const scrollElement = deps.elements.scrollElement();
    if (!scrollElement) return;
    deps.sticky.setStickToLatest(true);
    clearNewMessages();
    if (deps.props.discontinuous) {
      await deps.props.onLoadLatest?.();
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    }
    scrollToLatestMessage(scrollElement);
  }

  return {
    scrollFades,
    shownMessages,
    virtualScrollMargin,
    showScrollToLatest,
    setShowScrollToLatest,
    unreadDividerVisible,
    setUnreadDividerVisible,
    newMessageCount,
    clearNewMessages,
    messageVirtualizer,
    timelineMessages,
    toggleRoutineRun,
    toggleActivityGroup,
    toggleAgentMessage,
    updateAnswers,
    timelineIndexById,
    keepPageDrawn,
    unreadBoundaryMessageId,
    updateScrollFade,
    updateVirtualScrollMargin,
    updateUnreadDividerVisibility,
    scheduleUnreadDividerVisibilityUpdate,
    markUnreadMessages,
    jumpToUnreadMessages,
    jumpToLatestMessage,
  };
}

export function withQuestionContext(
  shown: AgentMessage[],
  messages: readonly AgentMessage[],
  waitingTurnId: string | undefined,
  narration: (thinking: AgentMessage) => AgentMessage[],
): AgentMessage[] {
  const thinkingByTurn = new Map(
    messages.flatMap((message) =>
      message.kind === "thinking" && message.turnId ? [[message.turnId, message] as const] : [],
    ),
  );
  const placed = new Set(shown.map((message) => message.id));
  const contextOf = (turnId: string | undefined, askedAt?: string): AgentMessage | undefined => {
    const thinking = turnId ? thinkingByTurn.get(turnId) : undefined;
    const rows = thinking ? narration(thinking) : [];
    const context =
      askedAt === undefined ? rows.at(-1) : rows.findLast((row) => row.createdAt && row.createdAt <= askedAt);
    if (!context || placed.has(context.id)) return undefined;
    placed.add(context.id);
    return context;
  };
  const rows = shown.flatMap((message) => {
    const context =
      message.questionPrompt?.resolution && message.createdAt
        ? contextOf(message.turnId, message.createdAt)
        : undefined;
    return context ? [context, message] : [message];
  });
  const waitingThinking = waitingTurnId ? thinkingByTurn.get(waitingTurnId) : undefined;
  if (!waitingTurnId || !waitingThinking) return rows;
  const turnText = narration(waitingThinking);
  const since = questionContextStart(messages, waitingTurnId);
  const recent = turnText.filter((row) => !since || !row.createdAt || row.createdAt > since);
  const context = (recent.length > 0 ? recent : turnText.slice(-1)).filter(
    (row, index, all) => !placed.has(row.id) && (index === all.length - 1 || !row.streaming),
  );
  return context.reduce((placedRows, row) => placeInTurn(placedRows, row, waitingTurnId), rows);
}

function questionContextStart(messages: readonly AgentMessage[], turnId: string): string | undefined {
  let start: string | undefined;
  for (const message of messages) {
    const boundary = message.author === "you" || Boolean(message.questionPrompt?.resolution);
    if (message.turnId === turnId && boundary && message.createdAt && (!start || message.createdAt > start))
      start = message.createdAt;
  }
  return start;
}

function placeInTurn(rows: AgentMessage[], row: AgentMessage, turnId: string): AgentMessage[] {
  const writtenAt = row.createdAt;
  const later = writtenAt
    ? rows.findIndex(
        (message) =>
          message.turnId === turnId &&
          message.kind !== "thinking" &&
          message.createdAt !== undefined &&
          message.createdAt > writtenAt,
      )
    : -1;
  const turnEnd = rows.findLastIndex((message) => message.turnId === turnId) + 1;
  const at = later >= 0 ? later : turnEnd > 0 ? turnEnd : rows.length;
  return [...rows.slice(0, at), row, ...rows.slice(at)];
}

function placePendingByArrival(
  rows: AgentMessage[],
  pending: readonly AgentMessage[],
  arrivals: ReadonlyMap<string, number>,
  ownSendTimes: ReadonlyMap<string, number>,
): AgentMessage[] {
  const firstPending = pending[0];
  if (!firstPending) return rows;
  const sentAt = (message: AgentMessage) => Date.parse(message.createdAt ?? "");
  const arrivedAt = (row: AgentMessage) => ownSendTimes.get(row.id) ?? arrivals.get(row.id) ?? 0;
  const firstSentAt = sentAt(firstPending);
  const later = rows.findLastIndex((row) => !(arrivedAt(row) >= firstSentAt)) + 1;
  const laterRows = rows.slice(later);
  const slots = pending.map((message) => {
    const slot = laterRows.findIndex((row) => arrivedAt(row) >= sentAt(message));
    return slot < 0 ? laterRows.length : slot;
  });
  const pendingAt = (slot: number) => pending.filter((_, index) => slots[index] === slot);
  return [
    ...rows.slice(0, later),
    ...laterRows.flatMap((row, slot) => [...pendingAt(slot), row]),
    ...pendingAt(laterRows.length),
  ];
}
