import {
  decodeExtensionSignInAnswer,
  decodeExtensionSignInDenial,
  decodeExtensionSignInRequests,
  EXTENSION_SIGN_IN_REQUESTS_PATH,
  EXTENSION_SIGN_IN_SNOOZE_PATH,
  type ExtensionSignInAnswer,
  type ExtensionSignInDenial,
  type ExtensionSignInRequests,
  type ExtensionSignInSnooze,
  extensionSignInRequestPath,
} from "@openbot/contracts/extension-sign-in";
import { MobileAccountRequestError, type MobileSession, requestMobileAccount } from "@/features/auth/api/mobile-auth";
import { currentText } from "@/shared/lib/text";

const CLOSED_REQUEST_STATUSES = new Set([404, 409]);

function orNull<T>(decode: (value: unknown) => T): (value: unknown) => T | null {
  return (value) => {
    try {
      return decode(value);
    } catch {
      return null;
    }
  };
}

export function isExtensionSignInClosed(error: unknown): boolean {
  return error instanceof MobileAccountRequestError && CLOSED_REQUEST_STATUSES.has(error.status);
}

export function readExtensionSignInRequests(session: MobileSession): Promise<ExtensionSignInRequests> {
  return requestMobileAccount(
    session,
    EXTENSION_SIGN_IN_REQUESTS_PATH,
    {},
    orNull(decodeExtensionSignInRequests),
    currentText().t("mobile.auth.extensionSignIn.failedBody"),
  );
}

export function answerExtensionSignIn(
  session: MobileSession,
  requestId: string,
  number: number,
): Promise<ExtensionSignInAnswer> {
  return requestMobileAccount(
    session,
    extensionSignInRequestPath(requestId, "answer"),
    { method: "POST", body: JSON.stringify({ number }) },
    orNull(decodeExtensionSignInAnswer),
    currentText().t("mobile.auth.extensionSignIn.failedBody"),
  );
}

export function denyExtensionSignIn(
  session: MobileSession,
  requestId: string,
  snooze: ExtensionSignInSnooze | null,
): Promise<ExtensionSignInDenial> {
  return requestMobileAccount(
    session,
    extensionSignInRequestPath(requestId, "deny"),
    { method: "POST", body: JSON.stringify(snooze === null ? {} : { snooze }) },
    orNull(decodeExtensionSignInDenial),
    currentText().t("mobile.auth.extensionSignIn.failedBody"),
  );
}

export async function turnOnExtensionSignIn(session: MobileSession): Promise<void> {
  await requestMobileAccount(
    session,
    EXTENSION_SIGN_IN_SNOOZE_PATH,
    { method: "DELETE" },
    () => true,
    currentText().t("mobile.settings.profile.extensionSignIn.failed"),
  );
}
