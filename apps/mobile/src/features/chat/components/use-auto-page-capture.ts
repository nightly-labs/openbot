import { useRef, useState } from "react";

const HOLD_MS = 800;
const STILL_SHIFT = 0.04;
const NEXT_PAGE_SHIFT = 0.2;

function cornerShift(next: readonly number[][], previous: readonly number[][]) {
  const [[ax = 0, ay = 0] = [], , [cx = 0, cy = 0] = []] = previous;
  const size = Math.hypot(cx - ax, cy - ay);
  if (size <= 0 || next.length !== 4 || previous.length !== 4) return Number.POSITIVE_INFINITY;
  let shift = 0;
  for (const [index, [x = 0, y = 0]] of next.entries()) {
    const [px = 0, py = 0] = previous[index] ?? [];
    shift = Math.max(shift, Math.hypot(x - px, y - py));
  }
  return shift / size;
}

export function useAutoPageCapture(capture: () => void) {
  const steady = useRef<{ corners: readonly number[][]; since: number } | null>(null);
  const captured = useRef<readonly number[][] | null>(null);
  const [waitingForNextPage, setWaitingForNextPage] = useState(false);

  function release() {
    captured.current = null;
    setWaitingForNextPage(false);
  }

  function reset() {
    steady.current = null;
    release();
  }

  function track(corners: readonly number[][], canCapture: boolean) {
    if (corners.length !== 4) {
      steady.current = null;
      if (captured.current) release();
      return;
    }
    if (captured.current) {
      if (cornerShift(corners, captured.current) < NEXT_PAGE_SHIFT) return;
      release();
    }
    const now = Date.now();
    if (!steady.current || cornerShift(corners, steady.current.corners) > STILL_SHIFT) {
      steady.current = { corners, since: now };
      return;
    }
    if (!canCapture || now - steady.current.since < HOLD_MS) return;
    steady.current = null;
    captured.current = corners;
    setWaitingForNextPage(true);
    capture();
  }

  return { reset, track, waitingForNextPage };
}
