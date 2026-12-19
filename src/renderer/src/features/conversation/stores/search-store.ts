import type { AgentMessage } from "@openbot/ui/data";
import { createEffect, createMemo, createSignal, flush, onCleanup } from "solid-js";
import type { ChatSearchMatch } from "../chat-search";
import { clearChatSearchHighlights, findChatSearchMatches, renderChatSearchHighlights } from "../chat-search";
import type { ChatSearchPage, ConversationProps } from "../conversation-types";

export interface SearchStoreDeps {
  props: Pick<ConversationProps, "onSearchMessages" | "onOpenSearchMessage" | "missingMessageReferences">;
  messages: () => readonly Pick<AgentMessage, "id" | "body" | "items" | "createdAt">[];
  chatSearchOpen: () => boolean;
  chatSearchQuery: () => string;
  activeChatSearchIndex: () => number;
  scrollElement: () => HTMLElement | undefined;
  revealMatch: () => void;
  setChatSearchOpen: (open: boolean) => void;
  setChatSearchQuery: (query: string) => void;
  chatSearchMatches: () => ChatSearchMatch[];
  setChatSearchMatches: (matches: ChatSearchMatch[]) => void;
  chatSearchMessageIds: () => string[];
  setChatSearchMessageIds: (ids: string[]) => void;
  setActiveChatSearchIndex: (update: number | ((current: number) => number)) => void;
}

