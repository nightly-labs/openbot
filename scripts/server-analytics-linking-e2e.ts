import { type ChildProcess, spawn } from "node:child_process";
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createInterface } from "node:readline";
import { DatabaseSync } from "node:sqlite";
import type { CentralAuthUser } from "@openbot/contracts/ipc";
import { type DynamicRecord, isDynamicRecord, isString } from "@openbot/contracts/runtime-values";
import { Effect } from "effect";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { type AnalyticsAccount, AnalyticsPreferenceService } from "../src/main/analytics-preference-service";
import { writeAnalyticsPreference } from "../src/main/analytics-preference-store";
import { CentralAuthManager } from "../src/main/central-auth-manager";

process.env.TZ = "America/New_York";

const ROOT = resolve(import.meta.dirname, "..");
const OUT = join(ROOT, ".openbot-build", "server-analytics-linking-e2e");
const MIGRATIONS = join(ROOT, "apps", "auth-api", "migrations");
const SERVER = join(ROOT, "apps", "auth-api", "scripts", "server-analytics-linking-server.ts");
const START_LIMIT_MS = 20_000;
const WAIT_LIMIT_MS = 10_000;
const FAST_REGION_RETRY_MS = 200;

const checks: { name: string; passed: boolean; detail?: unknown }[] = [];
function check(name: string, passed: boolean, detail?: unknown) {
  checks.push({ name, passed, ...(detail === undefined ? {} : { detail }) });
}

function waitFor(name: string): { promise: Promise<void>; wake: () => void } {
  let wake = () => {};
  const promise = new Promise<void>((resolveWait, reject) => {
    const timer = setTimeout(() => reject(new Error(`${name} did not happen.`)), WAIT_LIMIT_MS);
    wake = () => {
      clearTimeout(timer);
      resolveWait();
    };
  });
  return { promise, wake };
}

function startAccountServer(databasePath: string): Promise<{ child: ChildProcess; port: number }> {
  const child = spawn(process.execPath, [SERVER, databasePath], { stdio: ["ignore", "pipe", "inherit"] });
  return new Promise((resolvePort, reject) => {
    const timer = setTimeout(() => reject(new Error("The account server did not start.")), START_LIMIT_MS);
    child.once("exit", (code) => reject(new Error(`The account server stopped with code ${code}.`)));
    if (!child.stdout) return reject(new Error("The account server has no output."));
    createInterface({ input: child.stdout }).once("line", (line) => {
      clearTimeout(timer);
      const port = Number(JSON.parse(line).port);
      if (!Number.isInteger(port)) return reject(new Error("The account server has no port."));
      resolvePort({ child, port });
    });
  });
}

function recordOf(value: unknown): DynamicRecord {
  return isDynamicRecord(value) ? value : {};
}

function wakeAll(waiters: (() => void)[]) {
  for (const wake of waiters.splice(0)) wake();
}

const REGION_CASES: [country: string | null, timeZone: string | undefined, expected: boolean | null, reason: string][] =
  [
    ["US", "America/New_York", true, "sign-in from the United States"],
    ["BR", undefined, true, "sign-in from Brazil with no time zone"],
    ["PL", "Europe/Warsaw", false, "sign-in from Poland"],
    ["pl", "America/New_York", false, "lower-case European country"],
    ["US", "Europe/Berlin", false, "sign-in through a United States network with a European time zone"],
    ["XX", "America/Chicago", null, "unknown country, time zone outside Europe"],
    ["T1", "Asia/Tokyo", null, "Tor exit, time zone outside Europe"],
    [null, undefined, null, "no country and no time zone"],
    ["XX", "Europe/Paris", false, "unknown country with a European time zone"],
  ];

async function checkRegionRule(apiUrl: string) {
  for (const [country, timeZone, expected, reason] of REGION_CASES) {
    const response = await fetch(`${apiUrl}/test/region-rule`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ country, ...(timeZone === undefined ? {} : { timeZone }) }),
    });
    const actual = recordOf(await response.json()).onByDefault;
    check(`region rule: ${reason}`, actual === expected, { country, timeZone, expected, actual });
  }
}

