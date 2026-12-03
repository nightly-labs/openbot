import { randomBytes } from "node:crypto";
import { createSocket } from "node:dgram";
import { lookup } from "node:dns/promises";
import { Socket } from "node:net";
import { type HostSignalHomeSettings, isSignalHomeId } from "@openbot/contracts/ipc";
import { isDynamicRecord } from "@openbot/contracts/runtime-values";
import { sourceText } from "@openbot/i18n/source";
import { Effect, Schema } from "effect";
import { PreferenceStore, readPreferenceFile } from "./preference-file";
import { signalHttpOrigin } from "./telegram-files";

export const SIGNAL_HOME_PREFERENCE_FILE = "openbot-signal-home-v1.json";

const LATENCY_SAMPLES = 3;
const LATENCY_TIMEOUT_MS = 3_000;
const LATENCY_REUSE_MS = 60_000;
const RELAY_PORT = 3478;
const STUN_TIMEOUT_MS = 1_000;
const STUN_BINDING_REQUEST = 0x0001;
const STUN_BINDING_SUCCESS = 0x0101;
const STUN_MAGIC_COOKIE = 0x2112a442;
const MEASURE_REUSE_MS = 60 * 60_000;
const MOVE_MIN_GAIN_MS = 30;
const MOVE_MAX_RATIO = 2 / 3;

class HostSignalHomeError extends Schema.TaggedError<HostSignalHomeError>()("HostSignalHomeError", {
  cause: Schema.Defect(),
}) {}

export class SignalHomeUnknownError extends Schema.TaggedError<SignalHomeUnknownError>()("SignalHomeUnknownError", {
  cause: Schema.Defect(),
}) {}

interface ListedSignalHome {
  readonly id: string;
  readonly url: string;
}

type SignalHomeFetch = (url: string, init: RequestInit) => Promise<Response>;

export interface HostSignalHomeOptions {
  path: string;
  fetch: SignalHomeFetch;
  listHomes: () => Effect.Effect<readonly ListedSignalHome[], { readonly cause: unknown }>;
  currentHome: () => string | null;
  followHome: () => Effect.Effect<void>;
}

interface SignalHomePreference {
  home: string | null;
  measured: string | null;
}

interface RelayLatency {
  readonly transport: "udp" | "tcp";
  readonly latencyMs: number;
}

function decodeSignalHomePreference(parsed: unknown): SignalHomePreference | null {
  if (!isDynamicRecord(parsed) || parsed.version !== 1) return null;
  return {
    home: isSignalHomeId(parsed.home) ? parsed.home : null,
    measured: isSignalHomeId(parsed.measured) ? parsed.measured : null,
  };
}

const measureOnce = (fetcher: SignalHomeFetch, url: string) =>
  Effect.tryPromise({
    try: async (signal) => {
      const started = performance.now();
      const response = await fetcher(url, {
        method: "GET",
        signal: AbortSignal.any([signal, AbortSignal.timeout(LATENCY_TIMEOUT_MS)]),
      });
      await response.body?.cancel();
      if (!response.ok) throw new Error(`Signal health answered ${response.status}.`);
      return performance.now() - started;
    },
    catch: (cause) => new HostSignalHomeError({ cause }),
  });

const measureSignalLatency = Effect.fn("HostSignalHome.measureLatency")(function* (
  fetcher: SignalHomeFetch,
  signalUrl: string,
) {
  const url = `${signalHttpOrigin(signalUrl)}/health/ready`;
  yield* measureOnce(fetcher, url);
  const samples: number[] = [];
  for (let sample = 0; sample < LATENCY_SAMPLES; sample += 1) samples.push(yield* measureOnce(fetcher, url));
  samples.sort((left, right) => left - right);
  return Math.round(samples[Math.floor(samples.length / 2)] ?? 0);
});

const probeFailure = (cause: unknown) => Effect.fail(new HostSignalHomeError({ cause }));

