import { decodeSignalServerMessage } from "@openbot/contracts/signal-protocol/decode";
import { SIGNAL_PROTOCOL_VERSION } from "@openbot/contracts/signal-protocol/messages";
import { accountRefreshRetryDelayMs, createRemoteAccountRefresh } from "@openbot/team-client";
import { jitterAroundMs, signalRateLimitDelayMs } from "@openbot/team-client/remote-peer";
import { Effect } from "effect";
import { afterEach, describe, expect, it, vi } from "vitest";

describe("shared client Signal and account refresh retries", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("applies decorrelated jitter to Signal rate-limit backoff and honors server retry hints", () => {
    expect(signalRateLimitDelayMs(0, undefined, () => 0)).toBe(60_000);
    expect(signalRateLimitDelayMs(0, undefined, () => 0.5)).toBe(90_000);
    expect(signalRateLimitDelayMs(0, undefined, () => 1)).toBe(120_000);

    expect(signalRateLimitDelayMs(90_000, undefined, () => 1)).toBe(270_000);
    expect(signalRateLimitDelayMs(270_000, undefined, () => 1)).toBe(300_000);

    expect(signalRateLimitDelayMs(0, 120_000, () => 0)).toBe(120_000);
    expect(signalRateLimitDelayMs(0, 120_000, () => 0.5)).toBe(180_000);
    expect(signalRateLimitDelayMs(0, 120_000, () => 1)).toBe(240_000);
  });

  it("decodes optional retryAfterMs on Signal error messages", () => {
    const decoded = decodeSignalServerMessage({
      type: "error",
      version: SIGNAL_PROTOCOL_VERSION,
      code: "rate_limited",
      message: "Too many connections.",
      retryAfterMs: 45_000,
    });
    expect(decoded).toEqual({
      type: "error",
      version: SIGNAL_PROTOCOL_VERSION,
      code: "rate_limited",
      message: "Too many connections.",
      retryAfterMs: 45_000,
    });
  });

  it("applies +/-30% jitter to host-waiting timers", () => {
    expect(jitterAroundMs(10_000, 0.3, () => 0)).toBe(7_000);
    expect(jitterAroundMs(10_000, 0.3, () => 0.5)).toBe(10_000);
    expect(jitterAroundMs(10_000, 0.3, () => 1)).toBe(13_000);
    expect(jitterAroundMs(60_000, 0.3, () => 0)).toBe(42_000);
    expect(jitterAroundMs(60_000, 0.3, () => 1)).toBe(78_000);
  });

  it("backs off account refresh errors exponentially with jitter and resets on success", async () => {
    vi.useFakeTimers();
    expect(accountRefreshRetryDelayMs(0, () => 0)).toBe(30_000);
    expect(accountRefreshRetryDelayMs(0, () => 1)).toBe(60_000);
    expect(accountRefreshRetryDelayMs(1, () => 1)).toBe(120_000);
    expect(accountRefreshRetryDelayMs(2, () => 1)).toBe(240_000);
    expect(accountRefreshRetryDelayMs(3, () => 1)).toBe(480_000);
    expect(accountRefreshRetryDelayMs(4, () => 1)).toBe(900_000);
    expect(accountRefreshRetryDelayMs(10, () => 1)).toBe(900_000);

    let shouldFail = true;
    let attempts = 0;
    const controller = createRemoteAccountRefresh(
      () =>
        Effect.suspend(() => {
          attempts += 1;
          return shouldFail ? Effect.fail(new Error("unavailable")) : Effect.void;
        }),
      Date.now,
      () => 1,
    );

    controller.setActive(true);
    await vi.advanceTimersByTimeAsync(0);
    expect(attempts).toBe(1);

    await vi.advanceTimersByTimeAsync(59_999);
    expect(attempts).toBe(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(attempts).toBe(2);

    await vi.advanceTimersByTimeAsync(119_999);
    expect(attempts).toBe(2);
    await vi.advanceTimersByTimeAsync(1);
    expect(attempts).toBe(3);

    shouldFail = false;
    await vi.advanceTimersByTimeAsync(240_000);
    expect(attempts).toBe(4);

    shouldFail = true;
    await vi.advanceTimersByTimeAsync(15 * 60_000);
    expect(attempts).toBe(5);

    await vi.advanceTimersByTimeAsync(59_999);
    expect(attempts).toBe(5);
    await vi.advanceTimersByTimeAsync(1);
    expect(attempts).toBe(6);

    controller.dispose();
  });
});
