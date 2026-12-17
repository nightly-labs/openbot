import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { CREDIT_MEDIA_HOST_HEADER, CREDIT_MEDIA_HOST_TOKEN_HEADER } from "@openbot/contracts/credit-media";
import { parseCreditActivity } from "@openbot/contracts/credits";
import {
  GOOGLE_APPS_CREDITS_PATH,
  GOOGLE_APPS_MODEL_ID,
  googleAppsJobPrefix,
  googleAppsMonth,
  parseGoogleAppsCredits,
} from "@openbot/contracts/google-apps-usage";
import {
  GOOGLE_APPS_RECEIPT_AUDIENCE,
  GOOGLE_APPS_RECEIPT_TTL_SECONDS,
} from "@openbot/contracts/signal-protocol/google-oauth";
import { REMOTE_TICKET_AUDIENCE } from "@openbot/contracts/signal-protocol/ticket";
import { Effect, Exit } from "effect";
import { createLocalJWKSet, decodeProtectedHeader, errors, jwtVerify } from "jose";
import { creditActivity } from "../src/server/credit-activity";
import {
  buyGoogleAppsCredits,
  GOOGLE_APPS_PAID_SQL,
  type GoogleAppsCreditsRoute,
  GoogleAppsCreditsService,
  googleAppsJobRange,
  readGoogleAppsCredits,
} from "../src/server/google-apps-credits";
import { HostCredentialCache } from "../src/server/host-credential-cache";
import { RemoteControlPlane, RemoteControlPlaneError } from "../src/server/remote-control-plane";
import { migratedBillingDatabase, migratedDatabase } from "../test/sqlite-d1";
import { sqliteD1 } from "./sqlite-d1";

const ROOT = resolve(import.meta.dirname, "../../..");
const OUT = join(ROOT, ".openbot-build", "google-apps-credits-e2e");
const ORIGIN = "https://openbot.test";
const NOW = Date.now();
const today = new Date(NOW);
const MONTH = googleAppsMonth(today);
const PREVIOUS_MONTH = googleAppsMonth(new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - 1, 1)));
const FAR_MONTH = googleAppsMonth(new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - 3, 1)));
const OWNER_ID = "owner";
const HOST_ID = "host-studio";
const HOST_TOKEN = "host-studio-machine-token";
const EMPTY_HOST_ID = "host-empty";
const EMPTY_HOST_TOKEN = "host-empty-machine-token";
const REQUEST_A = "7f0c1e1a-5b4d-4c1e-9a7b-0d3f2e1c4b5a";
const REQUEST_B = "2b6d8f0a-1c3e-4f5a-8b7c-9d0e1f2a3b4c";
const REQUEST_C = "c4d5e6f7-0a1b-4c2d-9e3f-4a5b6c7d8e9f";
const REQUEST_PREVIOUS = "0e1f2a3b-4c5d-4e6f-a7b8-c9d0e1f2a3b4";
const REQUEST_RELEASED = "9a8b7c6d-5e4f-4a3b-b2c1-d0e9f8a7b6c5";
const REQUEST_EMPTY = "5d4c3b2a-1f0e-4d9c-8b7a-6f5e4d3c2b1a";
const REQUEST_BULK = "6a7b8c9d-0e1f-4a2b-9c3d-4e5f6a7b8c9d";
const REQUEST_EXHAUSTED = "1b2c3d4e-5f6a-4b7c-8d9e-0f1a2b3c4d5e";

interface Outcome {
  status: number;
  body: unknown;
}

const checks: { name: string; passed: boolean; detail?: unknown }[] = [];
function check(name: string, passed: boolean, detail?: unknown) {
  checks.push({ name, passed, ...(detail === undefined ? {} : { detail }) });
}

function tokenHash(token: string): string {
  return createHash("sha256").update(token).digest("base64url");
}

async function ticketKeys() {
  const pair = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  const privateJwk = JSON.stringify({ ...(await crypto.subtle.exportKey("jwk", pair.privateKey)), kid: "ticket-1" });
  return {
    REMOTE_TICKET_PRIVATE_JWK: privateJwk,
    REMOTE_TICKET_PUBLIC_JWKS: JSON.stringify({
      keys: [{ ...(await crypto.subtle.exportKey("jwk", pair.publicKey)), kid: "ticket-1" }],
    }),
    REMOTE_TICKET_KEY_ID: "ticket-1",
    SLACK_ROUTE_PRIVATE_JWK: privateJwk,
    SLACK_ROUTE_KEY_ID: "ticket-1",
  };
}

