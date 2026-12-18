import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { sourceText } from "@openbot/i18n/source";
import { createOpenBotLogger } from "@openbot/logging";
import { Effect } from "effect";
import { runCauseEffect } from "../src/backend/effect-boundary";
import type { RemoteDesktopRuntimePaths } from "../src/main/remote-desktop-runtime-artifact";
import { RemoteScreenGateway } from "../src/main/remote-screen-gateway";

const logger = createOpenBotLogger("remote-desktop-mac-display-hold-e2e");
const ROOT = resolve(import.meta.dirname, "..");
const OUT = resolve(ROOT, ".openbot-build/remote-desktop-mac-display-hold-e2e");
const LOCKED_TEXT = sourceText("error.remote.macScreenLocked");
const UNUSED_PATHS: RemoteDesktopRuntimePaths = {
  sunshine: "/nonexistent/sunshine",
  moonlightWebServer: "/nonexistent/web-server",
  moonlightStreamer: "/nonexistent/streamer",
};
const DISPLAY = { id: "1", label: "Primary display", width: 1920, height: 1080, primary: true };

type HostEvent = "hold" | "wake" | "release" | "hold-ended" | "runtime-start" | "runtime-stop" | "confirm-wait";

async function startMacHost(name: string, screenLocked: (events: readonly HostEvent[]) => boolean) {
  const events: HostEvent[] = [];
  const holdEndCallbacks: Array<() => void> = [];
  const runtimeExits: Array<() => void> = [];
  let releaseSecondConfirm: () => void = () => undefined;
  const secondConfirmAllowed = new Promise<void>((resolveAllowed) => {
    releaseSecondConfirm = resolveAllowed;
  });
  let reportSecondConfirmWait: () => void = () => undefined;
  const secondConfirmWaits = new Promise<void>((resolveWaits) => {
    reportSecondConfirmWait = resolveWaits;
  });
  const stateDirectory = await mkdtemp(join(tmpdir(), `openbot-mac-display-hold-e2e-${name}-`));
  const gateway = new RemoteScreenGateway({
    platform: "darwin",
    unattended: false,
    runtimePaths: UNUSED_PATHS,
    runtimeStateDirectory: stateDirectory,
    getRuntimeCredentials: () => Effect.succeed({ username: "openbot-e2e", password: "openbot-local-e2e-only" }),
    getDisplays: () => [DISPLAY],
    getIceServers: () => Effect.succeed([]),
    screenLocked: () => screenLocked(events),
    wakeScreen: () => void events.push("wake"),
    confirmSession: (memberId) =>
      memberId.endsWith("-confirm-2")
        ? Effect.promise(() => {
            events.push("confirm-wait");
            reportSecondConfirmWait();
            return secondConfirmAllowed;
          })
        : Effect.void,
    holdDisplayAwake: (ended) => {
      events.push("hold");
      holdEndCallbacks.push(() => {
        events.push("hold-ended");
        ended();
      });
      return () => events.push("release");
    },
    createRuntime: ({ onExit }) => ({
      start: () =>
        Effect.sync(() => {
          events.push("runtime-start");
          if (onExit) runtimeExits.push(() => onExit("sunshine"));
          return {
            authHeader: "x-openbot-e2e",
            baseUrl: "http://127.0.0.1:9",
            hostId: 1,
            hostIds: [1, 2, 3, 4],
            desktopAppId: 1,
            displays: [DISPLAY],
            selectedDisplayId: DISPLAY.id,
          };
        }),
      selectDisplay: () => Effect.void,
      stop: () => Effect.sync(() => void events.push("runtime-stop")),
    }),
  });
  let sessionCount = 0;
  const createSession = (memberSuffix = "") => {
    sessionCount += 1;
    return runCauseEffect(
      gateway.createSession({
        serverId: `mac-display-hold-e2e-${name}`,
        memberId: `mac-display-hold-e2e-member-${sessionCount}${memberSuffix}`,
        teamSessionId: `mac-display-hold-e2e-team-session-${sessionCount}`,
        teamSessionExpiresAt: new Date(Date.now() + 86_400_000).toISOString(),
        publicHttpBaseUrl: "http://127.0.0.1:9",
      }),
    );
  };
  const closeSession = (id: string) => runCauseEffect(gateway.closeSession(id));
  const endHoldEarly = () => holdEndCallbacks.at(-1)?.();
  const close = async () => {
    await runCauseEffect(gateway.stop());
    await rm(stateDirectory, { force: true, recursive: true });
  };
  const exitRuntime = () => runtimeExits.at(-1)?.();
  return {
    events,
    createSession,
    closeSession,
    endHoldEarly,
    exitRuntime,
    secondConfirmWaits,
    allowSecondConfirm: releaseSecondConfirm,
    close,
  };
}

