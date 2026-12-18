import { Effect, Result, Schema } from "effect";
import type { AccountAnalytics } from "./account-analytics";
import { createServerReadyEmailDelivery, type EmailDeliveryBindings } from "./email-delivery";
import { type HostD1ModeBindings, hostD1Rows } from "./host-d1";
import { activeMailSuppression, mailAddressHasherFor } from "./mail-guard";
import { AMBIGUOUS_DELIVERY_ERRORS } from "./smtp-email-delivery";
import type { WorkerBindings } from "./types";

export type CustomServerReadyEmailBindings = EmailDeliveryBindings &
  HostD1ModeBindings &
  Pick<WorkerBindings, "DB" | "SITE_REPORT_HASH_SECRET">;

interface PendingEmail {
  server_id: string;
  owner_user_id: string;
  queued_at: number;
  next_attempt_at: number;
  attempts: number;
  email: string | null;
}

class ReadyEmailError extends Schema.TaggedError<ReadyEmailError>()("ReadyEmailError", {}) {}

const MINUTE = 60_000;
const MAX_ATTEMPTS = 3;
const RECIPIENT_SQL = `(SELECT u.email FROM users u
  WHERE u.id = e.owner_user_id AND u.deleted_at IS NULL AND EXISTS (
    SELECT 1 FROM billing_subscriptions b
    WHERE b.server_id = e.server_id AND b.user_id = u.id AND b.status = 'active'))`;

function query<A>(run: () => Promise<A>) {
  return Effect.tryPromise({ try: run, catch: () => new ReadyEmailError({}) });
}

const deliver = Effect.fn("CustomServerReadyEmail.deliver")(function* (
  bindings: CustomServerReadyEmailBindings,
  send: NonNullable<ReturnType<typeof createServerReadyEmailDelivery>>,
  item: PendingEmail,
  now: number,
) {
  const database = bindings.DB;
  const rescheduleOrSkip = (next: number | null) =>
    query(() =>
      database
        .prepare(
          `UPDATE custom_server_ready_emails SET status = ?1, next_attempt_at = ?2
           WHERE server_id = ?3 AND next_attempt_at = ?4`,
        )
        .bind(next === null ? "skipped" : "pending", next, item.server_id, item.next_attempt_at)
        .run(),
    );
  const email = item.email;
  if (!email) return yield* rescheduleOrSkip(null);
  const server = yield* query(() =>
    hostD1Rows(bindings)
      .prepare(
        `SELECT CASE WHEN r.machine_token_hash IS NOT NULL AND m.membership_id IS NOT NULL
           AND h.observed_state = 'running' THEN r.name END AS name
         FROM hosted_servers h
         LEFT JOIN remote_hosts r ON r.host_id = h.server_id
         LEFT JOIN remote_memberships m ON m.host_id = h.server_id AND m.user_id = h.owner_user_id
         WHERE h.server_id = ?1 AND h.owner_user_id = ?2 AND h.configuration IS NOT NULL
           AND h.desired_state = 'running' AND h.claim_redeemed_at IS NOT NULL
           AND (r.host_id IS NULL OR r.owner_user_id = h.owner_user_id)
           AND (m.membership_id IS NULL OR (m.role = 'owner' AND m.status = 'active'))
           AND (h.deletion_scheduled_at IS NULL OR h.deletion_scheduled_at > ?3)`,
      )
      .bind(item.server_id, item.owner_user_id, now)
      .first<{ name: string | null }>(),
  );
  if (!server) return yield* rescheduleOrSkip(null);
  if (!server.name) {
    const wait = now - item.queued_at < 10 * MINUTE ? MINUTE : 15 * MINUTE;
    return yield* rescheduleOrSkip(now + wait);
  }
  const hashAddress = mailAddressHasherFor(bindings);
  if (!hashAddress) return yield* new ReadyEmailError({});
  const addressHash = yield* hashAddress(email);
  if (yield* activeMailSuppression(database, addressHash, now)) return yield* rescheduleOrSkip(null);
  const claimed = yield* query(() =>
    database
      .prepare(
        `UPDATE custom_server_ready_emails AS e SET status = 'unknown', next_attempt_at = NULL, attempts = attempts + 1
         WHERE server_id = ?1 AND next_attempt_at = ?2 AND ${RECIPIENT_SQL} = ?3 RETURNING server_id`,
      )
      .bind(item.server_id, item.next_attempt_at, email)
      .first(),
  );
  if (!claimed) return;
  const result = yield* Effect.result(send(email, server.name));
  const failure = Result.isFailure(result) ? result.failure.message : null;
  if (failure && AMBIGUOUS_DELIVERY_ERRORS.has(failure)) {
    console.warn("Custom server email delivery is uncertain.");
    return;
  }
  const retry =
    failure &&
    !failure.startsWith("smtp_invalid_") &&
    failure !== "smtp_recipient_failed" &&
    item.attempts + 1 < MAX_ATTEMPTS;
  const next = retry ? now + MINUTE * 2 ** item.attempts : null;
  const status = retry ? "pending" : failure ? "failed" : "accepted";
  yield* query(() =>
    database
      .prepare("UPDATE custom_server_ready_emails SET status = ?, next_attempt_at = ? WHERE server_id = ?")
      .bind(status, next, item.server_id)
      .run(),
  );
  if (status === "failed") console.warn("Custom server email delivery failed.");
});

export const deliverCustomServerReadyEmails = Effect.fn("CustomServerReadyEmail.tick")(function* (
  bindings: CustomServerReadyEmailBindings,
  analytics: AccountAnalytics,
  now: number,
) {
  const send = yield* Effect.try({
    try: () => createServerReadyEmailDelivery(bindings, analytics),
    catch: () => new ReadyEmailError({}),
  });
  if (!send) return;
  const due = yield* query(() =>
    bindings.DB.prepare(
      `SELECT e.server_id, e.owner_user_id, e.queued_at, e.next_attempt_at, e.attempts, ${RECIPIENT_SQL} AS email
       FROM custom_server_ready_emails e WHERE e.next_attempt_at <= ? ORDER BY e.next_attempt_at LIMIT 10`,
    )
      .bind(now)
      .all<PendingEmail>(),
  );
  yield* Effect.forEach(
    due.results,
    (item) =>
      deliver(bindings, send, item, now).pipe(
        Effect.catch(() => Effect.sync(() => console.warn("Could not process a custom server email."))),
      ),
    { concurrency: 2, discard: true },
  );
});
