import { useCallback, useEffect, useRef, useState } from "react";
import type { LayoutChangeEvent } from "react-native";

const ACTIVITY_HOLD_MS = 260;
const NO_ROWS: readonly never[] = [];

export function useActivityPresence<T>(
  rows: readonly T[],
  enterLater = false,
  holdMs: number = ACTIVITY_HOLD_MS,
): readonly T[] {
  const held = useRef(rows);
  const drawn = useRef(false);
  const live = rows.length > 0;
  const [released, setReleased] = useState(!live);
  useEffect(() => {
    if (live) held.current = rows;
  });
  useEffect(() => {
    if (live) {
      setReleased(false);
      return;
    }
    const timer = setTimeout(() => setReleased(true), holdMs);
    return () => clearTimeout(timer);
  }, [live, holdMs]);
  const presented = live || released ? rows : held.current;
  const shown = enterLater && !drawn.current ? NO_ROWS : presented;
  useEffect(() => {
    drawn.current = shown.length > 0;
  });
  return shown;
}

export function useHeldActivitySpace(active: boolean, holdUntilChanged: string | null) {
  const [measured, setMeasured] = useState(0);
  const [wasActive, setWasActive] = useState(active);
  const [held, setHeld] = useState<{ until: string | null; height: number } | null>(null);
  if (wasActive !== active) {
    setWasActive(active);
    setHeld(active ? null : { until: holdUntilChanged, height: measured });
    if (active) setMeasured(0);
  }
  const onLayout = useCallback(
    (event: LayoutChangeEvent) => {
      if (active) setMeasured(event.nativeEvent.layout.height);
    },
    [active],
  );
  const minHeight = !active && held?.until === holdUntilChanged ? held.height : 0;
  return { minHeight, onLayout };
}
