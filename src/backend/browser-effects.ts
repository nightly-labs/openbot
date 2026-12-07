import { sourceText } from "@openbot/i18n/source";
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

const fixedFailure = (reason: string) => ({ match: reason, reason });

const SECURE_INPUT_FAILURES: readonly { readonly match: string; readonly reason: string }[] = [
  fixedFailure("Authentication page changed."),
  fixedFailure("Authentication target changed."),
  fixedFailure("Authentication submit button is not ready."),
  fixedFailure("Authentication field did not keep the value."),
  fixedFailure("Authentication submission timed out."),
  fixedFailure("Authentication page reload timed out."),
  fixedFailure(sourceText("error.backend.authExpired")),
  {
    match: "Target is covered by ",
    reason: "Target is covered by another element. Dismiss the covering layer, or choose a visible submit target.",
  },
  {
    match: "Element has no visible clickable ",
    reason: "Element has no visible clickable area. Choose a visible submit target.",
  },
  {
    match: "a connected popup or opener tab shows the same site",
    reason:
      "Secure input is unavailable while a connected popup or opener tab shows the same site. Close that tab, then call submit_secret again.",
  },
];

export const SECURE_INPUT_ADDRESS_BLOCKED =
  "The page tried to send the secret in its address, so OpenBot stopped the sign-in.";
export const SECURE_INPUT_CAUSE_UNKNOWN = "OpenBot did not recognize the cause.";

export function secureInputFailure(error: BrowserOperationError): string | undefined {
  const message = error.cause instanceof Error ? error.cause.message : "";
  return SECURE_INPUT_FAILURES.find(({ match }) => message.includes(match))?.reason;
}

export function secureInputErrorKind(error: BrowserOperationError): string {
  return error.cause instanceof Error ? error.cause.name : typeof error.cause;
}
