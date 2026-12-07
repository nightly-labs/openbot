import type { DatabaseSync } from "node:sqlite";

const MAX_KEPT_COMMIT_DURATIONS = 10_000;
let commitDurations: number[] = [];
const commitObservers = new WeakMap<DatabaseSync, () => void>();

export function observeCommits(db: DatabaseSync, observer: () => void): void {
  commitObservers.set(db, observer);
}

export function drainCommitDurations(): number[] {
  const drained = commitDurations;
  commitDurations = [];
  return drained;
}

function beginTransaction(db: DatabaseSync): void {
  db.exec("BEGIN IMMEDIATE");
}

function commitTransaction(db: DatabaseSync): void {
  const startedAt = performance.now();
  db.exec("COMMIT");
  if (commitDurations.length < MAX_KEPT_COMMIT_DURATIONS) commitDurations.push(performance.now() - startedAt);
  commitObservers.get(db)?.();
}

export function withTransaction<T>(db: DatabaseSync, work: () => T): T {
  const nested = db.isTransaction;
  if (nested) db.exec("SAVEPOINT openbot_savepoint");
  else beginTransaction(db);
  try {
    const result = work();
    if (nested) db.exec("RELEASE openbot_savepoint");
    else commitTransaction(db);
    return result;
  } catch (error) {
    rollback(db, nested);
    throw error;
  }
}

export async function withTransactionAsync<T>(db: DatabaseSync, work: () => Promise<T>): Promise<T> {
  beginTransaction(db);
  try {
    const result = await work();
    commitTransaction(db);
    return result;
  } catch (error) {
    rollback(db, false);
    throw error;
  }
}

function rollback(db: DatabaseSync, nested: boolean): void {
  if (!db.isTransaction) return;
  db.exec(nested ? "ROLLBACK TO openbot_savepoint; RELEASE openbot_savepoint" : "ROLLBACK");
}
