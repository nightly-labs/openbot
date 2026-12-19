import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { UpdateStatus } from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { createOpenBotLogger } from "@openbot/logging";
import { Effect, Option, Schema } from "effect";
import type { ProgressInfo, UpdateInfo } from "electron-updater";
import { stageSquirrelUpdate } from "../src/main/mac-squirrel-stage";
import {
  type UpdateAdapter,
  type UpdateCheckOutcome,
  type UpdateInstallPreparation,
  UpdateOperationFailure,
  UpdateService,
} from "../src/main/update-service";

const logger = createOpenBotLogger("mac-staged-update-quit-e2e");
const OUT = resolve(import.meta.dirname, "../.openbot-build/mac-staged-update-quit-e2e");
const CURRENT = "1.0.0";
const RELEASE = "1.1.0";
const ZIP = "zip";

class ProbeUpdater implements UpdateAdapter {
  allowPrerelease = false;
  autoDownload = false;
  autoInstallOnAppQuit = false;
  readonly events: string[];
  readonly installed = Promise.withResolvers<void>();
  readonly #emitter = new EventEmitter();
  readonly #downloadedFile: string | undefined;
  downloads = 0;
  version = RELEASE;

  constructor(events: string[], downloadedFile?: string) {
    this.events = events;
    this.#downloadedFile = downloadedFile;
  }

  on(event: string, listener: (value: ProgressInfo & UpdateInfo & Error) => void): this {
    this.#emitter.on(event, listener);
    return this;
  }

  async checkForUpdates(): Promise<UpdateCheckOutcome | null> {
    return {
      isUpdateAvailable: true,
      updateInfo: { version: this.version },
      cancellationToken: { cancelled: false, cancel: () => undefined },
    };
  }

  async downloadUpdate(): Promise<unknown> {
    this.downloads += 1;
    if (this.#downloadedFile === undefined) {
      this.#emitter.emit("update-downloaded", { version: this.version });
      return [];
    }
    const reused = await writeFile(this.#downloadedFile, ZIP, { flag: "wx" }).then(
      () => false,
      () => true,
    );
    this.events.push(reused ? `reuse ${this.downloads}` : `download ${this.downloads}`);
    this.#emitter.emit("update-downloaded", { version: this.version, downloadedFile: this.#downloadedFile });
    return [];
  }

  quitAndInstall(): void {
    this.events.push("quitAndInstall");
    this.installed.resolve();
  }
}

interface ScenarioResult {
  name: string;
  platform: NodeJS.Platform;
  events: string[];
  preparation: UpdateInstallPreparation | null;
  recordsAtShutdown: { handover: HandoverRecord | null; install: InstallRecord | null } | null;
}

const HandoverRecord = Schema.Struct({ fromVersion: Schema.String, startedAt: Schema.Number });
const InstallRecord = Schema.Struct({ fromVersion: Schema.String, targetVersion: Schema.String });
type HandoverRecord = typeof HandoverRecord.Type;
type InstallRecord = typeof InstallRecord.Type;

async function readJson(path: string): Promise<string | null> {
  return readFile(path, "utf8").catch(() => null);
}

async function readHandoverRecord(path: string): Promise<HandoverRecord | null> {
  const text = await readJson(path);
  return text === null
    ? null
    : Option.getOrNull(Schema.decodeUnknownOption(Schema.fromJsonString(HandoverRecord))(text));
}

async function readInstallRecord(path: string): Promise<InstallRecord | null> {
  const text = await readJson(path);
  return text === null
    ? null
    : Option.getOrNull(Schema.decodeUnknownOption(Schema.fromJsonString(InstallRecord))(text));
}

async function runScenario(name: string, platform: NodeJS.Platform, staged: boolean): Promise<ScenarioResult> {
  const events: string[] = [];
  const updater = new ProbeUpdater(events);
  const stage = Promise.withResolvers<void>();
  const stageStarted = Promise.withResolvers<void>();
  let preparation: UpdateInstallPreparation | null = null;
  let recordsAtShutdown: ScenarioResult["recordsAtShutdown"] = null;
  const recordDirectory = await mkdtemp(join(tmpdir(), "openbot-staged-update-"));
  const handoverPath = join(recordDirectory, "update-handover.json");
  const installRecordPath = join(recordDirectory, "update-install.json");
  const service = new UpdateService(updater, {
    currentVersion: CURRENT,
    enabled: true,
    autoDownload: true,
    platform,
    initialCheckDelayMs: 3_600_000,
    checkIntervalMs: 3_600_000,
    handoverPath,
    installRecordPath,
    beforeInstall: async (install) => {
      preparation = install;
      recordsAtShutdown = {
        handover: await readHandoverRecord(handoverPath),
        install: await readInstallRecord(installRecordPath),
      };
      events.push(`beforeInstall staged=${install.staged}`);
    },
    ...(staged
      ? {
          stageInstall: () =>
            Effect.tryPromise({
              try: async () => {
                events.push("stage started");
                stageStarted.resolve();
                await stage.promise;
                events.push("stage finished");
              },
              catch: (cause) => new UpdateOperationFailure({ cause }),
            }),
        }
      : {}),
  });
  service.start();
  await Effect.runPromise(service.checkForUpdates());
  assert.equal(service.getStatus().phase, "ready", `${name}: the update is downloaded`);

  const install = Effect.runPromise(service.installUpdate());
  if (staged) {
    await stageStarted.promise;
    assert.equal(preparation, null, `${name}: the shutdown waits for the stage`);
    stage.resolve();
  }
  await updater.installed.promise;
  await install;
  await Effect.runPromise(service.stop());
  await rm(recordDirectory, { recursive: true, force: true });
  return { name, platform, events, preparation, recordsAtShutdown };
}

