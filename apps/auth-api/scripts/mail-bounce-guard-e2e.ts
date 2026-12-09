import { execFile } from "node:child_process";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import { Effect } from "effect";
import { getPlatformProxy } from "wrangler";
import { pruneExpiredAuthData } from "../src/server/auth-data-retention";
import { AuthService, AuthServiceError } from "../src/server/auth-service";
import { D1AuthRepository } from "../src/server/d1-auth-repository";
import { EmailDeliveryError } from "../src/server/email-delivery";
import { createD1MailGuard, mailAddressHasher } from "../src/server/mail-guard";
import { checkMailReputation } from "../src/server/mail-reputation-alert";
import { handleResendWebhook, ResendWebhookError } from "../src/server/resend-webhook";

const run = promisify(execFile);
const ROOT = resolve(import.meta.dirname, "../../..");
const SOURCE = join(ROOT, "apps", "auth-api");
const OUT_DIR = join(ROOT, ".openbot-build", "mail-bounce-guard");
const WRANGLER = join(ROOT, "node_modules", ".bin", process.platform === "win32" ? "wrangler.cmd" : "wrangler");
const DAY_MS = 24 * 60 * 60_000;
const START = Date.UTC(2026, 11, 9, 1, 0, 0);

const checks: { name: string; passed: boolean; detail?: unknown }[] = [];
const check = (name: string, passed: boolean, detail?: unknown) => {
  checks.push({ name, passed, ...(detail === undefined ? {} : { detail }) });
};

type Outcome =
  | { accepted: true; value: string | null }
  | { accepted: false; code: string; status?: number; suggestion?: string; retryAfterSeconds?: number };

const refusal = (error: Error): Outcome => {
  if (error instanceof AuthServiceError) {
    return {
      accepted: false,
      code: error.code,
      status: error.status,
      ...(error.suggestion === undefined ? {} : { suggestion: error.suggestion }),
      ...(error.retryAfterSeconds === undefined ? {} : { retryAfterSeconds: error.retryAfterSeconds }),
    };
  }
  if (error instanceof ResendWebhookError) return { accepted: false, code: error.code, status: error.status };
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
  const inviteTypo = await outcome(auth.ensureReceivesMail("friend@outlok.com"));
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
  const suppressedInvite = await outcome(auth.ensureReceivesMail("BOUNCE@gmail.com"));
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

  const capped = "capped@gmail.com";
  const capResults: Outcome[] = [];
  for (let attempt = 0; attempt < 10; attempt += 1) {
    clock += 16 * 60_000;
    capResults.push((await signIn(capped)).result);
  }
  check(
    "sign-in sends 10 codes to one address in one UTC day",
    capResults.every((result) => result.accepted),
    capResults.filter((result) => !result.accepted),
  );
  clock += 16 * 60_000;
  const eleventh = await signIn(capped);
  const secondsToMidnight = Math.ceil((Math.ceil(clock / DAY_MS) * DAY_MS - clock) / 1_000);
  check(
    "the 11th code on the same day is refused with Retry-After until midnight UTC",
    failedWith(eleventh.result, "rate_limited") &&
      !eleventh.result.accepted &&
      eleventh.result.retryAfterSeconds === secondsToMidnight &&
      !eleventh.delivered,
    { result: eleventh.result, secondsToMidnight },
  );
  clock = Math.ceil(clock / DAY_MS) * DAY_MS + 60_000;
  const nextDay = await signIn(capped);
  check("the cap starts again on the next UTC day", nextDay.result.accepted && nextDay.delivered, nextDay.result);
  const capHash = await Effect.runPromise(addressHash(capped));
  check(
    "the daily count is stored per address hash and day",
    (await countRows("SELECT COUNT(*) AS n FROM mail_recipient_days WHERE address_hash = ?", capHash)) === 2,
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
  const failOpen = await Effect.runPromise(mailGuard.admitSignInCode("bounce@gmail.com", clock));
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
      (await countRows("SELECT COUNT(*) AS n FROM mail_suppressions WHERE reason = 'complaint'")) === 1,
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
