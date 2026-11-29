import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import type { LiveActivityRelayPush } from "@openbot/contracts/live-activity-relay";
import { type DynamicRecord, isDynamicRecord } from "@openbot/contracts/runtime-values";
import { Effect } from "effect";
import { exportPKCS8, generateKeyPair } from "jose";
import { type ApnsRelayResult, ApnsRelaySender } from "../src/server/live-activity-relay";

const ROOT = resolve(import.meta.dirname, "../../..");
const OUT = join(ROOT, ".openbot-build", "apns-failure-log");
const SLOW_RESPONSE_MS = 6_000;

const checks: { name: string; passed: boolean; detail?: unknown }[] = [];
function check(name: string, passed: boolean, detail?: unknown) {
  checks.push({ name, passed, ...(detail === undefined ? {} : { detail }) });
}

type FakeAnswer = { status: number; reason?: string; delayMs?: number };

const answers = new Map<string, FakeAnswer>([
  ["a".repeat(64), { status: 429, reason: "TooManyProviderTokenUpdates" }],
  ["b".repeat(64), { status: 503, reason: "ServiceUnavailable" }],
  ["c".repeat(64), { status: 500 }],
  ["d".repeat(64), { status: 403, reason: "InvalidProviderToken" }],
  ["e".repeat(64), { status: 400, reason: "BadDeviceToken" }],
  ["f".repeat(64), { status: 200 }],
  ["1".repeat(64), { status: 200, delayMs: SLOW_RESPONSE_MS }],
  ["2".repeat(64), { status: 400, reason: "a reason with spaces and a secret" }],
]);

const server = Bun.serve({
  port: 0,
  idleTimeout: 30,
  async fetch(request) {
    const token = new URL(request.url).pathname.split("/").at(-1) ?? "";
    const answer = answers.get(token) ?? { status: 404 };
    if (answer.delayMs) await Bun.sleep(answer.delayMs);
    if (answer.status === 200) return new Response(null, { status: 200 });
    return Response.json(answer.reason ? { reason: answer.reason } : {}, { status: answer.status });
  },
});

interface LoggedWarning {
  readonly message: unknown;
  readonly failure: DynamicRecord | null;
}

const logged: LoggedWarning[] = [];
const originalWarn = console.warn;
console.warn = (message?: unknown, failure?: unknown) => {
  logged.push({ message, failure: isDynamicRecord(failure) ? failure : null });
};

function push(token: string): LiveActivityRelayPush {
  return {
    token,
    environment: "production",
    event: "update",
    sealed: "sealed",
    timestamp: Math.floor(Date.now() / 1000),
    staleAt: null,
    priority: 10,
    alert: null,
  };
}

async function sendWith(sender: ApnsRelaySender, token: string) {
  const before = logged.length;
  const result = await Effect.runPromise(sender.send(push(token)));
  return { result, entries: logged.slice(before) };
}

function failureOf(entries: LoggedWarning[]): DynamicRecord | null {
  const entry = entries.at(0);
  return entry?.message === "APNs push failed." ? entry.failure : null;
}

interface ExpectedFailure {
  readonly status: number;
  readonly reason: string;
  readonly result: ApnsRelayResult;
}

try {
  const { privateKey } = await generateKeyPair("ES256", { extractable: true });
  const pem = await exportPKCS8(privateKey);
  const sender = new ApnsRelaySender(
    {
      privateKey: pem,
      keyId: "APNSLOG001",
      teamId: "TEAMLOG001",
      topic: "run.openbot.test",
      origin: server.url.origin,
    },
    (input, init) => fetch(input, init),
  );

  const expected: [string, ApnsRelayResult, ExpectedFailure | null][] = [
    ["a".repeat(64), "unavailable", { status: 429, reason: "TooManyProviderTokenUpdates", result: "unavailable" }],
    ["b".repeat(64), "unavailable", { status: 503, reason: "ServiceUnavailable", result: "unavailable" }],
    ["c".repeat(64), "unavailable", { status: 500, reason: "", result: "unavailable" }],
    ["d".repeat(64), "rejected", { status: 403, reason: "InvalidProviderToken", result: "rejected" }],
    ["e".repeat(64), "gone", null],
    ["f".repeat(64), "sent", null],
    ["2".repeat(64), "rejected", { status: 400, reason: "other", result: "rejected" }],
  ];
  for (const [token, result, failure] of expected) {
    const sent = await sendWith(sender, token);
    const entry = failureOf(sent.entries);
    const matches =
      failure === null
        ? sent.entries.length === 0
        : entry !== null &&
          Object.entries(failure).every(([key, value]) => entry[key] === value) &&
          entry.pushType === "liveactivity" &&
          typeof entry.tokenAgeSeconds === "number";
    check(`${failure?.status ?? result}: result ${result} and log`, sent.result === result && matches, {
      result: sent.result,
      entry,
    });
  }

  const timeout = await sendWith(sender, "1".repeat(64));
  check(
    "slow APNs answer is a timeout",
    timeout.result === "unavailable" && failureOf(timeout.entries)?.reason === "timeout",
    {
      result: timeout.result,
      entry: failureOf(timeout.entries),
    },
  );

  const closed = new ApnsRelaySender(
    {
      privateKey: pem,
      keyId: "APNSLOG001",
      teamId: "TEAMLOG001",
      topic: "run.openbot.test",
      origin: "http://127.0.0.1:9",
    },
    (input, init) => fetch(input, init),
  );
  const network = await sendWith(closed, "f".repeat(64));
  check(
    "refused connection is a network failure",
    network.result === "unavailable" && failureOf(network.entries)?.reason === "network",
    { result: network.result, entry: failureOf(network.entries) },
  );

  const text = JSON.stringify(logged);
  const leaked = [...answers.keys()].some((token) => text.includes(token)) || /bearer|eyJ/iu.test(text);
  check("log has no device token and no provider token", !leaked);
} finally {
  console.warn = originalWarn;
  server.stop(true);
}

const passed = checks.every((item) => item.passed);
await mkdir(OUT, { recursive: true });
await writeFile(join(OUT, "report.json"), `${JSON.stringify({ passed, checks }, null, 2)}\n`);
for (const item of checks) console.log(`${item.passed ? "PASS" : "FAIL"} ${item.name}`);
console.log(`${passed ? "PASS" : "FAIL"}: ${checks.filter((item) => item.passed).length}/${checks.length}`);
if (!passed) process.exit(1);
