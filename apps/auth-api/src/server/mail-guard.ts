import { Effect, Schema } from "effect";
import { constantTimeEqual, deriveSecret, hmacSha256 } from "./crypto";
import type { WorkerBindings } from "./types";

const DAY_MS = 24 * 60 * 60_000;
const BOUNCE_SUPPRESSION_MS = 30 * DAY_MS;
const DAILY_SIGN_IN_CODE_LIMIT = 10;
const NEW_ADDRESS_DAILY_LIMIT = 2;
const BOUNCED_ACCOUNT_DAILY_LIMIT = 1;
const BOUNCE_RETRY_KEY_SUFFIX = ".bounce-retry";
const NEW_ADDRESS_LIMIT = 3;
const NEW_ADDRESS_WINDOW_DAYS = 7;
const ADDRESS_HASH_LABEL = "openbot-mail-guard-v1";
const HUMAN_CHECK_LABEL = "openbot-human-check-v1";
const HUMAN_CHECK_DAILY_LIMIT = 3;
const HUMAN_CHECK_TOKEN_TTL_MS = 60 * 60_000;
const HUMAN_CHECK_TOKEN = /^([A-Za-z0-9_-]{43})\.(\d{13})\.([A-Za-z0-9_-]{43})$/u;

type MailAdmission =
  | { readonly kind: "allowed"; readonly newAddress: boolean }
  | { readonly kind: "suppressed" }
  | {
      readonly kind: "daily_limit";
      readonly retryAfterSeconds: number;
      readonly newAddress: boolean;
      readonly humanCheckToken: string | null;
    };

type HumanCheckRecord = "recorded" | "limit" | "unavailable";

export type MailPurpose = "sign_in" | "invitation";

export interface MailGuard {
  readonly isSuppressed: (email: string, now: number) => Effect.Effect<boolean>;
  readonly admitRecipient: (email: string, now: number, purpose: MailPurpose) => Effect.Effect<MailAdmission>;
  readonly releaseRecipient: (email: string, now: number) => Effect.Effect<void>;
  readonly humanCheckAddress: (token: string, now: number) => Effect.Effect<string | null>;
  readonly recordHumanCheck: (addressHash: string, now: number) => Effect.Effect<HumanCheckRecord>;
}

export const allowEveryRecipient: MailGuard = {
  isSuppressed: () => Effect.succeed(false),
  admitRecipient: () => Effect.succeed({ kind: "allowed", newAddress: false }),
  releaseRecipient: () => Effect.void,
  humanCheckAddress: () => Effect.succeed(null),
  recordHumanCheck: () => Effect.succeed("unavailable"),
};

export type MailSuppressionReason = "bounce" | "complaint";

class MailGuardStoreError extends Schema.TaggedError<MailGuardStoreError>()("MailGuardStoreError", {}) {}

export type MailAddressHash = (email: string) => Effect.Effect<string, MailGuardStoreError>;

export function mailAddressHasher(secret: string): MailAddressHash {
  return (email) =>
    deriveSecret(secret, ADDRESS_HASH_LABEL).pipe(
      Effect.flatMap((hashKey) => hmacSha256(hashKey, email.trim().toLowerCase())),
      Effect.mapError(() => new MailGuardStoreError({})),
    );
}

export interface HumanCheckTokens {
  readonly issue: (addressHash: string, now: number) => Effect.Effect<string, MailGuardStoreError>;
  readonly read: (token: string, now: number) => Effect.Effect<string | null>;
}

export function humanCheckTokens(secret: string): HumanCheckTokens {
  const signature = (payload: string) =>
    deriveSecret(secret, HUMAN_CHECK_LABEL).pipe(
      Effect.flatMap((key) => hmacSha256(key, payload)),
      Effect.mapError(() => new MailGuardStoreError({})),
    );
  return {
    issue: (addressHash, now) => {
      const payload = `${addressHash}.${now + HUMAN_CHECK_TOKEN_TTL_MS}`;
      return signature(payload).pipe(Effect.map((signed) => `${payload}.${signed}`));
    },
    read: (token, now) => {
      const match = HUMAN_CHECK_TOKEN.exec(token);
      const [, addressHash, expiresAt, signed] = match ?? [];
      if (!addressHash || !expiresAt || !signed) return Effect.succeed(null);
      const expiry = Number(expiresAt);
      if (expiry <= now || expiry > now + HUMAN_CHECK_TOKEN_TTL_MS) return Effect.succeed(null);
      const encoder = new TextEncoder();
      return signature(`${addressHash}.${expiresAt}`).pipe(
        Effect.map((expected) =>
          constantTimeEqual(encoder.encode(expected), encoder.encode(signed)) ? addressHash : null,
        ),
        Effect.catch(() => Effect.succeed(null)),
      );
    },
  };
}

export const SUPPRESSION_SQL = "SELECT reason, updated_at FROM mail_suppressions WHERE address_hash = ?1";

export const ACCOUNT_ADDRESS_SQL = "SELECT 1 AS found FROM users WHERE email = ?1";

