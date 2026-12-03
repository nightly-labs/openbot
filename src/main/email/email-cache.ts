import type { MailboxObject } from "imapflow";

const SEPARATOR = "\u001f";

export class BoundedCache<V> {
  readonly #entries = new Map<string, V>();
  readonly #limit: number;

  constructor(limit: number) {
    this.#limit = limit;
  }

  get(key: string): V | undefined {
    const value = this.#entries.get(key);
    if (value === undefined) return undefined;
    this.#entries.delete(key);
    this.#entries.set(key, value);
    return value;
  }

  set(key: string, value: V): void {
    this.#entries.delete(key);
    this.#entries.set(key, value);
    for (const oldest of this.#entries.keys()) {
      if (this.#entries.size <= this.#limit) break;
      this.#entries.delete(oldest);
    }
  }

  dropAccount(accountId: string): void {
    const prefix = `${accountId}${SEPARATOR}`;
    for (const key of [...this.#entries.keys()]) if (key.startsWith(prefix)) this.#entries.delete(key);
  }

  clear(): void {
    this.#entries.clear();
  }
}

export interface MessageCacheScope {
  readonly accountId: string;
  readonly folderPath: string;
}

export function mailboxKey(scope: MessageCacheScope, mailbox: MailboxObject): string {
  return validityKey(scope, String(mailbox.uidValidity));
}

export function validityKey(scope: MessageCacheScope, uidValidity: string): string {
  return [scope.accountId, scope.folderPath, uidValidity].join(SEPARATOR);
}

export function scopedKey(scope: MessageCacheScope, parts: readonly (string | number)[]): string {
  return [scope.accountId, scope.folderPath, ...parts].join(SEPARATOR);
}

export function messageKey(mailbox: string, uid: number): string {
  return `${mailbox}${SEPARATOR}${uid}`;
}
