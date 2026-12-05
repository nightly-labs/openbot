import type { ProviderAccountsReload } from "@openbot/contracts/team-protocol/provider-accounts-events-v1";

const RELOAD_DEBOUNCE = 1_000;
const RETRY_DELAY_LIMIT = 30_000;
const PARTIAL_FAILURES_BEFORE_FULL = 3;
const RETRIES_BEFORE_IDLE = 6;

export function joinedReload(
  pending: ProviderAccountsReload | null,
  next: ProviderAccountsReload,
): ProviderAccountsReload {
  if (pending === null) return next;
  if (pending === "all" || next === "all") return "all";
  return [...new Set([...pending, ...next])];
}

export function accountReloadDelay(failures: number): number {
  if (failures === 0) return RELOAD_DEBOUNCE;
  return Math.min(RELOAD_DEBOUNCE * 2 ** (failures - 1), RETRY_DELAY_LIMIT);
}

export interface AccountReloadsOptions {
  load: (reload: ProviderAccountsReload) => Promise<boolean>;
  delay?: (failures: number) => number;
}

export function createAccountReloads({ load, delay = accountReloadDelay }: AccountReloadsOptions) {
  let session = 0;
  let pending: ProviderAccountsReload | null = null;
  let running: Promise<void> | null = null;
  let fullLoaded = false;
  let failures = 0;
  let retrying = false;
  let timer: ReturnType<typeof setTimeout> | undefined;

  function stopWaiting(): void {
    clearTimeout(timer);
    timer = undefined;
    retrying = false;
  }

  function wait(after: number): void {
    stopWaiting();
    retrying = after > 0;
    timer = setTimeout(() => {
      timer = undefined;
      retrying = false;
      next();
    }, delay(after));
  }

  function run(reload: ProviderAccountsReload): Promise<void> {
    stopWaiting();
    const current = session;
    const wanted = fullLoaded && failures < PARTIAL_FAILURES_BEFORE_FULL ? reload : "all";
    const attempt = load(wanted).then(
      (applied) => {
        if (current !== session) return;
        failures = 0;
        if (applied && wanted === "all") fullLoaded = true;
      },
      (error) => {
        if (current === session) {
          failures += 1;
          pending = joinedReload(pending, wanted);
        }
        throw error;
      },
    );
    const settled = attempt.catch(() => undefined);
    running = settled;
    void settled.then(() => {
      if (running !== settled) return;
      running = null;
      if (current !== session || pending === null) return;
      if (failures < RETRIES_BEFORE_IDLE) wait(failures);
    });
    return attempt;
  }

  function next(): void {
    if (running || retrying || pending === null) return;
    const reload = pending;
    pending = null;
    void run(reload).catch(() => undefined);
  }

  function changed(parts: ProviderAccountsReload): void {
    pending = joinedReload(pending, parts);
    next();
  }

  function schedule(): void {
    pending = "all";
    if (!running && !retrying) wait(0);
  }

  function reconnected(): void {
    fullLoaded = false;
    failures = 0;
    stopWaiting();
    changed("all");
  }

  async function refresh(): Promise<void> {
    const current = session;
    while (running) await running;
    if (current !== session) return;
    pending = null;
    return run("all");
  }

  function restart(): Promise<void> {
    stop();
    return run("all");
  }

  function stop(): void {
    session += 1;
    stopWaiting();
    pending = null;
    running = null;
    fullLoaded = false;
    failures = 0;
  }

  return { changed, schedule, reconnected, refresh, restart, stop };
}
