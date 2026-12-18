import type { StdioOptions } from "node:child_process";
import { EventEmitter } from "node:events";
import { constants } from "node:fs";
import { access, appendFile, mkdir, readdir, readFile, realpath, rename, rm, stat } from "node:fs/promises";
import { homedir } from "node:os";
import { basename, dirname, join } from "node:path";
import type {
  IdleRestart,
  ScheduledUpdateRestart,
  UpdateBusyPhase,
  UpdateFailureCode,
  UpdateStatus,
} from "@openbot/contracts/ipc";
import { isUpdateBusyPhase } from "@openbot/contracts/ipc";
import { isNewerRelease } from "@openbot/contracts/release-version";
import { sourceText } from "@openbot/i18n/source";
import { createOpenBotLogger, toLogValue } from "@openbot/logging";
import { Cause, Deferred, Effect, Exit, Fiber, Result, Schema, Scope, Semaphore } from "effect";
import type { AppImageUpdater, ProgressInfo, UpdateInfo } from "electron-updater";
import type { HostUpdateState } from "../../packages/contracts/src/host-manager";
import { causeHelpers } from "../backend/effect-boundary";
import { startOutsideOwnMount } from "./linux-appimage-relaunch";
import { type NotInstalledUpdate, writeUpdateHandover, writeUpdateInstallRecord } from "./update-install-guard";
import type { OpenBotSiblingInstance, SiblingScanFailed } from "./update-sibling-instances";
import { verifyWindowsUpdateSignature } from "./windows-update-signature";

const logger = createOpenBotLogger("update");

export type UpdateCancellationToken = {
  readonly cancelled: boolean;
  cancel: () => void;
};

export type UpdateCheckOutcome = {
  readonly isUpdateAvailable: boolean;
  readonly updateInfo: { readonly version: string };
  readonly cancellationToken?: UpdateCancellationToken;
};

type DownloadedUpdateInfo = UpdateInfo & { readonly downloadedFile?: string };

export type UpdateAdapter = {
  allowPrerelease: boolean;
  autoDownload: boolean;
  autoInstallOnAppQuit: boolean;
  checkForUpdates(): Promise<UpdateCheckOutcome | null>;
  downloadUpdate(cancellationToken?: UpdateCancellationToken): Promise<unknown>;
  on(event: "checking-for-update", listener: () => void): unknown;
  on(event: "update-available", listener: (info: UpdateInfo) => void): unknown;
  on(event: "update-not-available", listener: (info: UpdateInfo) => void): unknown;
  on(event: "download-progress", listener: (progress: ProgressInfo) => void): unknown;
  on(event: "update-downloaded", listener: (info: DownloadedUpdateInfo) => void): unknown;
  on(event: "error", listener: (error: Error) => void): unknown;
  quitAndInstall: (isSilent?: boolean, isForceRunAfter?: boolean) => void;
  isUserWithinRollout?: (info: UpdateInfo) => boolean | Promise<boolean>;
};

export function createDisabledUpdateAdapter(): UpdateAdapter {
  return {
    allowPrerelease: false,
    autoDownload: false,
    autoInstallOnAppQuit: false,
    checkForUpdates: async () => null,
    downloadUpdate: async () => [],
    on: () => undefined,
    quitAndInstall: () => undefined,
  };
}

function startingOutsideOwnMount(Updater: typeof AppImageUpdater): typeof AppImageUpdater {
  return class extends Updater {
    protected override spawnLog(
      cmd: string,
      args: string[] = [],
      env?: NodeJS.ProcessEnv,
      stdio?: StdioOptions,
    ): Promise<boolean> {
      const start = startOutsideOwnMount(cmd, args, env);
      return super.spawnLog(start.command, start.args, start.env, stdio);
    }
  };
}

let appImageUpdater: AppImageUpdater | null = null;

export async function loadElectronUpdater(): Promise<UpdateAdapter | null> {
  try {
    const updaterModule = await import("electron-updater");
    const adapter = updaterModule.autoUpdater ?? updaterModule.default?.autoUpdater ?? updaterModule.default;
    const NsisUpdater = updaterModule.NsisUpdater ?? updaterModule.default?.NsisUpdater;
    if (NsisUpdater && adapter instanceof NsisUpdater) {
      adapter.verifyUpdateCodeSignature = (publisherNames, file) =>
        Effect.runPromise(verifyWindowsUpdateSignature(publisherNames, file));
    }
    const AppImageUpdaterClass = updaterModule.AppImageUpdater ?? updaterModule.default?.AppImageUpdater;
    if (AppImageUpdaterClass && adapter?.constructor === AppImageUpdaterClass) {
      if (!appImageUpdater) {
        const Updater = startingOutsideOwnMount(AppImageUpdaterClass);
        appImageUpdater = new Updater();
      }
      return appImageUpdater;
    }
    if (adapter) return adapter;
    logger.warn("OpenBot updates are disabled: electron-updater did not export autoUpdater");
  } catch {
    logger.warn("OpenBot updates are disabled: electron-updater failed to load");
  }
  return null;
}

export function electronUpdaterCacheDirectory(): string {
  const root =
    process.platform === "win32"
      ? process.env.LOCALAPPDATA || join(homedir(), "AppData", "Local")
      : process.platform === "darwin"
        ? join(homedir(), "Library", "Caches")
        : process.env.XDG_CACHE_HOME || join(homedir(), ".cache");
  return join(root, "openbot-updater");
}

type UpdateOperation = "check" | "download" | "install";

interface UpdateServiceEvents {
  status: [status: UpdateStatus];
  diagnostic: [event: UpdateDiagnosticEvent];
}

export interface UpdateInstallPreparation {
  staged: boolean;
}

interface UpdateServiceOptions {
  currentVersion: string;
  enabled: boolean;
  autoDownload: boolean;
  earlyAccess?: boolean;
  beforeInstall: (install: UpdateInstallPreparation) => Promise<void>;
  stageInstall?: (() => Effect.Effect<void, UpdateOperationFailure>) | undefined;
  checkSiblingInstances?: (() => Effect.Effect<readonly OpenBotSiblingInstance[], SiblingScanFailed>) | undefined;
  currentUid?: number | undefined;
  platform?: NodeJS.Platform;
  appBundlePath?: string | undefined;
  restartFromInstalledCopy?: ((bundlePath: string) => Effect.Effect<boolean>) | undefined;
  appImagePath?: string | undefined;
  logDirectory?: string;
  shipItDirectory?: string | undefined;
  handoverPath?: string | undefined;
  installRecordPath?: string | undefined;
  notInstalledUpdate?: NotInstalledUpdate | null | undefined;
  openDownloadPage?: (() => Effect.Effect<void, UpdateOperationFailure>) | undefined;
  updaterCacheDirectory?: string | undefined;
  initialCheckDelayMs?: number;
  checkIntervalMs?: number;
  checkTimeoutMs?: number;
  downloadStallTimeoutMs?: number;
  downloadFinishTimeoutMs?: number;
  installTimeoutMs?: number;
}

export interface UpdateDiagnosticEvent {
  at: string;
  phase: UpdateStatus["phase"];
  errorCode: UpdateFailureCode | null;
}

