import { Cause, Effect, Exit, Option, Result, Schema } from "effect";
import type { AccountAnalytics, EmailFallbackReason, EmailKind, EmailMailbox, EmailResult } from "./account-analytics";
import {
  AMBIGUOUS_DELIVERY_ERRORS,
  AUTOMATED_EMAIL_HEADERS,
  EMAIL_CODE_DELIVERY_BUDGET_MS,
  type PreparedEmailMessage,
  prepareContactMessage,
  prepareEmailCode,
  prepareLicenseEmail,
  prepareOwnerTransferEmail,
  prepareTeamInvite,
  prepareWelcomeEmail,
  RATE_LIMITED_DELIVERY_ERROR,
  type SmtpEmailConfig,
  type SmtpFailure,
  sendPrivateEmail,
} from "./smtp-email-delivery";
import type {
  ContactMessageDelivery,
  EmailCodeDelivery,
  LicenseEmailDelivery,
  OwnerTransferEmailDelivery,
  TeamInviteEmailDelivery,
  WelcomeEmailDelivery,
  WorkerBindings,
} from "./types";

export class EmailDeliveryError extends Schema.TaggedError<EmailDeliveryError>()("EmailDeliveryError", {
  message: Schema.String,
}) {}

export type EmailDeliveryBindings = Pick<
  WorkerBindings,
  | "EMAIL_SMTP_HOST"
  | "EMAIL_SMTP_PORT"
  | "EMAIL_SMTP_USERNAME"
  | "EMAIL_SMTP_PASSWORD"
  | "EMAIL_SMTP_OVERFLOW_USERNAME"
  | "EMAIL_SMTP_OVERFLOW_PASSWORD"
  | "EMAIL_SMTP_OVERFLOW_2_USERNAME"
  | "EMAIL_SMTP_OVERFLOW_2_PASSWORD"
  | "EMAIL_SMTP_OVERFLOW_3_USERNAME"
  | "EMAIL_SMTP_OVERFLOW_3_PASSWORD"
  | "EMAIL_FROM"
  | "EMAIL_REPLY_TO"
  | "EMAIL_LICENSE_FROM"
  | "EMAIL_LICENSE_REPLY_TO"
  | "EMAIL_RELAY"
  | "EMAIL_FALLBACK"
  | "EMAIL_DELIVERY_WEBHOOK_URL"
  | "EMAIL_DELIVERY_WEBHOOK_SECRET"
>;

interface SmtpMailbox {
  mailbox: EmailMailbox;
  smtp: SmtpEmailConfig;
}

interface EmailSenders {
  smtp: SmtpEmailConfig;
  backups: SmtpMailbox[];
  fallback: SendEmail | null;
  inbox: string;
}

export function createEmailCodeDelivery(
  bindings: EmailDeliveryBindings,
  analytics: AccountAnalytics,
): EmailCodeDelivery | null {
  const senders = readEmailSenders(bindings);
  if (senders) {
    return {
      send: (message, options) =>
        options?.repeatToday && senders.fallback
          ? deliverThroughCloudflareFirst(
              analytics,
              "sign_in_code",
              senders,
              senders.fallback,
              prepareEmailCode(message),
            )
          : deliver(analytics, "sign_in_code", senders, prepareEmailCode(message)),
    };
  }

  const webhookUrl = bindings.EMAIL_DELIVERY_WEBHOOK_URL?.trim();
  if (!webhookUrl) return null;
  const url = new URL(webhookUrl);
  if (url.protocol !== "https:") {
    throw new Error("EMAIL_DELIVERY_WEBHOOK_URL must use HTTPS.");
  }
  const secret = bindings.EMAIL_DELIVERY_WEBHOOK_SECRET?.trim();
  const send = Effect.fn("EmailDelivery.sendCode")(function* (message: Parameters<EmailCodeDelivery["send"]>[0]) {
    const response = yield* Effect.tryPromise({
      try: (signal) =>
        fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json", ...(secret ? { Authorization: `Bearer ${secret}` } : {}) },
          body: JSON.stringify(message),
          signal: AbortSignal.any([signal, AbortSignal.timeout(10_000)]),
        }),
      catch: () => new EmailDeliveryError({ message: "email_delivery_unknown" }),
    });
    if (response.status === 429) return yield* new EmailDeliveryError({ message: RATE_LIMITED_DELIVERY_ERROR });
    if (!response.ok) return yield* new EmailDeliveryError({ message: "email_delivery_webhook_failed" });
  });
  return { send };
}

export function createTeamInviteEmailDelivery(
  bindings: EmailDeliveryBindings,
  analytics: AccountAnalytics,
): TeamInviteEmailDelivery | null {
  const senders = readEmailSenders(bindings);
  return senders ? { send: (message) => deliver(analytics, "team_invite", senders, prepareTeamInvite(message)) } : null;
}