const stunRoundTrip = (address: string, family: number) =>
  Effect.acquireUseRelease(
    Effect.sync(() => createSocket(family === 6 ? "udp6" : "udp4")),
    (socket) =>
      Effect.callback<number, HostSignalHomeError>((resume) => {
        const transaction = randomBytes(12);
        const request = Buffer.alloc(20);
        request.writeUInt16BE(STUN_BINDING_REQUEST, 0);
        request.writeUInt32BE(STUN_MAGIC_COOKIE, 4);
        transaction.copy(request, 8);
        const started = performance.now();
        const timer = setTimeout(() => resume(probeFailure(new Error("No STUN answer."))), STUN_TIMEOUT_MS);
        socket.on("message", (message) => {
          if (message.length < 20 || message.readUInt16BE(0) !== STUN_BINDING_SUCCESS) return;
          if (!message.subarray(8, 20).equals(transaction)) return;
          clearTimeout(timer);
          resume(Effect.succeed(performance.now() - started));
        });
        socket.on("error", (cause) => {
          clearTimeout(timer);
          resume(probeFailure(cause));
        });
        socket.send(request, RELAY_PORT, address);
        return Effect.sync(() => clearTimeout(timer));
      }),
    (socket) => Effect.sync(() => socket.close()),
  );

const tcpRoundTrip = (address: string) =>
  Effect.acquireUseRelease(
    Effect.sync(() => new Socket()),
    (socket) =>
      Effect.callback<number, HostSignalHomeError>((resume) => {
        const started = performance.now();
        const timer = setTimeout(() => resume(probeFailure(new Error("No TCP answer."))), LATENCY_TIMEOUT_MS);
        socket.once("connect", () => {
          clearTimeout(timer);
          resume(Effect.succeed(performance.now() - started));
        });
        socket.on("error", (cause) => {
          clearTimeout(timer);
          resume(probeFailure(cause));
        });
        socket.connect(RELAY_PORT, address);
        return Effect.sync(() => clearTimeout(timer));
      }),
    (socket) => Effect.sync(() => socket.destroy()),
  );

const medianRoundTrip = Effect.fnUntraced(function* (probe: () => Effect.Effect<number, HostSignalHomeError>) {
  const samples: number[] = [];
  for (let sample = 0; sample < LATENCY_SAMPLES; sample += 1) {
    const latency = yield* probe().pipe(Effect.orElseSucceed(() => null));
    if (latency !== null) samples.push(latency);
    else if (samples.length === 0) return null;
  }
  samples.sort((left, right) => left - right);
  return Math.round(samples[Math.floor(samples.length / 2)] ?? 0);
});

const measureRelayLatency = Effect.fn("HostSignalHome.measureRelayLatency")(function* (signalUrl: string) {
  const resolved = yield* Effect.tryPromise({
    try: () => lookup(new URL(signalUrl).hostname, { family: 4 }),
    catch: (cause) => new HostSignalHomeError({ cause }),
  });
  const udp = yield* medianRoundTrip(() => stunRoundTrip(resolved.address, resolved.family));
  if (udp !== null) return { transport: "udp", latencyMs: udp } satisfies RelayLatency;
  const tcp = yield* medianRoundTrip(() => tcpRoundTrip(resolved.address));
  return tcp === null ? null : ({ transport: "tcp", latencyMs: tcp } satisfies RelayLatency);
});

function fastestRelayHome(
  relays: readonly { id: string; relay: RelayLatency | null }[],
  current: string | null,
): string | null {
  const transport = relays.some(({ relay }) => relay?.transport === "udp") ? "udp" : "tcp";
  const currentRelay = relays.find((entry) => entry.id === current)?.relay;
  if (current !== null && currentRelay && currentRelay.transport !== transport) return current;
  const measured = relays
    .flatMap(({ id, relay }) => (relay?.transport === transport ? [{ id, latencyMs: relay.latencyMs }] : []))
    .sort((left, right) => left.latencyMs - right.latencyMs);
  const fastest = measured[0];
  if (!fastest) return null;
  const kept = measured.find((entry) => entry.id === current);
  const clearlyFaster =
    !kept ||
    (kept.latencyMs - fastest.latencyMs >= MOVE_MIN_GAIN_MS && fastest.latencyMs <= kept.latencyMs * MOVE_MAX_RATIO);
  return clearlyFaster ? fastest.id : kept.id;
}

export class HostSignalHomeService {
  readonly #options: HostSignalHomeOptions;
  readonly #preference: PreferenceStore<SignalHomePreference>;
  readonly #measured = new Map<string, { at: number; latencyMs: number | null }>();
  readonly #relays = new Map<string, { at: number; relay: RelayLatency | null }>();
  #measuredAt = 0;
  #lastFastest: string | null = null;

