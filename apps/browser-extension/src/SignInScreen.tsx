import { AppLogo } from "@openbot/brand";
import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import type { CentralAuthState } from "@openbot/contracts/ipc";
import { Button, Input } from "@openbot/ui";
import { AccountLogin } from "@openbot/ui/features/account/AccountLogin";
import { ResultWave } from "@openbot/ui/features/conversation/ResultWave";
import { FAILED, type ResultWaveTransition, SUCCEEDED } from "@openbot/ui/features/conversation/result-waves";
import { useText } from "@openbot/ui/text";
import type { JSX } from "@solidjs/web";
import { createSignal, Match, onCleanup, Show, Switch } from "solid-js";
import {
  APP_SIGN_IN_NUMBER,
  AppSignInFailed,
  type AppSignInResult,
  AppSignInWaiting,
  type OtherSignInWays,
} from "./AppSignInCard";
import {
  type ConnectionBlock,
  endSession,
  requestAccountApiAccess,
  SignInIssue,
  signInOutcome,
  signInWithWeb,
} from "./account";
import { type SignInMethod, track } from "./analytics";
import { startAppSignIn, waitForAppApproval } from "./app-sign-in";
import { ConnectedNotice, ConnectionNotice } from "./ConnectionNotice";
import type { ExtensionSession } from "./extension-storage";

const PRODUCT_NAME = "OpenBot";
const MINUTE_SECONDS = 60;

interface SignInScreenProps {
  login: CentralAuthState;
  connectionBlock: ConnectionBlock | null;
  apiHost: string;
  onRetry: () => Promise<void>;
  onRequestEmailCode: (email: string) => Promise<void>;
  onVerifyEmailCode: (challengeId: string, code: string, referralCode?: string) => Promise<void>;
  onReset: () => Promise<void>;
  onSignedIn: (session: ExtensionSession, method: SignInMethod) => Promise<void>;
}

type Step = "start" | "waiting" | AppSignInResult | "approved";

interface BlockedStep {
  block: ConnectionBlock;
  retry: () => Promise<void>;
}

interface SentRequest {
  email: string;
  number: number;
}

const variant = import.meta.env.DEV ? "dev" : "production";

function panelTransition(from: Step, to: Step): ResultWaveTransition | null {
  if (from !== "waiting") return null;
  if (to === "approved") return { ...SUCCEEDED, source: APP_SIGN_IN_NUMBER };
  if (to === "denied" || to === "blocked") return { ...FAILED, source: APP_SIGN_IN_NUMBER };
  return null;
}

function failedResult(step: Step): AppSignInResult | null {
  return step === "denied" || step === "blocked" || step === "expired" ? step : null;
}

function SignInPanel(props: { compact?: boolean; children: JSX.Element }) {
  return (
    <div class={["account-login-screen", { "ext-app-signin-compact": props.compact === true }]}>
      <div class="account-login-shell">
        <header class="account-login-brand-lockup">
          <AppLogo variant={variant} animation="blink" interactive class="account-login-logo" />
          <span class="account-login-wordmark">{PRODUCT_NAME}</span>
        </header>
        {props.children}
      </div>
    </div>
  );
}

