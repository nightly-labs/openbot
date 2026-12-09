import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { createOpenBotLogger } from "@openbot/logging";
import { Effect } from "effect";

type ServiceState = "unknown" | "usable" | "broken";

const execFileAsync = promisify(execFile);
const logger = createOpenBotLogger("desktop-notifications");
const SERVICE = "org.freedesktop.Notifications";
const SERVICE_PATH = "/org/freedesktop/Notifications";
const QUESTION = `${SERVICE}.GetServerInformation`;
const ANSWER_TIMEOUT_SECONDS = 5;
const PROBE_KILL_MS = 7_000;
const RECHECK_AFTER_MS = 60_000;
const SLOW_CALL_MS = 5_000;
const PROBES: readonly (readonly [string, readonly string[]])[] = [
  [
    "gdbus",
    [
      "call",
      "--session",
      "--timeout",
      `${ANSWER_TIMEOUT_SECONDS}`,
      "--dest",
      SERVICE,
      "--object-path",
      SERVICE_PATH,
      "--method",
      QUESTION,
    ],
  ],
  [
    "dbus-send",
    [
      "--session",
      "--print-reply",
      `--reply-timeout=${ANSWER_TIMEOUT_SECONDS * 1_000}`,
      `--dest=${SERVICE}`,
      SERVICE_PATH,
      QUESTION,
    ],
  ],
];

let checking = false;
let state: ServiceState = "usable";
let checkedAt = Number.NEGATIVE_INFINITY;
let pendingCheck: Promise<boolean> | null = null;
let stopped = false;

function missingProgram(cause: unknown): boolean {
  return typeof cause === "object" && cause !== null && "code" in cause && cause.code === "ENOENT";
}

const askService = Effect.fn("NotificationServiceHealth.askService")(function* () {
  for (const [program, args] of PROBES) {
    const answer = yield* Effect.tryPromise({
      try: () => execFileAsync(program, [...args], { timeout: PROBE_KILL_MS }),
      catch: (cause) => cause,
    }).pipe(
      Effect.as<ServiceState | null>("usable"),
      Effect.catch((cause) => Effect.succeed<ServiceState | null>(missingProgram(cause) ? null : "broken")),
    );
    if (answer) return answer;
  }
  return "usable" as const;
});

export function checkNotificationServiceOnLinux(checkNow: boolean): void {
  if (process.platform !== "linux" || checking) return;
  checking = true;
  state = "unknown";
  if (checkNow) void whenNotificationServiceUsable();
}

function fresh(): boolean {
  return !checking || Date.now() - checkedAt < RECHECK_AFTER_MS;
}

export function notificationServiceReady(): boolean {
  return !stopped && state === "usable" && fresh();
}

export function notificationServiceUsable(): boolean {
  return !stopped && state === "usable";
}

export function notificationServiceBroken(): boolean {
  return stopped || state === "broken";
}

export function whenNotificationServiceUsable(): Promise<boolean> {
  if (stopped) return Promise.resolve(false);
  if (state !== "unknown" && fresh()) return Promise.resolve(state === "usable");
  pendingCheck ??= Effect.runPromise(askService())
    .catch(() => "broken" as const)
    .then((answer) => {
      const newlyBroken = answer === "broken" && state !== "broken";
      state = answer;
      checkedAt = Date.now();
      pendingCheck = null;
      if (newlyBroken)
        logger.warn("Desktop notifications are skipped: the system notification service does not answer.");
      return answer === "usable";
    });
  return pendingCheck;
}

export function recheckNotificationService(): void {
  checkedAt = Number.NEGATIVE_INFINITY;
}

export function callNotificationService(call: () => void): void {
  if (stopped) return;
  const started = performance.now();
  call();
  const blockedMs = performance.now() - started;
  if (!checking || blockedMs < SLOW_CALL_MS) return;
  stopped = true;
  logger.warn("Desktop notifications are off until the next start: the system notification service blocked OpenBot.", {
    blockedMs: Math.round(blockedMs),
  });
}
