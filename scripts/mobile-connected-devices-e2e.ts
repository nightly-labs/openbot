import { type ChildProcess, spawn } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createInterface } from "node:readline";
import { DatabaseSync } from "node:sqlite";
import { type MobileConnectHostBinding, parseMobileConnectUrl } from "@openbot/contracts/mobile-connect";
import { isDynamicRecord, isNumber, isString } from "@openbot/contracts/runtime-values";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { CentralAuthManager } from "../src/main/central-auth-manager";
import { RemoteServerManager } from "../src/main/remote-server-manager";
import { RemoteServerStore } from "../src/main/remote-server-store";

const ROOT = resolve(import.meta.dirname, "..");
const OUT = join(ROOT, ".openbot-build", "mobile-connected-devices-e2e");
const MIGRATIONS = join(ROOT, "apps", "auth-api", "migrations");
const SERVER = join(ROOT, "apps", "auth-api", "scripts", "mobile-connected-devices-server.ts");
const START_LIMIT_MS = 20_000;
const COMPUTER_CLOCK_AHEAD_MS = 10 * 60_000;
const MOBILE_TICKET_LIFETIME_LIMIT_MS = 2 * 60_000 + 2_000;

const checks: { name: string; passed: boolean; detail?: unknown }[] = [];
function check(name: string, passed: boolean, detail?: unknown) {
  checks.push({ name, passed, ...(detail === undefined ? {} : { detail }) });
}

function sessionIdsOf(body: unknown): string[] {
  if (!isDynamicRecord(body) || !Array.isArray(body.devices)) return [];
  return body.devices.flatMap((device) =>
    isDynamicRecord(device) && isString(device.sessionId) ? [device.sessionId] : [],
  );
}

function stringField(value: unknown, key: string): string {
  if (!isDynamicRecord(value)) return "";
  const field = value[key];
  return isString(field) ? field : "";
}

function errorCodeOf(body: unknown): string | null {
  return isDynamicRecord(body) && isDynamicRecord(body.error) && isString(body.error.code) ? body.error.code : null;
}

function hostIdentity(deviceKey: string): MobileConnectHostBinding {
  return { hostId: randomUUID(), fingerprint: createHash("sha256").update(deviceKey).digest("base64url") };
}

