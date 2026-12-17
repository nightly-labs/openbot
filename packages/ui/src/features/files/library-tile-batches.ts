import { createEffect, createSignal } from "solid-js";

const FIRST_TILES = 24;
const MORE_TILES = 40;
const IDLE_WAIT_MS = 50;

function whenIdle(run: () => void): () => void {
  if (typeof requestIdleCallback === "function") {
    const handle = requestIdleCallback(run, { timeout: IDLE_WAIT_MS });
    return () => cancelIdleCallback(handle);
  }
  const handle = setTimeout(run, 0);
  return () => clearTimeout(handle);
}

export function createLibraryTileBatches(total: () => number, view: () => unknown) {
  const [limit, setLimit] = createSignal(FIRST_TILES);
  createEffect(view, () => {
    setLimit(FIRST_TILES);
  });
  createEffect(
    () => (limit() < total() ? limit() : null),
    (shown) => (shown === null ? undefined : whenIdle(() => setLimit(shown + MORE_TILES))),
  );
  return limit;
}
