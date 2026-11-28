import { Effect } from "effect";
import { afterEach, describe, expect, it, vi } from "vitest";
import { jitteredPollDelay, watchRemoteHostDirectory } from "./remote-server-host-directory";
import { REQUIRED_UPDATE_INITIAL_DELAY_MS, REQUIRED_UPDATE_INTERVAL_MS, RequiredUpdate } from "./required-update";
import { connectRetryDelayMs } from "./team-webrtc-client-transport";
import { DEFAULT_UPDATE_CHECK_INTERVAL_MS, type UpdateAdapter, UpdateService } from "./update-service";

function makeUpdateAdapter(): { adapter: UpdateAdapter; checkCount: () => number } {
  let checks = 0;
  const adapter: UpdateAdapter = {
    allowPrerelease: false,
    autoDownload: false,
    autoInstallOnAppQuit: false,
    checkForUpdates: async () => {
      checks += 1;
      return { isUpdateAvailable: false, updateInfo: { version: "1.0.0" } };
    },
    downloadUpdate: async () => undefined,
    on: () => undefined,
    quitAndInstall: () => undefined,
  };
  return { adapter, checkCount: () => checks };
}

describe("main-process polling and retry jitter", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("uses a 60-minute default update interval and jitters initial and recurring checks", async () => {
    vi.useFakeTimers();
    expect(DEFAULT_UPDATE_CHECK_INTERVAL_MS).toBeGreaterThanOrEqual(30 * 60 * 1_000);
    expect(DEFAULT_UPDATE_CHECK_INTERVAL_MS).toBeLessThanOrEqual(60 * 60 * 1_000);

    const samples = [0.5, 1, 0];
    let index = 0;
    const { adapter, checkCount } = makeUpdateAdapter();
    const service = new UpdateService(adapter, {
      currentVersion: "1.0.0",
      enabled: true,
      autoDownload: false,
      beforeInstall: async () => undefined,
      initialCheckDelayMs: 12_000,
      checkIntervalMs: 60_000,
      random: () => samples[index++] ?? 0.5,
    });

    service.start();
    await vi.advanceTimersByTimeAsync(17_999);
    expect(checkCount()).toBe(0);
    await vi.advanceTimersByTimeAsync(1);
    expect(checkCount()).toBe(1);

    await vi.advanceTimersByTimeAsync(74_999);
    expect(checkCount()).toBe(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(checkCount()).toBe(2);

    await vi.advanceTimersByTimeAsync(44_999);
    expect(checkCount()).toBe(2);
    await vi.advanceTimersByTimeAsync(1);
    expect(checkCount()).toBe(3);

    await Effect.runPromise(service.stop());
  });

  it("jitters initial and recurring required-update checks", async () => {
    vi.useFakeTimers();
    const samples = [0, 1];
    let index = 0;
    let calls = 0;
    const checker = new RequiredUpdate({
      surface: "desktop",
      currentVersion: "1.0.0",
      resolveApiUrl: (path) => `https://api.example.invalid${path}`,
      updater: {
        getStatus: () => ({
          phase: "up-to-date",
          currentVersion: "1.0.0",
          availableVersion: null,
          progress: null,
          checkedAt: null,
          message: null,
          errorCode: null,
        }),
        setRequiredVersion: () => undefined,
      },
      setRequired: () => undefined,
      log: () => undefined,
      fetch: async () => {
        calls += 1;
        return Response.json({ minimumVersion: null });
      },
      random: () => samples[index++] ?? 0.5,
    });

    checker.start();
    const minInitial = Math.round(REQUIRED_UPDATE_INITIAL_DELAY_MS * 0.7);
    await vi.advanceTimersByTimeAsync(minInitial - 1);
    expect(calls).toBe(0);
    await vi.advanceTimersByTimeAsync(1);
    expect(calls).toBe(1);

    const maxRecurring = Math.round(REQUIRED_UPDATE_INTERVAL_MS * 1.3);
    await vi.advanceTimersByTimeAsync(maxRecurring - 1);
    expect(calls).toBe(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(calls).toBe(2);

    await Effect.runPromise(checker.dispose());
  });

  it("jitters remote host directory polling cycles and stops cleanly", async () => {
    vi.useFakeTimers();
    expect(jitteredPollDelay(100_000, () => 0)).toBe(75_000);
    expect(jitteredPollDelay(100_000, () => 1)).toBe(125_000);

    const samples = [0, 1];
    let index = 0;
    let refreshes = 0;
    const stop = watchRemoteHostDirectory({
      isActive: () => true,
      refresh: () =>
        Effect.sync(() => {
          refreshes += 1;
        }),
      intervalMs: 10_000,
      random: () => samples[index++] ?? 0.5,
    });

    await vi.advanceTimersByTimeAsync(7_499);
    expect(refreshes).toBe(0);
    await vi.advanceTimersByTimeAsync(1);
    expect(refreshes).toBe(1);

    await vi.advanceTimersByTimeAsync(12_499);
    expect(refreshes).toBe(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(refreshes).toBe(2);

    stop();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(refreshes).toBe(2);
  });

  it("jitters WebRTC client connect retry backoff up to the 30-second cap", () => {
    expect(connectRetryDelayMs(1, () => 0)).toBe(250);
    expect(connectRetryDelayMs(1, () => 1)).toBe(500);
    expect(connectRetryDelayMs(2, () => 0)).toBe(500);
    expect(connectRetryDelayMs(2, () => 1)).toBe(1_000);
    expect(connectRetryDelayMs(10, () => 0)).toBe(15_000);
    expect(connectRetryDelayMs(10, () => 1)).toBe(30_000);
  });
});
