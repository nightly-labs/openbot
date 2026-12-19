import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { Effect } from "effect";
import { type ServerUsageDay, ServerUsageReporter } from "../src/main/server-usage-reporter";

const ROOT = resolve(import.meta.dirname, "..");
const OUT = join(ROOT, ".openbot-build", "server-usage-reporter-e2e");
const NOON_23RD = Date.parse("2026-11-23T11:00:00Z");
const LATE_23RD = Date.parse("2026-11-23T22:58:00Z");
const EARLY_24TH = Date.parse("2026-11-23T23:01:00Z");
const NOON_24TH = Date.parse("2026-11-24T11:00:00Z");
const NOON_25TH = Date.parse("2026-11-25T11:00:00Z");
const DAY_MS = 24 * 60 * 60_000;
const LONG_MS = 60 * 60_000;

const checks: { name: string; passed: boolean; detail?: unknown }[] = [];
function check(name: string, passed: boolean, detail?: unknown) {
  checks.push({ name, passed, ...(detail === undefined ? {} : { detail }) });
}

function harness(path: string, start: number) {
  let now = start;
  let failNext = 0;
  let allowed = true;
  const sent: ServerUsageDay[] = [];
  const reporter = new ServerUsageReporter({
    path,
    now: () => now,
    analyticsOn: true,
    canSend: () => allowed,
    saveDelayMs: LONG_MS,
    checkIntervalMs: LONG_MS,
    send: (report) =>
      Effect.suspend(() => {
        if (failNext > 0) {
          failNext -= 1;
          return Effect.fail("unavailable");
        }
        sent.push(report);
        return Effect.succeed(null);
      }),
  });
  return {
    reporter,
    sent,
    setNow: (value: number) => {
      now = value;
    },
    failNextSends: (count: number) => {
      failNext = count;
    },
    allow: (value: boolean) => {
      allowed = value;
    },
  };
}

const run = <A, E>(effect: Effect.Effect<A, E>) => Effect.runPromise(effect);

