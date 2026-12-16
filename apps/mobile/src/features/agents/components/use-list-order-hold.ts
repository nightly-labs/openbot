import { useRef, useState } from "react";
import type { GestureResponderEvent } from "react-native";
import { keepSidebarItemOrder, type MobileSidebarItem } from "@/features/workspace/model/sidebar-layout";

export interface ListOrderHold {
  holds: () => boolean;
  defer: () => void;
  cancel: () => void;
  onTouchStart: () => void;
  onTouchEnd: (event: GestureResponderEvent) => void;
  onScrollBeginDrag: () => void;
  onScrollEndDrag: () => void;
  onMomentumScrollBegin: () => void;
  onMomentumScrollEnd: () => void;
}

function createListOrderHold(release: () => void): ListOrderHold {
  let touching = false;
  let scrolling = false;
  let gliding = false;
  let deferred = false;
  const releaseDeferred = () => {
    if (touching || scrolling || gliding || !deferred) return;
    deferred = false;
    release();
  };
  return {
    holds: () => touching || scrolling || gliding,
    defer() {
      deferred = true;
    },
    cancel() {
      touching = false;
      scrolling = false;
      gliding = false;
      releaseDeferred();
    },
    onTouchStart() {
      touching = true;
      gliding = false;
    },
    onTouchEnd(event) {
      if (event.nativeEvent.touches.length > 0) return;
      touching = false;
      releaseDeferred();
    },
    onScrollBeginDrag() {
      scrolling = true;
    },
    onScrollEndDrag() {
      scrolling = false;
      releaseDeferred();
    },
    onMomentumScrollBegin() {
      gliding = true;
    },
    onMomentumScrollEnd() {
      gliding = false;
      releaseDeferred();
    },
  };
}

interface ShownOrder {
  sorted: readonly MobileSidebarItem[];
  released: number;
  items: MobileSidebarItem[];
}

export type ListDrag = "live" | "frozen" | null;

export function useListOrderHold(
  sorted: MobileSidebarItem[],
  drag: ListDrag,
): { hold: ListOrderHold; items: MobileSidebarItem[] } {
  const [released, setReleased] = useState(0);
  const [hold] = useState(() => createListOrderHold(() => setReleased((count) => count + 1)));
  const shown = useRef<ShownOrder | null>(null);
  const previous = shown.current;
  if (previous && drag === "frozen") return { hold, items: previous.items };
  if (previous?.sorted !== sorted || previous.released !== released) {
    const held = previous && drag === null && hold.holds() ? previous.items : null;
    if (held) hold.defer();
    shown.current = { sorted, released, items: held ? keepSidebarItemOrder(held, sorted) : sorted };
  }
  return { hold, items: shown.current?.items ?? sorted };
}
