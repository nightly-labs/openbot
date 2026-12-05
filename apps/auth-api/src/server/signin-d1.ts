import { Effect, Schema } from "effect";
import { positiveSetting } from "./billing-d1";
import type { EmailChallengeDeliveryState, WorkerBindings } from "./types";

export type SigninD1Mode = "off" | "shadow" | "compare" | "write";

export type SigninD1Settings = Partial<
  Pick<WorkerBindings, "SIGNIN_DB" | "SIGNIN_D1_MODE" | "SIGNIN_D1_MAIN_READS" | "SIGNIN_D1_COMPARE_SAMPLE">
>;

export type SigninD1Bindings = Pick<WorkerBindings, "DB"> & SigninD1Settings;

export class SigninStoreError extends Schema.TaggedError<SigninStoreError>()("SigninStoreError", {}) {}

class SigninD1Unavailable extends Schema.TaggedError<SigninD1Unavailable>()("SigninD1Unavailable", {
  reason: Schema.Literals(["error", "timeout"]),
}) {}

type ChallengeSource = "main" | "signin";

type SigninAnswer<A> = { readonly ok: true; readonly value: A } | { readonly ok: false };

export interface SigninChallengeSummary {
  email: string;
  created_at: number;
  expires_at: number;
  consumed_at: number | null;
  delivery_state: EmailChallengeDeliveryState;
}

interface VerifyRow {
  email: string;
  code_hash: string;
  expires_at: number;
  failed_attempts: number;
  max_attempts: number;
  consumed_at: number | null;
  delivery_state: EmailChallengeDeliveryState;
}

interface LocatedChallenge {
  row: VerifyRow | null;
  source: ChallengeSource;
  mainRow: VerifyRow | null | undefined;
}

export interface SigninChallengeInput {
  idHash: string;
  email: string;
  codeHash: string;
  sourceIpHash: string;
  createdAt: number;
  expiresAt: number;
  maxAttempts: number;
}

export type SigninVerifyResult =
  | { status: "consumed"; email: string }
  | { status: "invalid" | "expired" | "too_many_attempts" };

const SIGNIN_D1_MODES: ReadonlySet<string> = new Set<SigninD1Mode>(["shadow", "compare", "write"]);
const DEFAULT_COMPARE_SAMPLE = 100;
const SIGNIN_D1_CALL_LIMIT = "1500 millis";
const SIGNIN_D1_PAUSE_MS = 10_000;
const COUNT_FLUSH_MS = 60_000;
const COUNT_RETENTION_MS = 60 * 24 * 60 * 60_000;
const CHALLENGE_PRUNE_CHUNK = 1_000;
const CHALLENGE_PRUNE_CHUNKS_PER_RUN = 10;
const STABLE_COLUMNS = ["email", "code_hash", "source_ip_hash", "created_at", "expires_at", "max_attempts"] as const;

type StableChallengeRow = {
  readonly email: string;
  readonly code_hash: string;
  readonly source_ip_hash: string | null;
  readonly created_at: number;
  readonly expires_at: number;
  readonly max_attempts: number;
};

function countCompare(row: Partial<StableChallengeRow>, copy: StableChallengeRow | null): void {
  if (!copy) {
    countSignin("compare.missing");
    return;
  }
  const same = STABLE_COLUMNS.every((column) => !(column in row) || row[column] === copy[column]);
  countSignin(same ? "compare.same" : "compare.different");
}
const INVALID: SigninVerifyResult = { status: "invalid" };

const MAIN_LATEST_SQL = `SELECT created_at FROM email_login_challenges
         WHERE email = ? AND delivery_state IN ('pending', 'sent')
         ORDER BY created_at DESC LIMIT 1`;
const SIGNIN_LATEST_SQL = `SELECT created_at FROM email_login_challenges
WHERE email = ? AND shadow = 0 AND delivery_state IN ('pending', 'sent')
ORDER BY created_at DESC LIMIT 1`;
const MAIN_FIND_SQL = `SELECT email, created_at, expires_at, consumed_at, delivery_state
         FROM email_login_challenges WHERE id_hash = ?`;
