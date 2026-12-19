import { AccountLive } from "../src/server/account-live-object";
import type { WorkerBindings } from "../src/server/types";

interface WrittenRows {
  readonly rowsWritten: number;
}

const MINIFLARE_TABLE_PREFIX = "__miniflare_";
const cursors = new WeakMap<DurableObjectState, WrittenRows[]>();
const kvWrites = new WeakMap<DurableObjectState, { count: number }>();

function measureKvWrites(ctx: DurableObjectState): void {
  const written = { count: 0 };
  const kv = ctx.storage.kv;
  const put = kv.put.bind(kv);
  const remove = kv.delete.bind(kv);
  kv.put = (key, value) => {
    written.count += 1;
    put(key, value);
  };
  kv.delete = (key) => {
    const deleted = remove(key);
    if (deleted) written.count += 1;
    return deleted;
  };
  kvWrites.set(ctx, written);
}

export function measureRows(ctx: DurableObjectState): void {
  const opened: WrittenRows[] = [];
  const sql = ctx.storage.sql;
  const exec = sql.exec.bind(sql);
  function measuredExec<T extends Record<string, SqlStorageValue>>(
    query: string,
    ...bindings: SqlStorageValue[]
  ): SqlStorageCursor<T> {
    const cursor = exec<T>(query, ...bindings);
    if (!query.includes(MINIFLARE_TABLE_PREFIX)) opened.push(cursor);
    return cursor;
  }
  sql.exec = measuredExec;
  cursors.set(ctx, opened);
  measureKvWrites(ctx);
}

export function measuredQueries(ctx: DurableObjectState): number {
  return cursors.get(ctx)?.length ?? -1;
}

export function measuredRowsWritten(ctx: DurableObjectState): number {
  const opened = cursors.get(ctx);
  const kv = kvWrites.get(ctx)?.count ?? 0;
  return opened ? opened.reduce((rows, cursor) => rows + cursor.rowsWritten, kv) : -1;
}

export class MeasuredAccountLive extends AccountLive {
  constructor(ctx: DurableObjectState, env: WorkerBindings) {
    measureRows(ctx);
    super(ctx, env);
  }

  rowsWritten(): number {
    return measuredRowsWritten(this.ctx);
  }
}