async function until(condition: () => boolean): Promise<void> {
  while (!condition()) await new Promise<void>((resolveTurn) => setImmediate(resolveTurn));
}

const hosts: Array<Awaited<ReturnType<typeof startMacHost>>> = [];
const host = async (name: string, screenLocked: (events: readonly HostEvent[]) => boolean) => {
  const started = await startMacHost(name, screenLocked);
  hosts.push(started);
  return started;
};

try {
  await mkdir(OUT, { recursive: true });

  const sleepingUnlocked = await host("sleeping-unlocked", () => false);
  const first = await sleepingUnlocked.createSession();
  const whileOpen = [...sleepingUnlocked.events];
  assert.deepEqual(whileOpen, ["hold", "wake", "runtime-start"]);
  await sleepingUnlocked.closeSession(first.id);
  const afterClose = [...sleepingUnlocked.events];
  assert.deepEqual(afterClose, ["hold", "wake", "runtime-start", "release", "runtime-stop"]);

  const overlapping = await host("overlapping", () => false);
  const [one, two] = await Promise.all([overlapping.createSession(), overlapping.createSession()]);
  await overlapping.closeSession(one.id);
  const afterFirstClose = [...overlapping.events];
  assert.equal(afterFirstClose.filter((event) => event === "hold").length, 1);
  assert.equal(afterFirstClose.filter((event) => event === "wake").length, 2);
  assert.ok(!afterFirstClose.includes("release"));
  await overlapping.closeSession(two.id);
  const afterLastClose = [...overlapping.events];
  assert.equal(afterLastClose.filter((event) => event === "release").length, 1);

  const endedEarly = await host("ended-early", () => false);
  const kept = await endedEarly.createSession();
  endedEarly.endHoldEarly();
  const next = await endedEarly.createSession();
  await endedEarly.closeSession(kept.id);
  await endedEarly.closeSession(next.id);
  const afterEarlyEnd = [...endedEarly.events];
  assert.equal(afterEarlyEnd.filter((event) => event === "hold").length, 2);
  assert.equal(afterEarlyEnd.filter((event) => event === "release").length, 1);

  const locked = await host("locked", () => true);
  const lockedResult = await locked.createSession().then(
    () => null,
    (error: unknown) => (error instanceof Error ? error.message : String(error)),
  );
  assert.ok(lockedResult?.includes(LOCKED_TEXT), `Expected the locked refusal, got: ${lockedResult}`);
  const afterLockedRefusal = [...locked.events];
  assert.deepEqual(afterLockedRefusal, ["hold", "wake", "release"]);

  const wakes = await host("unlocks-after-wake", (events) => !events.includes("wake"));
  const woken = await wakes.createSession();
  const afterWake = [...wakes.events];
  assert.deepEqual(afterWake, ["hold", "wake", "runtime-start"]);
  await wakes.closeSession(woken.id);

  const exitWhileStarting = await host("runtime-exit-while-starting", () => false);
  await exitWhileStarting.createSession();
  const waiting = exitWhileStarting.createSession("-confirm-2");
  await exitWhileStarting.secondConfirmWaits;
  exitWhileStarting.exitRuntime();
  await until(() => exitWhileStarting.events.includes("runtime-stop"));
  exitWhileStarting.allowSecondConfirm();
  const started = await waiting;
  const afterRuntimeExit = [...exitWhileStarting.events];
  assert.equal(afterRuntimeExit.filter((event) => event === "release").length, 0);
  assert.equal(afterRuntimeExit.filter((event) => event === "hold").length, 1);
  await exitWhileStarting.closeSession(started.id);
  const afterStartedClose = [...exitWhileStarting.events];
  assert.equal(afterStartedClose.filter((event) => event === "release").length, 1);

  const report = {
    sleepingUnlocked: { whileOpen, afterClose },
    overlapping: { afterFirstClose, afterLastClose },
    endedEarly: { afterEarlyEnd },
    locked: { refusal: lockedResult, events: afterLockedRefusal },
    unlocksAfterWake: { events: afterWake },
    runtimeExitWhileStarting: { afterRuntimeExit, afterStartedClose },
  };
  await writeFile(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  logger.info("Remote desktop macOS display hold E2E passed.", { report: join(OUT, "report.json") });
} finally {
  for (const started of hosts) await started.close();
}
