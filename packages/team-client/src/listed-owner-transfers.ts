import type { OwnerTransfer } from "@openbot/contracts/owner-transfer";

function transferKey(transfers: readonly OwnerTransfer[]): string {
  return transfers
    .map((transfer) => transfer.transferId)
    .sort()
    .join(",");
}

export class ListedOwnerTransfers {
  readonly #now: () => number;
  #listed: readonly OwnerTransfer[] | null = null;
  #hostsListed = false;

  constructor(now: () => number = () => Date.now()) {
    this.#now = now;
  }

  record(transfers: readonly OwnerTransfer[] | null): boolean {
    const before = this.#listed;
    this.#listed = transfers;
    this.#hostsListed = true;
    if (transfers === null) return before !== null;
    return before === null || transferKey(before) !== transferKey(transfers);
  }

  hostsListed(): boolean {
    return this.#hostsListed;
  }

  listsTransfers(): boolean {
    return this.#listed !== null;
  }

  key(): string | null {
    return this.#listed === null ? null : transferKey(this.#listed);
  }

  live(): OwnerTransfer[] | null {
    const listed = this.#listed;
    if (listed === null) return null;
    const now = this.#now();
    return listed.filter((transfer) => transfer.expiresAt > now);
  }

  settle(transferId: string): void {
    if (this.#listed === null) return;
    this.#listed = this.#listed.filter((transfer) => transfer.transferId !== transferId);
  }

  clear(): void {
    this.#listed = null;
    this.#hostsListed = false;
  }
}
