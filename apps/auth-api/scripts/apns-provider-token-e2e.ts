import { mkdir, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { join, resolve } from "node:path";
import { exportPKCS8, exportSPKI, generateKeyPair, importSPKI, jwtVerify } from "jose";
import { type Unstable_DevWorker, unstable_dev } from "wrangler";
import type { ProbeRequest } from "./apns-provider-token-worker";

const ROOT = resolve(import.meta.dirname, "../../..");
const APP = join(ROOT, "apps", "auth-api");
const OUT = join(ROOT, ".openbot-build", "apns-provider-token-e2e");
const ENTRY = join(APP, "scripts", "apns-provider-token-worker.ts");
const KEY_ID = "APNSTOKEN1";
const TEAM_ID = "TEAMTOKEN1";
const TOPIC = "run.openbot.test";
const TOKEN_UPDATE_SECONDS = 20 * 60;
const TOKEN_LIFETIME_SECONDS = 60 * 60;
const SENDERS = Array.from({ length: 20 }, (_, index) => `isolate-${index}`);
const DEVICE = "f".repeat(64);
const MINUTE = 60;

const checks: { name: string; passed: boolean; detail?: unknown }[] = [];
function check(name: string, passed: boolean, detail?: unknown) {
  checks.push({ name, passed, ...(detail === undefined ? {} : { detail }) });
}

interface SendResult {
  result: string;
  warnings: unknown[][];
  errors: unknown[][];
}

interface ApnsRequest {
  token: string;
  status: number;
  reason: string | null;
}

interface FakeApns {
  offsetSeconds: number;
  current: string | null;
  changedAt: number;
  expired: Set<string>;
  requests: ApnsRequest[];
}

const fake: FakeApns = { offsetSeconds: 0, current: null, changedAt: 0, expired: new Set(), requests: [] };

const { privateKey, publicKey } = await generateKeyPair("ES256", { extractable: true });
const pem = await exportPKCS8(privateKey);
const verificationKey = await importSPKI(await exportSPKI(publicKey), "ES256");

function fakeNow(): number {
  return Math.floor(Date.now() / 1000) + fake.offsetSeconds;
}

async function apnsAnswer(token: string): Promise<{ status: number; reason: string | null }> {
  const verified = await jwtVerify(token, verificationKey, {
    issuer: TEAM_ID,
    currentDate: new Date(fakeNow() * 1000),
  }).catch(() => null);
  if (!verified || verified.protectedHeader.kid !== KEY_ID) return { status: 403, reason: "InvalidProviderToken" };
  const issuedAt = verified.payload.iat ?? 0;
  if (fake.expired.has(token) || fakeNow() - issuedAt >= TOKEN_LIFETIME_SECONDS) {
    return { status: 403, reason: "ExpiredProviderToken" };
  }
  if (fake.current !== token) {
    if (fake.current !== null && fakeNow() - fake.changedAt < TOKEN_UPDATE_SECONDS) {
      return { status: 429, reason: "TooManyProviderTokenUpdates" };
    }
    fake.current = token;
    fake.changedAt = fakeNow();
  }
  return { status: 200, reason: null };
}

const apns = createServer((request, response) => {
  const token = (request.headers.authorization ?? "").replace(/^bearer /u, "");
  request.resume();
  request.on("end", async () => {
    const answer = await apnsAnswer(token);
    fake.requests.push({ token, ...answer });
    response.writeHead(answer.status, { "content-type": "application/json" });
    response.end(answer.reason ? JSON.stringify({ reason: answer.reason }) : "");
  });
});
await new Promise<void>((done) => apns.listen(0, "127.0.0.1", done));
const address = apns.address();
if (!address || typeof address === "string") throw new Error("The fake APNs server has no port.");
const apnsOrigin = `http://127.0.0.1:${address.port}`;

async function startProbe(): Promise<Unstable_DevWorker> {
  const config = join(OUT, "wrangler.jsonc");
  await writeFile(
    config,
    JSON.stringify({
      name: "apns-provider-token-e2e",
      main: ENTRY,
      compatibility_date: "2026-08-18",
      compatibility_flags: ["nodejs_compat"],
      durable_objects: {
        bindings: [
          { name: "CLOCKED_TOKEN", class_name: "ClockedApnsProviderToken" },
          { name: "BROKEN_TOKEN", class_name: "BrokenApnsProviderToken" },
        ],
      },
      migrations: [
        {
          tag: "apns-provider-token-v1",
          new_sqlite_classes: ["ClockedApnsProviderToken", "BrokenApnsProviderToken"],
        },
      ],
      vars: {
        APNS_PRIVATE_KEY: pem,
        APNS_KEY_ID: KEY_ID,
        APNS_TEAM_ID: TEAM_ID,
        APNS_TOPIC: TOPIC,
        APNS_ORIGIN: apnsOrigin,
      },
    }),
  );
  return unstable_dev(ENTRY, {
    config,
    persistTo: join(OUT, "state"),
    local: true,
    logLevel: "error",
    experimental: { disableExperimentalWarning: true },
  });
}

async function probe<T>(worker: Unstable_DevWorker, request: ProbeRequest): Promise<T> {
  const response = await worker.fetch("http://probe.test/", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(request),
  });
  const text = await response.text();
  if (!response.headers.get("content-type")?.includes("application/json")) {
    throw new Error(`Probe failed with ${response.status}: ${text.slice(0, 2_000)}`);
  }
  return JSON.parse(text);
}

