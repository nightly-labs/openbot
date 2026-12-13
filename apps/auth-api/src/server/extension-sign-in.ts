import { newerAccountBookmark } from "@openbot/contracts/account-bookmark";
import {
  EXTENSION_SIGN_IN_POLL_INTERVAL_MS,
  EXTENSION_SIGN_IN_SNOOZE_MS,
  EXTENSION_SIGN_IN_SNOOZED_FOREVER,
  EXTENSION_SIGN_IN_TTL_MS,
  type ExtensionSignInAnswer,
  type ExtensionSignInDenial,
  type ExtensionSignInPlatform,
  type ExtensionSignInPoll,
  type ExtensionSignInRequest,
  type ExtensionSignInRequests,
  type ExtensionSignInSnooze,
  type ExtensionSignInStart,
  isExtensionSignInRequestId,
} from "@openbot/contracts/extension-sign-in";
import { normalizeEmailAddress } from "@openbot/contracts/validation";
import { Effect, Schema } from "effect";
import { type SignInListCache, type SignInListMissReads, type SignInNotice, silentSignInNotice } from "./account-live";
import { randomToken, sha256 } from "./crypto";
import { clientBookmarkD1, observedD1Session, primaryD1, requestBookmarkD1 } from "./observed-d1";
import { type SigninD1Settings, type SigninStore, signinStore } from "./signin-d1";
import { allowEverySourceIp, SOURCE_IP_RETRY_AFTER_SECONDS, type SourceIpAllowance } from "./source-ip-rate-limit";
import type { WorkerBindings } from "./types";

const RATE_WINDOW_MS = 15 * 60_000;
const START_IP_LIMIT = 10;
const START_EMAIL_LIMIT = 5;
const ANSWER_USER_LIMIT = 30;
const DELIVERED_PER_HOUR = 10;
const DELIVERED_WINDOW_MS = 60 * 60_000;
const CODE_PICKUP_MS = 2 * 60_000;
const LISTED_REQUESTS = 5;
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{16,128}$/u;
const BROWSER_EXTENSION_ID_PATTERN = /^[a-p]{32}$/u;
const FIRST_NUMBER = 10;
const NUMBER_RANGE = 90;
const DECOYS = 2;

export class ExtensionSignInError extends Schema.TaggedError<ExtensionSignInError>()("ExtensionSignInError", {
  status: Schema.Number,
  code: Schema.String,
  message: Schema.String,
  retryAfterSeconds: Schema.optional(Schema.Number),
}) {}

class ExtensionSignInStoreError extends Schema.TaggedError<ExtensionSignInStoreError>()(
  "ExtensionSignInStoreError",
  {},
) {}

export type ExtensionSignInFailure = ExtensionSignInError | ExtensionSignInStoreError;

type IssueCode = (
  userId: string,
  input: { extensionId: string; clientChallenge: string },
) => Effect.Effect<{ code: string }, unknown>;

export interface ExtensionSignInStartInput {
  email: string;
  extensionId: string;
  clientChallenge: string;
  userAgent: string | null;
  sourceIp: string;
}

interface PollRow {
  id: string;
  user_id: string | null;
  extension_id: string;
  client_challenge: string;
  status: "pending" | "approved" | "denied" | "blocked";
  expires_at: number;
  code_issued_at: number | null;
}

interface RequestRow {
  id: string;
  choices: string;
  platform: ExtensionSignInPlatform;
  created_at: number;
  expires_at: number;
}

type ListedRow =
  | (RequestRow & { snoozed_until: null })
  | { id: null; choices: null; platform: null; created_at: null; expires_at: null; snoozed_until: number };

function storeCall<A>(operation: () => Promise<A>): Effect.Effect<A, ExtensionSignInStoreError> {
  return Effect.tryPromise({ try: operation, catch: () => new ExtensionSignInStoreError() });
}

function hashed(value: string): Effect.Effect<string, ExtensionSignInStoreError> {
  return sha256(value).pipe(Effect.mapError(() => new ExtensionSignInStoreError()));
}

function invalid(message: string): ExtensionSignInError {
  return new ExtensionSignInError({ status: 400, code: "invalid_extension_sign_in", message });
}

function tooManyRequests(retryAfterSeconds: number): ExtensionSignInError {
  return new ExtensionSignInError({
    status: 429,
    code: "rate_limited",
    message: "Too many sign-in attempts. Try again later.",
    retryAfterSeconds,
  });
}

