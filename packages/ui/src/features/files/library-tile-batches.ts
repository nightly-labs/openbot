import { createEffect, createSignal, flush } from "solid-js";

const FIRST_TILES = 24;
const LEAST_MORE_TILES = 24;
const MOST_MORE_TILES = 200;
const BATCH_BUDGET_MS = 8;
const IDLE_WAIT_MS = 50;

function whenIdle(run: () => void): () => void {
  if (typeof requestIdleCallback === "function") {
    const handle = requestIdleCallback(run, { timeout: IDLE_WAIT_MS });
    return () => cancelIdleCallback(handle);
  }
  const handle = setTimeout(run, 0);
  return () => clearTimeout(handle);
}

function nextBatchSize(msPerTile: number): number {
  return Math.min(MOST_MORE_TILES, Math.max(LEAST_MORE_TILES, Math.floor(BATCH_BUDGET_MS / msPerTile)));
}

export function createLibraryTileBatches(total: () => number, view: () => unknown) {
  const [limit, setLimit] = createSignal(FIRST_TILES);
  let msPerTile = BATCH_BUDGET_MS / LEAST_MORE_TILES;
  createEffect(view, () => {
    setLimit(FIRST_TILES);
  });
  createEffect(
    () => (limit() < total() ? limit() : null),
    (shown) =>
      shown === null
        ? undefined
        : whenIdle(() => {
            const more = nextBatchSize(msPerTile);
            const started = performance.now();
            setLimit(shown + more);
            flush();
            msPerTile = Math.max(0.01, (performance.now() - started) / more);
          }),
  );
  return limit;
}
