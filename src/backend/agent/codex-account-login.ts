import { sourceText } from "@openbot/i18n/source";
import { registerSecretValue } from "@openbot/logging";
import { Deferred, Effect } from "effect";
import type { AgentClient } from "../agent-client";
import {
  type AccountLoginCompletedResult,
  type AppServerNotification,
  decodeAccountLoginCompletedResult,
  decodeAccountLoginStartResult,
  decodeRecordResponse,
} from "../protocol";
import { ProviderSignInError, signInReason } from "../provider-client-effects";
import { CHATGPT_BROWSER_LOGIN, CodexLoginFailed, initializeLoginClient, toCodexLoginFailed } from "./codex-login";

function signInEnded(): CodexLoginFailed {
  return new CodexLoginFailed({
    cause: new ProviderSignInError({ message: sourceText("error.provider.hostSignInEnded", { provider: "ChatGPT" }) }),
  });
}

function pageFailed(): CodexLoginFailed {
  return new CodexLoginFailed({
    cause: new ProviderSignInError({ message: sourceText("error.provider.chatgptPageFailed") }),
  });
}

function refused(completion: AccountLoginCompletedResult): CodexLoginFailed {
  const reason = signInReason(completion.error);
  if (!reason) return signInEnded();
  return new CodexLoginFailed({
    cause: new ProviderSignInError({ message: sourceText("error.provider.acpSignInFailedReason", { reason }) }),
  });
}

export const signInCodexAccountWithAppServer = Effect.fn("signInCodexAccountWithAppServer")(function* (
  createClient: () => AgentClient,
  openPage: (url: string) => Promise<void>,
  timeoutMs: number,
) {
  const client = yield* Effect.acquireRelease(
    Effect.try({ try: createClient, catch: (cause) => new CodexLoginFailed({ cause }) }),
    (client) => client.stop().pipe(Effect.ignore),
  );
  const completed = yield* Deferred.make<AccountLoginCompletedResult, CodexLoginFailed>();
  let loginId: string | null = null;
  const receive = (notification: AppServerNotification) => {
    if (notification.method !== "account/login/completed") return;
    try {
      const completion = decodeAccountLoginCompletedResult(notification.params);
      if (loginId !== null && completion.loginId !== null && completion.loginId !== loginId) return;
      Deferred.doneUnsafe(completed, Effect.succeed(completion));
    } catch (cause) {
      Deferred.doneUnsafe(completed, Effect.fail(new CodexLoginFailed({ cause })));
    }
  };
  const exited = () => Deferred.doneUnsafe(completed, Effect.fail(signInEnded()));
  yield* Effect.acquireRelease(
    Effect.sync(() => {
      client.on("notification", receive);
      client.once("exit", exited);
    }),
    () =>
      Effect.sync(() => {
        client.off("notification", receive);
        client.off("exit", exited);
      }),
  );
  yield* initializeLoginClient(client);
  const login = yield* client
    .request("account/login/start", CHATGPT_BROWSER_LOGIN, decodeAccountLoginStartResult)
    .pipe(toCodexLoginFailed);
  loginId = login.loginId;
  registerSecretValue(login.authUrl);
  yield* Effect.addFinalizer(() =>
    Deferred.isDoneUnsafe(completed)
      ? Effect.void
      : client.request("account/login/cancel", { loginId: login.loginId }, decodeRecordResponse).pipe(Effect.ignore),
  );
  yield* Effect.tryPromise({ try: () => openPage(login.authUrl), catch: () => pageFailed() });
  const completion = yield* Deferred.await(completed).pipe(
    Effect.timeoutOrElse({ duration: timeoutMs, orElse: () => Effect.fail(signInEnded()) }),
  );
  if (!completion.success) return yield* refused(completion);
});
