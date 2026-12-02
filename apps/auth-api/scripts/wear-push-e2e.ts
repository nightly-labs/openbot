import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { Effect } from "effect";
import { exportPKCS8, generateKeyPair } from "jose";
import { FcmRelaySender, readWearRelayPush } from "../src/server/android-notification-relay";

const ROOT = resolve(import.meta.dirname, "../../..");
const OUT = join(ROOT, ".openbot-build", "wear-push-e2e");
const PROJECT_ID = "openbot-wear-e2e";
const ACCESS_TOKEN = "wear-e2e-access-token";
const SEND_URL = `https://fcm.googleapis.com/v1/projects/${PROJECT_ID}/messages:send`;
const TOKEN_URL = "https://oauth2.googleapis.com/token";

const checks: { name: string; passed: boolean; detail?: unknown }[] = [];
function check(name: string, passed: boolean, detail?: unknown) {
  checks.push({ name, passed, ...(detail === undefined ? {} : { detail }) });
}

const token = (name: string) => `${name}:${"Wq3".repeat(16)}`;

type FakeAnswer = { status: number; errorCode?: string };

const answers = new Map<string, FakeAnswer>([
  [token("sent-urgent"), { status: 200 }],
  [token("sent-normal"), { status: 200 }],
  [token("sent-notification"), { status: 200 }],
  [token("not-found"), { status: 404 }],
  [token("unregistered"), { status: 400, errorCode: "UNREGISTERED" }],
  [token("mismatch"), { status: 403, errorCode: "SENDER_ID_MISMATCH" }],
  [token("invalid"), { status: 400, errorCode: "INVALID_ARGUMENT" }],
  [token("throttled"), { status: 429, errorCode: "QUOTA_EXCEEDED" }],
  [token("down"), { status: 503, errorCode: "UNAVAILABLE" }],
]);

const sent: { url: string; authorization: string | null; body: unknown }[] = [];

async function fakeFetch(input: string, init: RequestInit): Promise<Response> {
  if (input === TOKEN_URL) return Response.json({ access_token: ACCESS_TOKEN, expires_in: 3600 });
  const body = JSON.parse(String(init.body));
  sent.push({ url: input, authorization: new Headers(init.headers).get("authorization"), body });
  const answer = answers.get(body.message.token) ?? { status: 404 };
  if (answer.status === 200) return Response.json({ name: "projects/x/messages/1" });
  return Response.json(
    { error: { status: "ERROR", details: answer.errorCode ? [{ errorCode: answer.errorCode }] : [] } },
    { status: answer.status },
  );
}

const logged: unknown[] = [];
const originalConsole = { log: console.log, warn: console.warn, error: console.error, info: console.info };
for (const level of ["log", "warn", "error", "info"] as const) {
  console[level] = (...values: unknown[]) => {
    logged.push(values);
  };
}

const { privateKey } = await generateKeyPair("RS256", { extractable: true });
const sender = new FcmRelaySender(
  {
    projectId: PROJECT_ID,
    clientEmail: "wear-e2e@example.test",
    privateKey: await exportPKCS8(privateKey),
    privateKeyId: "k1",
  },
  fakeFetch,
);

async function wear(name: string, urgent: boolean) {
  const before = sent.length;
  const result = await Effect.runPromise(sender.sendWearPush({ token: token(name), urgent }));
  return { result, requests: sent.slice(before) };
}

const wearMessage = (name: string, priority: "HIGH" | "NORMAL") => ({
  message: {
    token: token(name),
    data: { openbot: "watch-refresh" },
    android: { priority, ttl: "3600s", collapse_key: "openbot-watch-refresh" },
  },
});

try {
  const urgent = await wear("sent-urgent", true);
  check(
    "An urgent push sends one data-only FCM message with high priority",
    urgent.result === "sent" &&
      urgent.requests.length === 1 &&
      urgent.requests[0]?.url === SEND_URL &&
      urgent.requests[0]?.authorization === `Bearer ${ACCESS_TOKEN}` &&
      isDeepStrictEqual(urgent.requests[0]?.body, wearMessage("sent-urgent", "HIGH")),
    urgent,
  );

  const normal = await wear("sent-normal", false);
  check(
    "A push that is not urgent has normal priority",
    normal.result === "sent" && isDeepStrictEqual(normal.requests[0]?.body, wearMessage("sent-normal", "NORMAL")),
    normal,
  );

  const outcomes: Record<string, string> = {};
  for (const name of ["not-found", "unregistered", "mismatch", "invalid", "throttled", "down"]) {
    outcomes[name] = (await wear(name, false)).result;
  }
  check(
    "Firebase answers map to gone, rejected and unavailable",
    isDeepStrictEqual(outcomes, {
      "not-found": "gone",
      unregistered: "gone",
      mismatch: "gone",
      invalid: "rejected",
      throttled: "unavailable",
      down: "unavailable",
    }),
    outcomes,
  );

  const before = sent.length;
  const notification = await Effect.runPromise(
    sender.sendNotification({
      token: token("sent-notification"),
      sessionId: "session-1",
      sealed: "c2VhbGVk",
      sound: "default",
      timestamp: 1_800_000_000,
    }),
  );
  check(
    "The Android notification message is the same as before",
    notification === "sent" &&
      isDeepStrictEqual(sent[before]?.body, {
        message: {
          token: token("sent-notification"),
          data: { sealed: "c2VhbGVk", sound: "default" },
          android: { priority: "HIGH", ttl: "86400s" },
        },
      }),
    sent[before]?.body,
  );

  const reads = {
    valid: readWearRelayPush({ machineToken: "m", token: token("read"), urgent: true }),
    normal: readWearRelayPush({ token: token("read"), urgent: false }),
    shortToken: readWearRelayPush({ token: "short", urgent: true }),
    badCharacters: readWearRelayPush({ token: `${token("read")} space`, urgent: true }),
    noUrgent: readWearRelayPush({ token: token("read") }),
    textUrgent: readWearRelayPush({ token: token("read"), urgent: "true" }),
  };
  check(
    "The Worker reads only an FCM token and a boolean urgent flag",
    isDeepStrictEqual(reads, {
      valid: { token: token("read"), urgent: true },
      normal: { token: token("read"), urgent: false },
      shortToken: null,
      badCharacters: null,
      noUrgent: null,
      textUrgent: null,
    }),
    reads,
  );

  check("The sender logs nothing", logged.length === 0, { entries: logged.length });
} catch (error) {
  check("The check ran to the end", false, error instanceof Error ? error.message : String(error));
} finally {
  Object.assign(console, originalConsole);
}

const passed = checks.every((item) => item.passed);
const report = {
  passed,
  unverified: [
    "Google delivery. The check answers FCM and OAuth requests with a fake fetch.",
    "The Worker route. The check drives the FCM sender and the body reader; the host credential and the rate limit of the route run only in the deployed Worker.",
  ],
  checks,
};
await mkdir(OUT, { recursive: true });
await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
process.stdout.write(
  `${JSON.stringify({ passed, checks: checks.map(({ name, passed }) => ({ name, passed })) }, null, 2)}\n`,
);
process.stdout.write(`Report: ${join(OUT, "report.json")}\n`);
if (!passed) process.exitCode = 1;
