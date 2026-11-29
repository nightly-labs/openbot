import {
  REMOTE_RETRY_COOLDOWN_MAX_MS,
  REMOTE_RETRY_COOLDOWN_MS,
  REMOTE_RETRY_DELAYS_MS,
} from "@openbot/team-client/remote-recovery";

const RECONNECT_JITTER = 0.2;

export type ReconnectTimers = (run: () => void, delayMs: number) => () => void;

const browserTimers: ReconnectTimers = (run, delayMs) => {
  const timer = setTimeout(run, delayMs);
  return () => clearTimeout(timer);
};

export function reconnectDelayMs(tries: number, random: () => number = Math.random): number {
  const fast = REMOTE_RETRY_DELAYS_MS[tries];
  if (fast !== undefined) return fast;
  const cooldowns = tries - REMOTE_RETRY_DELAYS_MS.length;
  const cooldown = Math.min(REMOTE_RETRY_COOLDOWN_MS * 2 ** cooldowns, REMOTE_RETRY_COOLDOWN_MAX_MS);
  return Math.round(cooldown * (1 + RECONNECT_JITTER * random()));
}

export function createReconnectLoop(options: {
  connectAgain(hostId: string, connected: () => void): Promise<void>;
  retryable(error: unknown): boolean;
  fail(hostId: string, error: unknown): void;
  timers?: ReconnectTimers;
  random?: () => number;
}) {
  const timers = options.timers ?? browserTimers;
  let generation = 0;
  let tries = 0;
  let running = false;
  let cancelTimer: (() => void) | null = null;

  function clearTimer() {
    cancelTimer?.();
    cancelTimer = null;
  }

  function later(hostId: string) {
    const delayMs = reconnectDelayMs(tries, options.random);
    tries += 1;
    clearTimer();
    cancelTimer = timers(() => {
      cancelTimer = null;
      void reconnect(hostId);
    }, delayMs);
  }

  async function reconnect(hostId: string) {
    if (running || cancelTimer) return;
    running = true;
    const current = generation;
    try {
      await options.connectAgain(hostId, () => {
        if (current === generation) tries = 0;
      });
    } catch (error) {
      if (current !== generation) return;
      if (options.retryable(error)) later(hostId);
      else options.fail(hostId, error);
    } finally {
      running = false;
    }
  }

  function reset() {
    clearTimer();
    tries = 0;
  }

  function stop() {
    generation += 1;
    reset();
  }

  function networkRestored(hostId: string | null) {
    if (!cancelTimer || !hostId) return;
    reset();
    void reconnect(hostId);
  }

  return { reconnect, reset, stop, networkRestored };
}
