import { createHmac, timingSafeEqual } from "node:crypto";
import { type FileHandle, mkdir, open, readdir, readFile, rm, stat } from "node:fs/promises";
import { join } from "node:path";
import { Effect, Schema } from "effect";

const JOURNAL_SIGNATURE_CONTEXT = "openbot-signal-auth-event-v1.";
const JOURNAL_BUCKET_MILLISECONDS = 5 * 60_000;
const JOURNAL_KEEP_MILLISECONDS = 15 * 60_000;
const JOURNAL_FILE_BYTES_LIMIT = 32 * 1024 * 1024;
const JOURNAL_FILE_PREFIX = "auth-events-";
const JOURNAL_FILE_SUFFIX = ".journal";

const JournalLine = Schema.Struct({ at: Schema.Number, body: Schema.String, mac: Schema.String });
const decodeJournalLine = Schema.decodeUnknownOption(Schema.fromJsonString(JournalLine));

export interface AuthEventJournalRead {
  readonly complete: boolean;
  readonly bodies: readonly string[];
}

interface WaitingAppend {
  readonly body: string;
  readonly done: (stored: boolean) => void;
}

interface OpenJournalFile {
  readonly bucket: number;
  readonly handle: FileHandle;
}

function journalMac(secret: string, at: number, body: string): Buffer {
  return createHmac("sha256", secret).update(`${JOURNAL_SIGNATURE_CONTEXT}${at}.`).update(body).digest();
}

function bucketOf(at: number): number {
  return Math.floor(at / JOURNAL_BUCKET_MILLISECONDS) * JOURNAL_BUCKET_MILLISECONDS;
}

function fileBucket(name: string): number | null {
  if (!name.startsWith(JOURNAL_FILE_PREFIX) || !name.endsWith(JOURNAL_FILE_SUFFIX)) return null;
  const bucket = Number(name.slice(JOURNAL_FILE_PREFIX.length).split("-")[0]);
  return Number.isSafeInteger(bucket) ? bucket : null;
}

async function writeAll(file: FileHandle, bytes: Buffer): Promise<void> {
  let rest = bytes;
  while (rest.length > 0) {
    const { bytesWritten } = await file.write(rest);
    rest = rest.subarray(bytesWritten);
  }
}

async function syncDirectory(directory: string): Promise<void> {
  const handle = await open(directory, "r");
  try {
    await handle.sync();
  } finally {
    await handle.close();
  }
}

function missingDirectory(error: unknown): boolean {
  return error instanceof Error && "code" in error && error.code === "ENOENT";
}

export class AuthEventJournal {
  readonly #directory: string;
  readonly #secret: string;
  readonly #writer: string;
  readonly #now: () => number;
  #file: OpenJournalFile | null = null;
  #waiting: WaitingAppend[] = [];
  #writing: Promise<void> | null = null;

  constructor(directory: string, secret: string, now: () => number = Date.now) {
    this.#directory = directory;
    this.#secret = secret;
    this.#now = now;
    this.#writer = `${process.pid}-${now()}`;
  }

  readonly append = (body: string): Effect.Effect<boolean> =>
    Effect.promise(
      () =>
        new Promise<boolean>((done) => {
          this.#waiting.push({ body, done });
          this.#writing ??= this.#drain();
        }),
    );

  readonly read = (since: number): Effect.Effect<AuthEventJournalRead> =>
    Effect.tryPromise(() => this.#read(since)).pipe(
      Effect.catch(() => Effect.succeed<AuthEventJournalRead>({ complete: false, bodies: [] })),
    );

  readonly close = (): Effect.Effect<void> =>
    Effect.promise(async () => {
      await this.#writing;
      const file = this.#file;
      this.#file = null;
      await file?.handle.close().catch(() => undefined);
    });

  async #drain(): Promise<void> {
    while (this.#waiting.length > 0) {
      const batch = this.#waiting;
      this.#waiting = [];
      const stored = await this.#write(batch).then(
        () => true,
        () => false,
      );
      for (const waiting of batch) waiting.done(stored);
    }
    this.#writing = null;
  }

  async #write(batch: readonly WaitingAppend[]): Promise<void> {
    const at = this.#now();
    const handle = await this.#handle(bucketOf(at));
    const lines = batch.map(({ body }) =>
      JSON.stringify({ at, body, mac: journalMac(this.#secret, at, body).toString("base64url") }),
    );
    try {
      await writeAll(handle, Buffer.from(`\n${lines.join("\n")}`));
      await handle.datasync();
    } catch (error) {
      await this.#closeFile();
      throw error;
    }
  }

  async #handle(bucket: number): Promise<FileHandle> {
    if (this.#file?.bucket === bucket) return this.#file.handle;
    await this.#closeFile();
    await mkdir(this.#directory, { recursive: true, mode: 0o700 });
    const handle = await open(
      join(this.#directory, `${JOURNAL_FILE_PREFIX}${bucket}-${this.#writer}${JOURNAL_FILE_SUFFIX}`),
      "a",
      0o600,
    );
    try {
      await syncDirectory(this.#directory);
    } catch (error) {
      await handle.close().catch(() => undefined);
      throw error;
    }
    this.#file = { bucket, handle };
    await this.#prune(bucket).catch(() => undefined);
    return handle;
  }

  async #closeFile(): Promise<void> {
    const file = this.#file;
    this.#file = null;
    await file?.handle.close().catch(() => undefined);
  }

  async #prune(current: number): Promise<void> {
    for (const name of await readdir(this.#directory)) {
      const bucket = fileBucket(name);
      if (bucket === null || bucket >= current) continue;
      if (bucket + JOURNAL_BUCKET_MILLISECONDS + JOURNAL_KEEP_MILLISECONDS > current) continue;
      await rm(join(this.#directory, name), { force: true });
    }
  }

  async #read(since: number): Promise<AuthEventJournalRead> {
    let names: string[];
    try {
      names = await readdir(this.#directory);
    } catch (error) {
      if (missingDirectory(error)) return { complete: true, bodies: [] };
      throw error;
    }
    let complete = true;
    const entries: { at: number; body: string }[] = [];
    for (const name of names) {
      const bucket = fileBucket(name);
      if (bucket === null || bucket + JOURNAL_BUCKET_MILLISECONDS <= since) continue;
      const path = join(this.#directory, name);
      if ((await stat(path)).size > JOURNAL_FILE_BYTES_LIMIT) {
        complete = false;
        continue;
      }
      for (const text of (await readFile(path, "utf8")).split("\n")) {
        const line = decodeJournalLine(text);
        if (line._tag === "None" || line.value.at < since) continue;
        const expected = journalMac(this.#secret, line.value.at, line.value.body);
        const actual = Buffer.from(line.value.mac, "base64url");
        if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) continue;
        entries.push({ at: line.value.at, body: line.value.body });
      }
    }
    entries.sort((first, second) => first.at - second.at);
    return { complete, bodies: entries.map(({ body }) => body) };
  }
}