const root = await mkdtemp(join(tmpdir(), "openbot-server-analytics-"));
const databasePath = join(root, "auth.db");
const database = new DatabaseSync(databasePath);
database.exec("PRAGMA foreign_keys = ON");
for (const name of (await readdir(MIGRATIONS)).sort()) database.exec(await readFile(join(MIGRATIONS, name), "utf8"));

let server: ChildProcess | undefined;
const services: AnalyticsPreferenceService[] = [];
const managers: CentralAuthManager[] = [];
let error: string | undefined;
try {
  const started = await startAccountServer(databasePath);
  server = started.child;
  const apiUrl = `http://127.0.0.1:${started.port}`;
  await checkRegionRule(apiUrl);
  check(
    "the desktop time zone is outside Europe for this run",
    Intl.DateTimeFormat().resolvedOptions().timeZone === process.env.TZ,
    {
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    },
  );

  const setEdgeCountry = async (country: string | null) => {
    await fetch(`${apiUrl}/test/edge-country`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ country }),
    });
  };
  const setLaggingReplica = async (lagging: boolean) => {
    await fetch(`${apiUrl}/test/lagging-replica`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ lagging }),
    });
  };
  const primaryQueries = async (): Promise<string[]> => {
    const entries = await (await fetch(`${apiUrl}/test/primary-queries`)).json();
    return Array.isArray(entries) ? entries.filter(isString) : [];
  };
  const analyticsRequestEntries = async () => {
    const entries = await (await fetch(`${apiUrl}/test/analytics-requests`)).json();
    return Array.isArray(entries)
      ? entries
          .map(recordOf)
          .flatMap((entry) =>
            isString(entry.method) && typeof entry.accessToken === "boolean"
              ? [{ method: entry.method, accessToken: entry.accessToken }]
              : [],
          )
      : [];
  };
  const analyticsRequests = async (): Promise<string[]> =>
    (await analyticsRequestEntries()).map((entry) => entry.method);
  const regionColumn = (email: string) => {
    const row = database.prepare("SELECT analytics_region_default FROM users WHERE email = ?").get(email);
    return isDynamicRecord(row) ? row.analytics_region_default : undefined;
  };

  const signIn = async (email: string) => {
    const manager = new CentralAuthManager({
      apiUrl,
      storagePath: join(root, `${email}.session`),
      encrypt: (value) => Buffer.from(value),
      decrypt: (value) => value.toString(),
    });
    managers.push(manager);
    await runCauseEffect(manager.initialize());
    const sent = await runCauseEffect(manager.requestEmailCode(email));
    if (sent.status !== "code_sent" || !sent.developmentCode) throw new Error(`No sign-in code for ${email}.`);
    const signedIn = await runCauseEffect(manager.verifyEmailCode(sent.challengeId, sent.developmentCode));
    if (signedIn.status !== "signed_in") throw new Error(`${email} did not sign in.`);
    return manager;
  };
  const userOf = (manager: CentralAuthManager): CentralAuthUser => {
    const state = manager.getState();
    if (state.status !== "signed_in") throw new Error("The account is not signed in.");
    return state.user;
  };

  const computer = (manager: CentralAuthManager, name: string, isServer: boolean, regionRetryMs?: number) => {
    const path = join(root, `${name}.analytics.json`);
    const followed: boolean[] = [];
    const tracking: boolean[] = [];
    const followWaiters: (() => void)[] = [];
    const settingWaiters: (() => void)[] = [];
    const account: AnalyticsAccount = {
      getState: () => manager.getState(),
      updateAnalytics: (enabled, ageMs) => manager.updateAnalytics(enabled, ageMs),
      readAnalyticsSetting: (recordRegion) =>
        manager.readAnalyticsSetting(recordRegion).pipe(Effect.ensuring(Effect.sync(() => wakeAll(settingWaiters)))),
    };
    const service = new AnalyticsPreferenceService({
      path,
      account,
      server: isServer,
      ...(regionRetryMs === undefined ? {} : { regionRetryMs }),
      setTrackingEnabled: (enabled) => tracking.push(enabled),
      followed: (enabled) => {
        followed.push(enabled);
        wakeAll(followWaiters);
      },
    });
    services.push(service);
    return {
      service,
      followed,
      tracking,
      saved: async () => JSON.parse(await readFile(path, "utf8")),
      nextFollow: () => {
        const wait = waitFor(`${name}: follow`);
        followWaiters.push(wait.wake);
        return wait.promise;
      },
      nextSetting: () => {
        const wait = waitFor(`${name}: analytics setting read`);
        settingWaiters.push(wait.wake);
        return wait.promise;
      },
      enabled: async () => (await runCauseEffect(service.read(false))).enabled,
    };
  };

  const usOwner = "owner-us@example.com";
  const us = await signIn(usOwner);
  await setEdgeCountry("US");
  const usDesktop = computer(us, "us-desktop", false);
  const recorded = usDesktop.nextSetting();
  usDesktop.service.followAccount(userOf(us));
  await recorded;
  check("a desktop outside Europe saves an on region default for its account", regionColumn(usOwner) === 1, {
    column: regionColumn(usOwner),
  });

  await setEdgeCountry("DE");
  const postsBefore = (await analyticsRequests()).filter((method) => method === "POST").length;
  const usServer = computer(us, "us-server", true);
  await runCauseEffect(usServer.service.saveDefault(false));
  const firstBoot = await usServer.saved();
  const turnedOn = usServer.nextFollow();
  usServer.service.followAccount(userOf(us));
  await turnedOn;
  const afterFollow = await usServer.saved();
  check(
    "a server whose owner has no answer starts off and then follows the owner's on region default",
    firstBoot.enabled === false &&
      afterFollow.enabled === true &&
      afterFollow.unsentAt === undefined &&
      usServer.tracking.at(-1) === true &&
      usServer.followed.join() === "true",
    { firstBoot, afterFollow, tracking: usServer.tracking, followed: usServer.followed },
  );
  const postsAfter = (await analyticsRequests()).filter((method) => method === "POST").length;
  check(
    "a server does not save a region default from its own network",
    postsAfter === postsBefore && regionColumn(usOwner) === 1 && userOf(us).analyticsEnabled === null,
    { postsBefore, postsAfter, column: regionColumn(usOwner), answer: userOf(us).analyticsEnabled },
  );

  const plOwner = "owner-pl@example.com";
  const pl = await signIn(plOwner);
  await setEdgeCountry("PL");
  const plDesktop = computer(pl, "pl-desktop", false);
  const plRecorded = plDesktop.nextSetting();
  plDesktop.service.followAccount(userOf(pl));
  await plRecorded;
  check("a desktop in Europe saves an off region default for its account", regionColumn(plOwner) === 0, {
    column: regionColumn(plOwner),
  });
  await setEdgeCountry("US");
  const plServer = computer(pl, "pl-server", true);
  await runCauseEffect(plServer.service.saveDefault(false));
  const plRead = plServer.nextSetting();
  plServer.service.followAccount(userOf(pl));
  await plRead;
  check(
    "a server of a European owner with no answer stays off, also on a server outside Europe",
    (await plServer.enabled()) === false && plServer.followed.length === 0,
    { followed: plServer.followed },
  );
  await runCauseEffect(pl.updateAnalytics(true, 0));
  const plOn = plServer.nextFollow();
  plServer.service.followAccount(userOf(pl));
  await plOn;
  check(
    "a European owner's on answer turns the server on",
    (await plServer.enabled()) === true && plServer.followed.join() === "true",
    { followed: plServer.followed },
  );

  const offOwner = "owner-off@example.com";
  const off = await signIn(offOwner);
  await setEdgeCountry("US");
  const offDesktop = computer(off, "off-desktop", false);
  const offRecorded = offDesktop.nextSetting();
  offDesktop.service.followAccount(userOf(off));
  await offRecorded;
  await runCauseEffect(off.updateAnalytics(false, 0));
  const offServer = computer(off, "off-server", true);
  await runCauseEffect(offServer.service.saveDefault(true));
  const getsBefore = (await analyticsRequests()).filter((method) => method === "GET").length;
  const offFollow = offServer.nextFollow();
  offServer.service.followAccount(userOf(off));
  await offFollow;
  const getsAfter = (await analyticsRequests()).filter((method) => method === "GET").length;
  check(
    "an owner's off answer wins over an on region default, with no region read",
    regionColumn(offOwner) === 1 &&
      (await offServer.enabled()) === false &&
      offServer.followed.join() === "false" &&
      getsAfter === getsBefore,
    { column: regionColumn(offOwner), followed: offServer.followed, getsBefore, getsAfter },
  );

  const keptOff = computer(us, "kept-off-server", true);
  await Effect.runPromise(writeAnalyticsPreference(join(root, "kept-off-server.analytics.json"), false, true));
  const keptRead = keptOff.nextSetting();
  keptOff.service.followAccount(userOf(us));
  await keptRead;
  check(
    "a server that keeps analytics off does not follow an on region default",
    (await keptOff.enabled()) === false && keptOff.followed.length === 0,
    { followed: keptOff.followed },
  );

  const unknownOwner = "owner-unknown@example.com";
  const unknown = await signIn(unknownOwner);
  await setEdgeCountry("XX");
  const unknownDesktop = computer(unknown, "unknown-desktop", false);
  const unknownRecorded = unknownDesktop.nextSetting();
  unknownDesktop.service.followAccount(userOf(unknown));
  await unknownRecorded;
  const unknownServer = computer(unknown, "unknown-server", true);
  await runCauseEffect(unknownServer.service.saveDefault(false));
  const unknownRead = unknownServer.nextSetting();
  unknownServer.service.followAccount(userOf(unknown));
  await unknownRead;
  check(
    "an owner with no known region and no answer leaves the server off",
    regionColumn(unknownOwner) === null && (await unknownServer.enabled()) === false,
    { column: regionColumn(unknownOwner), followed: unknownServer.followed },
  );

  const lateOwner = "owner-late@example.com";
  const late = await signIn(lateOwner);
  await setEdgeCountry("US");
  const lateServer = computer(late, "late-server", true, FAST_REGION_RETRY_MS);
  await runCauseEffect(lateServer.service.saveDefault(false));
  const lateFirstRead = lateServer.nextSetting();
  lateServer.service.followAccount(userOf(late));
  await lateFirstRead;
  const offBeforeRegion = (await lateServer.enabled()) === false && regionColumn(lateOwner) === null;
  const lateTurnedOn = lateServer.nextFollow();
  const lateDesktop = computer(late, "late-desktop", false);
  const lateRecorded = lateDesktop.nextSetting();
  lateDesktop.service.followAccount(userOf(late));
  await lateRecorded;
  await lateTurnedOn;
  check(
    "a server that read no region turns on with no new sign-in when the owner's app saves the region later",
    offBeforeRegion && regionColumn(lateOwner) === 1 && (await lateServer.enabled()) === true,
    { offBeforeRegion, column: regionColumn(lateOwner), followed: lateServer.followed },
  );

  await setEdgeCountry("US");
  const repeatBefore = (await primaryQueries()).length;
  const repeatSetting = await runCauseEffect(us.readAnalyticsSetting(true));
  const repeatPrimary = (await primaryQueries()).slice(repeatBefore);
  check(
    "a repeat region POST with the same region runs no primary query or UPDATE",
    repeatSetting.regionDefault === true && repeatPrimary.length === 0,
    { repeatSetting, repeatPrimary },
  );

  await setEdgeCountry("XX");
  const unknownBefore = (await primaryQueries()).length;
  const unknownSetting = await runCauseEffect(us.readAnalyticsSetting(true));
  const unknownPrimary = (await primaryQueries()).slice(unknownBefore);
  check(
    "a region POST with no known region runs no primary query or UPDATE",
    unknownSetting.regionDefault === true && unknownPrimary.length === 0,
    { unknownSetting, unknownPrimary },
  );

  await setEdgeCountry("PL");
  const changeBefore = (await primaryQueries()).length;
  const changedSetting = await runCauseEffect(us.readAnalyticsSetting(true));
  const changePrimary = (await primaryQueries()).slice(changeBefore);
  check(
    "a region POST with a changed region runs one primary UPDATE and saves the new default",
    changedSetting.regionDefault === false &&
      regionColumn(usOwner) === 0 &&
      changePrimary.filter((sql) => sql.includes("UPDATE users SET analytics_region_default")).length === 1,
    { changedSetting, column: regionColumn(usOwner), changePrimary },
  );

  await setLaggingReplica(true);
  await setEdgeCountry("US");
  const lagBefore = (await primaryQueries()).length;
  const lagSetting = await runCauseEffect(us.readAnalyticsSetting(true));
  const lagPrimary = (await primaryQueries()).slice(lagBefore);
  await setLaggingReplica(false);
  check(
    "a lagging replica falls back to primary instead of returning 401",
    lagSetting.regionDefault === true &&
      regionColumn(usOwner) === 1 &&
      lagPrimary.some((sql) => sql.includes("UPDATE users SET analytics_region_default")),
    { lagSetting, column: regionColumn(usOwner), lagPrimary },
  );

  const readBefore = (await primaryQueries()).length;
  const readSetting = await runCauseEffect(us.readAnalyticsSetting(false));
  const readPrimary = (await primaryQueries()).slice(readBefore);
  check(
    "GET /v1/me/analytics reads from the replica with no primary query",
    readSetting.regionDefault === true && readPrimary.length === 0,
    { readSetting, readPrimary },
  );

  await setLaggingReplica(true);
  const readLagSetting = await runCauseEffect(us.readAnalyticsSetting(false));
  await setLaggingReplica(false);
  check("GET /v1/me/analytics falls back to primary when the replica lags", readLagSetting.regionDefault === true, {
    readLagSetting,
  });

  const allAnalyticsCalls = await analyticsRequestEntries();
  const analyticsMethods = new Set(allAnalyticsCalls.map((entry) => entry.method));
  check(
    "GET, POST, and PUT /v1/me/analytics succeed with access tokens without session-token fallback",
    allAnalyticsCalls.length > 0 &&
      analyticsMethods.has("GET") &&
      analyticsMethods.has("POST") &&
      analyticsMethods.has("PUT") &&
      allAnalyticsCalls.every((entry) => entry.accessToken),
    {
      count: allAnalyticsCalls.length,
      methods: [...analyticsMethods],
      nonAccess: allAnalyticsCalls.filter((e) => !e.accessToken),
    },
  );

  const invalidStatuses = await Promise.all([
    fetch(`${apiUrl}/v1/me/analytics`, { headers: { Authorization: "Bearer oba1.invalid.sig" } }).then((r) => r.status),
    fetch(`${apiUrl}/v1/me/analytics`, {
      method: "POST",
      headers: { Authorization: "Bearer oba1.invalid.sig", "Content-Type": "application/json" },
      body: JSON.stringify({}),
    }).then((r) => r.status),
    fetch(`${apiUrl}/v1/me/analytics`, {
      method: "PUT",
      headers: { Authorization: "Bearer oba1.invalid.sig", "Content-Type": "application/json" },
      body: JSON.stringify({ enabled: true, ageMs: 0 }),
    }).then((r) => r.status),
  ]);
  check(
    "GET, POST, and PUT /v1/me/analytics reject invalid access tokens with 401",
    invalidStatuses.every((status) => status === 401),
    { invalidStatuses },
  );
} catch (caught) {
  error = caught instanceof Error ? (caught.stack ?? caught.message) : String(caught);
} finally {
  for (const service of services) service.dispose();
  for (const manager of managers) await runCauseEffect(manager.dispose()).catch(() => undefined);
  server?.kill("SIGTERM");
  database.close();
  await rm(root, { recursive: true, force: true });
}

const passed = !error && checks.length > 0 && checks.every((entry) => entry.passed);
await mkdir(OUT, { recursive: true });
await writeFile(join(OUT, "report.json"), `${JSON.stringify({ passed, error, checks }, null, 2)}\n`);
for (const entry of checks) process.stdout.write(`${entry.passed ? "ok" : "FAIL"} ${entry.name}\n`);
if (error) process.stdout.write(`${error}\n`);
if (!passed) process.exit(1);
