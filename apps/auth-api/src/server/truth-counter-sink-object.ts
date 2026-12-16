import { DurableObject } from "cloudflare:workers";
import {
  TRUTH_COUNTER_SINK_FLUSH_MS,
  type TruthCounterTable,
  type TruthCounts,
  truthCounterStatement,
} from "./truth-counters";
import type { WorkerBindings } from "./types";

const RETRY_CAP_MS = 15 * 60_000;
const RETRY_TRIES = 8;

interface Bucket {
  readonly table: TruthCounterTable;
  readonly day: string;
  readonly counts: Map<string, number>;
}

interface SentBucket {
  readonly key: string;
  readonly table: TruthCounterTable;
  readonly day: string;
  readonly counts: Readonly<Record<string, number>>;
}

function retryDelay(failures: number): number {
  const base = Math.min(RETRY_CAP_MS, TRUTH_COUNTER_SINK_FLUSH_MS * 2 ** (failures - 1));
  return Math.round(base / 2 + Math.random() * (base / 2));
}

export class TruthCounterSink extends DurableObject<WorkerBindings> {
  #buckets = new Map<string, Bucket>();
  #alarmSet = false;
  #failures = 0;

  async add(table: TruthCounterTable, day: string, counts: TruthCounts): Promise<void> {
    if (!this.#alarmSet) {
      await this.ctx.storage.setAlarm(Date.now() + TRUTH_COUNTER_SINK_FLUSH_MS);
      this.#alarmSet = true;
    }
    const key = `${table}:${day}`;
    const bucket = this.#buckets.get(key) ?? { table, day, counts: new Map<string, number>() };
    this.#buckets.set(key, bucket);
    for (const [kind, count] of Object.entries(counts)) {
      bucket.counts.set(kind, (bucket.counts.get(kind) ?? 0) + count);
    }
  }

  override async alarm(): Promise<void> {
    const sent: SentBucket[] = [...this.#buckets].map(([key, { table, day, counts }]) => ({
      key,
      table,
      day,
      counts: Object.fromEntries(counts),
    }));
    if (sent.length === 0) {
      this.#alarmSet = false;
      return;
    }
    const database = this.env.DB;
    const written = await database
      .batch(sent.map(({ table, day, counts }) => truthCounterStatement(database, table, day, counts)))
      .then(
        () => true,
        () => false,
      );
    if (!written) return await this.#retryLater();
    this.#failures = 0;
    for (const { key, counts } of sent) this.#subtract(key, counts);
    if (this.#buckets.size === 0) {
      this.#alarmSet = false;
      return;
    }
    await this.ctx.storage.setAlarm(Date.now() + TRUTH_COUNTER_SINK_FLUSH_MS);
  }

  async #retryLater(): Promise<void> {
    this.#failures += 1;
    console.error("Truth counters could not be written to D1.", { failures: this.#failures });
    if (this.#failures >= RETRY_TRIES) {
      this.#failures = 0;
      this.#alarmSet = false;
      return;
    }
    await this.ctx.storage.setAlarm(Date.now() + retryDelay(this.#failures));
  }

  #subtract(key: string, counts: Readonly<Record<string, number>>): void {
    const bucket = this.#buckets.get(key);
    if (!bucket) return;
    for (const [kind, count] of Object.entries(counts)) {
      const left = (bucket.counts.get(kind) ?? 0) - count;
      if (left > 0) bucket.counts.set(kind, left);
      else bucket.counts.delete(kind);
    }
    if (bucket.counts.size === 0) this.#buckets.delete(key);
  }
}