export function createOwnerTransferEmailDelivery(
  bindings: EmailDeliveryBindings,
  analytics: AccountAnalytics,
): OwnerTransferEmailDelivery | null {
  const senders = readEmailSenders(bindings);
  return senders
    ? { send: (message) => deliver(analytics, "owner_transfer", senders, prepareOwnerTransferEmail(message)) }
    : null;
}

export function createContactMessageDelivery(
  bindings: EmailDeliveryBindings,
  analytics: AccountAnalytics,
): ContactMessageDelivery | null {
  const senders = readEmailSenders(bindings);
  return senders
    ? {
        send: (message) => deliver(analytics, "contact", senders, prepareContactMessage(senders.inbox, message)),
      }
    : null;
}

export function createWelcomeEmailDelivery(
  bindings: EmailDeliveryBindings,
  analytics: AccountAnalytics,
): WelcomeEmailDelivery | null {
  const senders = readEmailSenders(bindings);
  return senders ? { send: (message) => deliver(analytics, "welcome", senders, prepareWelcomeEmail(message)) } : null;
}

export function createLicenseEmailDelivery(
  bindings: EmailDeliveryBindings,
  analytics: AccountAnalytics,
): LicenseEmailDelivery | null {
  const senders = readEmailSenders(bindings);
  if (!senders) return null;
  const from = bindings.EMAIL_LICENSE_FROM?.trim() || senders.smtp.from;
  const licenseSenders = {
    ...senders,
    smtp: { ...senders.smtp, from },
    inbox: bindings.EMAIL_LICENSE_REPLY_TO?.trim() || from,
  };
  return { send: (message) => deliver(analytics, "license", licenseSenders, prepareLicenseEmail(message)) };
}

const deliver = Effect.fn("EmailDelivery.deliver")(function* (
  analytics: AccountAnalytics,
  kind: EmailKind,
  senders: EmailSenders,
  prepare: Effect.Effect<PreparedEmailMessage, SmtpFailure>,
): Effect.fn.Return<void, SmtpFailure | EmailDeliveryError> {
  const message = yield* prepareMessage(analytics, kind, senders, prepare);
  const startedAt = Date.now();
  const smtp = yield* Effect.result(sendThroughMailboxes(analytics, kind, smtpMailboxes(senders), message, startedAt));
  if (Result.isSuccess(smtp)) return;
  if (!senders.fallback || !canFallBack(smtp.failure.message)) return yield* smtp.failure;
  const remainingMs = EMAIL_CODE_DELIVERY_BUDGET_MS - (Date.now() - startedAt);
  if (remainingMs < MIN_SEND_MS) return yield* smtp.failure;
  console.warn("Email delivery falls back to Cloudflare:", { kind, reason: smtp.failure.message });
  const fallback = yield* Effect.result(
    trackedFallback(
      analytics,
      kind,
      "smtp_refused",
      sendThroughCloudflare(
        senders.fallback,
        senders.smtp.from,
        message,
        Math.min(CLOUDFLARE_SEND_TIMEOUT_MS, remainingMs),
      ),
    ),
  );
  if (Result.isSuccess(fallback)) return;
  return yield* AMBIGUOUS_DELIVERY_ERRORS.has(fallback.failure.message) ? fallback.failure : smtp.failure;
});

const deliverThroughCloudflareFirst = Effect.fn("EmailDelivery.cloudflareFirst")(function* (
  analytics: AccountAnalytics,
  kind: EmailKind,
  senders: EmailSenders,
  binding: SendEmail,
  prepare: Effect.Effect<PreparedEmailMessage, SmtpFailure>,
): Effect.fn.Return<void, SmtpFailure | EmailDeliveryError> {
  const message = yield* prepareMessage(analytics, kind, senders, prepare);
  const startedAt = Date.now();
  const cloudflare = yield* Effect.result(
    trackedFallback(
      analytics,
      kind,
      "resend",
      sendThroughCloudflare(binding, senders.smtp.from, message, CLOUDFLARE_SEND_TIMEOUT_MS),
    ),
  );
  if (Result.isSuccess(cloudflare)) return;
  if (AMBIGUOUS_DELIVERY_ERRORS.has(cloudflare.failure.message)) return yield* cloudflare.failure;
  const remainingMs = EMAIL_CODE_DELIVERY_BUDGET_MS - (Date.now() - startedAt);
  if (remainingMs < MIN_SEND_MS) return yield* cloudflare.failure;
  console.warn("Email delivery falls back to SMTP after a Cloudflare failure:", { kind });
  return yield* withinBudget(
    sendThroughMailboxes(analytics, kind, smtpMailboxes(senders), message, startedAt),
    remainingMs,
  );
});