const SIGNIN_FIND_SQL = `SELECT email, created_at, expires_at, consumed_at, delivery_state
FROM email_login_challenges WHERE id_hash = ? AND shadow = 0`;
const MAIN_VERIFY_SQL = `SELECT email, code_hash, expires_at, failed_attempts, max_attempts, consumed_at, delivery_state
         FROM email_login_challenges WHERE id_hash = ?`;
const SIGNIN_VERIFY_SQL = `SELECT email, code_hash, expires_at, failed_attempts, max_attempts, consumed_at, delivery_state
FROM email_login_challenges WHERE id_hash = ? AND shadow = 0`;
const MAIN_CREATE_SQL = `INSERT INTO email_login_challenges(
          id_hash, email, code_hash, source_ip_hash, created_at, expires_at, max_attempts, delivery_state
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 'pending')
        ON CONFLICT(id_hash) DO NOTHING`;
const SIGNIN_CREATE_SQL = `INSERT INTO email_login_challenges(
  id_hash, email, code_hash, source_ip_hash, created_at, expires_at, max_attempts, delivery_state, shadow
) VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', ?)
ON CONFLICT(id_hash) DO NOTHING`;
const MAIN_SENT_SQL =
  "UPDATE email_login_challenges SET delivery_state = 'sent' WHERE id_hash = ? AND delivery_state = 'pending'";
const SIGNIN_SENT_SQL =
  "UPDATE email_login_challenges SET delivery_state = 'sent' WHERE id_hash = ? AND shadow = ? AND delivery_state = 'pending'";
const MAIN_FAILED_SQL = `UPDATE email_login_challenges SET delivery_state = 'failed', consumed_at = COALESCE(consumed_at, ?)
         WHERE id_hash = ? AND delivery_state = 'pending'`;
const SIGNIN_FAILED_SQL = `UPDATE email_login_challenges SET delivery_state = 'failed', consumed_at = COALESCE(consumed_at, ?)
WHERE id_hash = ? AND shadow = ? AND delivery_state = 'pending'`;
const MAIN_ATTEMPT_SQL = `UPDATE email_login_challenges
           SET failed_attempts = failed_attempts + 1
           WHERE id_hash = ? AND delivery_state != 'failed' AND consumed_at IS NULL AND failed_attempts < max_attempts`;
const SIGNIN_ATTEMPT_SQL = `UPDATE email_login_challenges
SET failed_attempts = failed_attempts + 1
WHERE id_hash = ? AND shadow = ? AND delivery_state != 'failed' AND consumed_at IS NULL AND failed_attempts < max_attempts`;
const MAIN_CONSUME_SQL = `UPDATE email_login_challenges SET consumed_at = ?
         WHERE id_hash = ? AND delivery_state != 'failed' AND consumed_at IS NULL
           AND expires_at > ? AND failed_attempts < max_attempts`;
const SIGNIN_CONSUME_SQL = `UPDATE email_login_challenges SET consumed_at = ?
WHERE id_hash = ? AND shadow = ? AND delivery_state != 'failed' AND consumed_at IS NULL
  AND expires_at > ? AND failed_attempts < max_attempts`;
const MAIN_GUARD_SQL = "UPDATE email_login_challenges SET consumed_at = ? WHERE id_hash = ? AND consumed_at IS NULL";
const MAIN_RATE_SQL = `INSERT INTO auth_rate_limits(key_hash, window_start, attempts) VALUES (?, ?, 1)
         ON CONFLICT(key_hash, window_start) DO UPDATE SET attempts = attempts + 1
         RETURNING attempts`;
const SIGNIN_RATE_SQL = `INSERT INTO auth_rate_limits(key_hash, window_start, shadow, attempts) VALUES (?, ?, ?, 1)
ON CONFLICT(key_hash, window_start, shadow) DO UPDATE SET attempts = attempts + 1
RETURNING attempts`;
const MAIN_RATE_READ_SQL = "SELECT attempts FROM auth_rate_limits WHERE key_hash = ? AND window_start = ?";
const SIGNIN_RATE_READ_SQL =
  "SELECT attempts FROM auth_rate_limits WHERE key_hash = ? AND window_start = ? AND shadow = 0";
