import { createEffect, createSignal } from "solid-js";

export const IMAGE_LOAD_RETRY_DELAYS_MS: readonly number[] = [1_000, 3_000, 10_000];

const RETRIED_URL_LIMIT = 100;
const retriedUrls = new Set<string>();

export function markImageLoadRetried(url: string): void {
  retriedUrls.delete(url);
  retriedUrls.add(url);
  for (const oldest of retriedUrls) {
    if (retriedUrls.size <= RETRIED_URL_LIMIT) break;
    retriedUrls.delete(oldest);
  }
}

export function createImageLoadRetry(url: () => string | null | undefined) {
  const [attempt, setAttempt] = createSignal(0);
  const [waiting, setWaiting] = createSignal(false);
  createEffect(url, () => {
    setAttempt(0);
    setWaiting(false);
  });
  createEffect(
    () => (waiting() ? attempt() : null),
    (current) => {
      if (current === null) return;
      const timer = setTimeout(() => {
        setWaiting(false);
        setAttempt(current + 1);
      }, IMAGE_LOAD_RETRY_DELAYS_MS[current]);
      return () => clearTimeout(timer);
    },
  );
  return {
    attempt,
    waiting,
    failed(): boolean {
      if (retriedUrls.has(url() ?? "") || IMAGE_LOAD_RETRY_DELAYS_MS[attempt()] === undefined) return false;
      setWaiting(true);
      return true;
    },
  };
}
