import { execFile } from "node:child_process";
import { createSign, generateKeyPairSync, type KeyObject } from "node:crypto";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import { sourceText } from "@openbot/i18n/source";
import { Effect } from "effect";
import { getPlatformProxy } from "wrangler";
import { pruneExpiredAuthData } from "../src/server/auth-data-retention";
import { AuthService, AuthServiceError } from "../src/server/auth-service";
import { D1AuthRepository } from "../src/server/d1-auth-repository";
import { EmailDeliveryError } from "../src/server/email-delivery";
import { HumanCheckError, recordHumanCheck } from "../src/server/human-check";
import { createD1MailGuard, humanCheckTokens, mailAddressHasher } from "../src/server/mail-guard";
import { checkMailReputation } from "../src/server/mail-reputation-alert";
import { handleResendWebhook, ResendWebhookError } from "../src/server/resend-webhook";
import { handleSesWebhook, SesWebhookError } from "../src/server/ses-webhook";

const run = promisify(execFile);
const ROOT = resolve(import.meta.dirname, "../../..");
const SOURCE = join(ROOT, "apps", "auth-api");
const OUT_DIR = join(ROOT, ".openbot-build", "mail-bounce-guard");
const WRANGLER = join(ROOT, "node_modules", ".bin", process.platform === "win32" ? "wrangler.cmd" : "wrangler");
const DAY_MS = 24 * 60 * 60_000;
const START = Date.UTC(2026, 11, 9, 1, 0, 0);
const SES_TOPIC = "arn:aws:sns:us-east-1:123456789012:openbot-ses-events";
const SNS_ORIGIN = "https://sns.us-east-1.amazonaws.com";
const SES_CERT_URL = `${SNS_ORIGIN}/SimpleNotificationService-e2e.pem`;
const TURNSTILE_PASS_SECRET = "1x0000000000000000000000000000000AA";
const TURNSTILE_FAIL_SECRET = "2x0000000000000000000000000000000AA";
const TURNSTILE_TEST_RESPONSE = "XXXX.DUMMY.TOKEN.XXXX";
const SUBSCRIBE_URL = `${SNS_ORIGIN}/?Action=ConfirmSubscription&TopicArn=${encodeURIComponent(SES_TOPIC)}&Token=e2e-token`;

const checks: { name: string; passed: boolean; detail?: unknown }[] = [];
const check = (name: string, passed: boolean, detail?: unknown) => {
  checks.push({ name, passed, ...(detail === undefined ? {} : { detail }) });
};

type Outcome =
  | { accepted: true; value: string | null }
  | {
      accepted: false;
      code: string;
      status?: number;
      message?: string;
      suggestion?: string;
      retryAfterSeconds?: number;
      humanCheckToken?: string;
    };

const refusal = (error: Error): Outcome => {
  if (error instanceof AuthServiceError) {
    return {
      accepted: false,
      code: error.code,
      status: error.status,
      message: error.message,
      ...(error.suggestion === undefined ? {} : { suggestion: error.suggestion }),
      ...(error.retryAfterSeconds === undefined ? {} : { retryAfterSeconds: error.retryAfterSeconds }),
      ...(error.humanCheckToken === undefined ? {} : { humanCheckToken: error.humanCheckToken }),
    };
  }
  if (error instanceof HumanCheckError) return { accepted: false, code: error.code, status: error.status };
  if (error instanceof ResendWebhookError) return { accepted: false, code: error.code, status: error.status };
  if (error instanceof SesWebhookError) return { accepted: false, code: error.code, status: error.status };
  return { accepted: false, code: error.message };
};

const outcome = <A, E extends Error>(effect: Effect.Effect<A, E>): Promise<Outcome> =>
  Effect.runPromise(
    effect.pipe(
      Effect.match({
        onSuccess: (value): Outcome => ({ accepted: true, value: typeof value === "string" ? value : null }),
        onFailure: refusal,
      }),
    ),
  );

const failedWith = (result: Outcome, code: string) => !result.accepted && result.code === code;
const refusedWithText = (result: Outcome, text: string) => !result.accepted && result.message === text;
const NEW_ADDRESS_LIMIT_TEXT = sourceText("error.team.newAddressSignInLimit");
const SIGN_IN_LIMIT_TEXT = sourceText("error.team.tooManySignInAttempts");

interface ResendTestEvent {
  readonly type: string;
  readonly created_at?: string;
  readonly data: { readonly to: string | readonly string[]; readonly bounce?: { type: string; subType: string } };
}

const randomSecret = () => `whsec_${btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(24))))}`;

