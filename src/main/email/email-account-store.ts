import { readFile } from "node:fs/promises";
import type { EmailServer } from "@openbot/contracts/ipc";
import { EMAIL_LIMITS, isEmailAddress, isEmailAliasList, isEmailHue, isEmailServer } from "@openbot/contracts/ipc";
import { isDynamicRecord } from "@openbot/contracts/runtime-values";
import { replaceSecretValueGroup } from "@openbot/logging";
import { Effect, Result, Semaphore } from "effect";
import { writeJsonFileAtomically } from "../../backend/atomic-json-file";
import { isMissingFileError } from "../../backend/file-errors";
import type { SecretStorageCipher } from "../secret-storage-cipher";
import { saveFailedError, secretStorageError } from "./email-errors";
import type { EmailError } from "./email-operations";

export interface StoredEmailAccount {
  id: string;
  address: string;
  name: string;
  hue: number;
  username: string;
  imap: EmailServer;
  smtp: EmailServer;
  providerId: string | null;
  savesSent: boolean;
  aliases: string[];
  aliasesFound: boolean;
  catchAll: boolean;
}

export type EmailAccountAddRefusal = "duplicate" | "limit";

export interface EmailAccountEntry {
  account: StoredEmailAccount;
  password: string | null;
  secret: string;
}

export interface EmailAccountChange {
  account: StoredEmailAccount;
  password?: string;
}

type SavedAccount = StoredEmailAccount & { secret: string };

const SECRET_GROUP = "email-accounts";
const IDENTIFIER_LIMIT = 128;

function isIdentifier(value: unknown): value is string {
  return typeof value === "string" && value.length > 0 && value.length <= IDENTIFIER_LIMIT;
}

function isBoundedText(value: unknown, limit: number): value is string {
  return typeof value === "string" && value.length <= limit;
}

function decodeAccount(value: unknown): SavedAccount | null {
  if (!isDynamicRecord(value)) return null;
  const {
    id,
    address,
    name,
    hue,
    username,
    imap,
    smtp,
    providerId,
    savesSent,
    aliases = [],
    aliasesFound = false,
    catchAll = false,
    secret,
  } = value;
  if (!isIdentifier(id) || !isEmailAddress(address) || !isBoundedText(name, EMAIL_LIMITS.name)) return null;
  if (!isEmailHue(hue) || !isBoundedText(username, EMAIL_LIMITS.username) || username.length === 0) return null;
  if (!isEmailServer(imap) || !isEmailServer(smtp) || typeof savesSent !== "boolean") return null;
  if (providerId !== null && !isIdentifier(providerId)) return null;
  if (!isEmailAliasList(aliases) || typeof aliasesFound !== "boolean" || typeof catchAll !== "boolean") return null;
  if (typeof secret !== "string" || secret.length === 0) return null;
  return {
    id,
    address,
    name,
    hue,
    username,
    imap,
    smtp,
    providerId,
    savesSent,
    aliases,
    aliasesFound,
    catchAll,
    secret,
  };
}

function savedAccount(entry: EmailAccountEntry): SavedAccount {
  return { ...entry.account, secret: entry.secret };
}

export class EmailAccountStore {
  readonly #path: string;
  readonly #cipher: SecretStorageCipher;
  #entries: EmailAccountEntry[] = [];
  #readOnly = false;
  readonly #writes = Semaphore.makeUnsafe(1);

  constructor(options: { path: string; cipher: SecretStorageCipher }) {
    this.#path = options.path;
    this.#cipher = options.cipher;
  }

