import { redactText } from "@openbot/logging";
import { Effect, Result, Schema } from "effect";
import { causeHelpers } from "./effect-boundary";
import { getString } from "./protocol";

export class ProviderClientOperationError extends Schema.TaggedError<ProviderClientOperationError>()(
  "ProviderClientOperationError",
  {
    cause: Schema.Defect(),
  },
) {}

export const { rewrap: toProviderClientOperationError } = causeHelpers(ProviderClientOperationError);

export class ProviderSignInError extends Schema.TaggedError<ProviderSignInError>()("ProviderSignInError", {
  message: Schema.String,
}) {}

const SIGN_IN_REASON_LIMIT = 200;

export const NETWORK_FAILURE_TEXT =
  /\blookup [\w-]+(?:\.[\w-]+)+\.? on \S+: |\bdial (?:tcp|udp)[46]?\b|\bconnect: (?:connection refused|connection timed out|network is unreachable|no route to host)\b|\bi\/o timeout\b|\bno such host\b|\bserver misbehaving\b|\berror sending request for url\b|\bdns error\b|\btcp connect error\b|\bcannot connect to host\b|\bconnection timeout to host\b|\bgetaddrinfo\b|\bfetch failed\b|\b(?:ENOTFOUND|EAI_AGAIN|ECONNREFUSED|ECONNRESET|ETIMEDOUT|ENETUNREACH|EHOSTUNREACH)\b/iu;

export function signInReason(text: string | null | undefined): string | null {
  const reason = redactText((text ?? "").trim().replace(/\s+/gu, " "));
  if (!reason) return null;
  const characters = Array.from(reason);
  return characters.length > SIGN_IN_REASON_LIMIT
    ? `${characters.slice(0, SIGN_IN_REASON_LIMIT - 1).join("")}…`
    : reason;
}

export function providerFailure(cause: unknown): ProviderClientOperationError {
  return cause instanceof ProviderClientOperationError ? cause : new ProviderClientOperationError({ cause });
}
export function providerCall<A>(operation: () => A | Promise<A>): Effect.Effect<A, ProviderClientOperationError> {
  return Effect.tryPromise({ try: () => Promise.resolve(operation()), catch: providerFailure });
}
export const providerSync = <A>(operation: () => A) => Effect.try({ try: operation, catch: providerFailure });

export function providerResult<A>(result: Result.Result<A, ProviderClientOperationError>): A {
  if (Result.isFailure(result)) throw result.failure.cause;
  return result.success;
}

export function requiredString(value: unknown, key: string): string {
  const result = getString(value, key);
  if (!result) throw new Error(`${key} is required.`);
  return result;
}
