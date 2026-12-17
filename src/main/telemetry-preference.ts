import { rm } from "node:fs/promises";
import { join } from "node:path";
import type { TelemetryPreference } from "@openbot/contracts/ipc";
import { isDynamicRecord } from "@openbot/contracts/runtime-values";
import { Effect, Semaphore } from "effect";
import { PreferenceFileFailure, readPreferenceFile, writePreferenceFile } from "./preference-file";

export const TELEMETRY_PREFERENCE_FILE = "openbot-telemetry-v1.json";
export const ANALYTICS_INSTALL_ID_FILE = "openbot-analytics-install-id-v1.json";

export const readTelemetryPreference = Effect.fn("readTelemetryPreference")((path: string) =>
  readPreferenceFile(
    path,
    (parsed): TelemetryPreference => ({
      off: isDynamicRecord(parsed) && parsed.version === 1 && parsed.off === true,
    }),
  ).pipe(Effect.catch(() => Effect.succeed<TelemetryPreference>({ off: false }))),
);

export const removeFileIfPresent = Effect.fn("removeFileIfPresent")((path: string) =>
  Effect.tryPromise({
    try: () => rm(path, { force: true }),
    catch: (cause) => new PreferenceFileFailure({ cause }),
  }),
);

export const copyTelemetryPreference = Effect.fn("copyTelemetryPreference")(function* (
  userDataPath: string,
  off: boolean,
) {
  yield* writePreferenceFile(join(userDataPath, TELEMETRY_PREFERENCE_FILE), { version: 1, off });
  if (off) yield* removeFileIfPresent(join(userDataPath, ANALYTICS_INSTALL_ID_FILE));
});

export interface TelemetryState {
  off: boolean;
  analyticsOn: boolean;
  installId: string | null;
}

export interface TelemetrySwitchOptions {
  path: string;
  off: boolean;
  analyticsWanted: boolean;
  installId: string | null;
  readInstallId: () => Effect.Effect<string | null>;
  removeInstallId: () => Effect.Effect<void, PreferenceFileFailure>;
  recordOff: () => Effect.Effect<void>;
  changed: (state: TelemetryState) => void;
}

export class TelemetrySwitch {
  readonly #writes = Semaphore.makeUnsafe(1);
  readonly #path: string;
  readonly #readInstallId: TelemetrySwitchOptions["readInstallId"];
  readonly #removeInstallId: TelemetrySwitchOptions["removeInstallId"];
  readonly #recordOff: TelemetrySwitchOptions["recordOff"];
  readonly #changed: TelemetrySwitchOptions["changed"];
  #off: boolean;
  #analyticsWanted: boolean;
  #installId: string | null;

  constructor(options: TelemetrySwitchOptions) {
    this.#path = options.path;
    this.#off = options.off;
    this.#analyticsWanted = options.analyticsWanted;
    this.#installId = options.off ? null : options.installId;
    this.#readInstallId = options.readInstallId;
    this.#removeInstallId = options.removeInstallId;
    this.#recordOff = options.recordOff;
    this.#changed = options.changed;
  }

  state(): TelemetryState {
    return { off: this.#off, analyticsOn: this.#analyticsWanted && !this.#off, installId: this.#installId };
  }

  wantAnalytics(enabled: boolean): TelemetryState {
    this.#analyticsWanted = enabled;
    return this.state();
  }

  readonly set = Effect.fn("TelemetrySwitch.set")(function* (this: TelemetrySwitch, off: boolean) {
    return yield* this.#writes.withPermit(
      Effect.gen({ self: this }, function* () {
        if (this.#off && !off) yield* this.#removeInstallId();
        yield* writePreferenceFile(this.#path, { version: 1, off });
        if (off && !this.#off) yield* this.#recordOff();
        this.#off = off;
        if (off) {
          this.#installId = null;
          this.#changed(this.state());
          yield* this.#removeInstallId();
        } else {
          this.#installId = this.#installId ?? (yield* this.#readInstallId());
          this.#changed(this.state());
        }
        return { off } satisfies TelemetryPreference;
      }).pipe(Effect.uninterruptible),
    );
  }).bind(this);
}