const DEFAULT_UPDATE_CHECK_INTERVAL_MS = 60 * 60 * 1_000;
const DEFAULT_INITIAL_CHECK_DELAY_MS = 12_000;
const MAX_LOG_BYTES = 1024 * 1024;
const MAX_DIAGNOSTIC_EVENTS = 20;

export const UPDATE_INSTALL_TIMEOUT_MS = 300_000;

const DEFAULT_PHASE_TIMEOUTS: Record<UpdateBusyPhase, number> = {
  checking: 90_000,
  downloading: 120_000,
  installing: UPDATE_INSTALL_TIMEOUT_MS,
};

const DEFAULT_DOWNLOAD_FINISH_TIMEOUT_MS = 300_000;

export function supportsInstalledUpdates(
  platform: NodeJS.Platform,
  environment: NodeJS.ProcessEnv = process.env,
): boolean {
  if (platform === "linux") return Boolean(environment.APPIMAGE?.trim());
  return platform === "darwin" || platform === "win32";
}

export function recordsInstallAttempts(platform: NodeJS.Platform): boolean {
  return platform === "darwin" || platform === "win32";
}

export function isNixStoreInstall(executablePath: string = process.execPath): boolean {
  return executablePath.startsWith("/nix/store/");
}

function unsupportedMessage(): string {
  return sourceText(isNixStoreInstall() ? "error.update.managedByNix" : "error.update.unsupported");
}

export class UpdateService extends EventEmitter<UpdateServiceEvents> {
  readonly #updater: UpdateAdapter;
  readonly #options: Required<
    Pick<UpdateServiceOptions, "currentVersion" | "enabled" | "platform" | "initialCheckDelayMs" | "checkIntervalMs">
  > &
    Pick<
      UpdateServiceOptions,
      | "appBundlePath"
      | "restartFromInstalledCopy"
      | "appImagePath"
      | "beforeInstall"
      | "checkSiblingInstances"
      | "currentUid"
      | "handoverPath"
      | "installRecordPath"
      | "logDirectory"
      | "notInstalledUpdate"
      | "openDownloadPage"
      | "shipItDirectory"
      | "stageInstall"
      | "updaterCacheDirectory"
    > & {
      phaseTimeoutsMs: Record<UpdateBusyPhase, number>;
      downloadFinishTimeoutMs: number;
    };
  #status: UpdateStatus;
  #checkTimer: ReturnType<typeof setTimeout> | null = null;
  #phaseTimer: ReturnType<typeof setTimeout> | null = null;
  #started = false;
  #checksScheduled = false;
  #installStarted = false;
  #pendingInstallRequests = 0;
  #installHandedOver = false;
  #installedCopyRestart: Deferred.Deferred<boolean> | null = null;
  #operation: UpdateOperation = "check";
  #history: UpdateDiagnosticEvent[] = [];
  readonly #logLock = Semaphore.makeUnsafe(1);
  readonly #logWrites = new Set<Fiber.Fiber<void, UpdateOperationFailure>>();
  readonly #workScope = Scope.makeUnsafe();
  #autoDownload: boolean;
  #earlyAccess: boolean;
  #downloadedVersion: string | null = null;
  #downloadedFile: { readonly path: string; size: number | null } | null = null;
  #downloadedAgainVersion: string | null = null;
  #managedByHost = false;
  #scheduledRestart: ScheduledUpdateRestart | null = null;
  #idleRestart: IdleRestart | null = null;
  #cancellationToken: UpdateCancellationToken | null = null;
  #checkGeneration = 0;
  #downloadGeneration = 0;
  #installGeneration = 0;
  #activeDownload: number | null = null;
  #activeInstall: number | null = null;
  #checkRequest: Deferred.Deferred<UpdateCheckOutcome | null, UpdateOperationFailure> | null = null;
  #staging: { version: string; result: Deferred.Deferred<void, UpdateOperationFailure> } | null = null;
  #downloadInFlight = false;
  #transferComplete = false;
  #retryCachesCleared: Deferred.Deferred<void> | null = null;
  #teardownCommitted = false;
  #requestedVersion: string | null = null;
  #rolloutMiss: string | null = null;
  #stagedVersion: string | null = null;
  #requiredVersion: string | null = null;

