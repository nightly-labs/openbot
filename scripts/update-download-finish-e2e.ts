import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import type { UpdateStatus } from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { createOpenBotLogger } from "@openbot/logging";
import { Effect } from "effect";
import type { ProgressInfo, UpdateInfo } from "electron-updater";
import {
  type UpdateAdapter,
  type UpdateCancellationToken,
  type UpdateCheckOutcome,
  UpdateService,
} from "../src/main/update-service";

const logger = createOpenBotLogger("update-download-finish-e2e");
const OUT = resolve(import.meta.dirname, "../.openbot-build/update-download-finish-e2e");
const CURRENT = "0.90.0";
const RELEASE = "0.91.1";
const STALL_MS = 400;
const FINISH_MS = 1_200;

class Token implements UpdateCancellationToken {
  cancelled = false;
  cancel(): void {
    this.cancelled = true;
  }
  onCancel(): void {}
}

type Finish = { kind: "downloaded" } | { kind: "refused" };
type Deferred<T> = { promise: Promise<T>; resolve: (value: T) => void; reject: (reason: Error) => void };

class SlowFinishUpdater implements UpdateAdapter {
  allowPrerelease = false;
  autoDownload = false;
  autoInstallOnAppQuit = false;
  downloadCalls = 0;
  readonly #events = new EventEmitter();
  #finish: Deferred<Finish> | null = null;

  constructor(readonly lastPercent: number) {}

  on(event: string, listener: (value: ProgressInfo & UpdateInfo & Error) => void): this {
    this.#events.on(event, listener);
    return this;
  }

  async checkForUpdates(): Promise<UpdateCheckOutcome | null> {
    return { isUpdateAvailable: true, updateInfo: { version: RELEASE }, cancellationToken: new Token() };
  }

  async downloadUpdate(): Promise<unknown> {
    this.downloadCalls += 1;
    for (const percent of [10, 60, this.lastPercent]) this.#events.emit("download-progress", { percent });
    this.#finish = Promise.withResolvers();
    const finish = await this.#finish.promise;
    if (finish.kind === "refused") {
      const error = Object.assign(new Error("not signed by the application owner"), {
        code: "ERR_UPDATER_INVALID_SIGNATURE",
      });
      this.#events.emit("error", error);
      throw error;
    }
    this.#events.emit("update-downloaded", { version: RELEASE, downloadedFile: join(OUT, "missing.exe") });
    return [];
  }

  finish(result: Finish): void {
    assert.ok(this.#finish, "a download waits to finish");
    this.#finish.resolve(result);
  }

  quitAndInstall(): void {
    throw new Error("The check installs nothing.");
  }
}

function newService(updater: SlowFinishUpdater): UpdateService {
  const service = new UpdateService(updater, {
    currentVersion: CURRENT,
    enabled: true,
    autoDownload: false,
    beforeInstall: async () => undefined,
    platform: "win32",
    initialCheckDelayMs: 3_600_000,
    checkIntervalMs: 3_600_000,
    downloadStallTimeoutMs: STALL_MS,
    downloadFinishTimeoutMs: FINISH_MS,
  });
  service.start(false);
  return service;
}

function waitForStatus(service: UpdateService, matches: (status: UpdateStatus) => boolean): Promise<UpdateStatus> {
  if (matches(service.getStatus())) return Promise.resolve(service.getStatus());
  return new Promise((resolveStatus) => {
    const listener = (status: UpdateStatus) => {
      if (!matches(status)) return;
      service.off("status", listener);
      resolveStatus(status);
    };
    service.on("status", listener);
  });
}

function view(status: UpdateStatus) {
  return { phase: status.phase, errorCode: status.errorCode, message: status.message, progress: status.progress };
}

async function startDownload(
  updater: SlowFinishUpdater,
): Promise<{ service: UpdateService; settled: Promise<UpdateStatus> }> {
  const service = newService(updater);
  await Effect.runPromise(service.checkForUpdates());
  return { service, settled: Effect.runPromise(service.downloadUpdate()) };
}

const steps: { name: string; result: unknown }[] = [];

{
  const updater = new SlowFinishUpdater(100);
  const { service, settled } = await startDownload(updater);
  await new Promise((done) => setTimeout(done, STALL_MS * 2));
  const busy = view(service.getStatus());
  assert.equal(busy.phase, "downloading", "the step after the last byte keeps the download busy past the stall limit");
  updater.finish({ kind: "downloaded" });
  const ready = view(await waitForStatus(service, (status) => status.phase === "ready"));
  await settled;
  steps.push({ name: "slow finish within the finish limit", result: { busy, ready } });
}

{
  const updater = new SlowFinishUpdater(100);
  const { service, settled } = await startDownload(updater);
  const timedOut = view(await waitForStatus(service, (status) => status.phase === "error"));
  assert.equal(timedOut.errorCode, "download_failed");
  assert.equal(timedOut.message, sourceText("error.update.downloadNotChecked"));
  const retried = view(await Effect.runPromise(service.downloadUpdate()));
  assert.deepEqual([retried.phase, retried.progress], ["downloading", 100], "Retry joins the running download");
  assert.equal(updater.downloadCalls, 1, "Retry starts no second download");
  updater.finish({ kind: "downloaded" });
  const ready = view(await waitForStatus(service, (status) => status.phase === "ready"));
  await settled;
  steps.push({ name: "finish limit, Retry joins, late success", result: { timedOut, retried, ready } });
}

{
  const updater = new SlowFinishUpdater(100);
  const { service, settled } = await startDownload(updater);
  await waitForStatus(service, (status) => status.phase === "error");
  updater.finish({ kind: "refused" });
  const refused = view(
    await waitForStatus(service, (status) => status.message === sourceText("error.update.signatureNotConfirmed")),
  );
  await settled;
  steps.push({ name: "late signature refusal shows its own text", result: refused });
}

{
  const updater = new SlowFinishUpdater(99.6);
  const { service, settled } = await startDownload(updater);
  const stalled = view(await waitForStatus(service, (status) => status.phase === "error"));
  assert.equal(
    stalled.message,
    sourceText("error.update.downloadStopped"),
    "a transfer short of 100 % keeps the stall limit",
  );
  assert.equal(stalled.progress, null);
  updater.finish({ kind: "downloaded" });
  await settled;
  assert.equal(service.getStatus().phase, "error", "a cancelled transfer stays failed");
  steps.push({ name: "stall before the last byte", result: stalled });
}

{
  const updater = new SlowFinishUpdater(100);
  const { service, settled } = await startDownload(updater);
  await waitForStatus(service, (status) => status.phase === "error");
  service.setManagedByHost(true);
  updater.finish({ kind: "downloaded" });
  await settled;
  const managed = view(service.getStatus());
  assert.notEqual(managed.phase, "ready", "a host takeover drops the late download");
  steps.push({ name: "host takeover drops the late download", result: managed });
}

await mkdir(OUT, { recursive: true });
await writeFile(join(OUT, "report.json"), `${JSON.stringify({ steps }, null, 2)}\n`);
for (const step of steps) logger.info(`ok - ${step.name}`);
logger.info(`Wrote ${join(OUT, "report.json")}`);
process.exit(0);