async function main() {
  const directory = await mkdtemp(join(tmpdir(), "server-usage-e2e-"));
  try {
    const countsPath = join(directory, "counts.json");
    const counts = harness(countsPath, NOON_23RD);
    await run(counts.reporter.start());
    counts.reporter.aiTask();
    counts.reporter.aiTask();
    counts.reporter.memberUsed("ada", "phone");
    counts.reporter.memberUsed("ada", "phone");
    counts.reporter.memberUsed("ada", "web");
    counts.reporter.memberUsed("bob", "web");
    counts.reporter.memberUsed("cy", undefined);
    counts.reporter.clientMessage("phone");
    counts.reporter.clientMessage("phone");
    counts.reporter.clientMessage("web");
    counts.setNow(LATE_23RD);
    counts.reporter.aiTask();
    await run(counts.reporter.sendClosedDays());
    check("the current day is not sent", counts.sent.length === 0, counts.sent);
    await run(counts.reporter.stop());

    const restarted = harness(countsPath, EARLY_24TH);
    restarted.reporter.aiTask();
    restarted.reporter.memberUsed("ada", "phone");
    await run(restarted.reporter.start());
    check(
      "after a restart, the saved day is sent once with its AI tasks, its distinct members and the use of each app; a member with no known app counts only in the day",
      JSON.stringify(restarted.sent) ===
        JSON.stringify([
          {
            day: "2026-11-23",
            aiTasks: 3,
            activeMembers: 3,
            clients: { web: { activeMembers: 2, messages: 1 }, phone: { activeMembers: 1, messages: 2 } },
          },
        ]),
      restarted.sent,
    );
    await run(restarted.reporter.stop());
    const saved = JSON.parse(await readFile(countsPath, "utf8"));
    check(
      "the day uses Europe/Warsaw, and a sent day leaves the file",
      JSON.stringify(Object.keys(saved.days)) === JSON.stringify(["2026-11-24"]) &&
        saved.days["2026-11-24"].aiTasks === 1,
      saved,
    );

    const failing = harness(join(directory, "failing.json"), NOON_23RD);
    await run(failing.reporter.start());
    failing.reporter.aiTask();
    failing.setNow(NOON_24TH);
    await run(failing.reporter.sendClosedDays());
    failing.reporter.memberUsed("ada", "desktop");
    await run(failing.reporter.sendClosedDays());
    failing.setNow(NOON_25TH);
    failing.failNextSends(1);
    await run(failing.reporter.sendClosedDays());
    const afterFailure = failing.sent.length;
    await run(failing.reporter.sendClosedDays());
    check(
      "a failed send keeps the day, and the next check sends the days in order",
      afterFailure === 1 &&
        JSON.stringify(failing.sent) ===
          JSON.stringify([
            { day: "2026-11-23", aiTasks: 1, activeMembers: 0, clients: {} },
            {
              day: "2026-11-24",
              aiTasks: 0,
              activeMembers: 1,
              clients: { desktop: { activeMembers: 1, messages: 0 } },
            },
          ]),
      failing.sent,
    );
    await run(failing.reporter.stop());

    const waiting = harness(join(directory, "waiting.json"), NOON_23RD);
    waiting.allow(false);
    await run(waiting.reporter.start());
    waiting.reporter.aiTask();
    waiting.setNow(NOON_24TH);
    await run(waiting.reporter.sendClosedDays());
    const whileSignedOut = waiting.sent.length;
    waiting.allow(true);
    await run(waiting.reporter.sendClosedDays());
    check(
      "a server without a signed-in owner keeps its days until the owner signs in",
      whileSignedOut === 0 && waiting.sent.length === 1,
      { whileSignedOut, sent: waiting.sent },
    );
    await run(waiting.reporter.stop());

    const off = harness(join(directory, "off.json"), NOON_23RD);
    await run(off.reporter.start());
    off.reporter.aiTask();
    off.reporter.setAnalyticsOn(false);
    off.reporter.aiTask();
    off.reporter.memberUsed("ada", "phone");
    off.reporter.clientMessage("phone");
    off.setNow(NOON_24TH);
    await run(off.reporter.sendClosedDays());
    off.reporter.setAnalyticsOn(true);
    off.setNow(NOON_25TH);
    await run(off.reporter.sendClosedDays());
    check(
      "with the server's analytics off, nothing counts and the closed days are dropped, not sent later",
      off.sent.length === 0,
      off.sent,
    );
    await run(off.reporter.stop());

    const oldPath = join(directory, "old.json");
    await writeFile(
      oldPath,
      JSON.stringify({
        version: 1,
        days: {
          "2026-11-01": { aiTasks: 4, members: ["ada"] },
          "2026-11-20": { aiTasks: 2, members: [] },
          "bad-day": { aiTasks: 9, members: [] },
        },
      }),
    );
    const old = harness(oldPath, NOON_23RD);
    await run(old.reporter.start());
    check(
      "days older than 14 days and bad entries are dropped, not sent, and a day with no app counts still sends",
      JSON.stringify(old.sent) === JSON.stringify([{ day: "2026-11-20", aiTasks: 2, activeMembers: 0, clients: {} }]),
      old.sent,
    );
    await run(old.reporter.stop());

    const dstBoundaries = [
      { now: "2026-11-01T22:30:00Z", oldest: "2026-10-18", expired: "2026-10-17" },
      { now: "2026-03-31T22:30:00Z", oldest: "2026-03-18", expired: "2026-03-17" },
    ];
    for (const { now, oldest, expired } of dstBoundaries) {
      const path = join(directory, `retention-${oldest}.json`);
      await writeFile(
        path,
        JSON.stringify({
          version: 1,
          days: {
            [expired]: { aiTasks: 1, members: [] },
            [oldest]: { aiTasks: 2, members: [] },
          },
        }),
      );
      const backlog = harness(path, Date.parse(now));
      await run(backlog.reporter.start());
      check(
        `the oldest retained Warsaw day is sent across the clock change at ${now}`,
        JSON.stringify(backlog.sent.map(({ day }) => day)) === JSON.stringify([oldest]),
        backlog.sent,
      );
      await run(backlog.reporter.stop());
    }

    const broken = join(directory, "broken.json");
    await writeFile(broken, "{");
    const recovered = harness(broken, NOON_23RD);
    await run(recovered.reporter.start());
    recovered.reporter.aiTask();
    recovered.setNow(NOON_23RD + DAY_MS);
    await run(recovered.reporter.sendClosedDays());
    check(
      "a damaged file does not stop the counts",
      JSON.stringify(recovered.sent) ===
        JSON.stringify([{ day: "2026-11-23", aiTasks: 1, activeMembers: 0, clients: {} }]),
      recovered.sent,
    );
    await run(recovered.reporter.stop());
  } finally {
    await rm(directory, { recursive: true, force: true });
  }

  await mkdir(OUT, { recursive: true });
  const passed = checks.every((entry) => entry.passed);
  await writeFile(join(OUT, "report.json"), `${JSON.stringify({ passed, checks }, null, 2)}\n`);
  for (const entry of checks) process.stdout.write(`${entry.passed ? "ok" : "FAIL"} ${entry.name}\n`);
  if (!passed) process.exit(1);
}

await main();