const MAIN_USER_EMAIL_SQL = "SELECT email FROM users WHERE id = ?";
const SIGNIN_CONSUME_EMAIL_SQL =
  "UPDATE email_login_challenges SET consumed_at = ? WHERE email = ? AND consumed_at IS NULL";
const SIGNIN_COMPARE_SQL = `SELECT ${STABLE_COLUMNS.join(", ")} FROM email_login_challenges WHERE id_hash = ? AND shadow = 1`;
const SIGNIN_PRUNE_CHALLENGES_SQL = `DELETE FROM email_login_challenges WHERE rowid IN (
  SELECT rowid FROM email_login_challenges WHERE expires_at <= ? LIMIT ?
)`;
const SIGNIN_PRUNE_COUNTS_SQL = "DELETE FROM signin_d1_counts WHERE day < ?";
const SIGNIN_COUNT_SQL = `INSERT INTO signin_d1_counts(day, name, count) VALUES (?, ?, ?)
ON CONFLICT(day, name) DO UPDATE SET count = count + excluded.count`;

let deferWork: (work: Promise<void>) => void = () => undefined;
const pendingCounts = new Map<string, number>();
let lastFlushAt = 0;
let pausedUntil = 0;

export function setSigninD1Defer(defer: (work: Promise<void>) => void): void {
  deferWork = defer;
}

function isSigninD1Mode(mode: string | undefined): mode is SigninD1Mode {
  return mode !== undefined && SIGNIN_D1_MODES.has(mode);
}

export function signinD1Mode(settings: SigninD1Settings): SigninD1Mode {
  if (!settings.SIGNIN_DB) return "off";
  const mode = settings.SIGNIN_D1_MODE?.trim();
  return isSigninD1Mode(mode) ? mode : "off";
}

function countSignin(name: string, amount = 1): void {
  pendingCounts.set(name, (pendingCounts.get(name) ?? 0) + amount);
}

function defer(effect: Effect.Effect<void>): Effect.Effect<void> {
  return Effect.sync(() => deferWork(Effect.runPromise(effect)));
}

function later(left: number | null, right: number | null): number | null {
  if (left === null) return right;
  if (right === null) return left;
  return Math.max(left, right);
}

function codeHashesEqual(left: string, right: string): boolean {
  const length = Math.max(left.length, right.length);
  let difference = left.length ^ right.length;
  for (let index = 0; index < length; index += 1) {
    difference |= (left.charCodeAt(index) || 0) ^ (right.charCodeAt(index) || 0);
  }
  return difference === 0;
}

function countDay(now: number): string {
  return new Date(now).toISOString().slice(0, 10);
}

function flushCounts(database: D1Database, now: number): Effect.Effect<void> {
  if (pendingCounts.size === 0) return Effect.void;
  const entries = [...pendingCounts];
  pendingCounts.clear();
  lastFlushAt = now;
  const day = countDay(now);
  return Effect.tryPromise({
    try: () =>
      database.batch(entries.map(([name, count]) => database.prepare(SIGNIN_COUNT_SQL).bind(day, name, count))),
    catch: () => new SigninD1Unavailable({ reason: "error" }),
  }).pipe(
    Effect.timeoutOrElse({
      duration: SIGNIN_D1_CALL_LIMIT,
      orElse: () => Effect.fail(new SigninD1Unavailable({ reason: "timeout" })),
    }),
    Effect.asVoid,
    Effect.catch(() =>
      Effect.sync(() => {
        for (const [name, count] of entries) countSignin(name, count);
      }),
    ),
  );
}

export function flushSigninD1Counts(settings: SigninD1Settings, now: number): Effect.Effect<void> {
  const database = settings.SIGNIN_DB;
  return database ? flushCounts(database, now) : Effect.void;
}

