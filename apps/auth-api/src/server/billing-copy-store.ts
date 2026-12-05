export interface BillingWallet {
  readonly balance_tenths: number;
  readonly welcome_tenths: number;
  readonly expiring_tenths: number;
  readonly expiring_at: number | null;
  readonly welcome_issued: number;
}

export interface BillingCopySnapshot {
  readonly readAt: number;
  readonly wallet: BillingWallet;
}

export type BillingCopySync = "written" | "refreshed" | "confirmed" | "older" | "unsure";

export type BillingCopyState = "missing" | "stale" | "old" | "changed" | "expired" | "valid";

export interface BillingCopyRead {
  readonly state: BillingCopyState;
  readonly readAt: number | null;
  readonly wallet: BillingWallet | null;
}

export interface BillingCopyReadInput {
  readonly now: number;
  readonly maxAgeMs: number;
  readonly changedAt: number | null;
}

type CopyRow = {
  balance_tenths: number;
  welcome_tenths: number;
  expiring_tenths: number;
  expiring_at: number | null;
  welcome_issued: number;
  read_at: number;
  stale_at: number | null;
};

const READ_AT_REFRESH_MS = 60_000;
const COPY_EXISTS = "SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'billing_copy'";
const COPY_SCHEMA = `CREATE TABLE IF NOT EXISTS billing_copy (
  slot INTEGER PRIMARY KEY CHECK (slot = 1),
  balance_tenths INTEGER NOT NULL,
  welcome_tenths INTEGER NOT NULL,
  expiring_tenths INTEGER NOT NULL,
  expiring_at INTEGER,
  welcome_issued INTEGER NOT NULL,
  read_at INTEGER NOT NULL,
  stale_at INTEGER
)`;
const COPY_ROW = `SELECT balance_tenths, welcome_tenths, expiring_tenths, expiring_at, welcome_issued, read_at, stale_at
  FROM billing_copy WHERE slot = 1`;
const UPSERT_COPY = `INSERT INTO billing_copy(
  slot, balance_tenths, welcome_tenths, expiring_tenths, expiring_at, welcome_issued, read_at, stale_at
) VALUES (1, ?, ?, ?, ?, ?, ?, ?)
ON CONFLICT(slot) DO UPDATE SET balance_tenths = excluded.balance_tenths, welcome_tenths = excluded.welcome_tenths,
  expiring_tenths = excluded.expiring_tenths, expiring_at = excluded.expiring_at,
  welcome_issued = excluded.welcome_issued, read_at = excluded.read_at, stale_at = excluded.stale_at`;
const MARK_STALE = "UPDATE billing_copy SET stale_at = ?1 WHERE slot = 1 AND (stale_at IS NULL OR stale_at < ?1)";

function sameWallet(left: BillingWallet, right: BillingWallet): boolean {
  return (
    left.balance_tenths === right.balance_tenths &&
    left.welcome_tenths === right.welcome_tenths &&
    left.expiring_tenths === right.expiring_tenths &&
    left.expiring_at === right.expiring_at &&
    left.welcome_issued === right.welcome_issued
  );
}

function walletOf(row: CopyRow): BillingWallet {
  return {
    balance_tenths: row.balance_tenths,
    welcome_tenths: row.welcome_tenths,
    expiring_tenths: row.expiring_tenths,
    expiring_at: row.expiring_at,
    welcome_issued: row.welcome_issued,
  };
}

function copyState(row: CopyRow, knownAt: number, input: BillingCopyReadInput): Exclude<BillingCopyState, "missing"> {
  if (row.stale_at !== null) return "stale";
  if (input.changedAt !== null && input.changedAt >= knownAt) return "changed";
  if (input.now - knownAt > input.maxAgeMs) return "old";
  if (row.expiring_at !== null && input.now >= row.expiring_at) return "expired";
  return "valid";
}

export class BillingCopyStore {
  readonly #storage: DurableObjectStorage;
  #exists: boolean | null = null;
  #confirmedAt = 0;

  constructor(storage: DurableObjectStorage) {
    this.#storage = storage;
  }

  #tableExists(): boolean {
    this.#exists ??= this.#storage.sql.exec(COPY_EXISTS).toArray().length > 0;
    return this.#exists;
  }

  #row(): CopyRow | null {
    if (!this.#tableExists()) return null;
    return this.#storage.sql.exec<CopyRow>(COPY_ROW).toArray()[0] ?? null;
  }

  #knownAt(row: CopyRow): number {
    return Math.max(row.read_at, this.#confirmedAt);
  }

  sync(snapshot: BillingCopySnapshot): BillingCopySync {
    const row = this.#row();
    if (row) {
      const knownAt = this.#knownAt(row);
      if (snapshot.readAt < knownAt) return "older";
      if (snapshot.readAt === knownAt)
        return sameWallet(walletOf(row), snapshot.wallet) ? "older" : this.#unsure(knownAt);
    }
    const staleAt = row?.stale_at != null && row.stale_at >= snapshot.readAt ? row.stale_at : null;
    const unchanged = row !== null && staleAt === row.stale_at && sameWallet(walletOf(row), snapshot.wallet);
    if (row !== null && unchanged && snapshot.readAt - row.read_at < READ_AT_REFRESH_MS) {
      this.#confirmedAt = snapshot.readAt;
      return "confirmed";
    }
    this.#storage.transactionSync(() => {
      if (!this.#tableExists()) {
        this.#storage.sql.exec(COPY_SCHEMA);
        this.#exists = true;
      }
      const wallet = snapshot.wallet;
      this.#storage.sql.exec(
        UPSERT_COPY,
        wallet.balance_tenths,
        wallet.welcome_tenths,
        wallet.expiring_tenths,
        wallet.expiring_at,
        wallet.welcome_issued,
        snapshot.readAt,
        staleAt,
      );
    });
    this.#confirmedAt = snapshot.readAt;
    return unchanged ? "refreshed" : "written";
  }

  read(input: BillingCopyReadInput): BillingCopyRead {
    const row = this.#row();
    if (!row) return { state: "missing", readAt: null, wallet: null };
    const knownAt = this.#knownAt(row);
    return { state: copyState(row, knownAt, input), readAt: knownAt, wallet: walletOf(row) };
  }

  #unsure(at: number): BillingCopySync {
    this.markStale(at);
    return "unsure";
  }

  markStale(at: number): void {
    if (this.#tableExists()) this.#storage.sql.exec(MARK_STALE, at);
  }
}