export function SignInScreen(props: SignInScreenProps) {
  const { t, sourceText } = useText();
  const [withCode, setWithCode] = createSignal(false);
  const [busy, setBusy] = createSignal<"web" | "app" | null>(null);
  const [ownIssue, setIssue] = createSignal<string | null | undefined>(undefined);
  const [ownBlocked, setBlocked] = createSignal<BlockedStep | null | undefined>(undefined);
  const [fixing, setFixing] = createSignal(false);
  const [connected, setConnected] = createSignal(false);
  const [email, setEmail] = createSignal("");
  const [step, setStep] = createSignal<Step>("start");
  const [sent, setSent] = createSignal<SentRequest | null>(null);
  let attempt: AbortController | null = null;
  let approved: ExtensionSession | null = null;

  onCleanup(() => {
    attempt?.abort();
    if (approved) void endSession(approved.token);
    approved = null;
  });

  function issueText(error: unknown): string {
    if (error instanceof SignInIssue) {
      if (error.issue.code !== "rate_limited") return sourceText(error.issue.message);
      const minutes = Math.max(1, Math.ceil((error.issue.retryAfterSeconds ?? 0) / MINUTE_SECONDS));
      return t("extension.signIn.rateLimited", { minutes });
    }
    return error instanceof Error ? error.message : t("extension.signIn.failed");
  }

  const issue = () => {
    const own = ownIssue();
    if (own !== undefined) return own;
    return props.login.status === "error" ? sourceText(props.login.issue.message) : null;
  };

  const blocked = (): BlockedStep | null => {
    const own = ownBlocked();
    if (own !== undefined) return own;
    return props.login.status === "error" && props.connectionBlock
      ? { block: props.connectionBlock, retry: props.onRetry }
      : null;
  };

  function clearIssue() {
    setIssue(null);
    setBlocked(null);
    setConnected(false);
  }

  function showFailure(error: unknown, retry: () => Promise<void>) {
    const block = error instanceof SignInIssue ? error.block : null;
    setIssue(block ? null : issueText(error));
    setBlocked(block ? { block, retry } : null);
  }

  async function fixConnection(step: BlockedStep) {
    setFixing(true);
    try {
      if (step.block === "access" && !(await requestAccountApiAccess())) return;
      const startup = step.retry === props.onRetry;
      if (startup) {
        setIssue(undefined);
        setBlocked(undefined);
      }
      await step.retry();
      setConnected(startup && blocked() === null && issue() === null);
    } finally {
      setFixing(false);
    }
  }

  async function retryWithAccess() {
    await requestAccountApiAccess();
    await props.onRetry();
  }

  async function signIn() {
    setBusy("web");
    clearIssue();
    try {
      await props.onSignedIn(await signInWithWeb(), "web");
    } catch (error) {
      void track("account_sign_in_completed", { method: "web", ...signInOutcome(error) });
      showFailure(error, signIn);
    } finally {
      setBusy(null);
    }
  }

  async function sendToApps() {
    const address = email().trim();
    if (busy() || !address.includes("@")) return;
    attempt?.abort();
    const current = new AbortController();
    attempt = current;
    setBusy("app");
    clearIssue();
    try {
      const request = await startAppSignIn(address);
      setBusy(null);
      current.signal.throwIfAborted();
      setSent({ email: address, number: request.number });
      setStep("waiting");
      const end = await waitForAppApproval(request, current.signal);
      if (end.status === "approved") {
        approved = end.session;
        setStep("approved");
        return;
      }
      void track("account_sign_in_completed", {
        method: "app",
        result: end.status === "blocked" ? "failed" : "cancelled",
      });
      setStep(end.status);
    } catch (error) {
      if (current.signal.aborted) return;
      setBusy(null);
      void track("account_sign_in_completed", { method: "app", ...signInOutcome(error) });
      showFailure(error, sendToApps);
      setStep("start");
    }
  }

  function cancel() {
    attempt?.abort();
    attempt = null;
    void track("account_sign_in_completed", { method: "app", result: "cancelled" });
    setStep("start");
  }

  function leaveAppSignIn() {
    if (step() === "waiting") cancel();
    else setStep("start");
  }

  const otherWays: OtherSignInWays = {
    onWeb: () => {
      leaveAppSignIn();
      void signIn();
    },
    onEmailCode: () => {
      leaveAppSignIn();
      setWithCode(true);
    },
  };

  async function finish(session: ExtensionSession) {
    try {
      await props.onSignedIn(session, "app");
    } catch (error) {
      setIssue(issueText(error));
      setStep("start");
    }
  }

  function settled(shown: Step) {
    if (shown !== "approved" || !approved) return;
    const session = approved;
    approved = null;
    void finish(session);
  }

  const startPanel = () => (
    <SignInPanel>
      <section
        class="account-login"
        aria-labelledby="extension-sign-in-title"
        aria-describedby="extension-sign-in-description"
      >
        <h1 id="extension-sign-in-title" class="account-login-title">
          {t("extension.signIn.title")}
        </h1>
        <p id="extension-sign-in-description" class="account-login-description">
          {busy() === "web" ? t("extension.signIn.waiting") : t("extension.signIn.appDescription")}
        </p>
        <form
          class="account-login-form"
          novalidate
          onSubmit={(event) => {
            event.preventDefault();
            void sendToApps();
          }}
        >
          <Show
            when={blocked()}
            fallback={
              <Show when={connected()}>
                <ConnectedNotice />
              </Show>
            }
          >
            {(step) => (
              <ConnectionNotice
                block={step().block}
                host={props.apiHost}
                busy={fixing() || busy() !== null}
                onFix={() => void fixConnection(step())}
              />
            )}
          </Show>
          <Show when={!blocked() && issue()}>
            {(text) => (
              <p class="account-login-error" role="alert">
                {text()}
              </p>
            )}
          </Show>
          <label class="sr-only" for="extension-sign-in-email">
            {t("extension.signIn.email")}
          </label>
          <Input
            id="extension-sign-in-email"
            type="email"
            autocomplete="email"
            autocapitalize="none"
            inputmode="email"
            spellcheck={false}
            maxlength={INPUT_LIMITS.email}
            value={email()}
            disabled={busy() !== null}
            onValueChange={setEmail}
          />
          <Button
            variant="default"
            type="submit"
            class="account-login-primary"
            disabled={busy() !== null || !email().includes("@")}
          >
            {t("extension.signIn.withApp")}
          </Button>
          <Button variant="outline" type="button" disabled={busy() !== null} onClick={() => void signIn()}>
            {t("extension.signIn.withWeb")}
          </Button>
          <Button variant="ghost" type="button" disabled={busy() !== null} onClick={() => setWithCode(true)}>
            {t("extension.signIn.withCode")}
          </Button>
        </form>
      </section>
    </SignInPanel>
  );

  const renderStep = (shown: () => Step) => (
    <div class="ext-login">
      <Switch>
        <Match when={shown() === "start"}>{startPanel()}</Match>
        <Match when={shown() === "waiting" && sent()}>
          {(request) => (
            <SignInPanel compact>
              <AppSignInWaiting email={request().email} number={request().number} ways={otherWays} onCancel={cancel} />
            </SignInPanel>
          )}
        </Match>
        <Match when={failedResult(shown())}>
          {(result) => (
            <SignInPanel compact>
              <AppSignInFailed result={result()} ways={otherWays} onRetry={() => setStep("start")} />
            </SignInPanel>
          )}
        </Match>
      </Switch>
    </div>
  );

  return (
    <Show
      when={!withCode() && props.login.status !== "loading"}
      fallback={
        <div class="ext-login">
          <AccountLogin
            variant={variant}
            state={props.login}
            onRetry={retryWithAccess}
            onRequestEmailCode={props.onRequestEmailCode}
            onVerifyEmailCode={props.onVerifyEmailCode}
            onReset={props.onReset}
            inviteField
          />
        </div>
      }
    >
      <div class="ext-app-signin-wave">
        <ResultWave step={step()} transition={panelTransition} render={renderStep} onSettle={settled} />
      </div>
    </Show>
  );
}
