import { Effect } from "effect";

const WAKE_TIMEOUT_MS = 2_000;
const WAKE_POLL_MS = 100;

export interface MacScreen {
  locked: () => boolean;
  wake: () => void;
}

export const macScreenStaysLocked = Effect.fn("macScreenStaysLocked")(function* (screen: MacScreen) {
  if (!screen.locked()) return false;
  screen.wake();
  for (let waitedMs = 0; waitedMs < WAKE_TIMEOUT_MS; waitedMs += WAKE_POLL_MS) {
    yield* Effect.sleep(WAKE_POLL_MS);
    if (!screen.locked()) return false;
  }
  return true;
});
