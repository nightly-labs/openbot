import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { NOTIFICATION_SEALED_LIMIT, NOTIFICATION_SOUND_FILES } from "@openbot/contracts/notification-relay";
import { TRANSLATED_LOCALES } from "@openbot/i18n";
import { mobileTranslateFor } from "@openbot/i18n/mobile";
import { Effect } from "effect";
import { ApnsRelaySender, readNotificationRelayPush } from "../src/server/live-activity-relay";

const ROOT = resolve(import.meta.dirname, "../../..");
const OUT = join(ROOT, ".openbot-build", "notification-fallback-e2e");
const APNS_PAYLOAD_BYTE_LIMIT = 4_096;

const checks: { name: string; passed: boolean; detail?: unknown }[] = [];
function check(name: string, passed: boolean, detail?: unknown) {
  checks.push({ name, passed, ...(detail === undefined ? {} : { detail }) });
}

const sent: { url: string; body: string }[] = [];
async function fakeFetch(input: string, init: RequestInit): Promise<Response> {
  sent.push({ url: input, body: String(init.body) });
  return new Response(null, { status: 200 });
}

const logged: unknown[] = [];
const originalConsole = { log: console.log, warn: console.warn, error: console.error, info: console.info };
for (const level of ["log", "warn", "error", "info"] as const) {
  console[level] = (...values: unknown[]) => {
    logged.push(values);
  };
}

const relay = new ApnsRelaySender(
  { topic: "run.openbot.test", origin: "https://apns.example.test" },
  { read: () => Effect.succeed({ value: "provider-token", issuedAt: Math.floor(Date.now() / 1000) }) },
  fakeFetch,
);

const largestSealed = "A".repeat(NOTIFICATION_SEALED_LIMIT);
const [longestSound, longestSoundFile] = Object.entries(NOTIFICATION_SOUND_FILES).reduce((longest, entry) =>
  entry[1].length > longest[1].length ? entry : longest,
);

interface HostExtra {
  fallbackBody?: string | number;
}

const hostBody = (extra: HostExtra) => ({
  machineToken: "machine",
  token: "ab".repeat(32),
  environment: "production",
  sessionId: "session-1",
  sealed: largestSealed,
  sound: longestSound,
  timestamp: 1_800_000_000,
  ...extra,
});

async function relayed(extra: HostExtra) {
  const push = readNotificationRelayPush(hostBody(extra));
  if (!push) return { accepted: false, result: null, payload: null, bytes: 0 };
  const before = sent.length;
  const result = await Effect.runPromise(relay.sendNotification(push));
  const raw = sent[before]?.body ?? "";
  return { accepted: true, result, payload: JSON.parse(raw), bytes: new TextEncoder().encode(raw).length };
}

const titleOnly = {
  aps: { alert: { title: "OpenBot" }, "mutable-content": 1, sound: longestSoundFile },
  sealed: largestSealed,
};

try {
  const oldHost = await relayed({});
  check(
    "A host that sends no fallbackBody gets the same alert as before",
    oldHost.result === "sent" && isDeepStrictEqual(oldHost.payload, titleOnly),
    oldHost.payload?.aps,
  );

  const sentences: Record<string, { body: string | undefined; bytes: number }> = {};
  for (const locale of TRANSLATED_LOCALES) {
    const sentence = mobileTranslateFor(locale)("mobile.app.notification.unreadable");
    const outcome = await relayed({ fallbackBody: sentence });
    sentences[locale] = { body: outcome.payload?.aps?.alert?.body, bytes: outcome.bytes };
  }
  check(
    "The sentence of each language becomes the alert body, with the largest sealed bytes and the longest sound name, within 4,096 bytes",
    TRANSLATED_LOCALES.every((locale) => {
      const outcome = sentences[locale];
      return (
        outcome?.body === mobileTranslateFor(locale)("mobile.app.notification.unreadable") &&
        outcome.bytes <= APNS_PAYLOAD_BYTE_LIMIT
      );
    }),
    sentences,
  );

  const withBody = await relayed({ fallbackBody: "You have a new notification. Open OpenBot to see it." });
  check(
    "The alert keeps its title, mutable-content, sound and sealed bytes",
    isDeepStrictEqual(withBody.payload, {
      ...titleOnly,
      aps: {
        ...titleOnly.aps,
        alert: { title: "OpenBot", body: "You have a new notification. Open OpenBot to see it." },
      },
    }),
    withBody.payload?.aps,
  );

  const dropped = {
    tooLong: await relayed({ fallbackBody: "x".repeat(201) }),
    notText: await relayed({ fallbackBody: 5 }),
    empty: await relayed({ fallbackBody: "   " }),
  };
  check(
    "A fallbackBody that is too long, not text, or empty is dropped, and the notification still goes",
    Object.values(dropped).every((item) => item.accepted && isDeepStrictEqual(item.payload, titleOnly)),
    Object.fromEntries(Object.entries(dropped).map(([name, item]) => [name, item.payload?.aps])),
  );

  const oversize = await relayed({ fallbackBody: "€".repeat(200) });
  check(
    "A body that would make the payload larger than 4,096 bytes is left out",
    oversize.result === "sent" &&
      isDeepStrictEqual(oversize.payload, titleOnly) &&
      oversize.bytes <= APNS_PAYLOAD_BYTE_LIMIT,
    { bytes: oversize.bytes },
  );

  check("The relay logs nothing", logged.length === 0, { entries: logged.length });
} catch (error) {
  check("The check ran to the end", false, error instanceof Error ? error.message : String(error));
} finally {
  Object.assign(console, originalConsole);
}

const passed = checks.every((item) => item.passed);
const report = {
  passed,
  unverified: [
    "Apple delivery and what iOS shows. The check answers APNs requests with a fake fetch.",
    "The Worker route and the host. The check drives the body reader and the APNs sender with the sentence that the host sends.",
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