async function rig() {
  const main = migratedDatabase();
  const billing = migratedBillingDatabase();
  main.exec(`
    INSERT INTO users(id, identity_key, email, name, created_at, updated_at)
    VALUES ('${OWNER_ID}', 'email:owner@example.test', 'owner@example.test', 'Owner', 1, 1);
    INSERT INTO remote_hosts(host_id, owner_user_id, name, machine_token_hash, created_at, updated_at)
    VALUES ('${HOST_ID}', '${OWNER_ID}', 'Studio', '${tokenHash(HOST_TOKEN)}', 1, 1),
           ('${EMPTY_HOST_ID}', '${OWNER_ID}', 'Empty', '${tokenHash(EMPTY_HOST_TOKEN)}', 1, 1);
    INSERT INTO remote_memberships(membership_id, host_id, user_id, role, status, created_at, updated_at)
    VALUES ('m-studio', '${HOST_ID}', '${OWNER_ID}', 'owner', 'active', 1, 1),
           ('m-empty', '${EMPTY_HOST_ID}', '${OWNER_ID}', 'owner', 'active', 1, 1);
  `);
  billing.exec(`
    INSERT INTO credit_ledger(entry_id, user_id, server_id, amount_tenths, kind, actor_user_id, reference, created_at)
    VALUES ('purchase:studio', NULL, '${HOST_ID}', 50, 'purchase', '${OWNER_ID}', 'cs_studio', 1);
    INSERT INTO credit_media_models(model_id, upstream_id, kind, name, maker, updated_at)
    VALUES ('seedance-2.5', 'upstream/seedance', 'video', 'Seedance 2.5', 'ByteDance', 1);
    INSERT INTO credit_holds(job_id, server_id, model_id, credits_tenths, status, outcome, charged_tenths,
                             created_at, check_at, expires_at, settled_at)
    VALUES ('media-job-1', '${HOST_ID}', 'seedance-2.5', 5, 'charged', 'completed', 5, ${NOW - 1_000}, 0, 0, ${NOW - 1_000});
    INSERT INTO credit_ledger(entry_id, user_id, server_id, amount_tenths, kind, actor_user_id, reference, created_at)
    VALUES ('purchase:studio-media', NULL, '${HOST_ID}', 5, 'purchase', '${OWNER_ID}', 'cs_studio_media', 1);
    INSERT INTO credit_holds(job_id, server_id, model_id, credits_tenths, status, outcome, created_at, check_at,
                             expires_at, settled_at)
    VALUES ('${googleAppsJobPrefix(HOST_ID, MONTH)}${REQUEST_RELEASED}', '${HOST_ID}', '${GOOGLE_APPS_MODEL_ID}', 10,
            'released', 'abandoned', ${NOW - 60_000}, 0, 0, ${NOW - 30_000});
  `);
  const database = sqliteD1(main);
  const billingD1 = sqliteD1(billing);
  const keys = await ticketKeys();
  const plane = new RemoteControlPlane({ DB: database, ...keys }, { hostCredentials: new HostCredentialCache() });
  const authenticateHost: GoogleAppsCreditsRoute["authenticateHost"] = (hostId, machineToken) =>
    plane.authenticateHost(hostId, machineToken);
  const route: GoogleAppsCreditsRoute = {
    authenticateHost,
    credits: new GoogleAppsCreditsService({
      database,
      billing: billingD1,
      now: () => NOW,
      receipt: (input) => plane.issueGoogleAppsReceipt(input),
    }),
  };
  const unsignedRoute: GoogleAppsCreditsRoute = {
    authenticateHost,
    credits: new GoogleAppsCreditsService({
      database,
      billing: billingD1,
      now: () => NOW,
      receipt: () => Effect.fail(new RemoteControlPlaneError(500, "signer_down", "The signer is down.")),
    }),
  };
  const jwks = createLocalJWKSet(JSON.parse(keys.REMOTE_TICKET_PUBLIC_JWKS));
  return { main, billing, database, billingD1, route, unsignedRoute, jwks };
}

function headers(host: { id: string; token: string } | null): Record<string, string> {
  return host ? { [CREDIT_MEDIA_HOST_HEADER]: host.id, [CREDIT_MEDIA_HOST_TOKEN_HEADER]: host.token } : {};
}

async function settle(effect: Effect.Effect<unknown, unknown>): Promise<Outcome> {
  const exit = await Effect.runPromiseExit(effect);
  if (Exit.isSuccess(exit)) return { status: 200, body: exit.value };
  const failure = exit.cause.reasons.find((reason) => reason._tag === "Fail");
  const error = failure?._tag === "Fail" ? failure.error : null;
  if (error instanceof Error && "status" in error && "code" in error)
    return { status: Number(error.status), body: { error: { code: error.code, message: error.message } } };
  return { status: 500, body: { error: { code: "internal_error", detail: String(exit.cause) } } };
}

