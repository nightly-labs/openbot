import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, statfsSync, truncateSync, unlinkSync, writeFileSync } from "node:fs";
import { IncomingMessage, ServerResponse } from "node:http";
import { Socket } from "node:net";
import { join, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { decodeHostUpdateStatus } from "@openbot/contracts/ipc";
import { HOST_MEMBER_UPDATE_CAPABILITY } from "@openbot/contracts/team-protocol/host-member-update-v1";
import {
  HOST_UPDATE_STATUS_V2_CAPABILITY,
  HOST_UPDATE_STATUS_V2_CODECS,
  HOST_UPDATE_STATUS_V2_ROUTES,
} from "@openbot/contracts/team-protocol/host-update-status-v2";
import {
  HOST_UPDATE_CAPABILITY,
  HOST_UPDATE_CODECS,
  HOST_UPDATE_ROUTES,
} from "@openbot/contracts/team-protocol/host-update-v1";
import { Effect } from "effect";
import { HostedUpdateAdapter } from "../../src/main/hosted-update-adapter";
import { IdleRestart } from "../../src/main/idle-restart";
import { RequestedUpdate } from "../../src/main/requested-update";
import { routeHostUpdate } from "../../src/main/team-api/route-host-update";
import { UpdateService } from "../../src/main/update-service";

const out = resolve(import.meta.dirname, "../../.openbot-build/temporary-space-e2e");
const launcher = join(import.meta.dirname, "openbot-hosted-server");
const setup = `set -eu
mount -t tmpfs -o size=8M,nr_inodes=128,mode=1777 tmpfs /tmp
mount -t tmpfs -o size=128M tmpfs /opt
mount -t tmpfs -o size=8M tmpfs /srv
mkdir -p /opt/OpenBot/hosted /opt/OpenBot/app /opt/bin /opt/home /opt/run /opt/alternate
chmod 0700 /opt/run
mount -t tmpfs -o size=8M,nr_inodes=32 tmpfs /opt/alternate
echo self >/opt/OpenBot/hosted/mode
ln -s /bin/true /opt/bin/gnome-keyring-daemon
printf '%s\\n' '#!/bin/sh' 'exec python3 -c "import ctypes,sys; sys.exit(0 if ctypes.CDLL(\\"libX11.so.6\\").XOpenDisplay(None) else 1)"' >/opt/OpenBot/app/openbot
chmod +x /opt/OpenBot/app/openbot
exec env -i HOME=/opt/home XDG_RUNTIME_DIR=/opt/run TMPDIR=/opt/alternate PATH=/opt/bin:/usr/bin:/bin "$1" "$2" --isolated`;

if (!process.argv.includes("--isolated")) {
  mkdirSync(out, { recursive: true });
  const result = spawnSync(
    "unshare",
    [
      "--user",
      "--map-root-user",
      "--mount",
      "--propagation",
      "private",
      "--pid",
      "--fork",
      "--net",
      "bash",
      "-c",
      setup,
      "test",
      process.execPath,
      import.meta.path,
    ],
    { stdio: "inherit" },
  );
  assert.equal(result.status, 0);
} else {
  assert.equal(statfsSync("/tmp").blocks * statfsSync("/tmp").bsize, 8 * 1024 * 1024);
  assert.equal(process.env.TMPDIR, "/opt/alternate");
  assert.equal(statfsSync("/opt/alternate").files, 32);
  await check();
  process.exit(0);
}

async function until(done: () => boolean) {
  const deadline = Date.now() + 60_000;
  while (!done()) {
    assert.ok(Date.now() < deadline, "The server did not reach the expected state.");
    await delay(50);
  }
}

async function reasons(update: RequestedUpdate, route: string, member = false) {
  const request = new IncomingMessage(new Socket());
  let body: unknown;
  await routeHostUpdate(
    {
      request,
      response: new ServerResponse(request),
      method: "POST",
      url: new URL(route, "https://host.test"),
      protocol: 10,
      capabilities: new Set([HOST_UPDATE_CAPABILITY, HOST_MEMBER_UPDATE_CAPABILITY, HOST_UPDATE_STATUS_V2_CAPABILITY]),
      member: {
        id: "one",
        username: "one",
        email: null,
        name: "One",
        role: member ? "member" : "owner",
        createdAt: "2026-11-01T00:00:00.000Z",
        disabled: false,
      },
      token: "test",
      agentLevel: () => "manage",
      sessionId: "test",
      sessionExpiresAt: "2027-01-01T00:00:00.000Z",
      fromChrome: false,
      sentMessage: () => undefined,
      json: (_status, value) => {
        body = value;
        return "handled";
      },
      empty: () => "handled",
    },
    { update },
  );
  const codec = HOST_UPDATE_STATUS_V2_CODECS.get(route) ?? HOST_UPDATE_CODECS.get(route);
  assert.ok(codec);
  return decodeHostUpdateStatus(codec.response(200, body)).restart?.waitingFor;
}

async function check() {
  const requests = mkdtempSync(join(out, "requests-"));
  const stagedReady = join(requests, "ready");
  const adapter = new HostedUpdateAdapter({
    arch: "x64",
    currentVersion: "1.0.0",
    pollIntervalMs: 20,
    paths: { requests, stagedReady, state: join(requests, "state") },
    fetch: Object.assign(
      async () => Response.json({ version: "1.1.0", files: [{ url: "OpenBot-1.1.0-x86_64.AppImage" }] }),
      { preconnect: fetch.preconnect },
    ),
  });
  assert.ok(statfsSync("/opt/home").bavail > 0);
  const inodeFiles: string[] = [];
  while (statfsSync("/opt/alternate").ffree > 0) {
    const file = join("/opt/alternate", String(inodeFiles.length));
    writeFileSync(file, "");
    inodeFiles.push(file);
  }
  assert.equal(await Effect.runPromise(adapter.temporarySpaceBlocker()), "TMPDIR");
  const stopped = spawn(launcher, [], { stdio: ["ignore", "ignore", "pipe"], detached: true });
  let waiting = "";
  stopped.stderr.on("data", (chunk) => {
    waiting += chunk;
  });
  await until(() => waiting.includes("waiting for space in TMPDIR"));
  assert.ok(stopped.pid);
  process.kill(-stopped.pid, "SIGTERM");
  await until(() => stopped.signalCode === "SIGTERM");
  assert.equal(existsSync("/opt/run/openbot.pid"), false);
  for (const file of inodeFiles) unlinkSync(file);
  const fill = join(mkdtempSync("/tmp/space-"), "fill");
  writeFileSync(fill, Buffer.alloc(8 * 1024 * 1024));
  assert.equal(statfsSync("/tmp").bavail, 0);
  const child = spawn(launcher, [], { stdio: ["ignore", "ignore", "pipe"] });
  let messages = "";
  child.stderr.on("data", (chunk) => {
    messages += chunk;
  });
  await until(() => messages.includes("waiting for space in /tmp"));
  assert.equal(existsSync("/opt/run/openbot.pid"), false);
  let quits = 0;
  const updater = new UpdateService(adapter, {
    enabled: true,
    currentVersion: "1.0.0",
    platform: "linux",
    autoDownload: false,
    beforeInstall: async () => {
      quits++;
    },
  });
  updater.start(false);
  await Effect.runPromise(updater.checkForUpdates());
  writeFileSync(stagedReady, "1.1.0");
  const download = Effect.runPromise(updater.downloadUpdate());
  const stage = join(requests, "update-stage");
  await until(() => existsSync(stage));
  unlinkSync(stage);
  await download;
  let holds = 0;
  const idle = new IdleRestart({
    updater,
    describeReadiness: () => ({ safeToRestart: true, reasons: [] }),
    holdRoutines: () => {
      holds++;
    },
    releaseRoutines: () => {},
    recordHold: () => {},
    relaunch: () => assert.fail("Unexpected relaunch"),
    log: () => {},
  });
  idle.request("update");
  await until(() => updater.getStatus().idleRestart?.waitingFor.includes("temporary-space") === true);
  assert.equal(holds, 0);
  assert.equal(idle.cancel().idleRestart, undefined);
  idle.dispose();
  const preference = { autoDownload: false, autoInstall: true, allowRemoteUpdates: true, earlyAccess: false };
  const notices: string[] = [];
  const makeUpdate = () =>
    new RequestedUpdate({
      updater,
      preference,
      graceMs: 0,
      automaticSpreadMs: 0,
      clientInUse: () => true,
      maximumIdleWait: { afterMs: 0, providerOperationPending: () => false },
      savePreference: () => Effect.succeed(preference),
      describeReadiness: () => ({ safeToRestart: true, reasons: [] }),
      log: () => {},
      announce: (state) => notices.push(state),
    });
  const update = makeUpdate();
  await until(() => update.snapshot().restart?.waitingFor.includes("temporary-space") === true);
  assert.equal(quits, 0);
  assert.deepEqual(notices, ["waiting"]);
  await assert.rejects(reasons(update, HOST_UPDATE_STATUS_V2_ROUTES.admin, true), { status: 403 });
  const admin = await reasons(update, HOST_UPDATE_STATUS_V2_ROUTES.admin);
  const member = await reasons(update, HOST_UPDATE_STATUS_V2_ROUTES.member, true);
  const legacy = await reasons(update, HOST_UPDATE_ROUTES.status);
  assert.deepEqual(admin, ["temporary-space"]);
  assert.deepEqual(member, admin);
  assert.deepEqual(legacy, ["other"]);
  assert.equal(update.cancel().restart, null);
  await Effect.runPromise(update.dispose());
  const resumed = makeUpdate();
  await until(() => resumed.snapshot().restart?.waitingFor.includes("temporary-space") === true);
  assert.equal(quits, 0);
  truncateSync(fill);
  await until(() => child.exitCode !== null && existsSync(join(requests, "update-install")));
  assert.equal(child.exitCode, 0, messages);
  assert.ok(existsSync("/opt/run/openbot.pid"));
  assert.equal(messages.match(/waiting for space/g)?.length, 1);
  assert.equal(quits, 1);
  assert.ok(notices.includes("restarting"));
  await Effect.runPromise(resumed.dispose());
  await Effect.runPromise(updater.stop());
  writeFileSync(
    join(out, "report.json"),
    JSON.stringify({ admin, member, legacy, notices, quits, displayExit: child.exitCode, passed: true }, null, 2),
  );
}
