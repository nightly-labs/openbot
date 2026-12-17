import { Clock, Effect } from "effect";
import { type AddressLookup, systemAddressLookup } from "../network-address";

const PROBE_HOSTS = ["openbot.run", "github.com"] as const;
const PROBE_TIMEOUT = "5 seconds";
const WAIT_STEPS_MS = [5_000, 15_000, 30_000, 60_000] as const;
const WAIT_LIMIT_MS = 10 * 60_000;

export interface ConnectionCheck {
  readonly offline: () => Effect.Effect<boolean>;
  readonly waitUntilOnline: () => Effect.Effect<void>;
}

export function isOfflineDiagnostic(message: string): boolean {
  return /\b(?:ENOTFOUND|EAI_AGAIN|ENETUNREACH|ENETDOWN|ERR_INTERNET_DISCONNECTED|ERR_NAME_NOT_RESOLVED)\b|\bnetwork is unreachable\b|\btemporary failure in name resolution\b|\bdns error\b|\bfailed to lookup address\b/iu.test(
    message,
  );
}

export function connectionCheck(lookup: AddressLookup = systemAddressLookup): ConnectionCheck {
  const resolves = (host: string) =>
    lookup(host).pipe(
      Effect.map((addresses) => addresses.length > 0),
      Effect.timeoutOrElse({ duration: PROBE_TIMEOUT, orElse: () => Effect.succeed(false) }),
      Effect.orElseSucceed(() => false),
    );
  const offline = Effect.fn("ConnectionCheck.offline")(function* () {
    const answers = yield* Effect.forEach(PROBE_HOSTS, resolves, { concurrency: "unbounded" });
    return !answers.includes(true);
  });
  const waitUntilOnline = Effect.fn("ConnectionCheck.waitUntilOnline")(function* () {
    const startedAt = yield* Clock.currentTimeMillis;
    for (let step = 0; (yield* Clock.currentTimeMillis) - startedAt < WAIT_LIMIT_MS && (yield* offline()); step += 1)
      yield* Effect.sleep(WAIT_STEPS_MS[Math.min(step, WAIT_STEPS_MS.length - 1)] ?? WAIT_LIMIT_MS);
  });
  return { offline, waitUntilOnline };
}
