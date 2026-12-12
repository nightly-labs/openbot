import { Effect, Schema } from "effect";
import { deriveSecret, hmacSha256 } from "./crypto";
import type { WorkerBindings } from "./types";

const DAY_MS = 24 * 60 * 60_000;
const BOUNCE_SUPPRESSION_MS = 30 * DAY_MS;
const DAILY_SIGN_IN_CODE_LIMIT = 10;
const ADDRESS_HASH_LABEL = "openbot-mail-guard-v1";

type MailAdmission =
  | { readonly kind: "allowed"; readonly repeatToday: boolean }
  | { readonly kind: "suppressed" }
  | { readonly kind: "daily_limit"; readonly retryAfterSeconds: number };

export interface MailGuard {
  readonly isSuppressed: (email: string, now: number) => Effect.Effect<boolean>;
  readonly admitSignInCode: (email: string, now: number) => Effect.Effect<MailAdmission>;
  readonly releaseSignInCode: (email: string, now: number) => Effect.Effect<void>;
}

export const allowEveryRecipient: MailGuard = {
  isSuppressed: () => Effect.succeed(false),
  admitSignInCode: () => Effect.succeed({ kind: "allowed", repeatToday: false }),
  releaseSignInCode: () => Effect.void,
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

export const SUPPRESSION_SQL = "SELECT reason, updated_at FROM mail_suppressions WHERE address_hash = ?1";

export const COUNT_SIGN_IN_CODE_SQL = `INSERT INTO mail_recipient_days(address_hash, day, sends) VALUES (?1, ?2, 1)
  ON CONFLICT(address_hash, day) DO UPDATE SET sends = sends + 1
  RETURNING sends`;

const RELEASE_SIGN_IN_CODE_SQL = `UPDATE mail_recipient_days SET sends = sends - 1
  WHERE address_hash = ?1 AND day = ?2 AND sends > 0`;

export const SUPPRESS_SQL = `INSERT INTO mail_suppressions(address_hash, reason, created_at, updated_at)
  SELECT ?1, ?2, ?3, ?3 WHERE NOT EXISTS (SELECT 1 FROM mail_delivery_events WHERE event_id = ?4)
  ON CONFLICT(address_hash) DO UPDATE SET
    reason = CASE WHEN mail_suppressions.reason = 'complaint' THEN 'complaint' ELSE excluded.reason END,
    updated_at = excluded.updated_at`;

function isActiveSuppression(row: { reason: string; updated_at: number }, now: number): boolean {
  return row.reason === "complaint" || row.updated_at > now - BOUNCE_SUPPRESSION_MS;
}

export function mailAddressHasherFor(
  bindings: Pick<WorkerBindings, "SITE_REPORT_HASH_SECRET">,
): MailAddressHash | null {
  const secret = bindings.SITE_REPORT_HASH_SECRET?.trim();
  return secret ? mailAddressHasher(secret) : null;
}

export function mailGuardFor(bindings: Pick<WorkerBindings, "DB" | "SITE_REPORT_HASH_SECRET">): MailGuard {
  const addressHash = mailAddressHasherFor(bindings);
  return addressHash ? createD1MailGuard(bindings.DB, addressHash) : allowEveryRecipient;
}

export function createD1MailGuard(database: D1Database, addressHash: MailAddressHash): MailGuard {
  const query = <A>(operation: () => Promise<A>) =>
    Effect.tryPromise({ try: operation, catch: () => new MailGuardStoreError({}) });

  const suppressed = (hash: string, now: number) =>
    query(() => database.prepare(SUPPRESSION_SQL).bind(hash).first<{ reason: string; updated_at: number }>()).pipe(
      Effect.map((row) => row !== null && isActiveSuppression(row, now)),
    );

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

  return {
    isSuppressed: (email, now) =>
      addressHash(email).pipe(
        Effect.flatMap((hash) => suppressed(hash, now)),
        failOpen(false, "suppression check"),
      ),
    admitSignInCode: (email, now) =>
      Effect.gen(function* () {
        const hash = yield* addressHash(email);
        if (yield* suppressed(hash, now)) return { kind: "suppressed" } satisfies MailAdmission;
        const day = Math.floor(now / DAY_MS);
        const counted = yield* query(() =>
          database.prepare(COUNT_SIGN_IN_CODE_SQL).bind(hash, day).first<{ sends: number }>(),
        );
        const sends = counted?.sends ?? 0;
        if (sends <= DAILY_SIGN_IN_CODE_LIMIT)
          return { kind: "allowed", repeatToday: sends > 1 } satisfies MailAdmission;
        const retryAfterSeconds = Math.max(1, Math.ceil(((day + 1) * DAY_MS - now) / 1_000));
        return { kind: "daily_limit", retryAfterSeconds } satisfies MailAdmission;
      }).pipe(failOpen<MailAdmission>({ kind: "allowed", repeatToday: false }, "sign-in admission")),
    releaseSignInCode: (email, now) =>
      addressHash(email).pipe(
        Effect.flatMap((hash) =>
          query(() =>
            database
              .prepare(RELEASE_SIGN_IN_CODE_SQL)
              .bind(hash, Math.floor(now / DAY_MS))
              .run(),
          ),
        ),
        Effect.asVoid,
        failOpen<void>(undefined, "sign-in release"),
      ),
  };
}

export function mailRecipientDayCutoff(now: number): number {
  return Math.floor(now / DAY_MS) - 2;
}

export function mailBounceSuppressionCutoff(now: number): number {
  return now - BOUNCE_SUPPRESSION_MS;
}
