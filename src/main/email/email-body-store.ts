import { createHash } from "node:crypto";
import { mkdir, readdir, readFile, rm, stat, utimes } from "node:fs/promises";
import { join } from "node:path";
import { isEmailMessage } from "@openbot/contracts/ipc";
import { isDynamicRecord, isNumber, isString } from "@openbot/contracts/runtime-values";
import { Effect, Semaphore } from "effect";
import { writeFileAtomically } from "../../backend/atomic-json-file";
import type { SecretStorageCipher } from "../secret-storage-cipher";
import type { ReadMessage } from "./email-read";

const BODY_FORMAT = 1;
const BODY_FILE_LIMIT = 2_000;
const BODY_BYTES_LIMIT = 256 * 1024 * 1024;
const PRUNE_EVERY_WRITES = 100;
const BODY_EXTENSION = ".bin";

interface StoredBody {
  path: string;
  size: number;
  at: number;
}

function hashed(value: string): string {
  return createHash("sha256").update(value).digest("hex").slice(0, 32);
}

function isReadMessage(value: unknown): value is ReadMessage {
  return (
    isDynamicRecord(value) &&
    isEmailMessage(value.message) &&
    (value.messageId === null || isString(value.messageId)) &&
    isNumber(value.at)
  );
}

function decodeBody(value: unknown, key: string): ReadMessage | null {
  if (!isDynamicRecord(value) || value.format !== BODY_FORMAT || value.key !== key) return null;
  return isReadMessage(value.body) ? value.body : null;
}

function listFiles(directory: string): Effect.Effect<string[]> {
  return Effect.tryPromise(() => readdir(directory)).pipe(Effect.orElseSucceed((): string[] => []));
}

export class EmailBodyStore {
  readonly #root: string;
  readonly #cipher: SecretStorageCipher;
  readonly #writes = Semaphore.makeUnsafe(1);
  readonly #gone = new Set<string>();
  #closed = false;
  #writesUntilPrune = 0;

  constructor(options: { directory: string; cipher: SecretStorageCipher }) {
    this.#root = options.directory;
    this.#cipher = options.cipher;
  }

  #accountDirectory(accountId: string): string {
    return join(this.#root, hashed(accountId));
  }

  #path(accountId: string, key: string): string {
    return join(this.#accountDirectory(accountId), `${hashed(key)}${BODY_EXTENSION}`);
  }

  read(accountId: string, key: string): Effect.Effect<ReadMessage | null> {
    const path = this.#path(accountId, key);
    return Effect.suspend(() => {
      if (!this.#cipher.canPersist()) return Effect.succeed(null);
      return Effect.tryPromise(() => readFile(path)).pipe(
        Effect.flatMap((sealed) =>
          Effect.try((): unknown => JSON.parse(this.#cipher.decrypt(sealed))).pipe(
            Effect.map((value) => decodeBody(value, key)),
          ),
        ),
        Effect.tap((body) =>
          body === null ? Effect.void : Effect.ignore(Effect.tryPromise(() => utimes(path, new Date(), new Date()))),
        ),
        Effect.orElseSucceed(() => null),
      );
    });
  }

  write(accountId: string, key: string, body: ReadMessage): Effect.Effect<void> {
    const directory = this.#accountDirectory(accountId);
    const path = this.#path(accountId, key);
    const save = Effect.suspend(() => {
      if (this.#closed || this.#gone.has(accountId) || !this.#cipher.canPersist()) return Effect.void;
      return Effect.try(() => this.#cipher.encrypt(JSON.stringify({ format: BODY_FORMAT, key, body }))).pipe(
        Effect.flatMap((sealed) =>
          Effect.andThen(
            Effect.tryPromise(() => mkdir(directory, { recursive: true })),
            writeFileAtomically(path, sealed),
          ),
        ),
        Effect.andThen(this.#pruneSometimes()),
        Effect.ignore,
      );
    });
    return this.#writes.withPermit(save);
  }

  dropAccount(accountId: string): Effect.Effect<void> {
    const directory = this.#accountDirectory(accountId);
    return this.#writes.withPermit(
      Effect.ignore(Effect.tryPromise(() => rm(directory, { recursive: true, force: true }))),
    );
  }

  clear(): Effect.Effect<void> {
    const root = this.#root;
    return Effect.andThen(
      Effect.sync(() => {
        this.#closed = true;
      }),
      this.#writes.withPermit(Effect.ignore(Effect.tryPromise(() => rm(root, { recursive: true, force: true })))),
    );
  }

  reopen(): void {
    this.#closed = false;
  }

  forgetAccount(accountId: string): Effect.Effect<void> {
    return Effect.andThen(
      Effect.sync(() => this.#gone.add(accountId)),
      this.dropAccount(accountId),
    );
  }

  #pruneSometimes(): Effect.Effect<void> {
    return Effect.suspend(() => {
      if (this.#writesUntilPrune > 0) {
        this.#writesUntilPrune -= 1;
        return Effect.void;
      }
      this.#writesUntilPrune = PRUNE_EVERY_WRITES;
      return this.#prune();
    });
  }

  #prune(): Effect.Effect<void> {
    const root = this.#root;
    return Effect.gen(function* () {
      const accounts = yield* listFiles(root);
      const paths = (yield* Effect.forEach(accounts, (account) =>
        Effect.map(listFiles(join(root, account)), (files) =>
          files.filter((file) => file.endsWith(BODY_EXTENSION)).map((file) => join(root, account, file)),
        ),
      )).flat();
      const stored = yield* Effect.forEach(
        paths,
        (path) =>
          Effect.tryPromise(() => stat(path)).pipe(
            Effect.map((info): StoredBody[] => [{ path, size: info.size, at: info.mtimeMs }]),
            Effect.orElseSucceed((): StoredBody[] => []),
          ),
        { concurrency: 16 },
      );
      const newestFirst = stored.flat().sort((left, right) => right.at - left.at);
      let bytes = 0;
      const extra = newestFirst.filter((body, index) => {
        bytes += body.size;
        return index >= BODY_FILE_LIMIT || bytes > BODY_BYTES_LIMIT;
      });
      yield* Effect.forEach(extra, (body) => Effect.ignore(Effect.tryPromise(() => rm(body.path, { force: true }))), {
        concurrency: 16,
        discard: true,
      });
    });
  }
}
