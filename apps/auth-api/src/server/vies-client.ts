import { Clock, Effect, Option, Schema } from "effect";

const VIES_CHECK_URL = "https://ec.europa.eu/taxation_customs/vies/rest-api/check-vat-number";
const VIES_DEADLINE_MS = 20_000;
const VIES_ATTEMPT_TIMEOUT_MS = 9_000;
const VIES_MIN_ATTEMPT_MS = 2_000;
const VIES_RETRY_DELAY_MS = 1_000;
const VIES_MAX_ATTEMPTS = 5;
const VIES_REQUESTER_ERRORS = new Set(["INVALID_REQUESTER_INFO", "VOW-ERR-2700"]);
const VIES_BLOCKED_ERRORS = new Set(["VAT_BLOCKED", "IP_BLOCKED"]);

export type ViesFetch = (input: string, init: RequestInit) => Promise<Response>;

export class ViesUnavailableError extends Schema.TaggedError<ViesUnavailableError>()("ViesUnavailableError", {}) {}

export interface ViesResult {
  valid: boolean;
  requestIdentifier: string | null;
  requestDate: string | null;
}

export interface ViesTiming {
  deadlineMs: number;
  attemptTimeoutMs: number;
  minAttemptMs: number;
  retryDelayMs: number;
}

type ViesAttempt =
  | { kind: "answered"; result: ViesResult }
  | { kind: "requesterRefused" }
  | { kind: "blocked" }
  | { kind: "unavailable" };

const checkSchema = Schema.Struct({
  valid: Schema.Boolean,
  requestIdentifier: Schema.optional(Schema.NullOr(Schema.String)),
  requestDate: Schema.optional(Schema.NullOr(Schema.String)),
});
const failureSchema = Schema.Struct({
  errorWrappers: Schema.Array(Schema.Struct({ error: Schema.optional(Schema.String) })),
});

const VIES_UNAVAILABLE: ViesAttempt = { kind: "unavailable" };

const DEFAULT_TIMING: ViesTiming = {
  deadlineMs: VIES_DEADLINE_MS,
  attemptTimeoutMs: VIES_ATTEMPT_TIMEOUT_MS,
  minAttemptMs: VIES_MIN_ATTEMPT_MS,
  retryDelayMs: VIES_RETRY_DELAY_MS,
};

function readAttempt(ok: boolean, value: unknown): ViesAttempt {
  const checked = Schema.decodeUnknownOption(checkSchema)(value);
  if (ok && Option.isSome(checked)) {
    return {
      kind: "answered",
      result: {
        valid: checked.value.valid,
        requestIdentifier: checked.value.requestIdentifier || null,
        requestDate: checked.value.requestDate || null,
      },
    };
  }
  const failure = Schema.decodeUnknownOption(failureSchema)(value);
  const errors = Option.isSome(failure) ? failure.value.errorWrappers.map((wrapper) => wrapper.error ?? "") : [];
  if (errors.includes("INVALID_INPUT"))
    return { kind: "answered", result: { valid: false, requestIdentifier: null, requestDate: null } };
  if (errors.some((error) => VIES_REQUESTER_ERRORS.has(error))) return { kind: "requesterRefused" };
  if (errors.some((error) => VIES_BLOCKED_ERRORS.has(error))) return { kind: "blocked" };
  return { kind: "unavailable" };
}

export class ViesClient {
  constructor(
    private readonly fetcher: ViesFetch,
    private readonly requester: string | null,
    private readonly url: string = VIES_CHECK_URL,
    private readonly timing: ViesTiming = DEFAULT_TIMING,
  ) {}

  private readonly attempt = Effect.fn("ViesClient.attempt")(function* (
    this: ViesClient,
    vatId: string,
    requester: string | null,
    timeoutMs: number,
  ): Effect.fn.Return<ViesAttempt> {
    const body: Record<string, string> = { countryCode: vatId.slice(0, 2), vatNumber: vatId.slice(2) };
    if (requester) {
      body.requesterMemberStateCode = requester.slice(0, 2);
      body.requesterNumber = requester.slice(2);
    }
    return yield* Effect.promise(async (signal) => {
      try {
        const response = await this.fetcher(this.url, {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify(body),
          signal: AbortSignal.any([signal, AbortSignal.timeout(timeoutMs)]),
        });
        return readAttempt(response.ok, await response.json());
      } catch {
        return VIES_UNAVAILABLE;
      }
    });
  }).bind(this);

  readonly check = Effect.fn("ViesClient.check")(function* (
    this: ViesClient,
    vatId: string,
    maxDeadlineMs: number = Number.POSITIVE_INFINITY,
  ): Effect.fn.Return<ViesResult, ViesUnavailableError> {
    const deadline = (yield* Clock.currentTimeMillis) + Math.min(this.timing.deadlineMs, maxDeadlineMs);
    let requester = this.requester;
    let attempts = 0;
    while (attempts < VIES_MAX_ATTEMPTS) {
      const remaining = deadline - (yield* Clock.currentTimeMillis);
      if (remaining < this.timing.minAttemptMs) break;
      const attempt = yield* this.attempt(vatId, requester, Math.min(this.timing.attemptTimeoutMs, remaining));
      if (attempt.kind === "answered") return attempt.result;
      if (attempt.kind === "blocked") break;
      if (attempt.kind === "requesterRefused" && requester) {
        console.error("billing: VIES refused VIES_REQUESTER_VAT_ID; checking the VAT ID without a requester");
        requester = null;
        continue;
      }
      attempts += 1;
      const left = deadline - (yield* Clock.currentTimeMillis);
      const delayMs = this.timing.retryDelayMs * attempts;
      if (attempts >= VIES_MAX_ATTEMPTS || left <= delayMs + this.timing.minAttemptMs) break;
      yield* Effect.sleep(delayMs);
    }
    return yield* new ViesUnavailableError({});
  }).bind(this);
}