export function createSearchStore(deps: SearchStoreDeps) {
  let chatSearchInput: HTMLInputElement | undefined;
  let chatSearchReturnFocus: HTMLElement | undefined;
  let pendingReturnFocus: { frame: number; element: HTMLElement } | undefined;

  let chatSearchFrame: number | undefined;
  let revealedMessageId: string | undefined;

  const matchMessageId = (match: ChatSearchMatch | undefined) => match?.message.dataset.chatSearchMessage;

  function openSearchResult(messageId: string): void {
    const drawn = deps
      .scrollElement()
      ?.querySelector<HTMLElement>(`[data-chat-search-message="${CSS.escape(messageId)}"]`);
    if (drawn) revealSearchMessage(drawn);
    else void deps.props.onOpenSearchMessage?.(messageId);
  }

  function revealSearchMessage(message: HTMLElement): void {
    revealedMessageId = message.dataset.chatSearchMessage;
    deps.revealMatch();
    message.scrollIntoView({
      behavior: "instant",
      block: "center",
      inline: "nearest",
    });
  }

  const searchMessages = createMemo(() => deps.props.onSearchMessages);
  const remoteQuery = createMemo(() => {
    if (!deps.chatSearchOpen() || !searchMessages()) return "";
    const query = deps.chatSearchQuery();
    return query.trim() ? query : "";
  });

  const [attempt, setAttempt] = createSignal(0);
  const [status, setStatus] = createSignal<"searching" | "failed" | "more" | "complete">("complete");
  const historyHits = new Map<string, string>();
  const drawnHits = new Map<string, string>();
  const drawnIds = new Set<string>();

  function publishHits() {
    const previousId = deps.chatSearchMessageIds()[deps.activeChatSearchIndex()];
    const missing = deps.props.missingMessageReferences;
    const hits = new Map(drawnHits);
    for (const [id, createdAt] of historyHits) {
      if (missing?.[id] || (drawnIds.has(id) && !drawnHits.has(id))) historyHits.delete(id);
      else if (!drawnIds.has(id)) hits.set(id, createdAt);
    }
    const ids = [...hits].sort(([, a], [, b]) => b.localeCompare(a)).map(([id]) => id);
    const kept = previousId ? ids.indexOf(previousId) : -1;
    const index = ids.length ? Math.max(0, kept) : -1;
    deps.setChatSearchMessageIds(ids);
    deps.setActiveChatSearchIndex(index);
    const selected = ids[index];
    if (selected && selected !== previousId && !drawnIds.has(selected)) openSearchResult(selected);
  }

  function addHistory(page: ChatSearchPage) {
    historyHits.clear();
    for (const { id, createdAt } of page.messages) historyHits.set(id, createdAt ?? "");
    publishHits();
    setStatus(page.total > page.messages.length ? "more" : "complete");
  }

  function updateDrawnHits(root: HTMLElement, matches: ChatSearchMatch[]) {
    const dates = new Map(deps.messages().map((message) => [message.id, message.createdAt]));
    drawnIds.clear();
    drawnHits.clear();
    for (const row of root.querySelectorAll<HTMLElement>("[data-chat-search-message]")) {
      const id = row.dataset.chatSearchMessage;
      if (!id) continue;
      drawnIds.add(id);
    }
    for (const match of matches.toReversed()) {
      const id = matchMessageId(match);
      if (id) drawnHits.set(id, dates.get(id) ?? "");
    }
    publishHits();
  }

  function retry() {
    chatSearchInput?.focus();
    setAttempt((value) => value + 1);
  }

  createEffect(
    () => ({ query: remoteQuery(), attempt: attempt(), search: searchMessages() }),
    ({ query, search }, previous) => {
      if (query !== previous?.query) {
        historyHits.clear();
        drawnHits.clear();
        drawnIds.clear();
        deps.setChatSearchMessageIds([]);
        if (search) {
          deps.setChatSearchMatches([]);
          deps.setActiveChatSearchIndex(-1);
          revealedMessageId = undefined;
        }
      }
      setStatus(query ? "searching" : "complete");
      if (!query || !search) return;
      let cancelled = false;
      const timer = setTimeout(() => {
        void search(query)
          .then((page) => {
            if (!cancelled) addHistory(page);
          })
          .catch(() => {
            if (!cancelled) setStatus("failed");
          });
      }, 150);
      return () => {
        cancelled = true;
        clearTimeout(timer);
      };
    },
  );

  createEffect(
    () => {
      const open = deps.chatSearchOpen();
      const query = deps.chatSearchQuery();
      return {
        open,
        query,
        remote: Boolean(searchMessages()),
        messageSignature:
          open && query.trim()
            ? deps
                .messages()
                .map((message) => `${message.id}:${message.body}:${message.items?.join("\u0000") ?? ""}`)
                .join("\u0001")
            : "",
      };
    },
    ({ open, query, remote }, previous) => {
      if (chatSearchFrame !== undefined) cancelAnimationFrame(chatSearchFrame);
      const queryChanged = query !== previous?.query;
      if (!open || !query.trim()) {
        revealedMessageId = undefined;
        deps.setChatSearchMatches([]);
        deps.setActiveChatSearchIndex(-1);
        clearChatSearchHighlights();
        return;
      }
      chatSearchFrame = requestAnimationFrame(() => {
        chatSearchFrame = undefined;
        const scrollElement = deps.scrollElement();
        if (!scrollElement) return;
        const previousMatches = deps.chatSearchMatches();
        const matches = findChatSearchMatches(scrollElement, query);
        deps.setChatSearchMatches(matches);
        if (remote) {
          updateDrawnHits(scrollElement, matches);
          return;
        }
        deps.setActiveChatSearchIndex((current) => {
          if (matches.length === 0) return -1;
          if (queryChanged || current < 0) {
            const previousMessageId = matchMessageId(previousMatches[current]);
            const keptIndex = previousMessageId
              ? matches.findIndex((match) => matchMessageId(match) === previousMessageId)
              : -1;
            return Math.max(keptIndex, 0);
          }
          return Math.min(current, matches.length - 1);
        });
      });
    },
  );

  createEffect(
    () => ({
      open: deps.chatSearchOpen(),
      matches: deps.chatSearchMatches(),
      activeIndex: deps.activeChatSearchIndex(),
      messageIds: deps.chatSearchMessageIds(),
      remote: Boolean(searchMessages()),
    }),
    ({ open, matches, activeIndex, messageIds, remote }) => {
      if (!open) return;
      const renderedIndex = remote
        ? matches.findIndex((match) => matchMessageId(match) === messageIds[activeIndex])
        : activeIndex;
      renderChatSearchHighlights(matches, renderedIndex);
      const match = matches[renderedIndex];
      if (!match || matchMessageId(match) === revealedMessageId) return;
      revealSearchMessage(match.message);
    },
  );

  onCleanup(() => {
    if (chatSearchFrame !== undefined) cancelAnimationFrame(chatSearchFrame);
    clearChatSearchHighlights();
  });

  function openChatSearch(): void {
    if (pendingReturnFocus) {
      cancelAnimationFrame(pendingReturnFocus.frame);
      chatSearchReturnFocus = pendingReturnFocus.element;
      pendingReturnFocus = undefined;
    } else if (!deps.chatSearchOpen() && document.activeElement instanceof HTMLElement) {
      chatSearchReturnFocus = document.activeElement;
    }
    deps.setChatSearchOpen(true);
    flush();
    if (chatSearchInput?.isConnected) focusChatSearchInput();
    else requestAnimationFrame(focusChatSearchInput);
  }

  function focusChatSearchInput(): void {
    chatSearchInput?.focus();
    chatSearchInput?.select();
  }

  function closeChatSearch(restoreFocus = true): void {
    deps.setChatSearchOpen(false);
    deps.setChatSearchQuery("");
    deps.setChatSearchMatches([]);
    deps.setChatSearchMessageIds([]);
    deps.setActiveChatSearchIndex(-1);
    clearChatSearchHighlights();
    const returnFocus = chatSearchReturnFocus;
    if (restoreFocus && returnFocus?.isConnected) {
      const frame = requestAnimationFrame(() => {
        pendingReturnFocus = undefined;
        returnFocus.focus();
      });
      pendingReturnFocus = { frame, element: returnFocus };
    }
    chatSearchReturnFocus = undefined;
  }

  function moveChatSearch(direction: 1 | -1): void {
    const remoteIds = deps.chatSearchMessageIds();
    const remote = Boolean(searchMessages());
    const total = remote ? remoteIds.length : deps.chatSearchMatches().length;
    if (total === 0) return;
    revealedMessageId = undefined;
    const matches = deps.chatSearchMatches();
    deps.setActiveChatSearchIndex((current) => {
      const next = (current + direction + total) % total;
      if (remote) {
        const messageId = remoteIds[next];
        if (messageId) openSearchResult(messageId);
      }
      const unchangedLocalMatch = next === current && !remote ? matches[next] : undefined;
      if (unchangedLocalMatch) revealSearchMessage(unchangedLocalMatch.message);
      return next;
    });
  }

  const setChatSearchInputElement = (element: HTMLInputElement) => {
    chatSearchInput = element;
  };

  return {
    status,
    retry,
    openChatSearch,
    closeChatSearch,
    moveChatSearch,
    setChatSearchInputElement,
  };
}
