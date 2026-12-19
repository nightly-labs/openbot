const MAX_RETRY_AFTER_MS = 5 * 60_000;

export function accountRetryAfterMs(status: number | undefined, seconds: string | null | undefined): number {
  if (status !== 429 && status !== 500 && status !== 503) return 0;
  if (!seconds || !/^\d+$/u.test(seconds)) return 0;
  return Math.min(Number(seconds) * 1_000, MAX_RETRY_AFTER_MS);
}