  load(): Effect.Effect<void, EmailError> {
    return Effect.gen({ self: this }, function* () {
      const read = yield* Effect.result(
        Effect.tryPromise({ try: () => readFile(this.#path, "utf8"), catch: (cause) => cause }),
      );
      if (Result.isFailure(read)) {
        if (isMissingFileError(read.failure)) return this.#replace([], false);
        return yield* saveFailedError();
      }
      const parsed = yield* Effect.result(
        Effect.try({ try: (): unknown => JSON.parse(read.success), catch: () => null }),
      );
      if (Result.isFailure(parsed) || !isDynamicRecord(parsed.success) || parsed.success.version !== 1) {
        return this.#replace([], true);
      }
      const listed = Array.isArray(parsed.success.accounts) ? parsed.success.accounts : [];
      const decoded = listed.map(decodeAccount);
      const valid = decoded.filter((account): account is SavedAccount => account !== null);
      this.#replace(
        valid.map((saved) => this.#open(saved)),
        valid.length !== listed.length || !Array.isArray(parsed.success.accounts),
      );
    });
  }

  list(): EmailAccountEntry[] {
    return [...this.#entries];
  }

  get(accountId: string): EmailAccountEntry | undefined {
    return this.#entries.find((entry) => entry.account.id === accountId);
  }

  add(
    account: StoredEmailAccount,
    password: string,
    limit = Number.POSITIVE_INFINITY,
  ): Effect.Effect<EmailAccountEntry | EmailAccountAddRefusal, EmailError> {
    return this.#write<EmailAccountEntry | EmailAccountAddRefusal>((entries) => {
      const address = account.address.toLowerCase();
      if (entries.some((entry) => entry.account.address.toLowerCase() === address))
        return Effect.succeed({ entries, result: "duplicate" });
      if (entries.length >= limit) return Effect.succeed({ entries, result: "limit" });
      return Effect.map(this.#seal(password), (secret) => {
        const entry = { account, password, secret };
        return { entries: [...entries, entry], result: entry };
      });
    });
  }

  update(
    accountId: string,
    change: (entry: EmailAccountEntry) => EmailAccountChange,
  ): Effect.Effect<EmailAccountEntry | null, EmailError> {
    return this.#write((entries) => {
      const current = entries.find((entry) => entry.account.id === accountId);
      if (!current) return Effect.succeed({ entries, result: null });
      const next = change(current);
      const sealed =
        next.password === undefined
          ? Effect.succeed({ password: current.password, secret: current.secret })
          : Effect.map(this.#seal(next.password), (secret) => ({ password: next.password ?? null, secret }));
      return Effect.map(sealed, (secret) => {
        const entry: EmailAccountEntry = { account: { ...next.account, id: accountId }, ...secret };
        return {
          entries: entries.map((existing) => (existing.account.id === accountId ? entry : existing)),
          result: entry,
        };
      });
    });
  }

  remove(accountId: string): Effect.Effect<boolean, EmailError> {
    return this.#write((entries) => {
      const remaining = entries.filter((entry) => entry.account.id !== accountId);
      return Effect.succeed({ entries: remaining, result: remaining.length !== entries.length });
    });
  }

  #seal(password: string): Effect.Effect<string, EmailError> {
    return Effect.suspend(() => {
      if (!this.#cipher.canPersist()) return Effect.fail(secretStorageError());
      return Effect.try({
        try: () => this.#cipher.encrypt(password).toString("base64"),
        catch: () => secretStorageError(),
      });
    });
  }

  #open(saved: SavedAccount): EmailAccountEntry {
    const { secret, ...account } = saved;
    let password: string | null = null;
    try {
      password = this.#cipher.decrypt(Buffer.from(secret, "base64"));
    } catch {
      password = null;
    }
    return { account, password, secret };
  }

  #replace(entries: EmailAccountEntry[], readOnly: boolean): void {
    this.#entries = entries;
    this.#readOnly = readOnly;
    registerPasswords(entries);
  }

  #write<A>(
    change: (entries: EmailAccountEntry[]) => Effect.Effect<{ entries: EmailAccountEntry[]; result: A }, EmailError>,
  ): Effect.Effect<A, EmailError> {
    return this.#writes.withPermit(
      Effect.uninterruptible(
        Effect.gen({ self: this }, function* () {
          if (this.#readOnly) return yield* saveFailedError();
          const next = yield* change(this.#entries);
          registerPasswords([...this.#entries, ...next.entries]);
          yield* writeJsonFileAtomically(this.#path, { version: 1, accounts: next.entries.map(savedAccount) }).pipe(
            Effect.mapError(() => saveFailedError()),
            Effect.tapError(() => Effect.sync(() => registerPasswords(this.#entries))),
          );
          this.#entries = next.entries;
          registerPasswords(next.entries);
          return next.result;
        }),
      ),
    );
  }
}

function registerPasswords(entries: readonly EmailAccountEntry[]): void {
  const values = entries.flatMap((entry) => (entry.password ? [entry.password] : []));
  replaceSecretValueGroup(SECRET_GROUP, [{ values, allowShort: true }]);
}