function requestGone(): ExtensionSignInError {
  return new ExtensionSignInError({
    status: 409,
    code: "extension_sign_in_closed",
    message: "This sign-in request was already answered or it expired.",
  });
}

function randomInt(range: number): number {
  const value = new Uint32Array(1);
  crypto.getRandomValues(value);
  return (value[0] ?? 0) % range;
}

function numberChoices(): { match: number; choices: number[] } {
  const picked = new Set<number>();
  while (picked.size < DECOYS + 1) picked.add(FIRST_NUMBER + randomInt(NUMBER_RANGE));
  const choices = [...picked];
  const match = choices[0] ?? FIRST_NUMBER;
  for (let index = choices.length - 1; index > 0; index -= 1) {
    const other = randomInt(index + 1);
    const current = choices[index] ?? FIRST_NUMBER;
    choices[index] = choices[other] ?? FIRST_NUMBER;
    choices[other] = current;
  }
  return { match, choices };
}

function extensionSignInPlatform(userAgent: string | null): ExtensionSignInPlatform {
  const agent = userAgent ?? "";
  if (/CrOS/u.test(agent)) return "chromeos";
  if (/Windows/u.test(agent)) return "windows";
  if (/Macintosh|Mac OS X/u.test(agent)) return "macos";
  if (/Linux/u.test(agent)) return "linux";
  return "unknown";
}

function decodedChoices(text: string): number[] | null {
  const numbers = text.split(",").map(Number);
  return numbers.length === DECOYS + 1 && numbers.every(isChoice) ? numbers : null;
}

function isChoice(value: number): boolean {
  return Number.isSafeInteger(value) && value >= FIRST_NUMBER && value < FIRST_NUMBER + NUMBER_RANGE;
}

function listedRequest(row: RequestRow): ExtensionSignInRequest | null {
  const choices = decodedChoices(row.choices);
  if (!choices) return null;
  return {
    id: row.id,
    choices,
    platform: row.platform,
    createdAt: row.created_at,
    expiresAt: row.expires_at,
  };
}

export class ExtensionSignInService {
  readonly #database: D1Database;
  readonly #signin: SigninStore;
  readonly #development: boolean;
  readonly #extensionIds: ReadonlySet<string>;
  readonly #now: () => number;
  readonly #allowStartIp: SourceIpAllowance;
  readonly #allowPollIp: SourceIpAllowance;
  readonly #notify: SignInNotice;
  readonly #issueCode: IssueCode;
  readonly #listCache: SignInListCache | null;

