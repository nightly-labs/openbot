import assert from "node:assert/strict";
import { type ChildProcess, execFileSync, spawn } from "node:child_process";
import { EventEmitter } from "node:events";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { monitorEventLoopDelay } from "node:perf_hooks";
import { plugin } from "bun";

const OUT = resolve(import.meta.dirname, "../.openbot-build/notification-service-health-e2e");
const SERVICE = "org.freedesktop.Notifications";
const STEP_DEADLINE_MS = 20_000;
const ALLOWED_LOOP_DELAY_MS = 1_000;
const BLOCKING_SHOW_MS = 5_200;

const DAEMON = `import sys
import gi
gi.require_version("Gio", "2.0")
from gi.repository import Gio, GLib

XML = """<node><interface name="${SERVICE}">
<method name="GetServerInformation"><arg type="s" direction="out"/><arg type="s" direction="out"/><arg type="s" direction="out"/><arg type="s" direction="out"/></method>
</interface></node>"""

def call(connection, sender, path, interface, method, parameters, invocation):
    invocation.return_value(GLib.Variant("(ssss)", ("e2e", "OpenBot", "1", "1.2")))

def acquired(connection, name):
    node = Gio.DBusNodeInfo.new_for_xml(XML)
    connection.register_object("/org/freedesktop/Notifications", node.interfaces[0], call, None, None)

Gio.bus_own_name(Gio.BusType.SESSION, "${SERVICE}", Gio.BusNameOwnerFlags.NONE, acquired, None, lambda *args: sys.exit(1))
GLib.MainLoop().run()
`;

interface StepDetail {
  shown?: boolean;
  usable?: boolean;
  stopped?: boolean;
  maxLoopDelayMs?: number;
}

interface StepReport {
  name: string;
  ms: number;
  detail: StepDetail;
}

interface FakeRecord {
  shown: boolean;
  closed: boolean;
  failed: boolean;
  settled: Promise<"shown" | "failed">;
}

const records: FakeRecord[] = [];
let blockNextShowMs = 0;

plugin({
  name: "notification-service-health-electron-boundary",
  setup(build) {
    class FakeNotification extends EventEmitter {
      readonly #record: FakeRecord;
      #settle: (outcome: "shown" | "failed") => void = () => undefined;
      constructor() {
        super();
        const record: FakeRecord = {
          shown: false,
          closed: false,
          failed: false,
          settled: new Promise((settle) => {
            this.#settle = settle;
          }),
        };
        this.#record = record;
        records.push(record);
        this.on("failed", () => {
          record.failed = true;
          this.#settle("failed");
        });
      }
      show() {
        if (blockNextShowMs > 0) Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, blockNextShowMs);
        blockNextShowMs = 0;
        this.#record.shown = true;
        this.#settle("shown");
      }
      close() {
        this.#record.closed = true;
      }
    }
    build.module("electron", () => ({ loader: "object", exports: { Notification: FakeNotification } }));
  },
});

const { Notification } = await import("electron");
const { closeRetainedNotification, showRetainedNotification } = await import("../src/main/desktop-notifications");
const {
  checkNotificationServiceOnLinux,
  notificationServiceBroken,
  recheckNotificationService,
  whenNotificationServiceUsable,
} = await import("../src/main/notification-service-health");

assert.equal(process.platform, "linux", "This check needs Linux: the notification service is a Linux D-Bus service.");
execFileSync("python3", ["-c", "import gi; gi.require_version('Gio', '2.0'); from gi.repository import Gio"]);
checkNotificationServiceOnLinux(false);

const work = await mkdtemp(join(tmpdir(), "openbot-notification-health-"));
const buses: ChildProcess[] = [];
const report: StepReport[] = [];
const loopDelay = monitorEventLoopDelay({ resolution: 20 });
loopDelay.enable();

function busConfig(serviceDirectory: string): string {
  return `<!DOCTYPE busconfig PUBLIC "-//freedesktop//DTD D-Bus Bus Configuration 1.0//EN" "http://www.freedesktop.org/standards/dbus/1.0/busconfig.dtd">
<busconfig>
  <type>session</type>
  <listen>unix:tmpdir=${work}</listen>
  <auth>EXTERNAL</auth>
  <servicedir>${serviceDirectory}</servicedir>
  <policy context="default"><allow send_destination="*" eavesdrop="true"/><allow eavesdrop="true"/><allow own="*"/></policy>
  <limit name="service_start_timeout">120000</limit>
</busconfig>
`;
}

async function startBus(name: string, exec: string): Promise<string> {
  const services = join(work, name, "services");
  mkdirSync(services, { recursive: true });
  writeFileSync(join(services, `${SERVICE}.service`), `[D-BUS Service]\nName=${SERVICE}\nExec=${exec}\n`);
  const config = join(work, name, "bus.conf");
  writeFileSync(config, busConfig(services));
  const bus = spawn("dbus-daemon", [`--config-file=${config}`, "--nofork", "--print-address=1"], {
    stdio: ["ignore", "pipe", "inherit"],
  });
  buses.push(bus);
  return await new Promise<string>((resolveAddress, reject) => {
    bus.once("error", reject);
    bus.stdout?.once("data", (chunk: Buffer) => resolveAddress(chunk.toString().trim()));
  });
}