export const NEW_ADDRESS_SENDS_SQL = `SELECT COALESCE(SUM(sends), 0) AS sends,
  COALESCE(SUM(human_checks), 0) AS human_checks, MIN(CASE WHEN sends > 0 THEN day END) AS first_day
  FROM mail_recipient_days WHERE address_hash = ?1 AND day > ?2`;

export const COUNT_RECIPIENT_SEND_SQL = `INSERT INTO mail_recipient_days(address_hash, day, sends) VALUES (?1, ?2, 1)
  ON CONFLICT(address_hash, day) DO UPDATE SET sends = sends + 1 WHERE sends < ?3 + human_checks
  RETURNING sends`;

export const HUMAN_CHECKS_TODAY_SQL =
  "SELECT human_checks FROM mail_recipient_days WHERE address_hash = ?1 AND day = ?2";

export const RECORD_HUMAN_CHECK_SQL = `INSERT INTO mail_recipient_days(address_hash, day, sends, human_checks)
  VALUES (?1, ?2, 0, 1)
  ON CONFLICT(address_hash, day) DO UPDATE SET human_checks = human_checks + 1 WHERE human_checks < ?3
  RETURNING human_checks`;

const RELEASE_SIGN_IN_CODE_SQL = `UPDATE mail_recipient_days SET sends = sends - 1
  WHERE address_hash = ?1 AND day = ?2 AND sends > 0`;

const COUNT_BOUNCE_RETRY_SQL = `INSERT INTO mail_recipient_days(address_hash, day, sends) VALUES (?1, ?2, 1)
  ON CONFLICT(address_hash, day) DO UPDATE SET sends = sends + 1 WHERE sends < ?3
  RETURNING sends`;

function bounceRetryKey(hash: string): string {
  return `${hash}${BOUNCE_RETRY_KEY_SUFFIX}`;
}

export const SUPPRESS_SQL = `INSERT INTO mail_suppressions(address_hash, reason, created_at, updated_at)
  SELECT ?1, ?2, ?3, ?3 WHERE NOT EXISTS (SELECT 1 FROM mail_delivery_events WHERE event_id = ?4)
  ON CONFLICT(address_hash) DO UPDATE SET
    reason = CASE WHEN mail_suppressions.reason = 'complaint' THEN 'complaint' ELSE excluded.reason END,
    updated_at = excluded.updated_at`;

function isActiveSuppression(row: { reason: string; updated_at: number }, now: number): boolean {
  return row.reason === "complaint" || row.updated_at > now - BOUNCE_SUPPRESSION_MS;
}

export const activeMailSuppression = Effect.fn("MailGuard.activeSuppression")(function* (
  database: D1Database,
  hash: string,
  now: number,
) {
  const row = yield* Effect.tryPromise({
    try: () => database.prepare(SUPPRESSION_SQL).bind(hash).first<{ reason: string; updated_at: number }>(),
    catch: () => new MailGuardStoreError({}),
  });
  return row && isActiveSuppression(row, now) ? row.reason : null;
});

export function mailAddressHasherFor(
  bindings: Pick<WorkerBindings, "SITE_REPORT_HASH_SECRET">,
): MailAddressHash | null {
  const secret = bindings.SITE_REPORT_HASH_SECRET?.trim();
  return secret ? mailAddressHasher(secret) : null;
}

export function humanChecksConfigured(
  bindings: Pick<WorkerBindings, "TURNSTILE_SITE_KEY" | "TURNSTILE_SECRET_KEY">,
): boolean {
  return Boolean(bindings.TURNSTILE_SITE_KEY?.trim() && bindings.TURNSTILE_SECRET_KEY?.trim());
}

export function mailGuardFor(
  bindings: Pick<WorkerBindings, "DB" | "SITE_REPORT_HASH_SECRET" | "TURNSTILE_SITE_KEY" | "TURNSTILE_SECRET_KEY">,
): MailGuard {
  const secret = bindings.SITE_REPORT_HASH_SECRET?.trim();
  if (!secret) return allowEveryRecipient;
  const tokens = humanChecksConfigured(bindings) ? humanCheckTokens(secret) : null;
  return createD1MailGuard(bindings.DB, mailAddressHasher(secret), tokens);
}

