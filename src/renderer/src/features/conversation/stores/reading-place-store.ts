import type { AgentMessage } from "@openbot/ui/data";
import type { VirtualItem } from "@tanstack/virtual-core";
import { createEffect, onCleanup, untrack } from "solid-js";
import { type ChatReadingPlace, chatReadingPlaces } from "../reading-places";

const ROW_WAIT_FRAMES = 30;

export interface ReadingPlaceStoreDeps {
  identity: () => string;
  loaded: () => boolean;
  covered: () => boolean;
  messageFocusPending: () => boolean;
  unreadBoundaryMessageId: () => string | null;
  newestMessageId: () => string | null;
  scrollElement: () => HTMLDivElement | undefined;
  timelineMessages: () => readonly AgentMessage[];
  timelineIndexById: () => ReadonlyMap<VirtualItem["key"], number>;
  scrollToIndex: (index: number) => void;
  followsLatest: () => boolean;
  leaveLatest: () => void;
  placed: (element: HTMLDivElement) => void;
}

function rowTop(element: HTMLElement, row: HTMLElement): number {
  return row.getBoundingClientRect().top - element.getBoundingClientRect().top;
}

export function createReadingPlaceStore(deps: ReadingPlaceStoreDeps) {
  let shownIdentity: string | undefined;
  let shownCovered = false;
  let placeToRestore: ChatReadingPlace | undefined;
  let restoreFrame: number | undefined;

  function cancelRestore(): void {
    if (restoreFrame !== undefined) cancelAnimationFrame(restoreFrame);
    restoreFrame = undefined;
  }
  onCleanup(cancelRestore);

  function remember(element: HTMLElement): void {
    const identity = shownIdentity;
    if (identity === undefined || identity !== untrack(deps.identity) || placeToRestore) return;
    if (untrack(deps.covered) || !untrack(deps.loaded)) return;
    if (deps.followsLatest()) {
      chatReadingPlaces.write(identity, undefined);
      return;
    }
    const rows = untrack(deps.timelineMessages);
    for (const row of element.querySelectorAll<HTMLElement>(".virtual-chat-row[data-index]")) {
      const offset = rowTop(element, row);
      const rowId = rows[Number(row.dataset.index)]?.id;
      if (offset + row.offsetHeight <= 0 || !rowId) continue;
      chatReadingPlaces.write(identity, { rowId, offset, newestMessageId: untrack(deps.newestMessageId) });
      return;
    }
  }

  function restore(place: ChatReadingPlace, frame: number, settling: boolean): void {
    restoreFrame = requestAnimationFrame(() => {
      restoreFrame = undefined;
      const element = deps.scrollElement();
      const index = untrack(deps.timelineIndexById).get(place.rowId);
      if (placeToRestore !== place) return;
      if (!element || index === undefined || frame > ROW_WAIT_FRAMES) {
        placeToRestore = undefined;
        return;
      }
      deps.leaveLatest();
      const row = element.querySelector<HTMLElement>(`.virtual-chat-row[data-index="${index}"]`);
      if (!row) {
        deps.scrollToIndex(index);
        restore(place, frame + 1, settling);
        return;
      }
      element.scrollTop += rowTop(element, row) - place.offset;
      deps.placed(element);
      if (settling) placeToRestore = undefined;
      else restore(place, frame + 1, true);
    });
  }

  createEffect(
    () => ({
      identity: deps.identity(),
      covered: deps.covered(),
      focusing: deps.messageFocusPending(),
      ready: deps.loaded() && deps.timelineMessages().length > 0,
      unread: deps.unreadBoundaryMessageId() !== null,
      indexes: deps.timelineIndexById(),
    }),
    ({ identity, covered, focusing, ready, unread, indexes }) => {
      const uncovered = shownCovered && !covered;
      shownCovered = covered;
      if (identity !== shownIdentity || uncovered) {
        shownIdentity = identity;
        cancelRestore();
        placeToRestore = chatReadingPlaces.read(identity);
      }
      if (focusing) {
        cancelRestore();
        placeToRestore = undefined;
        return;
      }
      const place = placeToRestore;
      if (!place || covered || !ready || restoreFrame !== undefined) return;
      if (unread || !indexes.has(place.rowId) || place.newestMessageId !== untrack(deps.newestMessageId)) {
        placeToRestore = undefined;
        return;
      }
      restore(place, 0, false);
    },
  );

  function readerMoved(): void {
    if (!placeToRestore || untrack(deps.loaded)) return;
    cancelRestore();
    placeToRestore = undefined;
  }

  return { remember, readerMoved };
}