  constructor(updater: UpdateAdapter, options: UpdateServiceOptions) {
    super();
    this.#updater = updater;
    this.#autoDownload = options.autoDownload;
    this.#earlyAccess = options.earlyAccess ?? false;
    this.#options = {
      ...options,
      platform: options.platform ?? process.platform,
      initialCheckDelayMs: options.initialCheckDelayMs ?? DEFAULT_INITIAL_CHECK_DELAY_MS,
      checkIntervalMs: options.checkIntervalMs ?? DEFAULT_UPDATE_CHECK_INTERVAL_MS,
      phaseTimeoutsMs: {
        checking: options.checkTimeoutMs ?? DEFAULT_PHASE_TIMEOUTS.checking,
        downloading: options.downloadStallTimeoutMs ?? DEFAULT_PHASE_TIMEOUTS.downloading,
        installing: options.installTimeoutMs ?? DEFAULT_PHASE_TIMEOUTS.installing,
      },
      downloadFinishTimeoutMs: options.downloadFinishTimeoutMs ?? DEFAULT_DOWNLOAD_FINISH_TIMEOUT_MS,
    };
    if (options.notInstalledUpdate)
      logger.warn(
        `The last update restart did not install OpenBot ${options.notInstalledUpdate.version} (attempt ${options.notInstalledUpdate.attempts}).`,
      );
    this.#status = {
      phase: options.enabled ? "idle" : "unsupported",
      currentVersion: options.currentVersion,
      availableVersion: null,
      progress: null,
      checkedAt: null,
      message: options.enabled ? null : unsupportedMessage(),
      errorCode: null,
    };
    this.on("diagnostic", (event) => {
      const directory = this.#options.logDirectory;
      if (!directory) return;
      const write = Effect.runFork(this.#logLock.withPermit(appendUpdateLog(directory, event)));
      this.#logWrites.add(write);
      write.addObserver(() => this.#logWrites.delete(write));
    });
    this.#recordStatus();
  }

  flushLog(): Effect.Effect<void> {
    return Effect.suspend(() => Fiber.awaitAll([...this.#logWrites])).pipe(Effect.asVoid);
  }

  start(scheduleChecks = true): void {
    if (this.#started) return;
    this.#started = true;
    this.#updater.autoDownload = false;
    this.#updater.autoInstallOnAppQuit = false;
    this.#updater.allowPrerelease = false;
    const stagedRollout = this.#updater.isUserWithinRollout;
    if (stagedRollout) {
      this.#updater.isUserWithinRollout = async (info) => {
        const percentage = stagingPercentage(info.stagingPercentage);
        if (percentage !== 0 && info.version === this.#requestedVersion) return true;
        if (this.#earlyAccess && percentage !== null && percentage > 0) return true;
        const within = await stagedRollout(info);
        if (!within && percentage !== null && percentage > 0) this.#rolloutMiss = info.version;
        return within;
      };
    }

    this.#updater.on("download-progress", (progress: ProgressInfo) => {
      if (!this.#isDownloadLive()) return;
      this.#transferComplete = progress.percent >= 100;
      this.#setStatus({ phase: "downloading", progress: clampProgress(progress.percent), errorCode: null });
    });
    this.#updater.on("update-downloaded", (info: DownloadedUpdateInfo) => {
      if (!this.#isDownloadLive()) return;
      this.#activeDownload = null;
      this.#keepDownloadedFile(info.downloadedFile);
      this.#markReady(info.version);
    });
    this.#updater.on("error", (error: Error) => {
      if (this.#operation === "install" && this.#installHandedOver && this.#isInstallLive()) {
        this.#installGeneration += 1;
        this.#activeInstall = null;
        logUpdateFailure("OpenBot update install failed.", error);
        this.#setError("install_failed", INSTALL_FAILED_MESSAGE);
        return;
      }
      if (this.#operation === "download" && this.#isDownloadLive()) {
        this.#activeDownload = null;
        this.#setError("download_failed", downloadFailureMessage(error));
      }
    });
    if (this.#options.platform === "darwin" && this.#options.shipItDirectory) {
      this.#fork(pruneShipItLogs(this.#options.shipItDirectory));
    }
    if (this.#retriesFailedInstall()) this.#clearRetryCaches();
    else if (this.#options.updaterCacheDirectory) {
      this.#fork(pruneInstalledUpdate(this.#options.updaterCacheDirectory, this.#options.currentVersion));
    }

    this.#checksScheduled = scheduleChecks;
    if (scheduleChecks && this.#options.enabled) {
      this.#scheduleCheck(this.#options.initialCheckDelayMs, true);
    }
  }

  resume(): void {
    if (!this.#started) return;
    if (!this.#phaseTimer) this.#armPhaseTimer();
    if (!this.#checksScheduled || !this.#options.enabled || this.#checkTimer) return;
    this.#scheduleCheck(this.#options.initialCheckDelayMs, true);
  }

  installHandedOff(): boolean {
    return this.#teardownCommitted;
  }

  getStatus(): UpdateStatus {
    const status = { ...this.#status };
    if (this.#managedByHost) status.managedByHost = true;
    if (this.#scheduledRestart)
      status.scheduledRestart = { ...this.#scheduledRestart, waitingFor: [...this.#scheduledRestart.waitingFor] };
    if (this.#idleRestart) status.idleRestart = { ...this.#idleRestart, waitingFor: [...this.#idleRestart.waitingFor] };
    if (this.#stagedVersion && status.phase === "up-to-date") status.stagedVersion = this.#stagedVersion;
    if (this.#requiredVersion) status.requiredVersion = this.#requiredVersion;
    return status;
  }

  setRequiredVersion(version: string | null): void {
    if (this.#requiredVersion === version) return;
    this.#requiredVersion = version;
    this.emit("status", this.getStatus());
  }

  setScheduledRestart(restart: ScheduledUpdateRestart | null): void {
    this.#scheduledRestart = restart ? { ...restart, waitingFor: [...restart.waitingFor] } : null;
    this.emit("status", this.getStatus());
  }

  setIdleRestart(restart: IdleRestart | null): void {
    this.#idleRestart = restart ? { ...restart, waitingFor: [...restart.waitingFor] } : null;
    this.emit("status", this.getStatus());
  }

  getDiagnostics(): UpdateDiagnosticEvent[] {
    return this.#history.map((event) => ({ ...event }));
  }

  getAutoDownload(): boolean {
    return this.#autoDownload;
  }

  getEarlyAccess(): boolean {
    return this.#earlyAccess;
  }

  followsStagedRollout(): boolean {
    return this.#options.enabled && this.#updater.isUserWithinRollout !== undefined;
  }

  readonly setEarlyAccess = Effect.fn("UpdateService.setEarlyAccess")(function* (
    this: UpdateService,
    enabled: boolean,
  ) {
    if (this.#earlyAccess === enabled) return;
    this.#earlyAccess = enabled;
    if (!enabled || this.#managedByHost || !this.#options.enabled) return;
    if (this.#status.phase !== "up-to-date" || !this.#stagedVersion) return;
    yield* Effect.forkIn(this.checkForUpdates(), this.#workScope, { startImmediately: true });
  });

  readonly setAutoDownload = Effect.fn("UpdateService.setAutoDownload")(function* (
    this: UpdateService,
    enabled: boolean,
  ) {
    this.#autoDownload = enabled;
    if (enabled && this.#options.enabled && this.#status.phase === "available") {
      yield* Effect.forkIn(this.downloadUpdate(), this.#workScope, { startImmediately: true });
    }
  });

  setManagedByHost(managed: boolean): void {
    if (this.#managedByHost === managed) return;
    this.#managedByHost = managed;
    if (managed) {
      this.#checkGeneration += 1;
      this.#downloadGeneration += 1;
      this.#activeDownload = null;
      this.#cancellationToken?.cancel();
      this.#cancellationToken = null;
      if (this.#installStarted) {
        this.#setStatus({});
        return;
      }
    }
    this.#downloadedVersion = null;
    this.#setStatus({
      phase: this.#options.enabled ? "idle" : "unsupported",
      availableVersion: null,
      progress: null,
      message: null,
      errorCode: null,
    });
    if (!managed && this.#options.enabled) this.#scheduleCheck(this.#options.initialCheckDelayMs, true);
  }

  setHostState(state: HostUpdateState): void {
    if (!this.#managedByHost) return;
    const phases = {
      idle: "up-to-date",
      downloading: "downloading",
      waiting: "ready",
      stopping: "ready",
      installing: "installing",
      released: "up-to-date",
      failed: "error",
      aborted: "error",
    } as const;
    if (
      this.#status.phase === phases[state.phase] &&
      this.#status.availableVersion === state.version &&
      this.#status.message === state.error
    )
      return;
    this.#setStatus({
      phase: phases[state.phase],
      availableVersion: state.version,
      message: state.error,
      errorCode: state.phase === "failed" || state.phase === "aborted" ? "install_failed" : null,
      progress: null,
    });
  }

  checkForUpdates(): Effect.Effect<UpdateStatus, UpdateOperationFailure> {
    return this.#check(true);
  }

  #check(joinOutstandingRequest: boolean): Effect.Effect<UpdateStatus, UpdateOperationFailure> {
    return Effect.gen({ self: this }, function* () {
      if (this.#managedByHost || !this.#options.enabled || this.#teardownCommitted) return this.getStatus();
      if (this.#status.phase === "ready") return yield* this.#checkSupersedingRelease();
      const finishingDownload = this.#isFinishingDownload();
      if (finishingDownload || ["checking", "downloading", "installing"].includes(this.#status.phase)) {
        if ((finishingDownload || this.#status.phase === "downloading") && !joinOutstandingRequest) {
          this.#scheduleCheck(this.#options.checkIntervalMs);
        }
        return this.getStatus();
      }
      if (this.#checkRequest && !joinOutstandingRequest) {
        this.#scheduleCheck(this.#options.checkIntervalMs);
        return this.getStatus();
      }
      const generation = ++this.#checkGeneration;
      this.#operation = "check";
      this.#setStatus({ phase: "checking", progress: null, message: null, errorCode: null });
      const checked = yield* this.#issueRequestedCheck(joinOutstandingRequest, generation).pipe(
        Effect.ensuring(
          Effect.sync(() => {
            if (this.#checkGeneration === generation) this.#scheduleCheck(this.#options.checkIntervalMs);
          }),
        ),
      );
      if (this.#checkGeneration !== generation) return this.getStatus();
      this.#stagedVersion = null;
      if (Result.isFailure(checked)) this.#setError("check_failed", describeCheckFailure(checked.failure.cause));
      else {
        const result = checked.success;
        this.#cancellationToken = result?.cancellationToken ?? null;
        if (result?.isUpdateAvailable) {
          if (result.updateInfo.version !== this.#downloadedVersion) this.#downloadedVersion = null;
          this.#markAvailable(result.updateInfo.version);
        } else {
          this.#downloadedVersion = null;
          if (this.#rolloutMiss && isNewerRelease(this.#rolloutMiss, this.#status.currentVersion))
            this.#stagedVersion = this.#rolloutMiss;
          this.#setStatus({
            phase: "up-to-date",
            availableVersion: null,
            progress: null,
            message: null,
            errorCode: null,
            checkedAt: new Date().toISOString(),
          });
        }
      }
      if (this.#autoDownload && this.#status.phase === "available")
        yield* Effect.forkIn(this.downloadUpdate(), this.#workScope, { startImmediately: true });
      return this.getStatus();
    });
  }

  #checkSupersedingRelease(): Effect.Effect<UpdateStatus, UpdateOperationFailure> {
    return Effect.gen({ self: this }, function* () {
      this.#scheduleCheck(this.#options.checkIntervalMs);
      if (!this.#autoDownload || this.#checkRequest) return this.getStatus();
      const downloaded = this.#downloadedVersion;
      const checked = yield* Effect.result(this.#issueCheck());
      if (Result.isFailure(checked)) return this.getStatus();
      const result = checked.success;
      if (
        this.#status.phase !== "ready" ||
        this.#downloadedVersion !== downloaded ||
        this.#installStarted ||
        this.#pendingInstallRequests > 0 ||
        this.#managedByHost ||
        this.#teardownCommitted ||
        !this.#autoDownload ||
        !result?.isUpdateAvailable ||
        downloaded === null ||
        !isNewerRelease(result.updateInfo.version, downloaded)
      ) {
        return this.getStatus();
      }
      this.#cancellationToken = result.cancellationToken ?? null;
      this.#downloadedVersion = null;
      this.#markAvailable(result.updateInfo.version);
      yield* Effect.forkIn(this.downloadUpdate(), this.#workScope, { startImmediately: true });
      return this.getStatus();
    });
  }

  downloadUpdate(): Effect.Effect<UpdateStatus, UpdateOperationFailure> {
    return Effect.gen({ self: this }, function* () {
      if (this.#managedByHost) return this.getStatus();
      if (!this.#options.enabled || this.#teardownCommitted || !this.#canDownload()) return this.getStatus();
      if (this.#downloadInFlight) {
        if (this.#isFinishingDownload())
          this.#setStatus({ phase: "downloading", progress: 100, message: null, errorCode: null });
        return this.getStatus();
      }
      this.#downloadInFlight = true;
      this.#transferComplete = false;
      const generation = ++this.#downloadGeneration;
      this.#activeDownload = generation;
      this.#operation = "download";
      this.#setStatus({ phase: "downloading", progress: null, message: null, errorCode: null });
      yield* Effect.gen({ self: this }, function* () {
        if (this.#retryCachesCleared) yield* Deferred.await(this.#retryCachesCleared);
        const token = yield* this.#ensureCancellationToken();
        if (this.#downloadGeneration !== generation) return;
        if (!token) {
          this.#activeDownload = null;
          this.#setError("download_failed");
          return;
        }
        const result = yield* Effect.result(
          updateIO(() => this.#updater.downloadUpdate(token)).pipe(
            Effect.onInterrupt(() => Effect.sync(() => token.cancel())),
          ),
        );
        if (Result.isFailure(result) && this.#downloadGeneration === generation) {
          logUpdateFailure("OpenBot update download failed.", result.failure.cause);
          this.#activeDownload = null;
          this.#setError("download_failed", downloadFailureMessage(result.failure.cause));
        }
      }).pipe(
        Effect.ensuring(
          Effect.sync(() => {
            this.#downloadInFlight = false;
            this.#transferComplete = false;
          }),
        ),
      );
      return this.getStatus();
    });
  }

  installUpdate(): Effect.Effect<void, UpdateOperationFailure> {
    return Effect.gen({ self: this }, function* () {
      if (!this.#canInstall() || this.#installStarted)
        return yield* new UpdateOperationFailure({ cause: new Error(sourceText("error.update.notReady")) });
      if (this.#managedByHost) return yield* new UpdateOperationFailure({ cause: new Error(MANAGED_HOST_MESSAGE) });
      if (yield* this.#downloadAgainIfMissing()) return;
      yield* this.#install();
    });
  }

  openDownloadPageIfInstallKeepsFailing(): Effect.Effect<boolean> {
    return Effect.gen({ self: this }, function* () {
      const { openDownloadPage } = this.#options;
      if (!openDownloadPage || !this.#installKeepsFailing() || this.#status.phase !== "ready") return false;
      logger.warn(`OpenBot ${this.#downloadedVersion} did not install again; opening the download page.`);
      const opened = yield* Effect.result(openDownloadPage());
      if (Result.isSuccess(opened)) return true;
      logger.warn("The download page did not open, so OpenBot installs the update again.", toLogValue(opened.failure));
      return false;
    });
  }

  assertUnattendedInstall(): Effect.Effect<void, UpdateOperationFailure> {
    return Effect.gen({ self: this }, function* () {
      const bundle = this.#options.platform === "darwin" ? this.#options.appBundlePath : undefined;
      if (!bundle || this.#managedByHost || (yield* isOnReadOnlyVolume(bundle))) return;
      if (!(yield* needsAdministratorToReplace(bundle))) return;
      logger.warn("OpenBot update install refused: replacing the application needs an administrator password.");
      if (this.#status.phase === "ready") this.#setStatus({ message: NEEDS_ADMINISTRATOR_MESSAGE });
      return yield* new UpdateOperationFailure({ cause: new Error(NEEDS_ADMINISTRATOR_MESSAGE) });
    });
  }

  stageUpdate(): Effect.Effect<void, UpdateOperationFailure> {
    return Effect.gen({ self: this }, function* () {
      if (!this.#canInstall() || this.#installStarted)
        return yield* new UpdateOperationFailure({ cause: new Error(sourceText("error.update.notReady")) });
      if (this.#managedByHost) return yield* new UpdateOperationFailure({ cause: new Error(MANAGED_HOST_MESSAGE) });
      if (yield* this.#downloadAgainIfMissing())
        return yield* new UpdateOperationFailure({ cause: new Error(sourceText("error.update.notReady")) });
      const stage = this.#stage().pipe(
        Effect.mapError(
          () => new UpdateOperationFailure({ cause: new Error(sourceText("error.update.restartFailed")) }),
        ),
      );
      if (this.#staging?.version === this.#downloadedVersion) return yield* stage;
      this.#pendingInstallRequests += 1;
      yield* Effect.gen({ self: this }, function* () {
        const siblings = yield* this.#siblingInstances();
        if (siblings.length > 0)
          return yield* new UpdateOperationFailure({ cause: new Error(this.#siblingSessionMessage(siblings)) });
        const bundle = this.#options.platform === "darwin" ? this.#options.appBundlePath : undefined;
        if (bundle && (yield* isOnReadOnlyVolume(bundle))) return;
        yield* stage;
      }).pipe(
        Effect.ensuring(
          Effect.sync(() => {
            this.#pendingInstallRequests -= 1;
          }),
        ),
      );
    });
  }

  #keepDownloadedFile(path: string | undefined): void {
    if (path === undefined) {
      this.#downloadedFile = null;
      return;
    }
    const file: { readonly path: string; size: number | null } = { path, size: null };
    this.#downloadedFile = file;
    this.#fork(
      updateIO(() => stat(path)).pipe(
        Effect.match({
          onFailure: () => undefined,
          onSuccess: ({ size }) => {
            file.size = size;
          },
        }),
      ),
    );
  }

  #downloadAgainIfMissing(): Effect.Effect<boolean> {
    return Effect.gen({ self: this }, function* () {
      const file = this.#downloadedFile;
      const version = this.#downloadedVersion;
      if (!this.#options.stageInstall || !file || version === null) return false;
      if (this.#staging?.version === version || this.#downloadedAgainVersion === version) return false;
      const found = yield* Effect.result(updateIO(() => stat(file.path)));
      if (Result.isSuccess(found) && found.success.size > 0 && (file.size === null || found.success.size === file.size))
        return false;
      if (this.#downloadedFile !== file || this.#downloadedVersion !== version || !this.#canInstall()) return false;
      if (this.#installStarted || this.#staging?.version === version) return false;
      logUpdateFailure(
        `The downloaded update ${version} is missing or incomplete, so OpenBot downloads it again.`,
        Result.isFailure(found) ? found.failure.cause : { code: "size_changed" },
      );
      this.#downloadedAgainVersion = version;
      this.#downloadedVersion = null;
      this.#downloadedFile = null;
      this.#markAvailable(version);
      if (Result.isSuccess(found))
        yield* updateIO(() => rm(file.path, { force: true })).pipe(
          Effect.catch(({ cause }) =>
            Effect.sync(() => logUpdateFailure(`The damaged update ${version} was not deleted.`, cause)),
          ),
        );
      yield* Effect.forkIn(this.downloadUpdate(), this.#workScope, { startImmediately: true });
      return true;
    });
  }

  #siblingInstances(): Effect.Effect<readonly OpenBotSiblingInstance[], UpdateOperationFailure> {
    return Effect.suspend(
      () => this.#options.checkSiblingInstances?.() ?? Effect.succeed<readonly OpenBotSiblingInstance[]>([]),
    ).pipe(Effect.mapError(({ cause }) => new UpdateOperationFailure({ cause })));
  }

  #stage(): Effect.Effect<void, UpdateOperationFailure> {
    return Effect.gen({ self: this }, function* () {
      const { stageInstall } = this.#options;
      const version = this.#downloadedVersion;
      if (!stageInstall || version === null) return;
      if (this.#staging?.version === version) return yield* Deferred.await(this.#staging.result);
      const result = Deferred.makeUnsafe<void, UpdateOperationFailure>();
      const staging = { version, result };
      this.#staging = staging;
      return yield* Effect.suspend(stageInstall).pipe(
        Effect.tapError(({ cause }) =>
          Effect.sync(() => logUpdateFailure("OpenBot could not stage the update.", cause)),
        ),
        Effect.onExit((exit) =>
          Effect.gen({ self: this }, function* () {
            yield* Deferred.done(result, exit);
            if (Exit.isFailure(exit) && this.#staging === staging) this.#staging = null;
          }),
        ),
        Effect.uninterruptible,
      );
    });
  }

  #restartFromInstalledCopy(bundle: string): Effect.Effect<boolean> {
    return Effect.gen({ self: this }, function* () {
      const { restartFromInstalledCopy } = this.#options;
      if (!restartFromInstalledCopy) return false;
      if (this.#installedCopyRestart) return yield* Deferred.await(this.#installedCopyRestart);
      const result = Deferred.makeUnsafe<boolean>();
      this.#installedCopyRestart = result;
      return yield* restartFromInstalledCopy(bundle).pipe(
        Effect.catchDefect(() => Effect.succeed(false)),
        Effect.onExit((exit) =>
          Effect.gen({ self: this }, function* () {
            const restarted = Exit.isSuccess(exit) && exit.value;
            if (!restarted) this.#installedCopyRestart = null;
            yield* Deferred.succeed(result, restarted);
          }),
        ),
      );
    });
  }

  #install(): Effect.Effect<void, UpdateOperationFailure> {
    return Effect.gen({ self: this }, function* () {
      this.#pendingInstallRequests += 1;
      const siblings = yield* this.#siblingInstances().pipe(
        Effect.ensuring(
          Effect.sync(() => {
            this.#pendingInstallRequests -= 1;
          }),
        ),
      );
      if (siblings.length > 0)
        return yield* new UpdateOperationFailure({ cause: new Error(this.#siblingSessionMessage(siblings)) });
      const bundle = this.#options.platform === "darwin" ? this.#options.appBundlePath : undefined;
      if (bundle && (yield* isOnReadOnlyVolume(bundle))) {
        if (yield* this.#restartFromInstalledCopy(bundle)) return;
        logger.warn("OpenBot update install refused: the application runs from a read-only volume.");
        return yield* new UpdateOperationFailure({ cause: new Error(sourceText("error.update.readOnlyLocation")) });
      }
      const appImage = this.#options.platform === "linux" ? this.#options.appImagePath : undefined;
      const appImageProblem = appImage ? yield* findAppImageInstallProblem(appImage) : null;
      if (appImageProblem === "missing") {
        logger.warn("OpenBot update install refused: the AppImage file is missing.");
        return yield* new UpdateOperationFailure({ cause: new Error(sourceText("error.update.appImageMissing")) });
      }
      if (appImageProblem === "readOnly") {
        logger.warn("OpenBot update install refused: the AppImage folder is not writable.");
        return yield* new UpdateOperationFailure({ cause: new Error(sourceText("error.update.appImageReadOnly")) });
      }
      if (this.#managedByHost) return yield* new UpdateOperationFailure({ cause: new Error(MANAGED_HOST_MESSAGE) });
      if (!this.#canInstall() || this.#installStarted)
        return yield* new UpdateOperationFailure({ cause: new Error(sourceText("error.update.notReady")) });
      const generation = ++this.#installGeneration;
      this.#activeInstall = generation;
      this.#installStarted = true;
      this.#operation = "install";
      this.#setStatus({ phase: "installing", progress: 100, message: null, errorCode: null });
      const staged = yield* Effect.result(this.#stage());
      if (Result.isFailure(staged)) {
        if (this.#installGeneration === generation) this.#reopenInstall();
        return yield* new UpdateOperationFailure({ cause: new Error(sourceText("error.update.restartFailed")) });
      }
      if (this.#installGeneration !== generation) return;
      this.#armPhaseTimer();
      const installed = yield* Effect.result(
        Effect.gen({ self: this }, function* () {
          this.#teardownCommitted = true;
          if (this.#options.platform === "darwin" && this.#options.handoverPath) {
            yield* writeUpdateHandover(this.#options.handoverPath, this.#options.currentVersion, Date.now()).pipe(
              Effect.catch((error) =>
                Effect.sync(() => logger.warn("The update handover record was not saved.", toLogValue(error))),
              ),
            );
          }
          const { installRecordPath } = this.#options;
          if (recordsInstallAttempts(this.#options.platform) && installRecordPath && this.#downloadedVersion) {
            yield* writeUpdateInstallRecord(
              installRecordPath,
              this.#options.currentVersion,
              this.#downloadedVersion,
              this.#installAttempt(this.#downloadedVersion),
            ).pipe(
              Effect.catch((error) =>
                Effect.sync(() => logger.warn("The update install record was not saved.", toLogValue(error))),
              ),
            );
          }
          yield* updateIO(() => this.#options.beforeInstall({ staged: this.#options.stageInstall !== undefined }));
          if (this.#installGeneration !== generation) return;
          if (this.#checkRequest) yield* Deferred.await(this.#checkRequest).pipe(Effect.catch(() => Effect.void));
          if (this.#installGeneration !== generation) return;
          this.#installHandedOver = true;
          yield* updateSync(() => this.#updater.quitAndInstall(false, true));
          this.#armPhaseTimer();
        }),
      );
      if (Result.isFailure(installed) && this.#installGeneration === generation) {
        logUpdateFailure("OpenBot update install failed.", installed.failure.cause);
        this.#setError("install_failed", INSTALL_FAILED_MESSAGE);
        return yield* new UpdateOperationFailure({ cause: new Error(sourceText("error.update.restartFailed")) });
      }
    }).pipe(Effect.uninterruptible);
  }

  #notInstalledMessage(version: string | null): string | null {
    const failed = this.#options.notInstalledUpdate;
    if (!failed || version !== failed.version) return null;
    return failed.attempts >= MAX_IN_PLACE_INSTALL_ATTEMPTS && this.#options.openDownloadPage
      ? NOT_INSTALLED_AGAIN_MESSAGE
      : NOT_INSTALLED_MESSAGE;
  }

  #installKeepsFailing(): boolean {
    const failed = this.#options.notInstalledUpdate;
    return (
      failed !== null &&
      failed !== undefined &&
      failed.version === this.#downloadedVersion &&
      failed.attempts >= MAX_IN_PLACE_INSTALL_ATTEMPTS
    );
  }

  #installAttempt(version: string): number {
    const failed = this.#options.notInstalledUpdate;
    return failed?.version === version ? failed.attempts + 1 : 1;
  }

  #retriesFailedInstall(): boolean {
    const failed = this.#options.notInstalledUpdate;
    return (
      failed !== null && failed !== undefined && !failed.cleaned && failed.attempts < MAX_IN_PLACE_INSTALL_ATTEMPTS
    );
  }

  #clearRetryCaches(): void {
    const cleared = Deferred.makeUnsafe<void>();
    this.#retryCachesCleared = cleared;
    const { shipItDirectory, updaterCacheDirectory, notInstalledUpdate, installRecordPath, currentVersion } =
      this.#options;
    this.#fork(
      Effect.gen(function* () {
        if (updaterCacheDirectory && notInstalledUpdate)
          yield* discardPendingUpdate(updaterCacheDirectory, notInstalledUpdate.version);
        if (shipItDirectory) yield* discardShipItUpdate(shipItDirectory);
        if (installRecordPath && notInstalledUpdate)
          yield* writeUpdateInstallRecord(
            installRecordPath,
            currentVersion,
            notInstalledUpdate.version,
            notInstalledUpdate.attempts,
            true,
          ).pipe(
            Effect.catch((error) =>
              Effect.sync(() => logger.warn("The update install record was not marked as cleaned.", toLogValue(error))),
            ),
          );
      }).pipe(Effect.ensuring(Deferred.succeed(cleared, undefined))),
    );
  }

  #reopenInstall(): void {
    this.#installStarted = false;
    this.#activeInstall = null;
    this.#markReady(this.#downloadedVersion);
  }

  #siblingSessionMessage(siblings: readonly OpenBotSiblingInstance[]): string {
    const currentUid = this.#options.currentUid;
    if (currentUid !== undefined && siblings.every((sibling) => sibling.uid === currentUid)) {
      return sourceText("error.update.siblingSessionSameAccount");
    }
    return SIBLING_SESSION_MESSAGE;
  }

  stop(): Effect.Effect<void> {
    return Effect.sync(() => {
      if (this.#checkTimer) clearTimeout(this.#checkTimer);
      this.#checkTimer = null;
      if (this.#status.phase !== "installing") this.#clearPhaseTimer();
    });
  }

  #issueCheck(): Effect.Effect<UpdateCheckOutcome | null, UpdateOperationFailure> {
    return Effect.gen({ self: this }, function* () {
      if (this.#checkRequest) return yield* Deferred.await(this.#checkRequest);
      const request = Deferred.makeUnsafe<UpdateCheckOutcome | null, UpdateOperationFailure>();
      this.#checkRequest = request;
      this.#rolloutMiss = null;
      return yield* updateIO(() => this.#updater.checkForUpdates()).pipe(
        Effect.tapError(({ cause }) => Effect.sync(() => logUpdateFailure("OpenBot update check failed.", cause))),
        Effect.onExit((exit) =>
          Effect.gen({ self: this }, function* () {
            yield* Deferred.done(request, exit);
            if (this.#checkRequest === request) this.#checkRequest = null;
          }),
        ),
        Effect.uninterruptible,
      );
    });
  }

  #issueRequestedCheck(
    requested: boolean,
    generation: number,
  ): Effect.Effect<Result.Result<UpdateCheckOutcome | null, UpdateOperationFailure>> {
    return Effect.gen({ self: this }, function* () {
      const checked = yield* Effect.result(this.#issueCheck());
      const missed = this.#rolloutMiss;
      if (!requested || !missed || Result.isFailure(checked) || this.#checkGeneration !== generation) return checked;
      if (checked.success?.isUpdateAvailable) return checked;
      this.#requestedVersion = missed;
      return yield* Effect.result(this.#issueCheck());
    });
  }

  #isDownloadLive(): boolean {
    return this.#activeDownload !== null && this.#activeDownload === this.#downloadGeneration;
  }

  #isFinishingDownload(): boolean {
    return this.#transferComplete && this.#isDownloadLive();
  }

  #isInstallLive(): boolean {
    return this.#activeInstall !== null && this.#activeInstall === this.#installGeneration;
  }

  #canDownload(): boolean {
    if (this.#status.phase === "available") return true;
    return (
      this.#status.phase === "error" &&
      this.#status.errorCode === "download_failed" &&
      this.#status.availableVersion !== null
    );
  }

  #canInstall(): boolean {
    return this.#downloadedVersion !== null && this.#status.phase === "ready";
  }

  #ensureCancellationToken(): Effect.Effect<UpdateCancellationToken | null, UpdateOperationFailure> {
    return Effect.gen({ self: this }, function* () {
      if (this.#cancellationToken && !this.#cancellationToken.cancelled) return this.#cancellationToken;
      const checked = yield* Effect.result(updateIO(() => this.#updater.checkForUpdates()));
      if (Result.isFailure(checked)) logUpdateFailure("OpenBot update check failed.", checked.failure.cause);
      this.#cancellationToken = Result.isSuccess(checked) ? (checked.success?.cancellationToken ?? null) : null;
      return this.#cancellationToken;
    });
  }

  #markAvailable(version: string): void {
    this.#setStatus({
      phase: "available",
      availableVersion: version,
      progress: null,
      message: null,
      errorCode: null,
      checkedAt: new Date().toISOString(),
    });
  }

  #markReady(version: string | null): void {
    this.#downloadedVersion = version;
    this.#setStatus({
      phase: "ready",
      availableVersion: version,
      progress: 100,
      message: this.#notInstalledMessage(version),
      errorCode: null,
    });
  }

  #jitteredCheckDelay(delayMs: number, initial: boolean): number {
    if (delayMs <= 0) return 0;
    return initial ? Math.round(delayMs * (1 + Math.random())) : Math.round(delayMs * (0.75 + Math.random() * 0.5));
  }

  #scheduleCheck(delayMs: number, initial = false): void {
    if (this.#checkTimer) clearTimeout(this.#checkTimer);
    this.#checkTimer = setTimeout(() => this.#fork(this.#check(false)), this.#jitteredCheckDelay(delayMs, initial));
    this.#checkTimer.unref?.();
  }

  #fork(work: Effect.Effect<unknown, UpdateOperationFailure>): void {
    Effect.runFork(
      Effect.forkIn(
        work.pipe(
          Effect.catchCause((cause) =>
            Cause.hasInterruptsOnly(cause)
              ? Effect.void
              : Effect.sync(() => {
                  const error = Cause.squash(cause);
                  logger.error(
                    "Background update work failed.",
                    toLogValue(error instanceof UpdateOperationFailure ? error.cause : error),
                  );
                }),
          ),
        ),
        this.#workScope,
        { startImmediately: true },
      ),
    );
  }

  #clearPhaseTimer(): void {
    if (this.#phaseTimer) clearTimeout(this.#phaseTimer);
    this.#phaseTimer = null;
  }

  #armPhaseTimer(): void {
    this.#clearPhaseTimer();
    const timeoutMs = this.#phaseTimeoutMs();
    if (this.#managedByHost || timeoutMs === null) return;
    this.#phaseTimer = setTimeout(() => {
      this.#phaseTimer = null;
      this.#failStalledPhase();
    }, timeoutMs);
    this.#phaseTimer.unref?.();
  }

  #phaseTimeoutMs(): number | null {
    const phase = this.#status.phase;
    if (phase === "downloading" && this.#isFinishingDownload()) return this.#options.downloadFinishTimeoutMs;
    return isUpdateBusyPhase(phase) ? this.#options.phaseTimeoutsMs[phase] : null;
  }

  #failStalledPhase(): void {
    if (this.#status.phase === "checking") {
      this.#checkGeneration += 1;
      this.#setError("check_failed", CHECK_STALLED_MESSAGE);
      this.#scheduleCheck(this.#options.checkIntervalMs);
      return;
    }
    if (this.#status.phase === "downloading" && this.#isFinishingDownload()) {
      this.#setError("download_failed", sourceText("error.update.downloadNotChecked"));
      return;
    }
    if (this.#status.phase === "downloading") {
      this.#downloadGeneration += 1;
      this.#activeDownload = null;
      this.#cancellationToken?.cancel();
      this.#cancellationToken = null;
      this.#setError("download_failed", sourceText("error.update.downloadStopped"));
      return;
    }
    if (this.#status.phase === "installing") {
      this.#installGeneration += 1;
      this.#activeInstall = null;
      this.#setError("install_failed", INSTALL_FAILED_MESSAGE);
    }
  }

  #setError(errorCode: UpdateFailureCode, message?: string): void {
    this.#setStatus({
      phase: "error",
      progress: null,
      checkedAt: new Date().toISOString(),
      message: message ?? errorMessage(errorCode),
      errorCode,
    });
  }

  #setStatus(patch: Partial<UpdateStatus>): void {
    this.#status = { ...this.#status, ...patch };
    this.#recordStatus();
    this.#armPhaseTimer();
    this.emit("status", this.getStatus());
  }

  #recordStatus(): void {
    const event = { at: new Date().toISOString(), phase: this.#status.phase, errorCode: this.#status.errorCode };
    this.#history = [...this.#history.slice(-(MAX_DIAGNOSTIC_EVENTS - 1)), event];
    this.emit("diagnostic", event);
  }
}

const INSTALL_FAILED_MESSAGE = sourceText("error.update.installFailed");
const MANAGED_HOST_MESSAGE = sourceText("error.update.managedByHost");
const NOT_INSTALLED_MESSAGE = sourceText("error.update.notInstalled");
const NOT_INSTALLED_AGAIN_MESSAGE = sourceText("error.update.notInstalledAgain");
const MAX_IN_PLACE_INSTALL_ATTEMPTS = 2;
const SHIPIT_STATE_FILE = "ShipItState.plist";
const SHIPIT_UPDATE_PREFIX = "update.";
const NEEDS_ADMINISTRATOR_MESSAGE = sourceText("error.update.needsAdministrator");
const SIBLING_SESSION_MESSAGE = sourceText("error.update.siblingSession");
const CHECK_STALLED_MESSAGE = sourceText("error.update.checkStalled");
const CHECK_OFFLINE_MESSAGE = sourceText("error.update.checkOffline");
const CHECK_SERVICE_MESSAGE = sourceText("error.update.checkUnavailable");
const CHECK_NO_RELEASE_MESSAGE = sourceText("error.update.checkNoRelease");

const OFFLINE_ERROR_CODES = [
  "EAI_AGAIN",
  "ECONNABORTED",
  "ECONNREFUSED",
  "ECONNRESET",
  "EHOSTUNREACH",
  "ENETDOWN",
  "ENETUNREACH",
  "ENOTFOUND",
  "EPIPE",
  "ETIMEDOUT",
  "ERR_INTERNET_DISCONNECTED",
  "ERR_NAME_NOT_RESOLVED",
];

const NO_RELEASE_ERROR_CODES = [
  "ERR_UPDATER_CHANNEL_FILE_NOT_FOUND",
  "ERR_UPDATER_NO_PUBLISHED_VERSIONS",
  "ERR_UPDATER_INVALID_RELEASE_FEED",
];

function describeCheckFailure(error: unknown) {
  const code = typeof error === "object" && error !== null && "code" in error ? String(error.code) : "";
  const text = `${code} ${error instanceof Error ? error.message : String(error ?? "")}`;
  if (OFFLINE_ERROR_CODES.some((candidate) => text.includes(candidate))) return CHECK_OFFLINE_MESSAGE;
  if (NO_RELEASE_ERROR_CODES.includes(code)) return CHECK_NO_RELEASE_MESSAGE;
  const status =
    typeof error === "object" && error !== null && "statusCode" in error ? Number(error.statusCode) : Number.NaN;
  if (status === 429 || status >= 500) return CHECK_SERVICE_MESSAGE;
  if (code === "ERR_UPDATER_LATEST_VERSION_NOT_FOUND") return CHECK_SERVICE_MESSAGE;
  return errorMessage("check_failed");
}

function logUpdateFailure(text: string, error: unknown): void {
  const fields = typeof error === "object" && error !== null ? error : {};
  logger.warn(
    text,
    toLogValue({
      code: "code" in fields ? fields.code : undefined,
      statusCode: "statusCode" in fields ? fields.statusCode : undefined,
      message: error instanceof Error ? error.message : error,
    }),
  );
}

function isOnReadOnlyVolume(bundlePath: string): Effect.Effect<boolean> {
  if (bundlePath.includes("/AppTranslocation/")) return Effect.succeed(true);
  return updateIO(() => access(bundlePath, constants.W_OK)).pipe(
    Effect.as(false),
    Effect.catch(({ cause }) =>
      Effect.succeed(typeof cause === "object" && cause !== null && "code" in cause && cause.code === "EROFS"),
    ),
  );
}

function needsAdministratorToReplace(bundlePath: string): Effect.Effect<boolean> {
  return Effect.gen(function* () {
    const bundle = yield* updateIO(() => realpath(bundlePath)).pipe(Effect.catch(() => Effect.succeed(bundlePath)));
    return (yield* isWriteDenied(bundle)) || (yield* isWriteDenied(dirname(bundle)));
  });
}

function isWriteDenied(path: string): Effect.Effect<boolean> {
  return updateIO(() => access(path, constants.W_OK)).pipe(
    Effect.as(false),
    Effect.catch(({ cause }) => {
      const code = typeof cause === "object" && cause !== null && "code" in cause ? cause.code : undefined;
      return Effect.succeed(code === "EACCES" || code === "EPERM");
    }),
  );
}

function findAppImageInstallProblem(appImagePath: string): Effect.Effect<"missing" | "readOnly" | null> {
  return Effect.gen(function* () {
    const missing = yield* updateIO(() => stat(appImagePath)).pipe(
      Effect.as(false),
      Effect.catch(({ cause }) => Effect.succeed(isMissingPathError(cause))),
    );
    if (missing) return "missing";
    const writable = yield* updateIO(() => access(dirname(appImagePath), constants.W_OK)).pipe(
      Effect.as(true),
      Effect.catch(() => Effect.succeed(false)),
    );
    return writable ? null : "readOnly";
  });
}

function isMissingPathError(cause: unknown): boolean {
  const code = typeof cause === "object" && cause !== null && "code" in cause ? cause.code : undefined;
  return code === "ENOENT" || code === "ENOTDIR";
}

/** The download finished, but the Windows signature check did not accept the installer (`NsisUpdater`). */
function downloadFailureMessage(error: unknown): string | undefined {
  const code = typeof error === "object" && error !== null && "code" in error ? error.code : undefined;
  return code === "ERR_UPDATER_INVALID_SIGNATURE" ? sourceText("error.update.signatureNotConfirmed") : undefined;
}

function errorMessage(code: UpdateFailureCode) {
  if (code === "download_failed") return sourceText("error.update.downloadFailed");
  if (code === "install_failed") return INSTALL_FAILED_MESSAGE;
  return sourceText("error.update.checkFailed");
}

function appendUpdateLog(directory: string, event: UpdateDiagnosticEvent): Effect.Effect<void, UpdateOperationFailure> {
  return Effect.gen(function* () {
    yield* updateIO(() => mkdir(directory, { recursive: true, mode: 0o700 }));
    const path = join(directory, "update.log");
    const rotatedPath = `${path}.1`;
    const size = yield* updateIO(() => stat(path)).pipe(
      Effect.map((value) => value.size),
      Effect.catch(() => Effect.succeed(0)),
    );
    if (size >= MAX_LOG_BYTES) {
      yield* updateIO(() => rm(rotatedPath, { force: true }));
      yield* updateIO(() => rename(path, rotatedPath));
    }
    yield* updateIO(() => appendFile(path, `${JSON.stringify(event)}\n`, { encoding: "utf8", mode: 0o600 }));
  }).pipe(Effect.catch(() => Effect.void));
}

function pruneShipItLogs(directory: string): Effect.Effect<void, UpdateOperationFailure> {
  return Effect.gen(function* () {
    const entries = (yield* updateIO(() => readdir(directory, { withFileTypes: true })))
      .filter((entry) => entry.isFile() && /^ShipIt_(?:stdout|stderr)\.log\.\d+$/u.test(entry.name))
      .map((entry) => entry.name)
      .sort((left, right) => Number(right.split(".").at(-1)) - Number(left.split(".").at(-1)));
    yield* Effect.forEach(entries.slice(10), (entry) => updateIO(() => rm(join(directory, entry), { force: true })), {
      concurrency: "unbounded",
      discard: true,
    });
  }).pipe(Effect.catch(() => Effect.void));
}

const decodePendingUpdateInfo = Schema.decodeUnknownEffect(
  Schema.fromJsonString(Schema.Struct({ fileName: Schema.String })),
);

function pruneInstalledUpdate(directory: string, currentVersion: string): Effect.Effect<void, never> {
  return removePendingUpdate(directory, (version) => version !== undefined && !isNewerRelease(version, currentVersion));
}

function discardPendingUpdate(directory: string, failedVersion: string): Effect.Effect<void, never> {
  return removePendingUpdate(directory, (version) => version === failedVersion);
}

function removePendingUpdate(
  directory: string,
  shouldRemove: (version: string | undefined) => boolean,
): Effect.Effect<void, never> {
  return Effect.gen(function* () {
    const pending = join(directory, "pending");
    const text = yield* updateIO(() => readFile(join(pending, "update-info.json"), "utf8"));
    const { fileName } = yield* decodePendingUpdateInfo(text);
    if (!shouldRemove(/-(\d+\.\d+\.\d+)-/u.exec(fileName)?.[1])) return;
    yield* updateIO(() => rm(join(pending, basename(fileName)), { force: true }));
    yield* updateIO(() => rm(join(pending, "update-info.json"), { force: true }));
  }).pipe(Effect.catch(() => Effect.void));
}

function discardShipItUpdate(directory: string): Effect.Effect<void, never> {
  return Effect.gen(function* () {
    const entries = (yield* updateIO(() => readdir(directory))).filter(
      (name) => name === SHIPIT_STATE_FILE || name.startsWith(SHIPIT_UPDATE_PREFIX),
    );
    yield* Effect.forEach(
      entries,
      (entry) => updateIO(() => rm(join(directory, entry), { recursive: true, force: true })),
      { discard: true },
    );
  }).pipe(Effect.catch(() => Effect.void));
}

function stagingPercentage(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  const percentage = Number.parseInt(String(value), 10);
  return Number.isNaN(percentage) ? null : percentage;
}

function clampProgress(value: number): number | null {
  return Number.isFinite(value) ? Math.max(0, Math.min(100, Math.round(value))) : null;
}

export class UpdateOperationFailure extends Schema.TaggedError<UpdateOperationFailure>()("UpdateOperationFailure", {
  cause: Schema.Defect(),
}) {}

const { io: updateIO, sync: updateSync } = causeHelpers(UpdateOperationFailure);