function errorCode(outcome: Outcome): string | null {
  const body = outcome.body;
  if (body && typeof body === "object" && "error" in body && body.error && typeof body.error === "object")
    return "code" in body.error ? String(body.error.code) : null;
  return null;
}

function read(route: GoogleAppsCreditsRoute, month: string, host: { id: string; token: string } | null) {
  const request = new Request(`${ORIGIN}${GOOGLE_APPS_CREDITS_PATH}?month=${encodeURIComponent(month)}`, {
    headers: headers(host),
  });
  return settle(readGoogleAppsCredits(request, route));
}

function buy(route: GoogleAppsCreditsRoute, body: unknown, host: { id: string; token: string } | null) {
  const request = new Request(`${ORIGIN}${GOOGLE_APPS_CREDITS_PATH}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers(host) },
    body: JSON.stringify(body),
  });
  return settle(buyGoogleAppsCredits(request, route));
}

function paid(outcome: Outcome): number | null {
  return outcome.status === 200 ? (parseGoogleAppsCredits(outcome.body)?.paidCredits ?? null) : null;
}

function receiptOf(outcome: Outcome): string | null {
  return outcome.status === 200 ? (parseGoogleAppsCredits(outcome.body)?.receipt ?? null) : null;
}

async function receiptClaims(jwks: ReturnType<typeof createLocalJWKSet>, receipt: string | null) {
  if (!receipt) return null;
  const { payload } = await jwtVerify(receipt, jwks, {
    audience: GOOGLE_APPS_RECEIPT_AUDIENCE,
    algorithms: ["ES256"],
    currentDate: new Date(NOW),
  });
  return { header: decodeProtectedHeader(receipt), payload };
}

async function scenario() {
  const { main, billing, database, billingD1, route, unsignedRoute, jwks } = await rig();
  const studio = { id: HOST_ID, token: HOST_TOKEN };
  const empty = { id: EMPTY_HOST_ID, token: EMPTY_HOST_TOKEN };
  const spendRows = () =>
    billing
      .prepare(
        "SELECT entry_id, amount_tenths FROM credit_ledger WHERE kind = 'spend' AND server_id = ? ORDER BY entry_id",
      )
      .all(HOST_ID)
      .map((row) => ({ entryId: String(row.entry_id), tenths: Number(row.amount_tenths) }));

  const noHeaders = await buy(route, { month: MONTH, requestId: REQUEST_A }, null);
  check("a request with no host headers gets 401", noHeaders.status === 401, noHeaders);
  const noHeadersRead = await read(route, MONTH, null);
  check("a read with no host headers gets 401", noHeadersRead.status === 401, noHeadersRead);
  const halfHeaders = await buy(route, { month: MONTH, requestId: REQUEST_A }, { id: HOST_ID, token: "" });
  check("a request with only the host ID gets 401", halfHeaders.status === 401, halfHeaders);
  const badToken = await buy(route, { month: MONTH, requestId: REQUEST_A }, { id: HOST_ID, token: "wrong-token" });
  check(
    "a request with a bad host token gets 401 host_unauthorized",
    badToken.status === 401 && errorCode(badToken) === "host_unauthorized",
    badToken,
  );
  check("refused requests make no hold", billing.prepare("SELECT COUNT(*) AS n FROM credit_holds").get()?.n === 2);

  const first = await buy(route, { month: MONTH, requestId: REQUEST_A }, studio);
  const afterFirst = spendRows();
  const expectedSpendA = `spend:${googleAppsJobPrefix(HOST_ID, MONTH)}${REQUEST_A}`;
  check(
    "a buy with credits returns paidCredits 1 and writes one spend row of 1 credit",
    paid(first) === 1 &&
      afterFirst.length === 1 &&
      afterFirst.some((row) => row.entryId === expectedSpendA && row.tenths === -10),
    { first, spend: afterFirst },
  );

  const retry = await buy(route, { month: MONTH, requestId: REQUEST_A }, studio);
  check(
    "the same requestId again returns paidCredits 1 and charges nothing more",
    paid(retry) === 1 && spendRows().length === afterFirst.length,
    { retry, spend: spendRows() },
  );

  const second = await buy(route, { month: MONTH, requestId: REQUEST_B }, studio);
  check("a second requestId returns paidCredits 2", paid(second) === 2, second);

  const signed = await receiptClaims(jwks, receiptOf(second));
  check(
    "the buy answer has a receipt that the ticket key signs for this host, month and paid credits",
    signed?.header.kid === "ticket-1" &&
      signed.payload.hid === HOST_ID &&
      signed.payload.month === MONTH &&
      signed.payload.paid === 2 &&
      signed.payload.exp === Math.floor(NOW / 1_000) + GOOGLE_APPS_RECEIPT_TTL_SECONDS,
    signed,
  );
  const readSigned = await receiptClaims(jwks, receiptOf(await read(route, MONTH, studio)));
  check(
    "a read also has a receipt for the paid credits of the month",
    readSigned?.payload.hid === HOST_ID && readSigned.payload.paid === 2,
    readSigned,
  );
  const wrongAudience = await jwtVerify(receiptOf(second) ?? "", jwks, {
    audience: REMOTE_TICKET_AUDIENCE,
    algorithms: ["ES256"],
    currentDate: new Date(NOW),
  }).then(
    () => "accepted",
    (error: unknown) => (error instanceof errors.JWTClaimValidationFailed ? error.claim : "unexpected failure"),
  );
  check("a receipt is not valid as a remote ticket", wrongAudience === "aud", wrongAudience);
  const unsigned = await read(unsignedRoute, MONTH, studio);
  check(
    "when the signer fails, the read still answers with the paid credits and no receipt",
    paid(unsigned) === 2 && receiptOf(unsigned) === null,
    unsigned,
  );

  const previous = await buy(route, { month: PREVIOUS_MONTH, requestId: REQUEST_PREVIOUS }, studio);
  check("a buy for the previous month counts only in that month", paid(previous) === 1, previous);

  const tooLarge = await buy(route, { month: MONTH, requestId: REQUEST_C, credits: 5 }, studio);
  check(
    "a block larger than the balance gets 409 credits_spend_not_enough and charges nothing",
    tooLarge.status === 409 && errorCode(tooLarge) === "credits_spend_not_enough",
    tooLarge,
  );
  const bulk = await buy(route, { month: MONTH, requestId: REQUEST_BULK, credits: 2 }, studio);
  const bulkSpend = `spend:${googleAppsJobPrefix(HOST_ID, MONTH)}${REQUEST_BULK}`;
  check(
    "a block of 2 credits charges 2 credits in one spend row and returns paidCredits 4",
    paid(bulk) === 4 && spendRows().some((row) => row.entryId === bulkSpend && row.tenths === -20),
    { bulk, spend: spendRows() },
  );
  const badBlocks = await Promise.all(
    [0, 6, 1.5, "2"].map((credits) => buy(route, { month: MONTH, requestId: REQUEST_EXHAUSTED, credits }, studio)),
  );
  check(
    "a block of 0, 6, 1.5 or text credits gets 400 google_apps_request_invalid",
    badBlocks.every((outcome) => outcome.status === 400 && errorCode(outcome) === "google_apps_request_invalid"),
    badBlocks,
  );

  const exhausted = await buy(route, { month: MONTH, requestId: REQUEST_EXHAUSTED }, studio);
  check(
    "a buy with no credits left gets 409 credits_spend_not_enough",
    exhausted.status === 409 && errorCode(exhausted) === "credits_spend_not_enough",
    exhausted,
  );
  const emptyBuy = await buy(route, { month: MONTH, requestId: REQUEST_EMPTY }, empty);
  check(
    "a server with a zero balance gets 409 credits_spend_not_enough",
    emptyBuy.status === 409 && errorCode(emptyBuy) === "credits_spend_not_enough",
    emptyBuy,
  );

  const released = await buy(route, { month: MONTH, requestId: REQUEST_RELEASED }, studio);
  check(
    "a requestId whose hold was released gets 409 google_apps_block_released",
    released.status === 409 && errorCode(released) === "google_apps_block_released",
    released,
  );

  const current = await read(route, MONTH, studio);
  const last = await read(route, PREVIOUS_MONTH, studio);
  const other = await read(route, MONTH, empty);
  check(
    "GET returns the paid credits of each month and server",
    paid(current) === 4 && paid(last) === 1 && paid(other) === 0,
    { current, last, other },
  );

  const farRead = await read(route, FAR_MONTH, studio);
  const farBuy = await buy(route, { month: FAR_MONTH, requestId: REQUEST_C }, studio);
  check(
    "a far month gets 400 google_apps_month_invalid on GET and POST",
    farRead.status === 400 &&
      errorCode(farRead) === "google_apps_month_invalid" &&
      farBuy.status === 400 &&
      errorCode(farBuy) === "google_apps_month_invalid",
    { farRead, farBuy },
  );
  const badMonth = await read(route, "2026-13", studio);
  const badRequestId = await buy(route, { month: MONTH, requestId: "block-1" }, studio);
  check(
    "a bad month or requestId gets 400 google_apps_request_invalid",
    badMonth.status === 400 &&
      errorCode(badMonth) === "google_apps_request_invalid" &&
      badRequestId.status === 400 &&
      errorCode(badRequestId) === "google_apps_request_invalid",
    { badMonth, badRequestId },
  );

  const range = googleAppsJobRange(HOST_ID, MONTH);
  const plan = billing
    .prepare(`EXPLAIN QUERY PLAN ${GOOGLE_APPS_PAID_SQL}`)
    .all(range.from, range.to, HOST_ID)
    .map((row) => String(row.detail));
  check(
    "the paid count reads a primary key range of credit_holds",
    plan.length === 1 && /USING INDEX sqlite_autoindex_credit_holds_1 \(job_id>\? AND job_id<\?\)/u.test(plan[0] ?? ""),
    plan,
  );

  const activity = parseCreditActivity(await Effect.runPromise(creditActivity(database, billingD1, OWNER_ID)));
  const google = activity?.entries.filter((entry) => entry.modelName === "Google apps") ?? [];
  const media = activity?.entries.filter((entry) => entry.modelName === "Seedance 2.5") ?? [];
  const thisMonth = google.find((entry) => entry.id === `hold:${googleAppsJobPrefix(HOST_ID, MONTH).slice(0, -1)}`);
  check(
    "the activity shows one Google apps entry per server and month with the sum of its blocks",
    google.length === 2 &&
      thisMonth?.credits === -4 &&
      thisMonth.kind === "generation" &&
      thisMonth.maker === "Google" &&
      thisMonth.serverId === HOST_ID &&
      thisMonth.status === undefined &&
      google.some((entry) => entry.credits === -1 && entry.id.endsWith(PREVIOUS_MONTH)),
    google,
  );
  check("the activity still shows media holds on their own", media.length === 1 && media[0]?.credits === -0.5, media);
  billing.exec(`
    INSERT INTO credit_ledger(entry_id, user_id, amount_tenths, kind, reference, created_at)
    VALUES ('purchase:personal', '${OWNER_ID}', 40, 'purchase', 'cs_owner', 1)
  `);
  const personal = { month: MONTH, requestId: REQUEST_EMPTY, credits: 2 };
  const secondHost = await buy(route, personal, empty);
  main.exec("UPDATE remote_memberships SET status = 'revoked' WHERE membership_id = 'm-studio'");
  const funded = await buy(route, personal, empty);
  const retried = await buy(route, personal, empty);
  const personalActivity = await Effect.runPromise(creditActivity(database, billingD1, OWNER_ID));
  const personalCharges = personalActivity.entries.filter(
    (entry) => entry.modelName === "Google apps" && !entry.serverId,
  );
  check(
    "a private server can use personal credits for Google apps and the receipt counts each charge once",
    errorCode(secondHost) === "credits_spend_not_enough" &&
      paid(funded) === 2 &&
      paid(retried) === 2 &&
      paid(await read(route, MONTH, empty)) === 2 &&
      personalCharges.length === 1 &&
      personalCharges[0]?.credits === -2 &&
      personalCharges[0]?.actor === "you",
    { secondHost, funded: paid(funded), retried: paid(retried), personalCharges },
  );
  main.exec(`
    INSERT INTO users(id, identity_key, email, created_at, updated_at) VALUES ('admin', 'email:admin@example.test', 'admin@example.test', 1, 1);
    INSERT INTO remote_memberships(membership_id, host_id, user_id, role, status, created_at, updated_at)
    VALUES ('m-admin', '${EMPTY_HOST_ID}', 'admin', 'admin', 'active', 1, 1);
  `);
  const shared = await buy(route, { month: MONTH, requestId: REQUEST_C }, empty);
  const memberActivity = await Effect.runPromise(creditActivity(database, billingD1, "admin"));
  check(
    "a new admin cannot use personal credits or read the owner's personal charges",
    errorCode(shared) === "credits_spend_not_enough" && !memberActivity.entries.length,
    { shared, memberActivity },
  );
  main.close();
  billing.close();
}

let passed = false;
try {
  await scenario();
  passed = checks.length > 0 && checks.every((item) => item.passed);
} finally {
  await mkdir(OUT, { recursive: true });
  await writeFile(join(OUT, "report.json"), `${JSON.stringify({ passed, checks }, null, 2)}\n`);
}
for (const item of checks) process.stdout.write(`${item.passed ? "ok  " : "FAIL"} ${item.name}\n`);
process.stdout.write(`Report: ${join(OUT, "report.json")}\n`);
if (!passed) process.exit(1);
