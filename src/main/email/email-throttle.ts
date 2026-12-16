const FIRST_COOLDOWN_MS = 60_000;
const LAST_COOLDOWN_MS = 15 * 60_000;

interface Cooldown {
  until: number;
  next: number;
}

export class EmailThrottle {
  readonly #accounts = new Map<string, Cooldown>();
  readonly #changed: () => void;

  constructor(changed: () => void = () => {}) {
    this.#changed = changed;
  }

  hit(accountId: string, hintMs: number): void {
    const now = Date.now();
    const current = this.#accounts.get(accountId);
    if (current && current.until > now) return;
    const wait = Math.min(Math.max(current?.next ?? FIRST_COOLDOWN_MS, hintMs), LAST_COOLDOWN_MS);
    this.#accounts.set(accountId, { until: now + wait, next: Math.min(wait * 2, LAST_COOLDOWN_MS) });
    this.#changed();
  }

  remaining(accountId: string): number {
    const current = this.#accounts.get(accountId);
    return current ? Math.max(0, current.until - Date.now()) : 0;
  }

  cooling(accountId: string): boolean {
    return this.remaining(accountId) > 0;
  }

  until(accountId: string): number | null {
    return this.cooling(accountId) ? (this.#accounts.get(accountId)?.until ?? null) : null;
  }

  passed(accountId: string): void {
    const current = this.#accounts.get(accountId);
    if (!current || current.until > Date.now()) return;
    this.#accounts.delete(accountId);
    this.#changed();
  }

  forget(accountId: string): void {
    if (this.#accounts.delete(accountId)) this.#changed();
  }
}