function smtpMailboxes(senders: EmailSenders): SmtpMailbox[] {
  return [{ mailbox: "primary", smtp: senders.smtp }, ...senders.backups];
}

const prepareMessage = Effect.fn("EmailDelivery.prepare")(function* (
  analytics: AccountAnalytics,
  kind: EmailKind,
  senders: EmailSenders,
  prepare: Effect.Effect<PreparedEmailMessage, SmtpFailure>,
): Effect.fn.Return<PreparedEmailMessage, SmtpFailure> {
  const prepared = yield* Effect.result(prepare);
  if (Result.isFailure(prepared)) {
    analytics.track(null, { name: "email_sent", kind, result: "failed", mailbox: "primary" });
    return yield* prepared.failure;
  }
  return withInboxReply(senders, prepared.success);
});

function withinBudget<E>(
  send: Effect.Effect<void, E>,
  remainingMs: number,
): Effect.Effect<void, E | EmailDeliveryError> {
  return send.pipe(
    Effect.timeoutOrElse({
      duration: remainingMs,
      orElse: () => Effect.fail(new EmailDeliveryError({ message: "email_delivery_unknown" })),
    }),
  );
}

const sendThroughMailboxes = Effect.fn("EmailDelivery.mailboxes")(function* (
  analytics: AccountAnalytics,
  kind: EmailKind,
  mailboxes: SmtpMailbox[],
  message: PreparedEmailMessage,
  startedAt: number,
): Effect.fn.Return<void, SmtpFailure | EmailDeliveryError> {
  const failures: Array<SmtpFailure | EmailDeliveryError> = [];
  for (const { mailbox, smtp } of mailboxes) {
    const remainingMs = EMAIL_CODE_DELIVERY_BUDGET_MS - (Date.now() - startedAt);
    if (failures.length > 0 && remainingMs < MIN_SEND_MS) break;
    const send = sendPrivateEmail(smtp, message);
    const sent = yield* Effect.result(
      trackedSmtp(analytics, kind, mailbox, failures.length === 0 ? send : withinBudget(send, remainingMs)),
    );
    if (Result.isSuccess(sent)) return;
    if (
      failures.length === 0 ? !canFallBack(sent.failure.message) : AMBIGUOUS_DELIVERY_ERRORS.has(sent.failure.message)
    ) {
      return yield* sent.failure;
    }
    failures.push(sent.failure);
  }
  const reported = failures.find((failure) => failure.message === RATE_LIMITED_DELIVERY_ERROR) ?? failures[0];
  if (!reported) return yield* new EmailDeliveryError({ message: "email_delivery_unknown" });
  return yield* reported;
});

function canFallBack(message: string): boolean {
  return (
    !AMBIGUOUS_DELIVERY_ERRORS.has(message) &&
    !message.startsWith("smtp_invalid_") &&
    message !== "smtp_port_must_be_465" &&
    message !== "smtp_recipient_failed"
  );
}

const CLOUDFLARE_SEND_TIMEOUT_MS = 10_000;
const MIN_SEND_MS = 2_000;

const sendThroughCloudflare = Effect.fn("EmailDelivery.cloudflare")(function* (
  binding: SendEmail,
  from: string,
  message: PreparedEmailMessage,
  timeoutMs: number,
): Effect.fn.Return<void, EmailDeliveryError> {
  const { subject, text, html } = message.content;
  yield* Effect.tryPromise({
    try: () =>
      binding.send({
        from: { name: "OpenBot", email: from },
        to: message.email,
        ...(message.replyTo ? { replyTo: message.replyTo } : {}),
        subject,
        text,
        html,
        headers: { ...AUTOMATED_EMAIL_HEADERS },
      }),
    catch: (error) => {
      console.warn("Cloudflare email delivery failed:", cloudflareErrorCode(error));
      return new EmailDeliveryError({ message: "email_delivery_fallback_failed" });
    },
  }).pipe(
    Effect.timeoutOrElse({
      duration: timeoutMs,
      orElse: () => Effect.fail(new EmailDeliveryError({ message: "email_delivery_unknown" })),
    }),
  );
});

function cloudflareErrorCode(error: unknown): string {
  const code = error instanceof Error && "code" in error ? error.code : undefined;
  if (typeof code === "string" && /^[A-Za-z0-9_.-]{1,64}$/u.test(code)) return code;
  return error instanceof Error ? error.name : typeof error;
}