const distinctTokens = () => new Set(fake.requests.map((request) => request.token)).size;
const tooMany = () => fake.requests.filter((request) => request.status === 429).length;

await rm(OUT, { recursive: true, force: true });
await mkdir(OUT, { recursive: true });
const worker = await startProbe().catch((error: unknown) => {
  apns.close();
  throw error;
});
const report: { apnsRequests?: number; distinctTokens?: number } = {};

try {
  const at = async (minutes: number) => {
    fake.offsetSeconds = minutes * MINUTE;
    await probe(worker, { op: "clock", offsetSeconds: minutes * MINUTE });
  };
  const send = (sender: string, object: "clocked" | "broken" = "clocked") =>
    probe<SendResult>(worker, { op: "send", sender, object, device: DEVICE });
  const rows = async () => (await probe<{ rowsWritten: number }>(worker, { op: "rows" })).rowsWritten;
  const sendAll = () => Promise.all(SENDERS.map((sender) => send(sender)));

  await at(0);
  const first = await sendAll();
  const firstRows = await rows();
  check(
    "20 senders that start at the same time use one provider token",
    first.every((sent) => sent.result === "sent") && distinctTokens() === 1 && tooMany() === 0,
    { results: first.map((sent) => sent.result), tokens: distinctTokens(), tooMany: tooMany() },
  );
  check("the first token writes 3 rows (lazy table and one token row)", firstRows === 3, { rowsWritten: firstRows });

  await at(30);
  const reused = await sendAll();
  const reusedRows = await rows();
  check(
    "at 30 minutes all senders still use the first token",
    reused.every((sent) => sent.result === "sent") && distinctTokens() === 1,
    { tokens: distinctTokens() },
  );
  check("reading the token writes no rows", reusedRows === firstRows, { rowsWritten: reusedRows });

  await at(42);
  const late = await send("isolate-late");
  const renewed = await sendAll();
  const renewedRows = await rows();
  check(
    "at 42 minutes a new sender renews the token, and the warm senders change to it without a 429",
    late.result === "sent" &&
      renewed.every((sent) => sent.result === "sent") &&
      distinctTokens() === 2 &&
      tooMany() === 0,
    { late: late.result, tokens: distinctTokens(), tooMany: tooMany() },
  );
  check("one renewal writes 1 row", renewedRows === firstRows + 1, { rowsWritten: renewedRows });

  await at(70);
  const second = fake.current ?? "";
  fake.expired.add(second);
  const expired = await send("isolate-0");
  const refreshedRows = await rows();
  const afterExpired = await send("isolate-0");
  check(
    "ExpiredProviderToken makes one forced refresh, and the next push uses the new token",
    expired.result === "rejected" &&
      afterExpired.result === "sent" &&
      distinctTokens() === 3 &&
      refreshedRows === renewedRows + 1,
    { expired: expired.result, after: afterExpired.result, tokens: distinctTokens(), rowsWritten: refreshedRows },
  );
  const other = await send("isolate-1");
  const otherAfter = await send("isolate-1");
  const otherRows = await rows();
  check(
    "a second sender that has the rejected token gets the stored new token and the object does not sign again",
    other.result === "rejected" &&
      otherAfter.result === "sent" &&
      distinctTokens() === 3 &&
      otherRows === refreshedRows,
    { first: other.result, after: otherAfter.result, tokens: distinctTokens(), rowsWritten: otherRows },
  );

  await at(75);
  const third = fake.current ?? "";
  fake.expired.add(third);
  const early = await send("isolate-0");
  const earlyAgain = await send("isolate-0");
  const earlyRows = await rows();
  check(
    "a forced refresh of a token that is less than 20 minutes old does not sign",
    early.result === "rejected" &&
      earlyAgain.result === "rejected" &&
      distinctTokens() === 3 &&
      earlyRows === otherRows,
    { first: early.result, again: earlyAgain.result, tokens: distinctTokens(), rowsWritten: earlyRows },
  );
  fake.expired.delete(third);

  const before = fake.requests.length;
  const broken = await send("isolate-broken", "broken");
  const warning = broken.warnings.at(0);
  check(
    "when the token object fails, the push is unavailable and nothing goes to APNs",
    broken.result === "unavailable" && fake.requests.length === before,
    { result: broken.result, apnsRequests: fake.requests.length - before },
  );
  check(
    "the failure log has the push type, the result and the reason, with no token",
    Array.isArray(warning) &&
      warning[0] === "APNs push failed." &&
      JSON.stringify(warning[1]) ===
        JSON.stringify({
          pushType: "liveactivity",
          result: "unavailable",
          status: null,
          reason: "providerToken",
          tokenAgeSeconds: null,
        }),
    { warning },
  );

  check("APNs never answered TooManyProviderTokenUpdates", tooMany() === 0, { tooMany: tooMany() });
  const logText = JSON.stringify([first, reused, late, renewed, expired, other, early, broken]);
  check("no device token or provider token is in a log", !logText.includes(DEVICE) && !/eyJ/u.test(logText));
  report.apnsRequests = fake.requests.length;
  report.distinctTokens = distinctTokens();
} finally {
  await worker.stop();
  apns.close();
}

const passed = checks.every((item) => item.passed);
await writeFile(join(OUT, "report.json"), `${JSON.stringify({ passed, checks, ...report }, null, 2)}\n`);
for (const item of checks) console.log(`${item.passed ? "PASS" : "FAIL"} ${item.name}`);
console.log(`${passed ? "PASS" : "FAIL"}: ${checks.filter((item) => item.passed).length}/${checks.length}`);
if (!passed) process.exit(1);
