import { Effect, Schema } from "effect";

export class BrowserOperationError extends Schema.TaggedError<BrowserOperationError>()("BrowserOperationError", {
  cause: Schema.Defect(),
}) {}

export function browserFailure(cause: unknown): BrowserOperationError {
  return cause instanceof BrowserOperationError ? cause : new BrowserOperationError({ cause });
}

export const browserCall = <A>(operation: (signal: AbortSignal) => Promise<A>) =>
  Effect.tryPromise({ try: operation, catch: browserFailure });
export const browserSync = <A>(operation: () => A) => Effect.try({ try: operation, catch: browserFailure });

const KEPT_VALUE_FAILURE = "Authentication field did not keep the value.";
const KEPT_VALUE_DETAIL = / The field accepts at most \d+ characters\./u;

const SECURE_INPUT_FAILURES = [
  "Authentication page changed.",
  "Authentication target changed.",
  "Authentication submit button is not ready.",
  KEPT_VALUE_FAILURE,
  "Authentication submission timed out.",
  "Authentication page reload timed out.",
] as const;

const characterCount = (value: unknown) =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : undefined;

export function keptValueFailure(kept: unknown, maxLength: unknown, typed: number): string {
  const limit = characterCount(maxLength);
  const cutAtLimit = limit !== undefined && characterCount(kept) === limit && limit < typed;
  return cutAtLimit ? `${KEPT_VALUE_FAILURE} The field accepts at most ${limit} characters.` : KEPT_VALUE_FAILURE;
}

export function isKeptValueFailure(reason: string | undefined): boolean {
  return reason?.startsWith(KEPT_VALUE_FAILURE) === true;
}

export function secureInputFailure(error: BrowserOperationError): string | undefined {
  const message = error.cause instanceof Error ? error.cause.message : "";
  const reason = SECURE_INPUT_FAILURES.find((candidate) => message.includes(candidate));
  if (reason !== KEPT_VALUE_FAILURE) return reason;
  return `${reason}${KEPT_VALUE_DETAIL.exec(message)?.[0] ?? ""}`;
}