export const pruneSigninD1 = Effect.fn("SigninD1.prune")(function* (
  settings: SigninD1Settings,
  now: number,
  pruneRateLimits: (database: D1Database, now: number) => Effect.Effect<number, unknown>,
): Effect.fn.Return<number, SigninStoreError> {
  const database = settings.SIGNIN_DB;
  if (!database || signinD1Mode(settings) === "off") return 0;
  let deleted = 0;
  for (let chunk = 0; chunk < CHALLENGE_PRUNE_CHUNKS_PER_RUN; chunk += 1) {
    const result = yield* Effect.tryPromise({
      try: () => database.prepare(SIGNIN_PRUNE_CHALLENGES_SQL).bind(now, CHALLENGE_PRUNE_CHUNK).run(),
      catch: () => new SigninStoreError({}),
    });
    const changes = result.meta.changes ?? 0;
    deleted += changes;
    if (changes < CHALLENGE_PRUNE_CHUNK) break;
  }
  deleted += yield* pruneRateLimits(database, now).pipe(Effect.mapError(() => new SigninStoreError({})));
  yield* Effect.tryPromise({
    try: () =>
      database
        .prepare(SIGNIN_PRUNE_COUNTS_SQL)
        .bind(countDay(now - COUNT_RETENTION_MS))
        .run(),
    catch: () => new SigninStoreError({}),
  });
  return deleted;
});

function mainCall<A>(operation: () => Promise<A>): Effect.Effect<A, SigninStoreError> {
  return Effect.tryPromise({ try: operation, catch: () => new SigninStoreError({}) });
}

export class SigninStore {
  readonly #main: D1Database;
  readonly #signin: D1Database | null;
  readonly #mode: SigninD1Mode;
  readonly #mainReads: boolean;
  readonly #sample: number;

  constructor(main: D1Database, settings: SigninD1Settings = {}) {
    this.#main = main;
    this.#mode = signinD1Mode(settings);
    this.#signin = this.#mode === "off" ? null : (settings.SIGNIN_DB ?? null);
    this.#mainReads = settings.SIGNIN_D1_MAIN_READS?.trim() !== "off";
    this.#sample = positiveSetting(settings.SIGNIN_D1_COMPARE_SAMPLE, DEFAULT_COMPARE_SAMPLE);
  }

  get mode(): SigninD1Mode {
    return this.#mode;
  }

