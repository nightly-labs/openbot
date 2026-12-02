import {
  decodeExtensionSignInPoll,
  decodeExtensionSignInStart,
  EXTENSION_SIGN_IN_POLL_PATH,
  EXTENSION_SIGN_IN_START_PATH,
  type ExtensionSignInPoll,
  type ExtensionSignInStart,
} from "@openbot/contracts/extension-sign-in";
import type { DynamicRecord } from "@openbot/contracts/runtime-values";
import { currentText } from "@openbot/ui/text";
import { accountRequest, endSession, exchangeCode, issueFrom, pkcePair, SignInIssue } from "./account";
import type { ExtensionSession } from "./extension-storage";

const RATE_LIMITED_STATUS = 429;
const SECOND_MS = 1000;

export interface AppSignInRequest extends ExtensionSignInStart {
  readonly verifier: string;
}

export type AppSignInEnd =
  | { readonly status: "denied" | "blocked" | "expired" }
  | { readonly status: "approved"; readonly session: ExtensionSession };

type PollAnswer = ExtensionSignInPoll | { readonly status: "retry"; readonly afterMs: number };

function invalidAnswer(): Error {
  return new Error(currentText().t("extension.signIn.failed"));
}

function decoded<T>(decode: (value: unknown) => T, body: DynamicRecord | null): T {
  try {
    return decode(body);
  } catch {
    throw invalidAnswer();
  }
}

export async function startAppSignIn(email: string): Promise<AppSignInRequest> {
  const { verifier, challenge } = await pkcePair();
  const { response, body } = await accountRequest(EXTENSION_SIGN_IN_START_PATH, {
    method: "POST",
    body: { email, extensionId: chrome.runtime.id, clientChallenge: challenge },
  });
  if (!response.ok) throw new SignInIssue(issueFrom(response, body));
  return { ...decoded(decodeExtensionSignInStart, body), verifier };
}

async function pollStatus(pollToken: string, intervalMs: number): Promise<PollAnswer> {
  const reply = await accountRequest(EXTENSION_SIGN_IN_POLL_PATH, { method: "POST", body: { pollToken } }).catch(
    () => null,
  );
  if (!reply || reply.response.status >= 500) return { status: "retry", afterMs: intervalMs };
  const { response, body } = reply;
  if (response.status === RATE_LIMITED_STATUS) {
    const seconds = issueFrom(response, body).retryAfterSeconds;
    return { status: "retry", afterMs: seconds ? seconds * SECOND_MS : intervalMs };
  }
  if (!response.ok) throw new SignInIssue(issueFrom(response, body));
  return decoded(decodeExtensionSignInPoll, body);
}

function pause(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(signal.reason);
      return;
    }
    const stop = () => {
      clearTimeout(timer);
      reject(signal.reason);
    };
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", stop);
      resolve();
    }, ms);
    signal.addEventListener("abort", stop, { once: true });
  });
}

async function approvedSession(code: string, request: AppSignInRequest, signal: AbortSignal) {
  const session = await exchangeCode({ code, verifier: request.verifier });
  if (signal.aborted) {
    await endSession(session.token);
    signal.throwIfAborted();
  }
  return session;
}

export async function waitForAppApproval(request: AppSignInRequest, signal: AbortSignal): Promise<AppSignInEnd> {
  let delay = request.pollIntervalMs;
  for (;;) {
    await pause(Math.min(delay, Math.max(0, request.expiresAt - Date.now())), signal);
    const answer = await pollStatus(request.pollToken, request.pollIntervalMs);
    signal.throwIfAborted();
    if (answer.status === "approved")
      return { status: "approved", session: await approvedSession(answer.code, request, signal) };
    if (answer.status === "denied" || answer.status === "blocked" || answer.status === "expired")
      return { status: answer.status };
    if (Date.now() >= request.expiresAt) return { status: "expired" };
    delay = answer.status === "retry" ? answer.afterMs : request.pollIntervalMs;
  }
}
