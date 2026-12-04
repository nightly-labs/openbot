export const PERSISTENT_SESSION_EXPIRES_AT = 8_640_000_000_000_000;
export const SESSION_IDLE_TIMEOUT_MS = 180 * 24 * 60 * 60_000;
export const SESSION_ACTIVITY_UPDATE_INTERVAL_MS = 6 * 60 * 60_000;

const DAY_MS = 24 * 60 * 60_000;

export function laterUtcDay(earlier: number | null, later: number): boolean {
  return earlier === null || Math.floor(later / DAY_MS) > Math.floor(earlier / DAY_MS);
}