function trackedSmtp<E extends { message: string }>(
  analytics: AccountAnalytics,
  kind: EmailKind,
  mailbox: EmailMailbox,
  send: Effect.Effect<void, E>,
): Effect.Effect<void, E> {
  return Effect.onExit(send, (exit) =>
    Effect.sync(() => analytics.track(null, { name: "email_sent", kind, result: sendResult(exit), mailbox })),
  );
}

function trackedFallback<E extends { message: string }>(
  analytics: AccountAnalytics,
  kind: EmailKind,
  reason: EmailFallbackReason,
  send: Effect.Effect<void, E>,
): Effect.Effect<void, E> {
  return Effect.onExit(send, (exit) =>
    Effect.sync(() => analytics.track(null, { name: "email_fallback_sent", kind, result: sendResult(exit), reason })),
  );
}

function sendResult(exit: Exit.Exit<void, { message: string }>): EmailResult {
  if (Exit.isSuccess(exit)) return "accepted";
  if (Cause.hasInterruptsOnly(exit.cause)) return "unknown";
  const error = Cause.findErrorOption(exit.cause);
  if (Option.isNone(error)) return "failed";
  if (error.value.message === RATE_LIMITED_DELIVERY_ERROR) return "rate_limited";
  return AMBIGUOUS_DELIVERY_ERRORS.has(error.value.message) ? "unknown" : "failed";
}

function readEmailSenders(bindings: EmailDeliveryBindings): EmailSenders | null {
  const smtp = readSmtpConfig(bindings);
  if (!smtp) return null;
  return {
    smtp: smtp.primary,
    backups: readBackupMailboxes(bindings, smtp.backup),
    fallback: bindings.EMAIL_FALLBACK ?? null,
    inbox: bindings.EMAIL_REPLY_TO?.trim() || smtp.primary.from,
  };
}

function readBackupMailboxes(bindings: EmailDeliveryBindings, backup: SmtpEmailConfig): SmtpMailbox[] {
  return [
    readBackupMailbox(
      "overflow_2",
      bindings.EMAIL_SMTP_OVERFLOW_2_USERNAME,
      bindings.EMAIL_SMTP_OVERFLOW_2_PASSWORD,
      backup,
    ),
    readBackupMailbox(
      "overflow_3",
      bindings.EMAIL_SMTP_OVERFLOW_3_USERNAME,
      bindings.EMAIL_SMTP_OVERFLOW_3_PASSWORD,
      backup,
    ),
    readBackupMailbox("overflow", bindings.EMAIL_SMTP_OVERFLOW_USERNAME, bindings.EMAIL_SMTP_OVERFLOW_PASSWORD, backup),
  ].flat();
}

function readBackupMailbox(
  mailbox: EmailMailbox,
  rawUsername: string | undefined,
  password: string | undefined,
  backup: SmtpEmailConfig,
): SmtpMailbox[] {
  const username = rawUsername?.trim();
  if (!username || !password) return [];
  return [{ mailbox, smtp: { ...backup, username, password, from: username } }];
}

function withInboxReply(senders: EmailSenders, message: PreparedEmailMessage): PreparedEmailMessage {
  if (message.replyTo || senders.inbox === senders.smtp.from) return message;
  return { ...message, replyTo: senders.inbox };
}

function readSmtpConfig(bindings: EmailDeliveryBindings): { primary: SmtpEmailConfig; backup: SmtpEmailConfig } | null {
  const values = {
    host: bindings.EMAIL_SMTP_HOST?.trim(),
    port: bindings.EMAIL_SMTP_PORT?.trim(),
    username: bindings.EMAIL_SMTP_USERNAME?.trim(),
    password: bindings.EMAIL_SMTP_PASSWORD,
    from: bindings.EMAIL_FROM?.trim(),
  };
  const configuredCount = Object.values(values).filter((value) => value !== undefined && value !== "").length;
  if (configuredCount === 0) return null;
  if (
    configuredCount !== Object.keys(values).length ||
    !values.host ||
    !values.port ||
    !values.username ||
    !values.password ||
    !values.from
  ) {
    throw new Error("SMTP email delivery configuration is incomplete.");
  }
  const hosts = values.host.split(",").map((host) => host.trim());
  const [primaryHost, backupHost = primaryHost] = hosts;
  if (!primaryHost || !backupHost || hosts.length > 2) {
    throw new Error("EMAIL_SMTP_HOST must name one host, or a primary host and a backup host.");
  }
  const primary: SmtpEmailConfig = {
    host: primaryHost,
    port: Number(values.port),
    username: values.username,
    password: values.password,
    from: values.from,
    ...(bindings.EMAIL_RELAY ? { relay: bindings.EMAIL_RELAY } : {}),
  };
  return { primary, backup: { ...primary, host: backupHost } };
}