export function createD1MailGuard(
  database: D1Database,
  addressHash: MailAddressHash,
  tokens: HumanCheckTokens | null = null,
): MailGuard {
  const query = <A>(operation: () => Promise<A>) =>
    Effect.tryPromise({ try: operation, catch: () => new MailGuardStoreError({}) });

  const suppressed = (hash: string, now: number) =>
    activeMailSuppression(database, hash, now).pipe(Effect.map((reason) => reason !== null));

  const failOpen =
    <A>(fallback: A, label: string) =>
    (operation: Effect.Effect<A, MailGuardStoreError>) =>
      operation.pipe(
        Effect.catch(() =>
          Effect.sync(() => {
            console.warn(`Mail guard ${label} failed. The send continues.`);
            return fallback;
          }),
        ),
      );

  const humanCheckToken = (hash: string, day: number, now: number) =>
    Effect.gen(function* () {
      if (!tokens) return null;
      const today = yield* query(() =>
        database.prepare(HUMAN_CHECKS_TODAY_SQL).bind(hash, day).first<{ human_checks: number }>(),
      );
      if ((today?.human_checks ?? 0) >= HUMAN_CHECK_DAILY_LIMIT) return null;
      return yield* tokens.issue(hash, now);
    }).pipe(Effect.catch(() => Effect.succeed(null)));

  return {
    isSuppressed: (email, now) =>
      addressHash(email).pipe(
        Effect.flatMap((hash) => suppressed(hash, now)),
        failOpen(false, "suppression check"),
      ),
    admitRecipient: (email, now, purpose) =>
      Effect.gen(function* () {
        const hash = yield* addressHash(email);
        const suppression = yield* activeMailSuppression(database, hash, now);
        if (suppression === "complaint") return { kind: "suppressed" } satisfies MailAdmission;
        const day = Math.floor(now / DAY_MS);
        const untilTomorrow = Math.max(1, Math.ceil(((day + 1) * DAY_MS - now) / 1_000));
        const account = yield* query(() =>
          database.prepare(ACCOUNT_ADDRESS_SQL).bind(email).first<{ found: number }>(),
        );
        const newAddress = account === null;
        if (suppression !== null) {
          if (newAddress || purpose !== "sign_in") return { kind: "suppressed" } satisfies MailAdmission;
          const retried = yield* query(() =>
            database
              .prepare(COUNT_BOUNCE_RETRY_SQL)
              .bind(bounceRetryKey(hash), day, BOUNCED_ACCOUNT_DAILY_LIMIT)
              .first<{ sends: number }>(),
          );
          if (retried !== null) return { kind: "allowed", newAddress } satisfies MailAdmission;
          return {
            kind: "daily_limit",
            retryAfterSeconds: untilTomorrow,
            newAddress,
            humanCheckToken: null,
          } satisfies MailAdmission;
        }
        if (newAddress) {
          const recent = yield* query(() =>
            database
              .prepare(NEW_ADDRESS_SENDS_SQL)
              .bind(hash, day - NEW_ADDRESS_WINDOW_DAYS)
              .first<{ sends: number; human_checks: number; first_day: number | null }>(),
          );
          if ((recent?.sends ?? 0) >= NEW_ADDRESS_LIMIT + (recent?.human_checks ?? 0)) {
            const reopensAt = ((recent?.first_day ?? day) + NEW_ADDRESS_WINDOW_DAYS) * DAY_MS;
            const retryAfterSeconds = Math.max(untilTomorrow, Math.ceil((reopensAt - now) / 1_000));
            const token = yield* humanCheckToken(hash, day, now);
            return {
              kind: "daily_limit",
              retryAfterSeconds,
              newAddress,
              humanCheckToken: token,
            } satisfies MailAdmission;
          }
        }
        const dailyLimit = newAddress ? NEW_ADDRESS_DAILY_LIMIT : DAILY_SIGN_IN_CODE_LIMIT;
        const counted = yield* query(() =>
          database.prepare(COUNT_RECIPIENT_SEND_SQL).bind(hash, day, dailyLimit).first<{ sends: number }>(),
        );
        if (counted !== null) return { kind: "allowed", newAddress } satisfies MailAdmission;
        return {
          kind: "daily_limit",
          retryAfterSeconds: untilTomorrow,
          newAddress,
          humanCheckToken: yield* humanCheckToken(hash, day, now),
        } satisfies MailAdmission;
      }).pipe(failOpen<MailAdmission>({ kind: "allowed", newAddress: false }, "recipient admission")),
    releaseRecipient: (email, now) =>
      Effect.gen(function* () {
        const hash = yield* addressHash(email);
        const key = (yield* suppressed(hash, now)) ? bounceRetryKey(hash) : hash;
        return yield* query(() =>
          database
            .prepare(RELEASE_SIGN_IN_CODE_SQL)
            .bind(key, Math.floor(now / DAY_MS))
            .run(),
        );
      }).pipe(Effect.asVoid, failOpen<void>(undefined, "recipient release")),
    humanCheckAddress: (token, now) => (tokens ? tokens.read(token, now) : Effect.succeed(null)),
    recordHumanCheck: (hash, now) =>
      query(() =>
        database
          .prepare(RECORD_HUMAN_CHECK_SQL)
          .bind(hash, Math.floor(now / DAY_MS), HUMAN_CHECK_DAILY_LIMIT)
          .first<{ human_checks: number }>(),
      ).pipe(
        Effect.map((row): HumanCheckRecord => (row === null ? "limit" : "recorded")),
        Effect.catch(() =>
          Effect.sync(() => {
            console.warn("Mail guard human check record failed.");
            return "unavailable" as const;
          }),
        ),
      ),
  };
}

export function mailRecipientDayCutoff(now: number): number {
  return Math.floor(now / DAY_MS) - NEW_ADDRESS_WINDOW_DAYS;
}

export function mailBounceSuppressionCutoff(now: number): number {
  return now - BOUNCE_SUPPRESSION_MS;
}
