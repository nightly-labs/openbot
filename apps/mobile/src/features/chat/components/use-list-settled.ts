import { type LegendListRef, useAdaptiveRender } from "@legendapp/list/react-native";
import { createContext, type RefObject, useContext, useEffect, useState } from "react";

export function useListSettled(): boolean {
  const light = useAdaptiveRender() === "light";
  const [settled, setSettled] = useState(!light);
  if (settled || light) return settled;
  setSettled(true);
  return true;
}

export const PreviewListContext = createContext<RefObject<LegendListRef | null> | null>(null);
const PREVIEW_INTERVAL_MS = 250;
const PREVIEW_MAX_TRAVEL = 16;

export function usePreviewReady() {
  const listRef = useContext(PreviewListContext);
  const light = useAdaptiveRender() === "light";
  const [ready, setReady] = useState(!listRef);
  useEffect(() => {
    if (ready || light) return;
    const list = listRef?.current;
    if (!list) {
      setReady(true);
      return;
    }
    let position = list.getState().scroll;
    const timer = setInterval(() => {
      const current = list.getState().scroll;
      if (Math.abs(current - position) < PREVIEW_MAX_TRAVEL) {
        clearInterval(timer);
        setReady(true);
      }
      position = current;
    }, PREVIEW_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [light, listRef, ready]);
  return ready;
}
