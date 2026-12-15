import { isDynamicRecord, isString } from "@openbot/contracts/runtime-values";
import { Effect, Schema } from "effect";
import type { MailGuard } from "./mail-guard";
import type { SourceIpAllowance } from "./source-ip-rate-limit";

const SITEVERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
const SITEVERIFY_TIMEOUT_MS = 10_000;
const MAX_TURNSTILE_RESPONSE_LENGTH = 2_048;

export class HumanCheckError extends Schema.TaggedError<HumanCheckError>()("HumanCheckError", {
  status: Schema.Number,
  code: Schema.String,
  message: Schema.String,
}) {}

export interface HumanCheckDependencies {
  readonly mailGuard: MailGuard;
  readonly turnstileSecret: string;
  readonly fetch: (input: string, init: RequestInit) => Promise<Response>;
  readonly allowSourceIp: SourceIpAllowance;
  readonly now: () => number;
}

export interface HumanCheckInput {
  readonly token: unknown;
  readonly response: unknown;
  readonly sourceIp: string;
  readonly remoteIp: string | null;
}

const expired = () =>
  new HumanCheckError({
    status: 400,
    code: "human_check_expired",
    message: "This check link has expired. Request a new code in OpenBot.",
  });

const unavailable = () =>
  new HumanCheckError({
    status: 503,
    code: "human_check_unavailable",
    message: "The check is not available now. Try again later.",
  });

const turnstilePassed = Effect.fn("HumanCheck.turnstilePassed")(function* (
  dependencies: HumanCheckDependencies,
  response: string,
  remoteIp: string | null,
) {
  const form = new FormData();
  form.set("secret", dependencies.turnstileSecret);
  form.set("response", response);
  if (remoteIp) form.set("remoteip", remoteIp);
  const reply = yield* Effect.tryPromise({
    try: () =>
      dependencies.fetch(SITEVERIFY_URL, {
        method: "POST",
        body: form,
        signal: AbortSignal.timeout(SITEVERIFY_TIMEOUT_MS),
      }),
    catch: unavailable,
  });
  if (!reply.ok) return yield* unavailable();
  const value = yield* Effect.tryPromise({ try: () => reply.json(), catch: unavailable });
  return isDynamicRecord(value) && value.success === true;
});

export const recordHumanCheck = Effect.fn("HumanCheck.record")(function* (
  dependencies: HumanCheckDependencies,
  input: HumanCheckInput,
) {
  if (!(yield* dependencies.allowSourceIp(`human-check:ip:${input.sourceIp}`))) {
    return yield* new HumanCheckError({
      status: 429,
      code: "rate_limited",
      message: "Too many checks. Try again later.",
    });
  }
  if (!isString(input.token) || !isString(input.response)) return yield* expired();
  if (!input.response || input.response.length > MAX_TURNSTILE_RESPONSE_LENGTH) {
    return yield* new HumanCheckError({
      status: 400,
      code: "human_check_failed",
      message: "The check failed. Try again.",
    });
  }
  const now = dependencies.now();
  const addressHash = yield* dependencies.mailGuard.humanCheckAddress(input.token, now);
  if (!addressHash) return yield* expired();
  if (!(yield* turnstilePassed(dependencies, input.response, input.remoteIp))) {
    return yield* new HumanCheckError({
      status: 400,
      code: "human_check_failed",
      message: "The check failed. Try again.",
    });
  }
  const recorded = yield* dependencies.mailGuard.recordHumanCheck(addressHash, now);
  if (recorded === "limit") {
    return yield* new HumanCheckError({
      status: 429,
      code: "human_check_limit",
      message: "This email address cannot get more sign-in codes today.",
    });
  }
  if (recorded === "unavailable") return yield* unavailable();
});