async function svixSignature(secret: string, id: string, timestamp: string, payload: string) {
  const keyBytes = Uint8Array.from(atob(secret.slice("whsec_".length)), (character) => character.charCodeAt(0));
  const key = await crypto.subtle.importKey("raw", keyBytes, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signed = new Uint8Array(
    await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${id}.${timestamp}.${payload}`)),
  );
  return `v1,${btoa(String.fromCharCode(...signed))}`;
}

const SNS_SIGNED_FIELDS = {
  Notification: ["Message", "MessageId", "Subject", "Timestamp", "TopicArn", "Type"],
  SubscriptionConfirmation: ["Message", "MessageId", "SubscribeURL", "Timestamp", "Token", "TopicArn", "Type"],
  UnsubscribeConfirmation: ["Message", "MessageId", "SubscribeURL", "Timestamp", "Token", "TopicArn", "Type"],
} as const;

type SnsType = keyof typeof SNS_SIGNED_FIELDS;

interface SesTestRecipient {
  readonly emailAddress: string;
}

interface SesTestEvent {
  readonly eventType?: string;
  readonly notificationType?: string;
  readonly bounce?: {
    readonly bounceType: string;
    readonly bounceSubType: string;
    readonly timestamp: string;
    readonly bouncedRecipients: readonly SesTestRecipient[];
  };
  readonly complaint?: { readonly timestamp: string; readonly complainedRecipients: readonly SesTestRecipient[] };
}

interface SnsTestOptions {
  readonly id?: string;
  readonly at?: number;
  readonly topic?: string;
  readonly certificateUrl?: string;
  readonly version?: string;
  readonly subscribeUrl?: string;
  readonly key?: string | KeyObject;
}

function signSns(type: SnsType, fields: Readonly<Record<string, string>>, key: string | KeyObject) {
  const text = SNS_SIGNED_FIELDS[type]
    .filter((name) => fields[name] !== undefined)
    .map((name) => `${name}\n${fields[name]}\n`)
    .join("");
  return createSign("RSA-SHA256").update(text).sign(key, "base64");
}

const work = await mkdtemp(join(tmpdir(), "mail-bounce-guard-e2e-"));
const state = join(work, "state");
const config = join(work, "wrangler.jsonc");
await writeFile(
  config,
  JSON.stringify({
    name: "mail-bounce-guard-e2e",
    compatibility_date: "2026-08-18",
    compatibility_flags: ["nodejs_compat"],
    d1_databases: [
      {
        binding: "DB",
        database_name: "openbot-auth-mail-bounce",
        database_id: "mail-bounce-e2e",
        migrations_dir: join(SOURCE, "migrations"),
      },
    ],
  }),
);
await run(
  WRANGLER,
  ["d1", "migrations", "apply", "openbot-auth-mail-bounce", "--local", "--persist-to", state, "-c", config],
  { cwd: work, env: { ...process.env, CI: "1", WRANGLER_SEND_METRICS: "false" }, maxBuffer: 64 * 1024 * 1024 },
);
const proxy = await getPlatformProxy<{ DB: D1Database }>({
  configPath: config,
  persist: { path: join(state, "v3") },
  envFiles: [],
});

try {
  const database = proxy.env.DB;
  const addressHash = mailAddressHasher("mail-bounce-guard-e2e-secret");
  const mailGuard = createD1MailGuard(database, addressHash);
  const webhookSecret = randomSecret();
  let clock = START;
  const sent: string[] = [];
  let sourceIndex = 0;
  const nextSourceIp = () => {
    sourceIndex += 1;
    return `198.51.100.${sourceIndex % 250}`;
  };
  const auth = new AuthService({
    repository: new D1AuthRepository(database),
    delivery: { send: (message) => Effect.sync(() => void sent.push(message.email)) },
    now: () => clock,
    mailGuard,
  });
  const signIn = async (email: string) => {
    const before = sent.length;
    const result = await outcome(auth.startEmailSignIn(email, nextSourceIp()));
    return { result, delivered: sent.length > before };
  };
  const countRows = async (sql: string, ...values: unknown[]) =>
    (
      await database
        .prepare(sql)
        .bind(...values)
        .first<{ n: number }>()
    )?.n ?? -1;

  for (const [typed, intended] of [
    ["person@gmial.com", "person@gmail.com"],
    ["Person@GMAIL.CON", "person@gmail.com"],
    ["person@hotmial.com", "person@hotmail.com"],
    ["person@yahooo.com", "person@yahoo.com"],
  ] as const) {
    const { result, delivered } = await signIn(typed);
    check(
      `sign-in refuses ${typed} and suggests ${intended}`,
      failedWith(result, "invalid_email") && !result.accepted && result.suggestion === intended && !delivered,
      result,
    );
  }
  for (const email of ["person@gmail.com", "person@hotmail.fr", "person@hotmail.gr", "person@yahoo.gr"]) {
    const { result, delivered } = await signIn(email);
    check(`sign-in sends the code to the real domain of ${email}`, result.accepted && delivered, result);
  }
  const inviteTypo = await outcome(auth.admitInviteRecipient("friend@outlok.com"));
  check(
    "an invitation to a mistyped domain also gets the suggestion",
    failedWith(inviteTypo, "invalid_email") && !inviteTypo.accepted && inviteTypo.suggestion === "friend@outlook.com",
    inviteTypo,
  );

  const deadDomains = new Set(["gmaik.com"]);
  const dnsAuth = new AuthService({
    repository: new D1AuthRepository(database),
    delivery: { send: (message) => Effect.sync(() => void sent.push(message.email)) },
    now: () => clock,
    mailGuard,
    receivesMail: (email) => Effect.succeed(!deadDomains.has(email.slice(email.lastIndexOf("@") + 1))),
  });
  const dnsSignIn = async (email: string) => {
    const before = sent.length;
    const result = await outcome(dnsAuth.startEmailSignIn(email, nextSourceIp()));
    return { result, delivered: sent.length > before };
  };
  const nearProvider = await dnsSignIn("person@proton.de");
  check(
    "a domain one edit from a provider that receives mail is accepted",
    nearProvider.result.accepted && nearProvider.delivered,
    nearProvider.result,
  );
  const deadTypo = await dnsSignIn("person@gmaik.com");
  check(
    "a dead domain one edit from a provider gets the suggestion",
    failedWith(deadTypo.result, "invalid_email") &&
      !deadTypo.result.accepted &&
      deadTypo.result.suggestion === "person@gmail.com" &&
      !deadTypo.delivered,
    deadTypo.result,
  );
  const knownTypo = await dnsSignIn("person@proton.co");
  check(
    "a known typo is refused also when its domain receives mail",
    failedWith(knownTypo.result, "invalid_email") &&
      !knownTypo.result.accepted &&
      knownTypo.result.suggestion === "person@proton.me" &&
      !knownTypo.delivered,
    knownTypo.result,
  );

  const deliver = async (
    event: ResendTestEvent,
    options: { id?: string; at?: number; secret?: string; tamper?: boolean } = {},
  ) => {
    const id = options.id ?? `msg_${crypto.randomUUID()}`;
    const timestamp = String(Math.floor((options.at ?? clock) / 1_000));
    const payload = JSON.stringify(event);
    const signature = await svixSignature(options.secret ?? webhookSecret, id, timestamp, payload);
    return outcome(
      handleResendWebhook(
        { database, secret: webhookSecret, addressHash, now: () => clock },
        { id, timestamp, signature },
        options.tamper ? payload.replace("bounced", "sent") : payload,
      ),
    );
  };
  const bounced = (to: string | string[], type = "Permanent") => ({
    type: "email.bounced",
    created_at: new Date(clock).toISOString(),
    data: { to, bounce: { type, subType: "General" } },
  });

  const wrongSecret = await deliver(bounced("bounce@gmail.com"), { secret: randomSecret() });
  check("the webhook refuses an event signed with another secret", failedWith(wrongSecret, "invalid_signature"));
  const tampered = await deliver(bounced("bounce@gmail.com"), { tamper: true });
  check("the webhook refuses a changed body", failedWith(tampered, "invalid_signature"));
  const stale = await deliver(bounced("bounce@gmail.com"), { at: clock - 10 * 60_000 });
  check("the webhook refuses an event older than 5 minutes", failedWith(stale, "invalid_signature"));
  const unsigned = await outcome(
    handleResendWebhook(
      { database, secret: webhookSecret, addressHash, now: () => clock },
      { id: null, timestamp: null, signature: null },
      JSON.stringify(bounced("bounce@gmail.com")),
    ),
  );
  check("the webhook refuses an event with no signature", failedWith(unsigned, "invalid_signature"));
  check(
    "refused events store nothing",
    (await countRows("SELECT COUNT(*) AS n FROM mail_suppressions")) === 0 &&
      (await countRows("SELECT COUNT(*) AS n FROM mail_delivery_events")) === 0,
  );

  const repeatedId = `msg_${crypto.randomUUID()}`;
  const first = await deliver(bounced(["Bounce Person <Bounce@Gmail.com>"]), { id: repeatedId });
  const again = await deliver(bounced(["Bounce Person <Bounce@Gmail.com>"]), { id: repeatedId });
  check("a signed hard bounce is recorded", first.accepted && first.value === "recorded", first);
  check(
    "the same event ID is counted once",
    again.accepted &&
      (await countRows("SELECT COUNT(*) AS n FROM mail_delivery_events WHERE event_id = ?", repeatedId)) === 1,
    again,
  );
  const storedHash = await Effect.runPromise(addressHash("bounce@gmail.com"));
  check(
    "the suppression stores the address hash, not the address",
    (await countRows("SELECT COUNT(*) AS n FROM mail_suppressions WHERE address_hash = ?", storedHash)) === 1 &&
      (await countRows("SELECT COUNT(*) AS n FROM mail_suppressions WHERE address_hash LIKE '%@%'")) === 0,
  );
  const suppressedAt = () =>
    countRows("SELECT updated_at AS n FROM mail_suppressions WHERE address_hash = ?", storedHash);
  const firstSuppressedAt = await suppressedAt();
  clock += 60_000;
  const replayed = await deliver(bounced(["Bounce Person <Bounce@Gmail.com>"]), { id: repeatedId });
  check(
    "a replayed event does not make the suppression longer",
    replayed.accepted && (await suppressedAt()) === firstSuppressedAt,
    { replayed, firstSuppressedAt },
  );

  const softBounce = await deliver(bounced("soft@gmail.com", "Transient"));
  check(
    "a soft bounce is counted but does not suppress the address",
    softBounce.accepted && !(await Effect.runPromise(mailGuard.isSuppressed("soft@gmail.com", clock))),
    softBounce,
  );
  const delivered = await deliver({ type: "email.delivered", data: { to: "bounce@gmail.com" } });
  check("an event kind that the guard does not use is ignored", delivered.accepted && delivered.value === "ignored");

  clock += 2 * 60_000;
  const suppressedSignIn = await signIn("bounce@gmail.com");
  check(
    "sign-in refuses a hard-bounced address and sends nothing",
    failedWith(suppressedSignIn.result, "email_undeliverable") &&
      !suppressedSignIn.result.accepted &&
      suppressedSignIn.result.status === 422 &&
      !suppressedSignIn.delivered,
    suppressedSignIn.result,
  );
  const suppressedInvite = await outcome(auth.admitInviteRecipient("BOUNCE@gmail.com"));
  check("an invitation to a hard-bounced address is refused", failedWith(suppressedInvite, "email_undeliverable"));
  const otherSignIn = await signIn("other@gmail.com");
  check("sign-in to another address still sends", otherSignIn.result.accepted && otherSignIn.delivered);

  const complaint = await deliver({
    type: "email.complained",
    created_at: new Date(clock).toISOString(),
    data: { to: ["spam@gmail.com"] },
  });
  const laterBounce = await deliver(bounced("spam@gmail.com"));
  check("a complaint is recorded", complaint.accepted && laterBounce.accepted);
  check(
    "a later bounce does not turn a complaint into a bounce",
    (
      await database
        .prepare("SELECT reason FROM mail_suppressions WHERE address_hash = ?")
        .bind(await Effect.runPromise(addressHash("spam@gmail.com")))
        .first<{ reason: string }>()
    )?.reason === "complaint",
  );

  const afterExpiry = clock + 31 * DAY_MS;
  check(
    "a hard bounce stops blocking after 30 days",
    !(await Effect.runPromise(mailGuard.isSuppressed("bounce@gmail.com", afterExpiry))),
  );
  check(
    "a complaint still blocks after 30 days",
    await Effect.runPromise(mailGuard.isSuppressed("spam@gmail.com", afterExpiry)),
  );

  const addAccount = (id: string, email: string) =>
    database
      .prepare(
        "INSERT INTO users(id, identity_key, email, name, avatar_url, created_at, updated_at) VALUES (?, ?, ?, NULL, NULL, ?, ?)",
      )
      .bind(id, `email:${email}`, email, clock, clock)
      .run();
  const bouncedOwner = "owner@hotmail.com";
  await addAccount("bounced-owner", bouncedOwner);
  await addAccount("complained-owner", "spam@gmail.com");
  clock += 16 * 60_000;
  const ownerFirstCode = await signIn(bouncedOwner);
  const ownerBounce = await deliver(bounced(bouncedOwner));
  clock += 16 * 60_000;
  const ownerRetry = await signIn(bouncedOwner);
  check(
    "an address with an account gets 1 more code on the day its code bounced",
    ownerFirstCode.delivered && ownerBounce.accepted && ownerRetry.result.accepted && ownerRetry.delivered,
    { first: ownerFirstCode.result, ownerBounce, retry: ownerRetry.result },
  );
  clock += 16 * 60_000;
  const ownerSecondRetry = await signIn(bouncedOwner);
  check(
    "the 2nd code after a hard bounce is refused until midnight UTC",
    failedWith(ownerSecondRetry.result, "rate_limited") &&
      refusedWithText(ownerSecondRetry.result, SIGN_IN_LIMIT_TEXT) &&
      !ownerSecondRetry.result.accepted &&
      ownerSecondRetry.result.retryAfterSeconds ===
        Math.ceil(((Math.floor(clock / DAY_MS) + 1) * DAY_MS - clock) / 1_000) &&
      ownerSecondRetry.result.humanCheckToken === undefined &&
      !ownerSecondRetry.delivered,
    ownerSecondRetry.result,
  );
  const ownerInvite = await outcome(auth.admitInviteRecipient(bouncedOwner));
  check(
    "an invitation to a hard-bounced account address is refused",
    failedWith(ownerInvite, "email_undeliverable"),
    ownerInvite,
  );
  clock = (Math.floor(clock / DAY_MS) + 1) * DAY_MS + 60 * 60_000;
  const ownerNextDay = await signIn(bouncedOwner);
  check(
    "the hard-bounced account address gets a code again on the next day",
    ownerNextDay.result.accepted && ownerNextDay.delivered,
    ownerNextDay.result,
  );
  const complainedOwner = await signIn("spam@gmail.com");
  check(
    "an address with an account and a spam report gets no code",
    failedWith(complainedOwner.result, "email_undeliverable") && !complainedOwner.delivered,
    complainedOwner.result,
  );

  await run(
    "openssl",
    [
      "req",
      "-x509",
      "-newkey",
      "rsa:2048",
      "-nodes",
      "-keyout",
      join(work, "sns-key.pem"),
      "-out",
      join(work, "sns-cert.pem"),
      "-subj",
      "/CN=sns.amazonaws.com",
      "-days",
      "1",
    ],
    { cwd: work },
  );
  const snsKey = await readFile(join(work, "sns-key.pem"), "utf8");
  const snsCertificate = await readFile(join(work, "sns-cert.pem"), "utf8");
  const strangerKey = generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey;
  const fetched: string[] = [];
  const snsFetch = async (input: string) => {
    fetched.push(input);
    if (input === SES_CERT_URL) return new Response(snsCertificate);
    if (input.endsWith(".pem")) return new Response("missing", { status: 500 });
    return new Response("<ConfirmSubscriptionResponse/>");
  };
  const snsMessage = (type: SnsType, message: string, options: SnsTestOptions = {}) => {
    const fields: Record<string, string> = {
      Type: type,
      MessageId: options.id ?? crypto.randomUUID(),
      TopicArn: options.topic ?? SES_TOPIC,
      Message: message,
      Timestamp: new Date(options.at ?? clock).toISOString(),
      SignatureVersion: options.version ?? "2",
      SigningCertURL: options.certificateUrl ?? SES_CERT_URL,
      ...(type === "Notification" ? {} : { SubscribeURL: options.subscribeUrl ?? SUBSCRIBE_URL, Token: "e2e-token" }),
    };
    return JSON.stringify({ ...fields, Signature: signSns(type, fields, options.key ?? snsKey) });
  };
  const deliverSns = (payload: string) =>
    outcome(
      handleSesWebhook({ database, topicArn: SES_TOPIC, addressHash, now: () => clock, fetch: snsFetch }, payload),
    );
  const sesEvent = (event: SesTestEvent) =>
    JSON.stringify({ mail: { timestamp: new Date(clock).toISOString() }, ...event });
  const sesBounce = (
    address: string,
    bounceType = "Permanent",
    typeKey: "eventType" | "notificationType" = "eventType",
  ) =>
    sesEvent({
      ...(typeKey === "eventType" ? { eventType: "Bounce" } : { notificationType: "Bounce" }),
      bounce: {
        bounceType,
        bounceSubType: "General",
        timestamp: new Date(clock).toISOString(),
        bouncedRecipients: [{ emailAddress: address }],
      },
    });
  const storedRows = async () =>
    (await countRows("SELECT COUNT(*) AS n FROM mail_suppressions")) +
    (await countRows("SELECT COUNT(*) AS n FROM mail_delivery_events"));
  const rowsBeforeSes = await storedRows();

  const otherTopic = await deliverSns(
    snsMessage("Notification", sesBounce("ses-bounce@gmail.com"), {
      topic: "arn:aws:sns:us-east-1:210987654321:openbot-ses-events",
    }),
  );
  check(
    "the SES webhook refuses another SNS topic before it loads a certificate",
    failedWith(otherTopic, "unknown_topic") && fetched.length === 0,
    otherTopic,
  );
  for (const certificateUrl of [
    "http://sns.us-east-1.amazonaws.com/SimpleNotificationService-e2e.pem",
    "https://sns.us-east-1.amazonaws.com.example.net/SimpleNotificationService-e2e.pem",
    "https://sns.eu-west-1.amazonaws.com/SimpleNotificationService-e2e.pem",
    "https://sns.us-east-1.amazonaws.com/SimpleNotificationService-e2e.pem?next=1",
    "https://sns.us-east-1.amazonaws.com/SimpleNotificationService-e2e.txt",
  ]) {
    const result = await deliverSns(snsMessage("Notification", sesBounce("ses-bounce@gmail.com"), { certificateUrl }));
    check(
      `the SES webhook does not load the certificate from ${certificateUrl}`,
      failedWith(result, "invalid_signature") && fetched.length === 0,
      result,
    );
  }
  const versionOne = await deliverSns(snsMessage("Notification", sesBounce("ses-bounce@gmail.com"), { version: "1" }));
  check("the SES webhook refuses SNS signature version 1", failedWith(versionOne, "invalid_signature"));
  const staleSns = await deliverSns(
    snsMessage("Notification", sesBounce("ses-bounce@gmail.com"), { at: clock - 2 * 60 * 60_000 }),
  );
  check("the SES webhook refuses a message older than 1 hour", failedWith(staleSns, "invalid_signature"));
  const missingCertificate = await deliverSns(
    snsMessage("Notification", sesBounce("ses-bounce@gmail.com"), {
      certificateUrl: `${SNS_ORIGIN}/SimpleNotificationService-missing.pem`,
    }),
  );
  check(
    "the SES webhook asks SNS to try again when the certificate does not load",
    failedWith(missingCertificate, "certificate_unavailable") &&
      !missingCertificate.accepted &&
      missingCertificate.status === 503,
    missingCertificate,
  );
  const strangerSigned = await deliverSns(
    snsMessage("Notification", sesBounce("ses-bounce@gmail.com"), { key: strangerKey }),
  );
  check("the SES webhook refuses a message signed with another key", failedWith(strangerSigned, "invalid_signature"));
  const tamperedSns = await deliverSns(
    snsMessage("Notification", sesBounce("ses-bounce@gmail.com")).replace("ses-bounce@", "victim@"),
  );
  check("the SES webhook refuses a changed message", failedWith(tamperedSns, "invalid_signature"));
  const foreignSubscribe = await deliverSns(
    snsMessage("SubscriptionConfirmation", "Confirm", {
      subscribeUrl: "https://sns.us-east-1.amazonaws.com.example.net/?Action=ConfirmSubscription",
    }),
  );
  const otherTopicSubscribe = await deliverSns(
    snsMessage("SubscriptionConfirmation", "Confirm", {
      subscribeUrl: `${SNS_ORIGIN}/?Action=ConfirmSubscription&TopicArn=${encodeURIComponent("arn:aws:sns:us-east-1:210987654321:other")}`,
    }),
  );
  check(
    "the SES webhook does not open a subscription link to another host or topic",
    failedWith(foreignSubscribe, "invalid_event") &&
      failedWith(otherTopicSubscribe, "invalid_event") &&
      !fetched.some((url) => url.includes("ConfirmSubscription")),
    { foreignSubscribe, otherTopicSubscribe },
  );
  check("refused SES messages store nothing", (await storedRows()) === rowsBeforeSes);

  const subscribed = await deliverSns(snsMessage("SubscriptionConfirmation", "Confirm"));
  check(
    "a signed subscription confirmation opens the SNS subscription link once",
    subscribed.accepted &&
      subscribed.value === "subscribed" &&
      fetched.filter((url) => url === SUBSCRIBE_URL).length === 1,
    { subscribed, fetched },
  );
  const unsubscribed = await deliverSns(snsMessage("UnsubscribeConfirmation", "Unsubscribed"));
  check(
    "an unsubscribe confirmation does not subscribe again",
    unsubscribed.accepted &&
      unsubscribed.value === "ignored" &&
      fetched.filter((url) => url === SUBSCRIBE_URL).length === 1,
    unsubscribed,
  );

  const sesBounced = await deliverSns(snsMessage("Notification", sesBounce("SES-Bounce@Gmail.com")));
  check(
    "a signed SES hard bounce suppresses the address",
    sesBounced.accepted &&
      sesBounced.value === "recorded" &&
      (await Effect.runPromise(mailGuard.isSuppressed("ses-bounce@gmail.com", clock))),
    sesBounced,
  );
  const sesSuppressedSignIn = await signIn("ses-bounce@gmail.com");
  check(
    "sign-in refuses an address that SES reported as a hard bounce",
    failedWith(sesSuppressedSignIn.result, "email_undeliverable") && !sesSuppressedSignIn.delivered,
    sesSuppressedSignIn.result,
  );
  const identityBounce = await deliverSns(
    snsMessage("Notification", sesBounce("identity-bounce@gmail.com", "Permanent", "notificationType")),
  );
  check(
    "an SES identity notification (notificationType) also suppresses the address",
    identityBounce.accepted && (await Effect.runPromise(mailGuard.isSuppressed("identity-bounce@gmail.com", clock))),
    identityBounce,
  );
  const sesSoftBounce = await deliverSns(snsMessage("Notification", sesBounce("ses-soft@gmail.com", "Transient")));
  check(
    "an SES soft bounce is not counted and does not suppress the address",
    sesSoftBounce.accepted &&
      sesSoftBounce.value === "ignored" &&
      !(await Effect.runPromise(mailGuard.isSuppressed("ses-soft@gmail.com", clock))),
    sesSoftBounce,
  );
  const sesComplaint = await deliverSns(
    snsMessage(
      "Notification",
      sesEvent({
        eventType: "Complaint",
        complaint: {
          timestamp: new Date(clock).toISOString(),
          complainedRecipients: [{ emailAddress: "ses-spam@gmail.com" }],
        },
      }),
    ),
  );
  check(
    "an SES complaint suppresses the address as a complaint",
    sesComplaint.accepted &&
      (
        await database
          .prepare("SELECT reason FROM mail_suppressions WHERE address_hash = ?")
          .bind(await Effect.runPromise(addressHash("ses-spam@gmail.com")))
          .first<{ reason: string }>()
      )?.reason === "complaint",
    sesComplaint,
  );
  const sendId = crypto.randomUUID();
  const firstSend = await deliverSns(snsMessage("Notification", sesEvent({ eventType: "Send" }), { id: sendId }));
  const repeatedSend = await deliverSns(snsMessage("Notification", sesEvent({ eventType: "Send" }), { id: sendId }));
  check(
    "an SES send is counted once for each SNS message ID",
    firstSend.accepted &&
      repeatedSend.accepted &&
      (await countRows(
        "SELECT COUNT(*) AS n FROM mail_delivery_events WHERE event_id = ? AND kind = 'sent'",
        `sns_${sendId}`,
      )) === 1,
    { firstSend, repeatedSend },
  );
  const sesDelivery = await deliverSns(snsMessage("Notification", sesEvent({ eventType: "Delivery" })));
  check(
    "an SES event kind that the guard does not use is ignored",
    sesDelivery.accepted && sesDelivery.value === "ignored",
  );
  check(
    "the SNS certificate loads once and stays cached",
    fetched.filter((url) => url === SES_CERT_URL).length === 1,
    fetched,
  );

  const secondsToMidnight = () => Math.ceil((Math.ceil(clock / DAY_MS) * DAY_MS - clock) / 1_000);
  const startOfNextDay = () => Math.ceil(clock / DAY_MS) * DAY_MS + 60 * 60_000;
  const sendsTo = async (email: string) =>
    countRows(
      "SELECT COALESCE(SUM(sends), 0) AS n FROM mail_recipient_days WHERE address_hash = ?",
      await Effect.runPromise(addressHash(email)),
    );

  const capped = "capped@gmail.com";
  await database
    .prepare(
      "INSERT INTO users(id, identity_key, email, name, avatar_url, created_at, updated_at) VALUES (?, ?, ?, NULL, NULL, ?, ?)",
    )
    .bind("capped-user", `email:${capped}`, capped, clock, clock)
    .run();
  clock = startOfNextDay();
  const capResults: Outcome[] = [];
  for (let attempt = 0; attempt < 10; attempt += 1) {
    clock += 16 * 60_000;
    capResults.push((await signIn(capped)).result);
  }
  check(
    "sign-in sends 10 codes in one UTC day to an address that has an account",
    capResults.every((result) => result.accepted),
    capResults.filter((result) => !result.accepted),
  );
  clock += 16 * 60_000;
  const eleventh = await signIn(capped);
  const accountMidnight = secondsToMidnight();
  check(
    "the 11th code on the same day is refused with Retry-After until midnight UTC",
    failedWith(eleventh.result, "rate_limited") &&
      refusedWithText(eleventh.result, SIGN_IN_LIMIT_TEXT) &&
      !eleventh.result.accepted &&
      eleventh.result.retryAfterSeconds === accountMidnight &&
      !eleventh.delivered,
    { result: eleventh.result, secondsToMidnight: accountMidnight },
  );
  check("a refused code does not add to the count", (await sendsTo(capped)) === 10);
  clock = Math.ceil(clock / DAY_MS) * DAY_MS + 60_000;
  const nextDay = await signIn(capped);
  check("the cap starts again on the next UTC day", nextDay.result.accepted && nextDay.delivered, nextDay.result);
  const capHash = await Effect.runPromise(addressHash(capped));
  check(
    "the daily count is stored per address hash and day",
    (await countRows("SELECT COUNT(*) AS n FROM mail_recipient_days WHERE address_hash = ?", capHash)) === 2,
  );

  const fresh = "fresh@gmail.com";
  clock = startOfNextDay();
  const firstFreshDay = Math.floor(clock / DAY_MS);
  const freshFirst = await signIn(fresh);
  clock += 16 * 60_000;
  const freshSecond = await signIn(fresh);
  check(
    "sign-in sends 2 codes in one UTC day to an address with no account",
    freshFirst.result.accepted && freshFirst.delivered && freshSecond.result.accepted && freshSecond.delivered,
    { freshFirst: freshFirst.result, freshSecond: freshSecond.result },
  );
  clock += 16 * 60_000;
  const freshThird = await signIn(fresh);
  const freshMidnight = secondsToMidnight();
  check(
    "the 3rd code on the same day to an address with no account is refused until midnight UTC",
    failedWith(freshThird.result, "rate_limited") &&
      refusedWithText(freshThird.result, NEW_ADDRESS_LIMIT_TEXT) &&
      !freshThird.result.accepted &&
      freshThird.result.retryAfterSeconds === freshMidnight &&
      !freshThird.delivered &&
      (await sendsTo(fresh)) === 2,
    { result: freshThird.result, secondsToMidnight: freshMidnight },
  );
  clock = startOfNextDay();
  const freshNextDay = await signIn(fresh);
  check(
    "the address with no account gets its 3rd code on the next day",
    freshNextDay.result.accepted && freshNextDay.delivered,
    freshNextDay.result,
  );
  clock = startOfNextDay();
  const freshFourth = await signIn(fresh);
  const freshReopens = Math.ceil(((firstFreshDay + 7) * DAY_MS - clock) / 1_000);
  check(
    "after 3 codes in 7 days an address with no account gets no code until its first code is 7 days old",
    failedWith(freshFourth.result, "rate_limited") &&
      refusedWithText(freshFourth.result, NEW_ADDRESS_LIMIT_TEXT) &&
      !freshFourth.result.accepted &&
      freshFourth.result.retryAfterSeconds === freshReopens &&
      !freshFourth.delivered &&
      (await sendsTo(fresh)) === 3,
    { result: freshFourth.result, freshReopens },
  );
  clock = (firstFreshDay + 6) * DAY_MS + 23 * 60 * 60_000;
  const freshDayBefore = await signIn(fresh);
  check(
    "the address with no account is still refused on day 6",
    failedWith(freshDayBefore.result, "rate_limited") && !freshDayBefore.delivered,
    freshDayBefore.result,
  );
  clock = (firstFreshDay + 7) * DAY_MS + 60_000;
  const freshReopened = await signIn(fresh);
  check(
    "the address with no account gets a code again when its first code is 7 days old",
    freshReopened.result.accepted && freshReopened.delivered,
    freshReopened.result,
  );
  const freshRetention = await Effect.runPromise(pruneExpiredAuthData(database, clock));
  check("retention keeps the counts that the 7-day limit reads", (await sendsTo(fresh)) === 2, freshRetention);

  check(
    "a refusal has no check link when Turnstile is not configured",
    !freshThird.result.accepted && freshThird.result.humanCheckToken === undefined,
    freshThird.result,
  );

  const humanGuard = createD1MailGuard(database, addressHash, humanCheckTokens("mail-bounce-guard-e2e-secret"));
  const humanAuth = new AuthService({
    repository: new D1AuthRepository(database),
    delivery: { send: (message) => Effect.sync(() => void sent.push(message.email)) },
    now: () => clock,
    mailGuard: humanGuard,
  });
  const humanSignIn = async (email: string) => {
    clock += 16 * 60_000;
    const before = sent.length;
    const result = await outcome(humanAuth.startEmailSignIn(email, nextSourceIp()));
    return { result, delivered: sent.length > before };
  };
  const passCheck = (
    token: unknown,
    options: { secret?: string; fetch?: (input: string, init: RequestInit) => Promise<Response> } = {},
  ) =>
    outcome(
      recordHumanCheck(
        {
          mailGuard: humanGuard,
          turnstileSecret: options.secret ?? TURNSTILE_PASS_SECRET,
          fetch: options.fetch ?? ((input, init) => fetch(input, init)),
          allowSourceIp: () => Effect.succeed(true),
          now: () => clock,
        },
        { token, response: TURNSTILE_TEST_RESPONSE, sourceIp: "198.51.100.200", remoteIp: null },
      ),
    );
  const tokenOf = (result: Outcome) => (result.accepted ? undefined : result.humanCheckToken);
  const human = "human@gmail.com";
  clock = startOfNextDay();
  await humanSignIn(human);
  await humanSignIn(human);
  const humanThird = await humanSignIn(human);
  const firstToken = tokenOf(humanThird.result);
  check(
    "the refused 3rd code to a new address carries a check token",
    failedWith(humanThird.result, "rate_limited") && typeof firstToken === "string" && !humanThird.delivered,
    { code: humanThird.result.accepted ? null : humanThird.result.code, token: typeof firstToken },
  );
  const failedCheck = await passCheck(firstToken, { secret: TURNSTILE_FAIL_SECRET });
  const afterFailed = await humanSignIn(human);
  check(
    "a Turnstile answer that siteverify refuses gives no extra code",
    failedWith(failedCheck, "human_check_failed") && failedWith(afterFailed.result, "rate_limited"),
    { failedCheck, afterFailed: afterFailed.result.accepted },
  );
  const changedToken = `${(firstToken ?? "").slice(0, -1)}${firstToken?.endsWith("A") ? "B" : "A"}`;
  const changedCheck = await passCheck(changedToken);
  const garbage = await passCheck("not-a-token");
  check(
    "a changed or malformed token is refused as expired",
    failedWith(changedCheck, "human_check_expired") && failedWith(garbage, "human_check_expired"),
    { changedCheck, garbage },
  );
  const offline = await passCheck(firstToken, {
    fetch: () => Promise.reject(new Error("offline")),
  });
  check(
    "a siteverify that cannot be reached answers unavailable",
    failedWith(offline, "human_check_unavailable"),
    offline,
  );
  const passed = await passCheck(firstToken);
  const extra = await humanSignIn(human);
  const afterExtra = await humanSignIn(human);
  check(
    "a passed check sends exactly one more code that day",
    passed.accepted && extra.result.accepted && extra.delivered && failedWith(afterExtra.result, "rate_limited"),
    { passed, extra: extra.result, afterExtra: afterExtra.result.accepted },
  );
  const secondToken = tokenOf(afterExtra.result);
  await passCheck(secondToken);
  await humanSignIn(human);
  const thirdRefusal = await humanSignIn(human);
  const thirdToken = tokenOf(thirdRefusal.result);
  await passCheck(thirdToken);
  await humanSignIn(human);
  const capped4 = await humanSignIn(human);
  const overLimit = await passCheck(thirdToken);
  check(
    "after 3 checks in one day the refusal has no check token and a 4th check is refused",
    failedWith(capped4.result, "rate_limited") &&
      tokenOf(capped4.result) === undefined &&
      failedWith(overLimit, "human_check_limit") &&
      (await sendsTo(human)) === 5,
    { capped4: capped4.result, overLimit },
  );
  clock += 61 * 60_000;
  const late = await passCheck(thirdToken);
  check("a check token older than 1 hour is refused as expired", failedWith(late, "human_check_expired"), late);

  clock = startOfNextDay();
  const sharedIp = "203.0.113.7";
  const ipResults: Outcome[] = [];
  for (let index = 1; index <= 5; index += 1) {
    ipResults.push(await outcome(auth.startEmailSignIn(`new-${index}@gmail.com`, sharedIp)));
  }
  const beforeSixth = sent.length;
  const sixthNewAddress = await outcome(auth.startEmailSignIn("new-6@gmail.com", sharedIp));
  check(
    "one IP address gets codes for 5 addresses with no account in 15 minutes",
    ipResults.every((result) => result.accepted),
    ipResults,
  );
  check(
    "the 6th address with no account from the same IP address is refused and is not counted",
    failedWith(sixthNewAddress, "rate_limited") &&
      sent.length === beforeSixth &&
      (await sendsTo("new-6@gmail.com")) === 0,
    sixthNewAddress,
  );
  const accountFromSharedIp = await outcome(auth.startEmailSignIn(capped, sharedIp));
  check(
    "the same IP address still gets a code for an address that has an account",
    accountFromSharedIp.accepted,
    accountFromSharedIp,
  );

  clock = startOfNextDay();
  const invited = "invited@gmail.com";
  const firstInvite = await outcome(auth.admitInviteRecipient(invited));
  const secondInvite = await outcome(auth.admitInviteRecipient(invited));
  const thirdInvite = await outcome(auth.admitInviteRecipient(invited));
  check(
    "invitations to an address with no account use the same daily limit",
    firstInvite.accepted && secondInvite.accepted && failedWith(thirdInvite, "rate_limited"),
    { firstInvite, secondInvite, thirdInvite },
  );
  clock += 16 * 60_000;
  const invitedSignIn = await signIn(invited);
  check(
    "a sign-in code after 2 invitations on the same day is refused",
    failedWith(invitedSignIn.result, "rate_limited") && !invitedSignIn.delivered,
    invitedSignIn.result,
  );
  await Effect.runPromise(auth.releaseInviteRecipient(invited));
  const releasedSignIn = await signIn(invited);
  check(
    "a released invitation gives its place back",
    releasedSignIn.result.accepted && releasedSignIn.delivered,
    releasedSignIn.result,
  );

  const failingAuth = new AuthService({
    repository: new D1AuthRepository(database),
    delivery: { send: () => Effect.fail(new EmailDeliveryError({ message: "email_delivery_failed" })) },
    now: () => clock,
    mailGuard,
  });
  const failing = "failing@gmail.com";
  const failingHash = await Effect.runPromise(addressHash(failing));
  const failedSend = await outcome(failingAuth.startEmailSignIn(failing, nextSourceIp()));
  check(
    "a failed send does not use the daily quota",
    !failedSend.accepted &&
      (await countRows(
        "SELECT COALESCE(SUM(sends), 0) AS n FROM mail_recipient_days WHERE address_hash = ?",
        failingHash,
      )) === 0,
    failedSend,
  );

  await database.prepare("ALTER TABLE mail_suppressions RENAME TO mail_suppressions_offline").run();
  const failOpen = await Effect.runPromise(mailGuard.admitRecipient("bounce@gmail.com", clock, "sign_in"));
  const failOpenInvite = await Effect.runPromise(mailGuard.isSuppressed("bounce@gmail.com", clock));
  await database.prepare("ALTER TABLE mail_suppressions_offline RENAME TO mail_suppressions").run();
  check(
    "the guard lets the send continue when its D1 query fails",
    failOpen.kind === "allowed" && !failOpenInvite,
    failOpen,
  );

  const alerts: string[] = [];
  const alert = (text: string) => Effect.sync(() => void alerts.push(text));
  const resetEvents = async (sentCount: number, bounces: number, complaints: number, at: number) => {
    await database.prepare("DELETE FROM mail_delivery_events").run();
    const rows = [
      ...Array.from({ length: sentCount }, () => "sent"),
      ...Array.from({ length: bounces }, () => "bounced"),
      ...Array.from({ length: complaints }, () => "complained"),
    ];
    await database.batch(
      rows.map((kind) =>
        database
          .prepare("INSERT INTO mail_delivery_events(event_id, kind, occurred_at) VALUES (?, ?, ?)")
          .bind(`msg_${crypto.randomUUID()}`, kind, at - 60_000),
      ),
    );
  };
  const tick = async (at: number) => {
    const before = alerts.length;
    await Effect.runPromise(checkMailReputation(database, alert, at));
    return alerts.slice(before);
  };
  let now = clock + 2 * DAY_MS;
  await resetEvents(40, 10, 0, now);
  check("no alert with fewer than 50 sends", (await tick(now)).length === 0);
  await resetEvents(100, 2, 0, now);
  check("no alert at a 2% bounce rate", (await tick(now)).length === 0);
  await resetEvents(100, 3, 0, now);
  const nearAlert = await tick(now);
  check(
    "an alert when the bounce rate comes near 3%",
    nearAlert.length === 1 && /near/u.test(nearAlert[0] ?? ""),
    nearAlert,
  );
  await resetEvents(100, 6, 0, now);
  const criticalAlert = await tick(now);
  check(
    "an alert at once when the rate goes above 5%",
    criticalAlert.length === 1 && /critical/u.test(criticalAlert[0] ?? ""),
    criticalAlert,
  );
  now += 60 * 60_000;
  await resetEvents(100, 6, 0, now);
  check("no repeated alert inside 6 hours", (await tick(now)).length === 0);
  now += 60 * 60_000;
  await resetEvents(1000, 46, 0, now);
  check("the level stays critical at 4.6% (hysteresis)", (await tick(now)).length === 0);
  now += 6 * 60 * 60_000;
  await resetEvents(100, 6, 0, now);
  const reminder = await tick(now);
  check("a reminder after 6 hours while still critical", reminder.length === 1, reminder);
  now += 60 * 60_000;
  await resetEvents(1000, 25, 0, now);
  const recovered = await tick(now);
  check(
    "an alert when the rate goes from critical down to the near band",
    recovered.length === 1 && /below the warning level again/u.test(recovered[0] ?? ""),
    recovered,
  );
  now += 60 * 60_000;
  await resetEvents(200, 0, 0, now);
  check("no second alert when the rate goes from near to normal", (await tick(now)).length === 0);
  now += 60 * 60_000;
  await resetEvents(1000, 0, 4, now);
  const complaintAlert = await tick(now);
  check(
    "an alert when spam complaints pass 0.3%",
    complaintAlert.length === 1 && /spam complaint rate is critical/u.test(complaintAlert[0] ?? ""),
    complaintAlert,
  );
  const quietAlert = await Effect.runPromise(
    checkMailReputation(database, null, now + 7 * 60 * 60_000).pipe(Effect.as("ok")),
  );
  check("the check runs with no alert webhook", quietAlert === "ok");

  const retentionNow = now + 40 * DAY_MS;
  const pruned = await Effect.runPromise(pruneExpiredAuthData(database, retentionNow));
  check(
    "retention deletes old daily counts, old events and expired bounces, and keeps complaints",
    pruned.mailGuard > 0 &&
      (await countRows("SELECT COUNT(*) AS n FROM mail_recipient_days")) === 0 &&
      (await countRows("SELECT COUNT(*) AS n FROM mail_delivery_events")) === 0 &&
      (await countRows("SELECT COUNT(*) AS n FROM mail_suppressions WHERE reason = 'bounce'")) === 0 &&
      (await countRows("SELECT COUNT(*) AS n FROM mail_suppressions WHERE reason = 'complaint'")) === 2,
    pruned,
  );
} finally {
  await proxy.dispose();
  await rm(work, { recursive: true, force: true });
}

await mkdir(OUT_DIR, { recursive: true });
const report = { checkedAt: new Date().toISOString(), passed: checks.every((item) => item.passed), checks };
await writeFile(join(OUT_DIR, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
for (const item of checks) process.stdout.write(`${item.passed ? "pass" : "FAIL"}  ${item.name}\n`);
process.stdout.write(`Report: ${join(OUT_DIR, "report.json")}\n`);
if (!report.passed) process.exitCode = 1;