  constructor(
    bindings: Pick<WorkerBindings, "DB" | "AUTH_EXPOSE_DEVELOPMENT_CODE" | "BROWSER_EXTENSION_IDS"> & SigninD1Settings,
    options: {
      issueCode: IssueCode;
      now?: () => number;
      allowStartIp?: SourceIpAllowance;
      allowPollIp?: SourceIpAllowance;
      notify?: SignInNotice;
      listCache?: SignInListCache | null;
    },
  ) {
    this.#database = bindings.DB;
    this.#signin = signinStore(bindings);
    this.#development = bindings.AUTH_EXPOSE_DEVELOPMENT_CODE === "true";
    this.#extensionIds = new Set(
      (bindings.BROWSER_EXTENSION_IDS ?? "")
        .split(",")
        .map((id) => id.trim())
        .filter((id) => BROWSER_EXTENSION_ID_PATTERN.test(id)),
    );
    this.#now = options.now ?? Date.now;
    this.#allowStartIp = options.allowStartIp ?? allowEverySourceIp;
    this.#allowPollIp = options.allowPollIp ?? allowEverySourceIp;
    this.#notify = options.notify ?? silentSignInNotice;
    this.#issueCode = options.issueCode;
    this.#listCache = options.listCache ?? null;
  }

  readonly #enforceRateLimit = Effect.fn("ExtensionSignIn.enforceRateLimit")(function* (
    this: ExtensionSignInService,
    key: string,
    limit: number,
  ): Effect.fn.Return<void, ExtensionSignInFailure> {
    const now = this.#now();
    const windowStart = Math.floor(now / RATE_WINDOW_MS) * RATE_WINDOW_MS;
    const keyHash = yield* hashed(key);
    const attempts = yield* this.#signin
      .incrementRateLimit(keyHash, windowStart, limit)
      .pipe(Effect.mapError(() => new ExtensionSignInStoreError({})));
    if (attempts > limit) {
      return yield* tooManyRequests(Math.max(1, Math.ceil((windowStart + RATE_WINDOW_MS - now) / 1000)));
    }
  });

  #releaseCodeClaim(id: string): Effect.Effect<unknown, ExtensionSignInStoreError> {
    return storeCall(() =>
      this.#database
        .prepare("UPDATE extension_sign_in_requests SET code_issued_at = NULL WHERE id = ? AND status = 'approved'")
        .bind(id)
        .run(),
    );
  }

  readonly #deliverableUser = Effect.fn("ExtensionSignIn.deliverableUser")(function* (
    this: ExtensionSignInService,
    email: string,
    now: number,
  ): Effect.fn.Return<string | null, ExtensionSignInFailure> {
    const row = yield* storeCall(() =>
      this.#database
        .prepare(
          `SELECT users.id AS id,
             (SELECT snoozed_until FROM extension_sign_in_snoozes WHERE user_id = users.id) AS snoozed_until,
             (SELECT COUNT(*) FROM extension_sign_in_requests
               WHERE user_id = users.id AND created_at > ?) AS delivered
           FROM users WHERE email = ?`,
        )
        .bind(now - DELIVERED_WINDOW_MS, email)
        .first<{ id: string; snoozed_until: number | null; delivered: number }>(),
    );
    if (!row) return null;
    if (row.snoozed_until !== null && row.snoozed_until > now) return null;
    if (row.delivered >= DELIVERED_PER_HOUR) return null;
    return row.id;
  });

  readonly start = Effect.fn("ExtensionSignIn.start")(function* (
    this: ExtensionSignInService,
    input: ExtensionSignInStartInput,
  ): Effect.fn.Return<ExtensionSignInStart, ExtensionSignInFailure> {
    const listed = this.#development || this.#extensionIds.has(input.extensionId);
    if (!BROWSER_EXTENSION_ID_PATTERN.test(input.extensionId) || !listed) {
      return yield* new ExtensionSignInError({
        status: 403,
        code: "browser_extension_not_allowed",
        message: "This browser extension cannot sign in to OpenBot.",
      });
    }
    if (!TOKEN_PATTERN.test(input.clientChallenge)) return yield* invalid("The sign-in request is invalid.");
    const email = normalizeEmailAddress(input.email);
    if (!email) {
      return yield* new ExtensionSignInError({
        status: 400,
        code: "invalid_email",
        message: "Enter a valid email address.",
      });
    }
    if (!(yield* this.#allowStartIp(`ext-signin:start:ip:${input.sourceIp}`))) {
      return yield* tooManyRequests(SOURCE_IP_RETRY_AFTER_SECONDS);
    }
    yield* this.#enforceRateLimit(`ext-signin:start:ip:${input.sourceIp}`, START_IP_LIMIT);
    yield* this.#enforceRateLimit(`ext-signin:start:email:${email}`, START_EMAIL_LIMIT);
    const now = this.#now();
    const userId = yield* this.#deliverableUser(email, now);
    const pollToken = randomToken(32);
    const pollTokenHash = yield* hashed(pollToken);
    const { match, choices } = numberChoices();
    const expiresAt = now + EXTENSION_SIGN_IN_TTL_MS;
    const insert = this.#database
      .prepare(
        `INSERT INTO extension_sign_in_requests(
           id, poll_token_hash, user_id, extension_id, client_challenge, match_number, choices, platform,
           status, created_at, expires_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?)`,
      )
      .bind(
        crypto.randomUUID(),
        pollTokenHash,
        userId,
        input.extensionId,
        input.clientChallenge,
        match,
        choices.join(","),
        extensionSignInPlatform(input.userAgent),
        now,
        expiresAt,
      );
    if (userId === null) {
      yield* storeCall(() => insert.run());
    } else {
      yield* storeCall(() =>
        this.#database.batch([
          this.#database
            .prepare(
              `UPDATE extension_sign_in_requests SET expires_at = ?
               WHERE user_id = ? AND status = 'pending' AND expires_at > ?`,
            )
            .bind(now, userId, now),
          insert,
        ]),
      );
      yield* this.#notify.started(userId, requestBookmarkD1(this.#database));
    }
    return { pollToken, number: match, expiresAt, pollIntervalMs: EXTENSION_SIGN_IN_POLL_INTERVAL_MS };
  });

  readonly poll = Effect.fn("ExtensionSignIn.poll")(function* (
    this: ExtensionSignInService,
    input: { pollToken: string; sourceIp: string },
  ): Effect.fn.Return<ExtensionSignInPoll, ExtensionSignInFailure> {
    if (!(yield* this.#allowPollIp(`ext-signin:poll:ip:${input.sourceIp}`))) {
      return yield* tooManyRequests(SOURCE_IP_RETRY_AFTER_SECONDS);
    }
    if (!TOKEN_PATTERN.test(input.pollToken)) return yield* invalid("The sign-in request is invalid.");
    const pollTokenHash = yield* hashed(input.pollToken);
    const row = yield* storeCall(() =>
      this.#database
        .prepare(
          `SELECT id, user_id, extension_id, client_challenge, status, expires_at, code_issued_at
           FROM extension_sign_in_requests WHERE poll_token_hash = ?`,
        )
        .bind(pollTokenHash)
        .first<PollRow>(),
    );
    const now = this.#now();
    if (!row) return { status: "expired" };
    if (row.status === "pending") {
      if (row.expires_at <= now) return { status: "expired" };
      if (row.user_id !== null) {
        yield* this.#notify.pending(row.user_id, row.id, requestBookmarkD1(this.#database), now);
      }
      return { status: "pending" };
    }
    if (row.status !== "approved") return { status: row.status };
    if (row.user_id === null || row.code_issued_at !== null || row.expires_at + CODE_PICKUP_MS <= now) {
      return { status: "expired" };
    }
    const claimed = yield* storeCall(() =>
      this.#database
        .prepare(
          `UPDATE extension_sign_in_requests SET code_issued_at = ?
           WHERE id = ? AND status = 'approved' AND code_issued_at IS NULL RETURNING id`,
        )
        .bind(now, row.id)
        .first<{ id: string }>(),
    );
    if (!claimed) return { status: "expired" };
    const { code } = yield* this.#issueCode(row.user_id, {
      extensionId: row.extension_id,
      clientChallenge: row.client_challenge,
    }).pipe(
      Effect.mapError(() => new ExtensionSignInStoreError()),
      Effect.tapError(() => Effect.ignore(this.#releaseCodeClaim(row.id))),
    );
    return { status: "approved", code };
  });

  readonly list = Effect.fn("ExtensionSignIn.list")(function* (
    this: ExtensionSignInService,
    userId: string,
  ): Effect.fn.Return<ExtensionSignInRequests, ExtensionSignInFailure> {
    const now = this.#now();
    const cache = this.#listCache;
    const cached = cache ? yield* cache.read(userId, now) : null;
    if (cached?.listed) return cached.listed;
    if (!cache || !cached) return yield* this.#readList(this.#database, userId, now);
    const listed = yield* this.#readList(this.#missDatabase(cache.missReads, cached.bookmark), userId, now);
    yield* cache.remember(userId, cached.version, listed, now);
    return listed;
  });

  #missDatabase(reads: SignInListMissReads, changedAt: string | null): D1Database | D1DatabaseSession {
    if (reads === "primary") return primaryD1(this.#database);
    const client = clientBookmarkD1(this.#database);
    const newest = newerAccountBookmark(client, changedAt);
    return newest === null || newest === client ? this.#database : observedD1Session(this.#database, newest);
  }

  readonly #readList = Effect.fn("ExtensionSignIn.readList")(function* (
    this: ExtensionSignInService,
    database: D1Database | D1DatabaseSession,
    userId: string,
    now: number,
  ): Effect.fn.Return<ExtensionSignInRequests, ExtensionSignInFailure> {
    const rows = yield* storeCall(() =>
      database
        .prepare(
          `SELECT id, choices, platform, created_at, expires_at, NULL AS snoozed_until FROM (
             SELECT id, choices, platform, created_at, expires_at FROM extension_sign_in_requests
             WHERE user_id = ?1 AND status = 'pending' AND expires_at > ?2
             ORDER BY created_at DESC LIMIT ?3
           )
           UNION ALL
           SELECT NULL, NULL, NULL, NULL, NULL, snoozed_until FROM extension_sign_in_snoozes
           WHERE user_id = ?1 AND snoozed_until > ?2`,
        )
        .bind(userId, now, LISTED_REQUESTS)
        .all<ListedRow>(),
    );
    const requests: RequestRow[] = [];
    let snoozedUntil: number | null = null;
    for (const row of rows.results) {
      if (row.id === null) snoozedUntil = row.snoozed_until;
      else requests.push(row);
    }
    return {
      requests: requests.map(listedRequest).filter((request) => request !== null),
      snoozedUntil,
    };
  });

  readonly answer = Effect.fn("ExtensionSignIn.answer")(function* (
    this: ExtensionSignInService,
    userId: string,
    input: { id: string; number: number },
  ): Effect.fn.Return<ExtensionSignInAnswer, ExtensionSignInFailure> {
    if (!isExtensionSignInRequestId(input.id) || !Number.isSafeInteger(input.number)) {
      return yield* invalid("The answer is invalid.");
    }
    yield* this.#enforceRateLimit(`ext-signin:answer:user:${userId}`, ANSWER_USER_LIMIT);
    const now = this.#now();
    const row = yield* storeCall(() =>
      this.#database
        .prepare(
          `UPDATE extension_sign_in_requests
           SET status = CASE WHEN match_number = ? THEN 'approved' ELSE 'blocked' END, answered_at = ?
           WHERE id = ? AND user_id = ? AND status = 'pending' AND expires_at > ?
           RETURNING status`,
        )
        .bind(input.number, now, input.id, userId, now)
        .first<{ status: "approved" | "blocked" }>(),
    );
    if (!row) return yield* requestGone();
    yield* this.#notify.changed(userId, requestBookmarkD1(this.#database));
    return { status: row.status };
  });

  readonly deny = Effect.fn("ExtensionSignIn.deny")(function* (
    this: ExtensionSignInService,
    userId: string,
    input: { id: string; snooze: ExtensionSignInSnooze | null },
  ): Effect.fn.Return<ExtensionSignInDenial, ExtensionSignInFailure> {
    if (!isExtensionSignInRequestId(input.id)) return yield* invalid("The answer is invalid.");
    yield* this.#enforceRateLimit(`ext-signin:answer:user:${userId}`, ANSWER_USER_LIMIT);
    const now = this.#now();
    const denied = this.#database
      .prepare(
        `UPDATE extension_sign_in_requests SET status = 'denied', answered_at = ?
         WHERE id = ? AND user_id = ? AND status = 'pending' AND expires_at > ? RETURNING id`,
      )
      .bind(now, input.id, userId, now);
    if (input.snooze === null) {
      const row = yield* storeCall(() => denied.first<{ id: string }>());
      if (!row) return yield* requestGone();
      yield* this.#notify.changed(userId, requestBookmarkD1(this.#database));
      return { snoozedUntil: null };
    }
    const snoozedUntil =
      input.snooze === "off" ? EXTENSION_SIGN_IN_SNOOZED_FOREVER : now + EXTENSION_SIGN_IN_SNOOZE_MS[input.snooze];
    yield* storeCall(() =>
      this.#database.batch([
        denied,
        this.#database
          .prepare(
            `INSERT INTO extension_sign_in_snoozes(user_id, snoozed_until) VALUES (?, ?)
             ON CONFLICT(user_id) DO UPDATE SET snoozed_until = excluded.snoozed_until`,
          )
          .bind(userId, snoozedUntil),
      ]),
    );
    yield* this.#notify.changed(userId, requestBookmarkD1(this.#database));
    return { snoozedUntil };
  });

  readonly unsnooze = Effect.fn("ExtensionSignIn.unsnooze")(function* (
    this: ExtensionSignInService,
    userId: string,
  ): Effect.fn.Return<void, ExtensionSignInFailure> {
    yield* this.#enforceRateLimit(`ext-signin:answer:user:${userId}`, ANSWER_USER_LIMIT);
    yield* storeCall(() =>
      this.#database.prepare("DELETE FROM extension_sign_in_snoozes WHERE user_id = ?").bind(userId).run(),
    );
    yield* this.#notify.changed(userId, requestBookmarkD1(this.#database));
  });
}

export function extensionSignInSnooze(value: unknown): ExtensionSignInSnooze | null | undefined {
  if (value === undefined || value === null) return null;
  if (value === "1h" || value === "8h" || value === "24h" || value === "off") return value;
  return undefined;
}
