import { createEffect, createSignal } from "solid-js";

export const IMAGE_LOAD_RETRY_DELAYS_MS: readonly number[] = [1_000, 3_000, 10_000];

export function createImageLoadRetry(url: () => string | null | undefined) {
  const [attempt, setAttempt] = createSignal(0);
  const [waiting, setWaiting] = createSignal(false);
  let givenUp: string | null = null;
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
    giveUp(address: string): void {
      givenUp = address;
    },
    failed(): boolean {
      if (url() === givenUp || IMAGE_LOAD_RETRY_DELAYS_MS[attempt()] === undefined) return false;
      setWaiting(true);
      return true;
    },
  };
}