function publishHost(database: DatabaseSync, input: { hostId: string; deviceKey: string; userId: string }) {
  const now = Date.now();
  database
    .prepare(
      `INSERT INTO remote_hosts(host_id, owner_user_id, name, device_public_key, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(host_id) DO UPDATE SET device_public_key = excluded.device_public_key`,
    )
    .run(input.hostId, input.userId, input.hostId, input.deviceKey, now, now);
  database
    .prepare(
      `INSERT INTO remote_memberships(membership_id, host_id, user_id, role, status, created_at, updated_at)
       VALUES (?, ?, ?, 'owner', 'active', ?, ?)
       ON CONFLICT(host_id, user_id) DO UPDATE SET status = 'active'`,
    )
    .run(randomUUID(), input.hostId, input.userId, now, now);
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

const root = await mkdtemp(join(tmpdir(), "openbot-mobile-connected-devices-"));
const databasePath = join(root, "auth.db");
const database = new DatabaseSync(databasePath);
database.exec("PRAGMA foreign_keys = ON");
for (const name of (await readdir(MIGRATIONS)).sort()) database.exec(await readFile(join(MIGRATIONS, name), "utf8"));

let server: ChildProcess | undefined;
let error: string | undefined;
try {
  const started = await startAccountServer(databasePath);
  server = started.child;
  const apiUrl = `http://127.0.0.1:${started.port}`;
  const desktop = new CentralAuthManager({
    apiUrl,
    storagePath: join(root, "session.bin"),
    encrypt: (value) => Buffer.from(value),
    decrypt: (value) => value.toString(),
  });
  try {
    await runCauseEffect(desktop.initialize());
    const sent = await runCauseEffect(desktop.requestEmailCode("owner@example.com"));
    if (sent.status !== "code_sent" || !sent.developmentCode) throw new Error("The desktop got no sign-in code.");
    const signedIn = await runCauseEffect(desktop.verifyEmailCode(sent.challengeId, sent.developmentCode));
    if (signedIn.status !== "signed_in") throw new Error("The desktop did not sign in.");
    const userId = signedIn.user.id;

    const joinedKey = "joined-device-public-key";
    const localKey = "local-device-public-key";
    const joined = hostIdentity(joinedKey);
    const local = hostIdentity(localKey);
    publishHost(database, { hostId: joined.hostId, deviceKey: joinedKey, userId });

    const file = join(root, "servers.json");
    const cipher = { encrypt: (value: string) => Buffer.from(value), decrypt: (value: Buffer) => value.toString() };
    const store = new RemoteServerStore({ path: file, cipher, defaultServerDeleted: true });
    await runCauseEffect(
      store.replaceServers([
        {
          id: joined.hostId,
          name: "Joined",
          apiUrl: `webrtc://${joined.hostId}`,
          username: signedIn.user.email,
          encryptedToken: "",
          transport: "webrtc-v2",
          role: "owner",
          publicKey: joinedKey,
          fingerprint: joined.fingerprint,
          remoteDesktopAvailable: false,
        },
      ]),
    );
    const servers = new RemoteServerManager(
      file,
      cipher,
      { createTeamAuthTicket: desktop.createTeamAuthTicket, getEmail: () => desktop.getSignedInUser().email },
      { defaultServerDeleted: true },
    );
    await runCauseEffect(servers.initialize());
    const selected = servers.mobileConnectHost();
    await runCauseEffect(servers.stop());
    if (!selected || selected.hostId !== joined.hostId) throw new Error("Missing pairing host after deletion.");
    const code = await runCauseEffect(desktop.createMobileConnect(selected));
    check(
      "the QR code uses the selected owner server after default server deletion",
      parseMobileConnectUrl(code.qrData)?.host?.hostId === joined.hostId,
    );
    const ticket = parseMobileConnectUrl(code.qrData)?.ticket;
    if (!ticket) throw new Error("The Mobile Connect code has no ticket.");
    const redeem = await fetch(`${apiUrl}/v1/mobile-auth/redeem`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ticket, deviceId: randomUUID(), deviceName: "iPhone", platform: "ios" }),
    });
    const phoneToken = stringField(await redeem.json(), "sessionToken");
    if (redeem.status !== 200 || !phoneToken)
      throw new Error(`The phone could not redeem the code (${redeem.status}).`);
    const phoneSessionId = database
      .prepare("SELECT session_id FROM mobile_auth_sessions WHERE user_id = ?")
      .get(userId)?.session_id;
    if (!isString(phoneSessionId)) throw new Error("The phone session is missing in the database.");

    const ids = async (host: MobileConnectHostBinding | null) =>
      (await runCauseEffect(desktop.listMobileConnectedDevices(host?.hostId ?? null))).map(
        (device) => device.sessionId,
      );
    const accountToken = async () => {
      const stored = Buffer.from(await readFile(join(root, "session.bin"), "utf8"), "base64").toString();
      return stringField(JSON.parse(stored), "sessionToken");
    };

    const onLocal = await ids(local);
    check("a phone on the joined server only is not listed on the local computer", onLocal.length === 0, onLocal);

    const onJoined = await ids(joined);
    check("the phone is listed for the joined server", onJoined.includes(phoneSessionId), onJoined);

    const noIdentity = await ids(null);
    check("a computer with no host identity lists no phones", noIdentity.length === 0, noIdentity);

    const token = await accountToken();
    const earlier = await fetch(`${apiUrl}/v1/mobile-auth/devices`, { headers: { Authorization: `Bearer ${token}` } });
    const earlierIds = sessionIdsOf(await earlier.json());
    check(
      "a request with no host keeps the earlier account-wide list",
      earlier.status === 200 && earlierIds.includes(phoneSessionId),
      { status: earlier.status, devices: earlierIds },
    );

    const invalid = await fetch(`${apiUrl}/v1/mobile-auth/devices?host=${encodeURIComponent("not a host")}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const invalidCode = errorCodeOf(await invalid.json());
    check("an invalid host ID gets a 400 answer", invalid.status === 400 && invalidCode === "invalid_mobile_host", {
      status: invalid.status,
      code: invalidCode,
    });

    database
      .prepare("UPDATE remote_memberships SET status = 'revoked' WHERE host_id = ? AND user_id = ?")
      .run(joined.hostId, userId);
    const revokedMembership = await ids(joined);
    check("a host with a revoked membership lists no phones", revokedMembership.length === 0, revokedMembership);
    database
      .prepare("UPDATE remote_memberships SET status = 'active' WHERE host_id = ? AND user_id = ?")
      .run(joined.hostId, userId);

    publishHost(database, { hostId: local.hostId, deviceKey: localKey, userId });
    database.prepare("UPDATE remote_hosts SET device_public_key = NULL WHERE host_id = ?").run(local.hostId);
    const noKey = await ids(local);
    check("a local host with no device key lists no phones", noKey.length === 0, noKey);

    publishHost(database, { hostId: local.hostId, deviceKey: localKey, userId });
    const published = await ids(local);
    check(
      "the phone is listed on the local computer after it is published",
      published.includes(phoneSessionId),
      published,
    );

    await runCauseEffect(desktop.revokeMobileConnectedDevice(phoneSessionId));
    const afterLocal = await ids(local);
    const afterJoined = await ids(joined);
    const revokedAt = database
      .prepare("SELECT revoked_at FROM auth_sessions WHERE id = ?")
      .get(phoneSessionId)?.revoked_at;
    check(
      "the desktop revokes the phone, and the phone leaves the list of each host",
      afterLocal.length === 0 && afterJoined.length === 0 && isNumber(revokedAt),
      { local: afterLocal, joined: afterJoined, revokedAt: revokedAt ?? null },
    );
    const phoneMe = await fetch(`${apiUrl}/v1/me`, { headers: { Authorization: `Bearer ${phoneToken}` } });
    check("the revoked phone cannot use its session", phoneMe.status === 401, phoneMe.status);

    const joinedLink = await runCauseEffect(desktop.createMobileConnectLink(joined));
    const localLink = await runCauseEffect(desktop.createMobileConnectLink(local));
    check(
      "links remain bound to their own servers",
      desktop.getMobileConnectLink(joined)?.url === joinedLink.url &&
        desktop.getMobileConnectLink(local)?.url === localLink.url,
    );
    for (const link of [joinedLink, localLink]) {
      const response = await fetch(`${apiUrl}/v1/mobile-auth/redeem`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ticket: parseMobileConnectUrl(link.url)?.ticket,
          deviceId: randomUUID(),
          deviceName: "Phone",
          platform: "ios",
        }),
      });
      if (!response.ok) throw new Error(`The phone could not use a link (${response.status}).`);
    }
    const linked = await runCauseEffect(desktop.listMobileConnectedDevices(joined.hostId));
    check(
      "each phone identifies its own permanent link",
      linked.length === 2 &&
        [local, joined].every((host) =>
          linked.some((device) => device.via === "link" && device.connectLinkHostId === host.hostId),
        ),
    );
    await runCauseEffect(desktop.revokeMobileConnectLink(joined));
    const remaining = await runCauseEffect(desktop.listMobileConnectedDevices(local.hostId));
    check(
      "revoking a link disconnects only its phone",
      remaining.length === 1 && remaining[0]?.connectLinkHostId === local.hostId,
    );
    check(
      "revoking a link preserves the other server link",
      !desktop.getMobileConnectLink(joined) && desktop.getMobileConnectLink(local)?.url === localLink.url,
    );
    const cancelCode = await runCauseEffect(desktop.createMobileConnect(joined));
    await runCauseEffect(desktop.cancelMobileConnect(local));
    const cancelled = await fetch(`${apiUrl}/v1/mobile-auth/redeem`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ticket: parseMobileConnectUrl(cancelCode.qrData)?.ticket,
        deviceId: randomUUID(),
        deviceName: "iPhone",
        platform: "ios",
      }),
    });
    check("cancelling after a server switch invalidates the original ticket", cancelled.status === 401);
    const realNow = Date.now;
    const computerNow = () => realNow() + COMPUTER_CLOCK_AHEAD_MS;
    Date.now = computerNow;
    const aheadCode = await runCauseEffect(desktop.createMobileConnect(joined)).then(
      (value) => value,
      (cause: unknown) => (cause instanceof Error ? cause.message : String(cause)),
    );
    Date.now = realNow;
    const aheadRemainingMs = typeof aheadCode === "string" ? null : aheadCode.expiresAt - computerNow();
    check(
      "a computer clock 10 minutes ahead gets a code that stays valid for its full time on that clock",
      aheadRemainingMs !== null && aheadRemainingMs > 60_000 && aheadRemainingMs <= MOBILE_TICKET_LIFETIME_LIMIT_MS,
      typeof aheadCode === "string" ? { error: aheadCode } : { remainingMs: aheadRemainingMs },
    );
    const aheadTicket = typeof aheadCode === "string" ? null : parseMobileConnectUrl(aheadCode.qrData)?.ticket;
    const aheadRedeem = aheadTicket
      ? await fetch(`${apiUrl}/v1/mobile-auth/redeem`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ticket: aheadTicket, deviceId: randomUUID(), deviceName: "iPhone", platform: "ios" }),
        })
      : null;
    check("the phone can use the code from the computer with the clock ahead", aheadRedeem?.status === 200, {
      status: aheadRedeem?.status ?? null,
    });
  } finally {
    await runCauseEffect(desktop.dispose());
  }
} catch (cause) {
  error = cause instanceof Error ? cause.message : String(cause);
} finally {
  if (server && server.exitCode === null) {
    const stopped = new Promise((done) => server?.once("exit", done));
    server.kill("SIGTERM");
    await stopped;
  }
  database.close();
  await rm(root, { recursive: true, force: true });
}

const passed = !error && checks.length > 0 && checks.every((item) => item.passed);
await mkdir(OUT, { recursive: true });
await writeFile(join(OUT, "report.json"), `${JSON.stringify({ passed, checks, error }, null, 2)}\n`);
for (const item of checks) process.stdout.write(`${item.passed ? "PASS" : "FAIL"} ${item.name}\n`);
process.stdout.write(
  `${passed ? "PASS" : "FAIL"}${error ? `: ${error}` : ""}: report in ${join(OUT, "report.json")}\n`,
);
if (!passed) process.exitCode = 1;