  #signinCall<A>(name: string, operation: (database: D1Database) => Promise<A>): Effect.Effect<SigninAnswer<A>> {
    const database = this.#signin;
    if (!database) return Effect.succeed({ ok: false });
    return Effect.suspend(() => {
      countSignin(name);
      if (Date.now() < pausedUntil) {
        countSignin(`${name}.paused`);
        return Effect.succeed({ ok: false } as const);
      }
      return Effect.tryPromise({
        try: () => operation(database),
        catch: () => new SigninD1Unavailable({ reason: "error" }),
      }).pipe(
        Effect.timeoutOrElse({
          duration: SIGNIN_D1_CALL_LIMIT,
          orElse: () => Effect.fail(new SigninD1Unavailable({ reason: "timeout" })),
        }),
        Effect.map((value): SigninAnswer<A> => ({ ok: true, value })),
        Effect.catch((failure) =>
          Effect.sync((): SigninAnswer<A> => {
            countSignin(`${name}.${failure.reason}`);
            if (failure.reason === "timeout") pausedUntil = Date.now() + SIGNIN_D1_PAUSE_MS;
            console.warn("Sign-in D1 call failed.", { operation: name, reason: failure.reason });
            return { ok: false };
          }),
        ),
      );
    });
  }

  #fallback(name: string): Effect.Effect<void> {
    return Effect.sync(() => countSignin(`fallback.${name}`));
  }

  #flushLater(): Effect.Effect<void> {
    return Effect.suspend(() => {
      const database = this.#signin;
      if (!database || pendingCounts.size === 0) return Effect.void;
      const now = Date.now();
      if (now - lastFlushAt < COUNT_FLUSH_MS) return Effect.void;
      lastFlushAt = now;
      return defer(flushCounts(database, now));
    });
  }

  #mirror(name: string, operation: (database: D1Database) => Promise<unknown>): Effect.Effect<void> {
    if (this.#mode !== "shadow" && this.#mode !== "compare") return Effect.void;
    return defer(this.#signinCall(`mirror.${name}`, operation).pipe(Effect.asVoid));
  }

  #compareSample(idHash: string, row: Partial<StableChallengeRow>): Effect.Effect<void> {
    if (this.#mode !== "compare" || Math.floor(Math.random() * this.#sample) !== 0) return Effect.void;
    return defer(
      this.#signinCall("compare", (database) =>
        database.prepare(SIGNIN_COMPARE_SQL).bind(idHash).first<StableChallengeRow>(),
      ).pipe(Effect.map((answer) => (answer.ok ? countCompare(row, answer.value) : undefined))),
    );
  }

  #mainLatest(email: string): Effect.Effect<number | null, SigninStoreError> {
    return mainCall(() => this.#main.prepare(MAIN_LATEST_SQL).bind(email).first<{ created_at: number }>()).pipe(
      Effect.map((row) => row?.created_at ?? null),
    );
  }

  #signinLatest(email: string): Effect.Effect<SigninAnswer<number | null>> {
    return this.#signinCall("latest", (database) =>
      database
        .prepare(SIGNIN_LATEST_SQL)
        .bind(email)
        .first<{ created_at: number }>()
        .then((row) => row?.created_at ?? null),
    );
  }

  readonly latestChallengeAt = Effect.fn("SigninStore.latestChallengeAt")(
    function* (this: SigninStore, email: string): Effect.fn.Return<number | null, SigninStoreError> {
      if (this.#mode === "off" || this.#mode === "shadow") return yield* this.#mainLatest(email);
      if (this.#mode === "compare") {
        const [main, signin] = yield* Effect.all([this.#mainLatest(email), this.#signinLatest(email)], {
          concurrency: 2,
        });
        return later(main, signin.ok ? signin.value : null);
      }
      if (!this.#mainReads) {
        const signin = yield* this.#signinLatest(email);
        if (signin.ok) return signin.value;
        yield* this.#fallback("latest");
        return yield* this.#mainLatest(email);
      }
      const [signin, main] = yield* Effect.all([this.#signinLatest(email), this.#mainLatest(email)], {
        concurrency: 2,
      });
      if (!signin.ok) yield* this.#fallback("latest");
      return later(main, signin.ok ? signin.value : null);
    },
    (operation, _email) => operation.pipe(Effect.ensuring(this.#flushLater())),
  ).bind(this);

  #mainFind(idHash: string): Effect.Effect<SigninChallengeSummary | null, SigninStoreError> {
    return mainCall(() => this.#main.prepare(MAIN_FIND_SQL).bind(idHash).first<SigninChallengeSummary>());
  }

  readonly findChallenge = Effect.fn("SigninStore.findChallenge")(
    function* (this: SigninStore, idHash: string): Effect.fn.Return<SigninChallengeSummary | null, SigninStoreError> {
      if (this.#mode === "off" || this.#mode === "shadow") return yield* this.#mainFind(idHash);
      if (this.#mode === "compare") {
        const main = yield* this.#mainFind(idHash);
        if (main) {
          yield* this.#compareSample(idHash, main);
          return main;
        }
        const signin = yield* this.#signinCall("find", (database) =>
          database.prepare(SIGNIN_FIND_SQL).bind(idHash).first<SigninChallengeSummary>(),
        );
        return signin.ok ? signin.value : null;
      }
      const signin = yield* this.#signinCall("find", (database) =>
        database.prepare(SIGNIN_FIND_SQL).bind(idHash).first<SigninChallengeSummary>(),
      );
      if (signin.ok && signin.value) return signin.value;
      if (!signin.ok) yield* this.#fallback("find");
      return yield* this.#mainFind(idHash);
    },
    (operation, _idHash) => operation.pipe(Effect.ensuring(this.#flushLater())),
  ).bind(this);

  #mainCreate(input: SigninChallengeInput): Effect.Effect<boolean, SigninStoreError> {
    return mainCall(() =>
      this.#main
        .prepare(MAIN_CREATE_SQL)
        .bind(
          input.idHash,
          input.email,
          input.codeHash,
          input.sourceIpHash,
          input.createdAt,
          input.expiresAt,
          input.maxAttempts,
        )
        .run(),
    ).pipe(Effect.map((result) => result.meta.changes === 1));
  }

  #signinCreate(name: string, input: SigninChallengeInput, shadow: 0 | 1) {
    return (database: D1Database) =>
      database
        .prepare(SIGNIN_CREATE_SQL)
        .bind(
          input.idHash,
          input.email,
          input.codeHash,
          input.sourceIpHash,
          input.createdAt,
          input.expiresAt,
          input.maxAttempts,
          shadow,
        )
        .run()
        .then((result) => {
          if (result.meta.changes !== 1) countSignin(`${name}.conflict`);
          return result.meta.changes === 1;
        });
  }

  readonly createChallenge = Effect.fn("SigninStore.createChallenge")(
    function* (this: SigninStore, input: SigninChallengeInput): Effect.fn.Return<boolean, SigninStoreError> {
      if (this.#mode !== "write") {
        const created = yield* this.#mainCreate(input);
        if (created) yield* this.#mirror("create", this.#signinCreate("mirror.create", input, 1));
        return created;
      }
      const signin = yield* this.#signinCall("create", this.#signinCreate("create", input, 0));
      if (signin.ok) return signin.value;
      yield* this.#fallback("create");
      return yield* this.#mainCreate(input);
    },
    (operation, _input) => operation.pipe(Effect.ensuring(this.#flushLater())),
  ).bind(this);

  #mainDelivery(idHash: string, state: "sent" | "failed", now: number): Effect.Effect<number, SigninStoreError> {
    return mainCall(() =>
      state === "sent"
        ? this.#main.prepare(MAIN_SENT_SQL).bind(idHash).run()
        : this.#main.prepare(MAIN_FAILED_SQL).bind(now, idHash).run(),
    ).pipe(Effect.map((result) => result.meta.changes ?? 0));
  }

  #signinDelivery(idHash: string, state: "sent" | "failed", now: number, shadow: 0 | 1) {
    return (database: D1Database) =>
      (state === "sent"
        ? database.prepare(SIGNIN_SENT_SQL).bind(idHash, shadow).run()
        : database.prepare(SIGNIN_FAILED_SQL).bind(now, idHash, shadow).run()
      ).then((result) => result.meta.changes ?? 0);
  }

  readonly completeDelivery = Effect.fn("SigninStore.completeDelivery")(
    function* (
      this: SigninStore,
      idHash: string,
      state: "sent" | "failed",
      now: number,
    ): Effect.fn.Return<void, SigninStoreError> {
      if (this.#mode !== "write") {
        yield* this.#mainDelivery(idHash, state, now);
        yield* this.#mirror("delivery", this.#signinDelivery(idHash, state, now, 1));
        return;
      }
      const signin = yield* this.#signinCall("delivery", this.#signinDelivery(idHash, state, now, 0));
      if (signin.ok && signin.value > 0) return;
      if (!signin.ok) yield* this.#fallback("delivery");
      yield* this.#mainDelivery(idHash, state, now);
    },
    (operation, _idHash, _state, _now) => operation.pipe(Effect.ensuring(this.#flushLater())),
  ).bind(this);

  #mainVerifyRow(idHash: string): Effect.Effect<VerifyRow | null, SigninStoreError> {
    return mainCall(() => this.#main.prepare(MAIN_VERIFY_SQL).bind(idHash).first<VerifyRow>());
  }

  #signinVerifyRow(idHash: string): Effect.Effect<SigninAnswer<VerifyRow | null>> {
    return this.#signinCall("verify", (database) =>
      database.prepare(SIGNIN_VERIFY_SQL).bind(idHash).first<VerifyRow>(),
    );
  }

  readonly #locate = Effect.fn("SigninStore.locate")(function* (
    this: SigninStore,
    idHash: string,
  ): Effect.fn.Return<LocatedChallenge, SigninStoreError> {
    if (this.#mode === "off" || this.#mode === "shadow") {
      return { row: yield* this.#mainVerifyRow(idHash), source: "main", mainRow: undefined };
    }
    if (this.#mode === "compare") {
      const main = yield* this.#mainVerifyRow(idHash);
      if (main) {
        yield* this.#compareSample(idHash, main);
        return { row: main, source: "main", mainRow: main };
      }
      const signin = yield* this.#signinVerifyRow(idHash);
      return { row: signin.ok ? signin.value : null, source: "signin", mainRow: null };
    }
    if (this.#mainReads) {
      const [signin, main] = yield* Effect.all([this.#signinVerifyRow(idHash), this.#mainVerifyRow(idHash)], {
        concurrency: 2,
      });
      if (signin.ok && signin.value) return { row: signin.value, source: "signin", mainRow: main };
      if (!signin.ok) yield* this.#fallback("verify");
      return { row: main, source: "main", mainRow: main };
    }
    const signin = yield* this.#signinVerifyRow(idHash);
    if (signin.ok && signin.value) return { row: signin.value, source: "signin", mainRow: undefined };
    if (!signin.ok) yield* this.#fallback("verify");
    const main = yield* this.#mainVerifyRow(idHash);
    return { row: main, source: "main", mainRow: main };
  }).bind(this);

  #failedAttempt(source: ChallengeSource, idHash: string): Effect.Effect<number, SigninStoreError> {
    if (source === "main") {
      return mainCall(() => this.#main.prepare(MAIN_ATTEMPT_SQL).bind(idHash).run()).pipe(
        Effect.map((result) => result.meta.changes ?? 0),
        Effect.tap(() =>
          this.#mirror("attempt", (database) => database.prepare(SIGNIN_ATTEMPT_SQL).bind(idHash, 1).run()),
        ),
      );
    }
    return this.#signinCall("attempt", (database) =>
      database
        .prepare(SIGNIN_ATTEMPT_SQL)
        .bind(idHash, 0)
        .run()
        .then((result) => result.meta.changes ?? 0),
    ).pipe(Effect.map((answer) => (answer.ok ? answer.value : 0)));
  }

  #consume(source: ChallengeSource, idHash: string, now: number): Effect.Effect<boolean, SigninStoreError> {
    if (source === "main") {
      return mainCall(() => this.#main.prepare(MAIN_CONSUME_SQL).bind(now, idHash, now).run()).pipe(
        Effect.map((result) => result.meta.changes === 1),
        Effect.tap((consumed) =>
          consumed
            ? this.#mirror("consume", (database) =>
                database.prepare(SIGNIN_CONSUME_SQL).bind(now, idHash, 1, now).run(),
              )
            : Effect.void,
        ),
      );
    }
    return this.#signinCall("consume", (database) =>
      database
        .prepare(SIGNIN_CONSUME_SQL)
        .bind(now, idHash, 0, now)
        .run()
        .then((result) => result.meta.changes === 1),
    ).pipe(
      Effect.flatMap((answer) => (answer.ok ? Effect.succeed(answer.value) : Effect.fail(new SigninStoreError({})))),
    );
  }

  readonly #mainCopyIsSpent = Effect.fn("SigninStore.mainCopyIsSpent")(function* (
    this: SigninStore,
    idHash: string,
    known: VerifyRow | null | undefined,
    now: number,
  ): Effect.fn.Return<boolean, SigninStoreError> {
    const main = known === undefined ? yield* this.#mainVerifyRow(idHash) : known;
    if (!main) return false;
    countSignin("guard.main_copy");
    if (main.consumed_at !== null) return true;
    const result = yield* mainCall(() => this.#main.prepare(MAIN_GUARD_SQL).bind(now, idHash).run());
    return result.meta.changes !== 1;
  }).bind(this);

  readonly verifyChallenge = Effect.fn("SigninStore.verifyChallenge")(
    function* (
      this: SigninStore,
      input: { idHash: string; codeHash: string; now: number },
    ): Effect.fn.Return<SigninVerifyResult, SigninStoreError> {
      const { row, source, mainRow } = yield* this.#locate(input.idHash);
      if (!row || row.delivery_state === "failed" || row.consumed_at !== null) return INVALID;
      if (row.expires_at <= input.now) return { status: "expired" };
      if (row.failed_attempts >= row.max_attempts) return { status: "too_many_attempts" };
      if (!codeHashesEqual(row.code_hash, input.codeHash)) {
        const changes = yield* this.#failedAttempt(source, input.idHash);
        return changes > 0 && row.failed_attempts + 1 >= row.max_attempts ? { status: "too_many_attempts" } : INVALID;
      }
      if (!(yield* this.#consume(source, input.idHash, input.now))) return INVALID;
      if (source === "signin" && (yield* this.#mainCopyIsSpent(input.idHash, mainRow, input.now))) {
        countSignin("guard.refused");
        return INVALID;
      }
      return { status: "consumed", email: row.email };
    },
    (operation, _input) => operation.pipe(Effect.ensuring(this.#flushLater())),
  ).bind(this);

  #mainIncrement(keyHash: string, windowStart: number): Effect.Effect<number | null, SigninStoreError> {
    return mainCall(() =>
      this.#main.prepare(MAIN_RATE_SQL).bind(keyHash, windowStart).first<{ attempts: number }>(),
    ).pipe(Effect.map((row) => row?.attempts ?? null));
  }

  #signinIncrement(keyHash: string, windowStart: number, shadow: 0 | 1) {
    return (database: D1Database) =>
      database
        .prepare(SIGNIN_RATE_SQL)
        .bind(keyHash, windowStart, shadow)
        .first<{ attempts: number }>()
        .then((row) => row?.attempts ?? null);
  }

  readonly incrementRateLimit = Effect.fn("SigninStore.incrementRateLimit")(
    function* (
      this: SigninStore,
      keyHash: string,
      windowStart: number,
      limit: number,
    ): Effect.fn.Return<number, SigninStoreError> {
      if (this.#mode !== "write") {
        if (this.#mode !== "compare") {
          const attempts = yield* this.#mainIncrement(keyHash, windowStart);
          yield* this.#mirror("rate", this.#signinIncrement(keyHash, windowStart, 1));
          return attempts ?? limit + 1;
        }
        const [main, signin] = yield* Effect.all(
          [
            this.#mainIncrement(keyHash, windowStart),
            this.#signinCall("rate_read", (database) =>
              database.prepare(SIGNIN_RATE_READ_SQL).bind(keyHash, windowStart).first<{ attempts: number }>(),
            ),
          ],
          { concurrency: 2 },
        );
        yield* this.#mirror("rate", this.#signinIncrement(keyHash, windowStart, 1));
        return (main ?? limit + 1) + (signin.ok ? (signin.value?.attempts ?? 0) : 0);
      }
      if (!this.#mainReads) {
        const signin = yield* this.#signinCall("rate", this.#signinIncrement(keyHash, windowStart, 0));
        if (signin.ok) return signin.value ?? limit + 1;
        yield* this.#fallback("rate");
        return (yield* this.#mainIncrement(keyHash, windowStart)) ?? limit + 1;
      }
      const [signin, main] = yield* Effect.all(
        [
          this.#signinCall("rate", this.#signinIncrement(keyHash, windowStart, 0)),
          mainCall(() =>
            this.#main.prepare(MAIN_RATE_READ_SQL).bind(keyHash, windowStart).first<{ attempts: number }>(),
          ),
        ],
        { concurrency: 2 },
      );
      if (signin.ok) return (signin.value ?? limit + 1) + (main?.attempts ?? 0);
      yield* this.#fallback("rate");
      return (yield* this.#mainIncrement(keyHash, windowStart)) ?? limit + 1;
    },
    (operation, _keyHash, _windowStart, _limit) => operation.pipe(Effect.ensuring(this.#flushLater())),
  ).bind(this);

  readonly consumeUserChallenges = Effect.fn("SigninStore.consumeUserChallenges")(
    function* (this: SigninStore, userId: string, now: number): Effect.fn.Return<void, SigninStoreError> {
      if (this.#mode === "off") return;
      const user = yield* mainCall(() =>
        this.#main.prepare(MAIN_USER_EMAIL_SQL).bind(userId).first<{ email: string }>(),
      );
      if (!user) return;
      const signin = yield* this.#signinCall("deactivate", (database) =>
        database.prepare(SIGNIN_CONSUME_EMAIL_SQL).bind(now, user.email).run(),
      );
      if (!signin.ok && this.#mode !== "shadow") return yield* new SigninStoreError({});
    },
    (operation, _userId, _now) => operation.pipe(Effect.ensuring(this.#flushLater())),
  ).bind(this);
}

export function signinStore(bindings: SigninD1Bindings): SigninStore {
  return new SigninStore(bindings.DB, bindings);
}
