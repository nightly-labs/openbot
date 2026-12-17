import { type ReactNode, useLayoutEffect, useState, useSyncExternalStore } from "react";

export interface ElementSlotStore {
  get: () => ReactNode;
  set: (element: ReactNode) => void;
  subscribe: (listener: () => void) => () => void;
}

function createElementSlot(initial: ReactNode): ElementSlotStore {
  let current = initial;
  const listeners = new Set<() => void>();
  return {
    get: () => current,
    set: (element) => {
      if (element === current) return;
      current = element;
      for (const listener of [...listeners]) listener();
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

export function useElementSlot(element: ReactNode): ElementSlotStore {
  const [slot] = useState(() => createElementSlot(element));
  useLayoutEffect(() => slot.set(element));
  return slot;
}

export function ElementSlot({ slot }: { slot: ElementSlotStore }) {
  return useSyncExternalStore(slot.subscribe, slot.get);
}