interface MissingDownloadResult {
  name: string;
  events: string[];
  phases: string[];
  firstAttempt: string;
  downloads: number;
}

function phaseReached(service: UpdateService, phase: UpdateStatus["phase"]): Promise<void> {
  const reached = Promise.withResolvers<void>();
  const listener = (status: UpdateStatus) => {
    if (status.phase !== phase) return;
    service.off("status", listener);
    reached.resolve();
  };
  service.on("status", listener);
  return reached.promise;
}

async function runMissingDownloadScenario(
  name: string,
  entry: "install" | "stage",
  damage: "deleted" | "emptied" = "deleted",
): Promise<MissingDownloadResult> {
  const events: string[] = [];
  const directory = await mkdtemp(join(tmpdir(), "openbot-missing-update-"));
  const downloadedFile = join(directory, `OpenBot-${RELEASE}-arm64-mac.zip`);
  const updater = new ProbeUpdater(events, downloadedFile);
  const phases: string[] = [];
  const service = new UpdateService(updater, {
    currentVersion: CURRENT,
    enabled: true,
    autoDownload: true,
    platform: "darwin",
    initialCheckDelayMs: 3_600_000,
    checkIntervalMs: 3_600_000,
    beforeInstall: async () => {
      events.push("beforeInstall");
    },
    stageInstall: () =>
      Effect.tryPromise({
        try: async () => {
          if ((await readFile(downloadedFile, "utf8")) !== ZIP) throw new Error("The staged update is damaged.");
          events.push("staged");
        },
        catch: (cause) => new UpdateOperationFailure({ cause }),
      }),
  });
  service.on("status", (status: UpdateStatus) => {
    if (phases.at(-1) !== status.phase) phases.push(status.phase);
  });
  service.start();
  const downloaded = phaseReached(service, "ready");
  await Effect.runPromise(service.checkForUpdates());
  await downloaded;
  if (damage === "deleted") await rm(downloadedFile);
  else await writeFile(downloadedFile, "");
  phases.length = 0;
  phases.push(service.getStatus().phase);

  const readyAgain = phaseReached(service, "ready");
  const attempt = await Effect.runPromise(
    Effect.result(entry === "install" ? service.installUpdate() : service.stageUpdate()),
  );
  const firstAttempt = attempt._tag === "Success" ? "succeeded" : `failed: ${String(attempt.failure.cause)}`;
  await readyAgain;
  assert.equal(service.getStatus().availableVersion, RELEASE, `${name}: the same release is ready again`);

  await Effect.runPromise(service.installUpdate());
  await updater.installed.promise;
  await Effect.runPromise(service.stop());
  await rm(directory, { recursive: true, force: true });
  return { name, events, phases, firstAttempt, downloads: updater.downloads };
}

