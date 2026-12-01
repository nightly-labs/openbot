import { Effect } from "effect";
import { type BillingError, type BillingOperationError, billingCall } from "./billing-errors";
import type { WalletColumn } from "./credit-grants";

const DAY_MS = 24 * 60 * 60 * 1_000;
export const CREDIT_BALANCE_SNAPSHOT_LAG_MS = 7 * DAY_MS;
const FOLD_WINDOWS_PER_TICK = 7;

const SNAPSHOT_THROUGH_SQL = "COALESCE((SELECT through_at FROM credit_balance_snapshot_state WHERE id = 1), 0)";

export function ledgerTenthsSql(column: WalletColumn, idParam: string): string {
  return `(COALESCE((SELECT ledger_tenths FROM credit_balance_snapshots WHERE ${column} = ${idParam}), 0)
    + (SELECT COALESCE(SUM(amount_tenths), 0) FROM credit_ledger
        WHERE ${column} = ${idParam} AND created_at >= ${SNAPSHOT_THROUGH_SQL}))`;
}

function foldWalletSql(column: WalletColumn): string {
  const other: WalletColumn = column === "user_id" ? "server_id" : "user_id";
  return `INSERT INTO credit_balance_snapshots(${column}, ${other}, ledger_tenths)
    SELECT ${column}, NULL, SUM(amount_tenths) FROM credit_ledger
     WHERE ${column} IS NOT NULL AND created_at >= ?1 AND created_at < ?2 AND ${SNAPSHOT_THROUGH_SQL} = ?1
     GROUP BY ${column}
    ON CONFLICT(${column}) WHERE ${column} IS NOT NULL
    DO UPDATE SET ledger_tenths = credit_balance_snapshots.ledger_tenths + excluded.ledger_tenths`;
}

const ADVANCE_SQL = `INSERT INTO credit_balance_snapshot_state(id, through_at)
  SELECT 1, ?2 WHERE ${SNAPSHOT_THROUGH_SQL} = ?1
  ON CONFLICT(id) DO UPDATE SET through_at = excluded.through_at WHERE through_at = ?1`;

function startOfDay(at: number): number {
  return Math.floor(at / DAY_MS) * DAY_MS;
}

export class CreditBalanceSnapshots {
  readonly #billing: D1Database;
  readonly #now: () => number;

  constructor(billing: D1Database, now: () => number) {
    this.#billing = billing;
    this.#now = now;
  }

  readonly fold = Effect.fn("CreditBalanceSnapshots.fold")(function* (
    this: CreditBalanceSnapshots,
  ): Effect.fn.Return<number, BillingError | BillingOperationError> {
    const target = startOfDay(this.#now() - CREDIT_BALANCE_SNAPSHOT_LAG_MS);
    let folded = 0;
    while (folded < FOLD_WINDOWS_PER_TICK) {
      const state = yield* billingCall(() =>
        this.#billing
          .prepare(
            `SELECT ${SNAPSHOT_THROUGH_SQL} AS through_at,
                    CASE WHEN ${SNAPSHOT_THROUGH_SQL} = 0 THEN (SELECT MIN(created_at) FROM credit_ledger) END AS first_at`,
          )
          .first<{ through_at: number; first_at: number | null }>(),
      );
      const through = state?.through_at ?? 0;
      if (through >= target) break;
      const start = through > 0 ? through : state?.first_at == null ? null : startOfDay(state.first_at);
      if (start === null) break;
      const next = Math.min(start + DAY_MS, target);
      if (next <= through) break;
      const [, , advanced] = yield* billingCall(() =>
        this.#billing.batch([
          this.#billing.prepare(foldWalletSql("user_id")).bind(through, next),
          this.#billing.prepare(foldWalletSql("server_id")).bind(through, next),
          this.#billing.prepare(ADVANCE_SQL).bind(through, next),
        ]),
      );
      if ((advanced?.meta.changes ?? 0) === 0) break;
      folded += 1;
    }
    return folded;
  }).bind(this);
}
