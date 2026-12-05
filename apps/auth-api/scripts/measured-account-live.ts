import { AccountLive } from "../src/server/account-live-object";
import type { WorkerBindings } from "../src/server/types";

interface WrittenRows {
  readonly rowsWritten: number;
}

const MINIFLARE_TABLE_PREFIX = "__miniflare_";
const cursors = new WeakMap<DurableObjectState, WrittenRows[]>();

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
}

export function measuredRowsWritten(ctx: DurableObjectState): number {
  const opened = cursors.get(ctx);
  return opened ? opened.reduce((rows, cursor) => rows + cursor.rowsWritten, 0) : -1;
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