async function runRejectedUpdate(entry: "install" | "stage") {
  const events: string[] = [];
  const updater = new ProbeUpdater(events);
  const native = Object.assign(new EventEmitter(), {
    getFeedURL: () => assert.fail("Unexpected feed read"),
    setFeedURL: () => assert.fail("Unexpected feed change"),
    quitAndInstall: () => assert.fail("Unexpected native install"),
    checkForUpdates() {
      events.push("verify");
      if (updater.version !== RELEASE) native.emit("update-downloaded");
      else if (events.length === 1) native.emit("update-not-available");
      else native.emit("error", new Error("Code signature at URL file:///test.app did not pass validation."));
    },
  });
  let browserAvailable = false;
  const service = new UpdateService(updater, {
    currentVersion: CURRENT,
    enabled: true,
    autoDownload: true,
    platform: "darwin",
    stageInstall: () =>
      stageSquirrelUpdate(native).pipe(Effect.mapError((cause) => new UpdateOperationFailure({ cause }))),
    beforeInstall: async () => {
      events.push("beforeInstall");
    },
    openDownloadPage: () => {
      events.push("download page");
      return browserAvailable ? Effect.void : Effect.fail(new UpdateOperationFailure({ cause: new Error("offline") }));
    },
  });
  service.start(false);
  try {
    await Effect.runPromise(service.checkForUpdates());
    const attempt = () =>
      Effect.runPromise(Effect.flip(entry === "install" ? service.installUpdate() : service.stageUpdate()));
    assert.equal(String((await attempt()).cause), `Error: ${sourceText("error.update.restartFailed")}`);
    assert.equal(service.getStatus().phase, "ready");
    const message = sourceText("error.update.macSignatureRejected");
    assert.equal(String((await attempt()).cause), `Error: ${message}`);
    const rejected = service.getStatus();
    assert.equal(rejected.phase, "error");
    assert.equal(rejected.errorCode, "install_failed");
    assert.equal(rejected.message, message);
    await Effect.runPromise(Effect.flip(service.openDownloadPageIfInstallKeepsFailing()));
    browserAvailable = true;
    assert.equal(await Effect.runPromise(service.openDownloadPageIfInstallKeepsFailing()), true);
    await Effect.runPromise(service.checkForUpdates());
    await Effect.runPromise(Effect.flip(service.stageUpdate()));
    assert.deepEqual(service.getStatus(), rejected);
    assert.deepEqual(events, ["verify", "verify", "download page", "download page"]);
    assert.equal(updater.downloads, 1);
    updater.version = "1.2.0";
    if (entry === "stage") await Effect.runPromise(service.setAutoDownload(false));
    await Effect.runPromise(service.checkForUpdates());
    if (entry === "stage") {
      assert.equal(service.getStatus().phase, "available");
      await Effect.runPromise(service.downloadUpdate());
    }
    assert.equal(service.getStatus().availableVersion, updater.version);
    assert.equal(service.getStatus().phase, "ready");
    assert.equal(service.getStatus().message, null);
    assert.equal(await Effect.runPromise(service.openDownloadPageIfInstallKeepsFailing()), false);
    await Effect.runPromise(service.installUpdate());
    assert.deepEqual(events.slice(-3), ["verify", "beforeInstall", "quitAndInstall"]);
    return { name: `macOS signature rejection during ${entry}`, rejected, events };
  } finally {
    await Effect.runPromise(service.stop());
  }
}

const results: Array<ScenarioResult | MissingDownloadResult | Awaited<ReturnType<typeof runRejectedUpdate>>> = [];
results.push(await runRejectedUpdate("install"), await runRejectedUpdate("stage"));

{
  const result = await runScenario("a macOS update is staged before the shutdown", "darwin", true);
  assert.deepEqual(result.events, ["stage started", "stage finished", "beforeInstall staged=true", "quitAndInstall"]);
  assert.deepEqual(result.preparation, { staged: true });
  assert.deepEqual(result.recordsAtShutdown?.install, { fromVersion: CURRENT, targetVersion: RELEASE });
  assert.equal(
    result.recordsAtShutdown?.handover?.fromVersion,
    CURRENT,
    "the ShipIt handover record exists before the shutdown starts",
  );
  results.push(result);
}

{
  const result = await runScenario("an update with no stage keeps the long install deadline", "linux", false);
  assert.deepEqual(result.events, ["beforeInstall staged=false", "quitAndInstall"]);
  assert.deepEqual(result.preparation, { staged: false });
  assert.deepEqual(result.recordsAtShutdown, { handover: null, install: null });
  results.push(result);
}

{
  const result = await runMissingDownloadScenario(
    "a click on a macOS update whose download is gone downloads it again",
    "install",
  );
  assert.equal(result.firstAttempt, "succeeded", "the click reports no restart failure");
  assert.deepEqual(result.phases, ["ready", "available", "downloading", "ready", "installing"]);
  assert.deepEqual(result.events, ["download 1", "download 2", "staged", "beforeInstall", "quitAndInstall"]);
  assert.equal(result.downloads, 2);
  results.push(result);
}

{
  const result = await runMissingDownloadScenario(
    "a restart when idle on a macOS update whose download is gone downloads it again",
    "stage",
  );
  assert.equal(result.firstAttempt, `failed: Error: ${sourceText("error.update.notReady")}`);
  assert.deepEqual(result.phases, ["ready", "available", "downloading", "ready", "installing"]);
  assert.deepEqual(result.events, ["download 1", "download 2", "staged", "beforeInstall", "quitAndInstall"]);
  assert.equal(result.downloads, 2);
  results.push(result);
}

{
  const result = await runMissingDownloadScenario(
    "a click on a macOS update whose download is empty downloads it again",
    "install",
    "emptied",
  );
  assert.equal(result.firstAttempt, "succeeded", "the click reports no restart failure");
  assert.deepEqual(result.phases, ["ready", "available", "downloading", "ready", "installing"]);
  assert.deepEqual(result.events, ["download 1", "download 2", "staged", "beforeInstall", "quitAndInstall"]);
  assert.equal(result.downloads, 2);
  results.push(result);
}

await mkdir(OUT, { recursive: true });
await writeFile(join(OUT, "report.json"), `${JSON.stringify({ passed: true, results }, null, 2)}\n`);
for (const result of results) logger.info(`ok - ${result.name}`);
logger.info(`Wrote ${join(OUT, "report.json")}`);