  constructor(options: HostSignalHomeOptions) {
    this.#options = options;
    this.#preference = new PreferenceStore({
      path: options.path,
      defaultValue: { home: null, measured: null },
      decode: decodeSignalHomePreference,
    });
  }

  load() {
    return this.#preference.load();
  }

  preferred(): string | null {
    return this.#preference.get().home;
  }

  measured(): string | null {
    return this.#preference.get().measured;
  }

  readonly snapshot = Effect.fn("HostSignalHome.snapshot")(function* (this: HostSignalHomeService) {
    const listed = yield* this.#options.listHomes();
    const homes = yield* Effect.forEach(
      listed,
      (home) =>
        Effect.all([this.#relayLatency(home.url), this.#latency(home.url)], { concurrency: 2 }).pipe(
          Effect.map(([relay, latencyMs]) => ({ id: home.id, latencyMs: relay?.latencyMs ?? latencyMs })),
        ),
      { concurrency: "unbounded" },
    );
    return {
      preferred: this.preferred(),
      current: this.#options.currentHome(),
      homes,
    } satisfies HostSignalHomeSettings;
  }).bind(this);

  #latency(url: string): Effect.Effect<number | null> {
    return Effect.suspend(() => {
      const known = this.#measured.get(url);
      if (known && Date.now() - known.at < LATENCY_REUSE_MS) return Effect.succeed(known.latencyMs);
      return measureSignalLatency(this.#options.fetch, url).pipe(
        Effect.orElseSucceed(() => null),
        Effect.tap((latencyMs) =>
          Effect.sync(() => {
            this.#measured.set(url, { at: Date.now(), latencyMs });
          }),
        ),
      );
    });
  }

  #relayLatency(url: string): Effect.Effect<RelayLatency | null> {
    return Effect.suspend(() => {
      const known = this.#relays.get(url);
      if (known && Date.now() - known.at < LATENCY_REUSE_MS) return Effect.succeed(known.relay);
      return measureRelayLatency(url).pipe(
        Effect.orElseSucceed(() => null),
        Effect.tap((relay) =>
          Effect.sync(() => {
            this.#relays.set(url, { at: Date.now(), relay });
          }),
        ),
      );
    });
  }

  readonly measure = Effect.fn("HostSignalHome.measure")(function* (
    this: HostSignalHomeService,
    current: string | null,
  ) {
    if (Date.now() - this.#measuredAt < MEASURE_REUSE_MS) return this.measured();
    const listed = yield* this.#options.listHomes();
    if (listed.length === 0) return this.measured();
    const relays = yield* Effect.forEach(
      listed,
      (home) => this.#relayLatency(home.url).pipe(Effect.map((relay) => ({ id: home.id, relay }))),
      { concurrency: "unbounded" },
    );
    const fastest = fastestRelayHome(relays, current);
    if (fastest === null) return this.measured();
    this.#measuredAt = Date.now();
    const repeated = fastest === this.#lastFastest;
    this.#lastFastest = fastest;
    const measured = this.measured();
    const next = measured === null || repeated ? fastest : measured;
    if (next !== measured) yield* this.#preference.update((preference) => ({ ...preference, measured: next }));
    return next;
  }).bind(this);

  readonly answers = Effect.fn("HostSignalHome.answers")(function* (this: HostSignalHomeService, home: string) {
    const listed = yield* this.#options.listHomes().pipe(Effect.orElseSucceed(() => []));
    const url = listed.find((entry) => entry.id === home)?.url;
    return url !== undefined && (yield* this.#latency(url)) !== null;
  }).bind(this);

  readonly set = Effect.fn("HostSignalHome.set")(function* (this: HostSignalHomeService, home: string | null) {
    if (home !== null && !(yield* this.#options.listHomes()).some((listed) => listed.id === home))
      return yield* new SignalHomeUnknownError({ cause: new Error(sourceText("error.host.signalHomeUnknown")) });
    yield* this.#preference.update(() => ({ home, measured: null }));
    this.#measuredAt = 0;
    this.#lastFastest = null;
    yield* this.#options.followHome();
    return yield* this.snapshot();
  }).bind(this);
}

export function readSignalHomeChoice(path: string): Effect.Effect<SignalHomePreference> {
  return readPreferenceFile(path, decodeSignalHomePreference).pipe(
    Effect.map((preference) => preference ?? { home: null, measured: null }),
    Effect.orElseSucceed(() => ({ home: null, measured: null })),
  );
}
