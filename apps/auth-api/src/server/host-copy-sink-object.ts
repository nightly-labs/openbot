import { DurableObject } from "cloudflare:workers";
import { type ActivityRow, copyActivity } from "./activity-truth";
import { HOST_COPY_WINDOW_MS } from "./host-copy-sink-shard";
import { hostD1WriteTruth, withHostD1Truth } from "./host-d1";
import type { HostTruthOutboxRow } from "./host-truth-object";
import { copyHostTruthGroups, type OutboxFlush } from "./host-truth-outbox";
import { observedD1 } from "./observed-d1";
import type { WorkerBindings } from "./types";

const HOST_COPY_WINDOW_ROWS = 1_000;

interface Waiting<Row, Result> {
  readonly rows: readonly Row[];
  readonly done: (result: Result) => void;
}

interface CopyWindowWork<Row, Result> {
  readonly windowMs: () => number;
  readonly write: (waiting: readonly Waiting<Row, Result>[]) => Promise<void>;
  readonly keepAlive: (work: Promise<void>) => void;
}

class CopyWindow<Row, Result> {
  readonly #work: CopyWindowWork<Row, Result>;
  #waiting: Waiting<Row, Result>[] = [];
  #waitingRows = 0;
  #timer: ReturnType<typeof setTimeout> | null = null;

  constructor(work: CopyWindowWork<Row, Result>) {
    this.#work = work;
  }

  add(rows: readonly Row[]): Promise<Result> {
    const result = new Promise<Result>((done) => {
      this.#waiting.push({ rows, done });
    });
    this.#waitingRows += rows.length;
    if (this.#waitingRows >= HOST_COPY_WINDOW_ROWS) this.#flushNow();
    else this.#timer ??= setTimeout(() => this.#flushNow(), this.#work.windowMs());
    return result;
  }

  #flushNow(): void {
    if (this.#timer !== null) clearTimeout(this.#timer);
    this.#timer = null;
    const waiting = this.#waiting.splice(0);
    this.#waitingRows = 0;
    if (waiting.length === 0) return;
    this.#work.keepAlive(this.#work.write(waiting));
  }
}

export class HostCopySink extends DurableObject<WorkerBindings> {
  readonly #hosts = new CopyWindow<HostTruthOutboxRow, OutboxFlush>({
    windowMs: () => this.windowMs(),
    write: (waiting) => this.#writeHosts(waiting),
    keepAlive: (work) => this.ctx.waitUntil(work),
  });
  readonly #activity = new CopyWindow<ActivityRow, boolean>({
    windowMs: () => this.windowMs(),
    write: (waiting) => this.#writeActivity(waiting),
    keepAlive: (work) => this.ctx.waitUntil(work),
  });

  copy(rows: readonly HostTruthOutboxRow[]): Promise<OutboxFlush> {
    return this.#hosts.add(rows);
  }

  activity(rows: readonly ActivityRow[]): Promise<boolean> {
    return this.#activity.add(rows);
  }

  protected windowMs(): number {
    return HOST_COPY_WINDOW_MS;
  }

  async #writeHosts(waiting: readonly Waiting<HostTruthOutboxRow, OutboxFlush>[]): Promise<void> {
    const together = await withHostD1Truth(this.env, () =>
      copyHostTruthGroups(
        observedD1(this.env.DB),
        waiting.map((copy) => copy.rows),
        Date.now(),
        this.#hostTruth(),
      ),
    );
    const isolate = waiting.length > 1 && together.some((flush) => !flush.copied);
    for (const [index, copy] of waiting.entries()) {
      const flushed = isolate ? await this.#copyHostAlone(copy.rows) : together[index];
      copy.done(flushed ?? { copied: false });
    }
  }

  async #copyHostAlone(rows: readonly HostTruthOutboxRow[]): Promise<OutboxFlush | undefined> {
    const [flushed] = await withHostD1Truth(this.env, () =>
      copyHostTruthGroups(observedD1(this.env.DB), [rows], Date.now(), this.#hostTruth()),
    );
    return flushed;
  }

  #hostTruth(): D1Database | undefined {
    return hostD1WriteTruth(this.env) ?? undefined;
  }

  async #writeActivity(waiting: readonly Waiting<ActivityRow, boolean>[]): Promise<void> {
    const together = await copyActivity(
      this.env.DB,
      waiting.flatMap((copy) => copy.rows),
    );
    const isolate = waiting.length > 1 && !together;
    for (const copy of waiting) copy.done(isolate ? await copyActivity(this.env.DB, copy.rows) : together);
  }
}