function useBus(address: string): void {
  process.env.DBUS_SESSION_BUS_ADDRESS = address;
  recheckNotificationService();
}

function deadline<T>(promise: Promise<T>, what: string): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) => setTimeout(() => reject(new Error(`${what} did not finish.`)), STEP_DEADLINE_MS)),
  ]);
}

async function step(name: string, run: () => Promise<StepDetail>): Promise<void> {
  loopDelay.reset();
  const started = performance.now();
  const result = await deadline(run(), name);
  report.push({ name, ms: Math.round(performance.now() - started), detail: result });
  process.stdout.write(`ok - ${name}\n`);
}

try {
  const daemonFile = join(work, "daemon.py");
  writeFileSync(daemonFile, DAEMON);
  const onDemandBus = await startBus("on-demand", `/usr/bin/env python3 ${daemonFile}`);
  const deadBus = await startBus("dead", "/bin/sleep 60");

  await step("A notification service that starts on demand shows the notification", async () => {
    useBus(onDemandBus);
    showRetainedNotification(new Notification({ title: "OpenBot", body: "on demand" }));
    const record = records.at(-1);
    assert.ok(record);
    assert.equal(await record.settled, "shown");
    assert.equal(notificationServiceBroken(), false);
    return { shown: record.shown };
  });

  await step("A notification service that never starts is skipped, and the app does not stop", async () => {
    useBus(deadBus);
    const notification = new Notification({ title: "OpenBot", body: "dead" });
    showRetainedNotification(notification);
    const record = records.at(-1);
    assert.ok(record);
    assert.equal(await record.settled, "failed");
    closeRetainedNotification(notification);
    assert.equal(record.shown, false, "OpenBot called the blocking show on a service that does not answer.");
    assert.equal(record.closed, false, "OpenBot called the blocking close on a service that does not answer.");
    assert.equal(notificationServiceBroken(), true);
    const maxLoopDelayMs = Math.round(loopDelay.max / 1e6);
    assert.ok(maxLoopDelayMs < ALLOWED_LOOP_DELAY_MS, `The main loop stopped for ${maxLoopDelayMs} ms.`);
    return { maxLoopDelayMs };
  });

  await step("The service is checked again, and a service that answers again shows notifications", async () => {
    useBus(onDemandBus);
    assert.equal(await whenNotificationServiceUsable(), true);
    assert.equal(notificationServiceBroken(), false);
    return { usable: true };
  });

  await step("A close after the service stopped answering does not call the blocking close", async () => {
    useBus(onDemandBus);
    assert.equal(await whenNotificationServiceUsable(), true);
    const notification = new Notification({ title: "OpenBot", body: "read later" });
    showRetainedNotification(notification);
    const record = records.at(-1);
    assert.equal(record?.shown, true);
    useBus(deadBus);
    closeRetainedNotification(notification);
    assert.equal(await whenNotificationServiceUsable(), false);
    assert.equal(record?.closed, false, "OpenBot called the blocking close on a service that does not answer.");
    const maxLoopDelayMs = Math.round(loopDelay.max / 1e6);
    assert.ok(maxLoopDelayMs < ALLOWED_LOOP_DELAY_MS, `The main loop stopped for ${maxLoopDelayMs} ms.`);
    return { maxLoopDelayMs };
  });

  await step("Without gdbus and dbus-send, notifications work as before", async () => {
    const path = process.env.PATH;
    process.env.PATH = join(work, "no-tools");
    useBus(deadBus);
    try {
      assert.equal(await whenNotificationServiceUsable(), true);
    } finally {
      process.env.PATH = path;
    }
    return { usable: true };
  });

  await step("A notification call that blocks stops desktop notifications until the next start", async () => {
    useBus(onDemandBus);
    assert.equal(await whenNotificationServiceUsable(), true);
    blockNextShowMs = BLOCKING_SHOW_MS;
    showRetainedNotification(new Notification({ title: "OpenBot", body: "blocks" }));
    const blocked = records.at(-1);
    assert.equal(blocked?.shown, true);
    assert.equal(notificationServiceBroken(), true);
    recheckNotificationService();
    showRetainedNotification(new Notification({ title: "OpenBot", body: "after" }));
    const after = records.at(-1);
    assert.ok(after);
    assert.equal(await after.settled, "failed");
    assert.equal(after.shown, false);
    return { stopped: true };
  });

  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify({ ok: true, steps: report }, null, 2)}\n`);
  process.stdout.write(`Report: ${join(OUT, "report.json")}\n`);
} finally {
  loopDelay.disable();
  for (const bus of buses) bus.kill();
  await rm(work, { recursive: true, force: true });
}
