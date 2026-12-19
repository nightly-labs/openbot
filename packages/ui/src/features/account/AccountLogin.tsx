import { AppLogo } from "@openbot/brand";
import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import type { AppVariant, CentralAuthIssue, CentralAuthState } from "@openbot/contracts/ipc";
import { referralCodeFromInput } from "@openbot/contracts/referral";
import { normalizeEmailAddress, normalizeOneTimeCode } from "@openbot/contracts/validation";
import type { TranslatedLocale } from "@openbot/i18n";
import { appLanguageOption } from "@openbot/i18n/languages";
import { ArrowLeft, Button, Confetti, ErrorReference, Globe2, Input, Lock, RefreshCw } from "@openbot/ui";
import { errorReference, type UserErrorDetails } from "@openbot/user-errors";
import type { JSX } from "@solidjs/web";
import { createEffect, createMemo, createSignal, For, flush, onCleanup, Show, untrack } from "solid-js";
import { useText } from "../../text";
import { HumanCheckFrame } from "./HumanCheckFrame";
import { InviteCorner } from "./InviteCorner";
import { OtpInput, type OtpInputStatus } from "./OtpInput";

interface AccountLoginProps {
  variant: AppVariant;
  state: CentralAuthState;
  onRetry: () => Promise<void>;
  onRequestEmailCode: (email: string) => Promise<void>;
  onVerifyEmailCode: (challengeId: string, code: string, referralCode?: string) => Promise<void>;
  onReset: () => Promise<void>;
  onOpenCompanySignIn?: () => Promise<void>;
  onOpenHumanCheck?: (url: string) => Promise<boolean>;
  embedHumanCheck?: boolean;
  consent?: JSX.Element;
  notice?: JSX.Element;
  recoveryMessage?: string | undefined;
  language?: TranslatedLocale;
  onChangeLanguage?: () => void;
  inviteField?: boolean;
  initialInviteCode?: string | undefined;
  revealed?: boolean;
}

type PendingAction = "retry" | "send" | "check" | "verify" | "resend" | "reset" | "company" | "humanCheck";
type LoginStep = "email" | "code" | "company";
type LoginTransition = "none" | "forward" | "back";

const FIELD_ISSUES = new Set([
  "invalid_email",
  "invalid_sign_in_code",
  "sign_in_code_expired",
  "too_many_code_attempts",
]);
const NEW_CODE_ISSUES = new Set(["sign_in_code_expired", "too_many_code_attempts"]);
const UNCERTAIN_EMAIL_DELIVERY_ISSUES = new Set([
  "email_delivery_pending",
  "email_delivery_timeout",
  "email_delivery_unknown",
]);

const PRODUCT_NAME = "OpenBot";
const EMAIL_PLACEHOLDER = "you@example.com";
const EMAIL_MARKER = "\u0000";
const HOUR_SECONDS = 60 * 60;
const DAY_SECONDS = 24 * HOUR_SECONDS;
const LONG_WAIT_DAY_THRESHOLD_SECONDS = 2 * DAY_SECONDS;

export function AccountLogin(props: AccountLoginProps) {
  const { t, sourceText } = useText();
  const [email, setEmail] = createSignal("");
  const [code, setCode] = createSignal("");
  const [inviteCode, setInviteCode] = createSignal(
    untrack(() => (props.initialInviteCode ? referralCodeFromInput(props.initialInviteCode) : null)),
  );
  let sentInviteCode: string | undefined;
  const [bursts, setBursts] = createSignal<{ origin: Element | undefined }[]>([]);
  let burstTimer: number | undefined;
  let screen: HTMLElement | undefined;
  const [presentedEmailError, setPresentedEmailError] = createSignal<string | null>(null);
  const [emailErrorActive, setEmailErrorActive] = createSignal(false);
  const [emailShaking, setEmailShaking] = createSignal(false);
  const [codeError, setCodeError] = createSignal<string | null>(null);
  const [localError, setLocalError] = createSignal<UserErrorDetails | null>(null);
  const [pendingAction, setPendingAction] = createSignal<PendingAction | null>(null);
  const [issueVisible, setIssueVisible] = createSignal(true);
  const [issueBlockedUntil, setIssueBlockedUntil] = createSignal(0);
  const [humanCheckFrameUrl, setHumanCheckFrameUrl] = createSignal<string | null>(null);
  const [now, setNow] = createSignal(Date.now());
  const [loginTransition, setLoginTransition] = createSignal<LoginTransition>("none");
  let emailInput: HTMLInputElement | undefined;
  let emailShakeTimer: number | undefined;
  let emailRevertTimer: number | undefined;
  let emailMessageTimer: number | undefined;

  onCleanup(clearEmailErrorTimers);
  onCleanup(() => window.clearTimeout(burstTimer));

  let linkCelebrated = !untrack(() => props.inviteField && inviteCode());
  createEffect(
    () => props.revealed ?? true,
    (revealed) => {
      if (!revealed || linkCelebrated) return;
      linkCelebrated = true;
      celebrate(screen?.querySelector(".account-login-logo") ?? undefined);
    },
  );

  function celebrate(origin: Element | undefined): void {
    setBursts([{ origin }]);
    window.clearTimeout(burstTimer);
    burstTimer = window.setTimeout(() => setBursts([]), 2_400);
  }

  const countdownUntil = createMemo(() => {
    const resendAt = props.state.status === "code_sent" ? props.state.resendAvailableAt : 0;
    return Math.max(resendAt, issueBlockedUntil());
  });

  createEffect(
    () => countdownUntil(),
    (until) => {
      setNow(Date.now());
      if (until <= Date.now()) return;
      const clock = window.setInterval(() => {
        setNow(Date.now());
        if (Date.now() >= until) window.clearInterval(clock);
      }, 1_000);
      return () => window.clearInterval(clock);
    },
  );

  const codeSent = () => props.state.status === "code_sent";
  const verified = () => props.state.status === "signed_in";
  const companySignIn = () => (props.state.status === "company_sign_in" ? props.state : undefined);
  const loginStep = (): LoginStep => (companySignIn() ? "company" : codeSent() || verified() ? "code" : "email");
  const challenge = () => (props.state.status === "code_sent" ? props.state : undefined);
  const connecting = () => props.state.status === "loading";
  const keyringChanged = () => props.state.status === "signed_out" && props.state.reason === "keyring_changed";
  const currentIssue = (): CentralAuthIssue | undefined => {
    if (props.state.status === "error") return props.state.issue;
    return props.state.status === "code_sent" || props.state.status === "company_sign_in"
      ? props.state.issue
      : undefined;
  };
  const displayedIssue = () => (issueVisible() ? currentIssue() : undefined);
  const unavailable = () => props.state.status === "error" && props.state.issue.code === "auth_api_unavailable";
  const unavailableIssue = () => (unavailable() && props.state.status === "error" ? props.state.issue : undefined);
  const codeNeedsReplacement = () => {
    const issue = currentIssue();
    return Boolean(issue && NEW_CODE_ISSUES.has(issue.code));
  };
  const resendAvailableIn = () => {
    if (props.state.status !== "code_sent") return 0;
    return secondsUntil(Math.max(props.state.resendAvailableAt, issueBlockedUntil()), now());
  };
  const humanCheckUrl = () =>
    props.onOpenHumanCheck || props.embedHumanCheck ? displayedIssue()?.humanCheckUrl : undefined;
  const emailRetryIn = () => {
    const issue = currentIssue();
    return issue?.retryAfterSeconds ? secondsUntil(issueBlockedUntil(), now()) : 0;
  };
  const emailDeliveryUncertain = () => {
    const issue = displayedIssue();
    return Boolean(issue && UNCERTAIN_EMAIL_DELIVERY_ISSUES.has(issue.code));
  };
  const emailSubmitLabel = () => {
    const retryIn = emailRetryIn();
    if (emailDeliveryUncertain()) {
      return retryIn > 0
        ? t("account.login.checkAgainIn", { time: formatTimer(retryIn) })
        : t("account.login.checkDelivery");
    }
    return retryIn > 0 ? tryAgainLabel(retryIn) : t("account.login.sendCode");
  };
  const tryAgainLabel = (seconds: number) => {
    if (seconds > LONG_WAIT_DAY_THRESHOLD_SECONDS)
      return t("account.login.tryAgainInDays", { count: Math.ceil(seconds / DAY_SECONDS) });
    if (seconds > HOUR_SECONDS) return t("account.login.tryAgainInHours", { count: Math.ceil(seconds / HOUR_SECONDS) });
    return t("account.login.tryAgainIn", { time: formatTimer(seconds) });
  };
  const resendWaitLabel = (key: "account.login.sendNewCodeIn" | "account.login.resendIn") => {
    const seconds = resendAvailableIn();
    return seconds > HOUR_SECONDS ? tryAgainLabel(seconds) : t(key, { time: formatTimer(seconds) });
  };
  const emailBusy = () =>
    pendingAction() === "send" || pendingAction() === "check" || props.state.status === "signing_in";
  const codeBusy = () => pendingAction() === "verify";
  const resendBusy = () => pendingAction() === "resend";
  const emailSuggestion = () => {
    const issue = displayedIssue();
    return issue?.code === "invalid_email" ? issue.suggestion : undefined;
  };
  const formIssue = createMemo(() => {
    const issue = displayedIssue();
    return issue && !FIELD_ISSUES.has(issue.code) ? issue : undefined;
  });
  const displayedCodeError = () => {
    const visibleIssue = displayedIssue();
    const issue = currentIssue();
    if (codeError()) return codeError();
    if (visibleIssue?.code === "invalid_sign_in_code") return sourceText(visibleIssue.message);
    return issue && NEW_CODE_ISSUES.has(issue.code) ? sourceText(issue.message) : null;
  };
  const companyDescriptionParts = () => {
    const [before = "", after = ""] = t("account.login.companyDescription", { email: EMAIL_MARKER }).split(
      EMAIL_MARKER,
    );
    return [before, after] as const;
  };
  const codeSentParts = () => {
    const [before = "", after = ""] = t("account.login.codeSent", { email: EMAIL_MARKER }).split(EMAIL_MARKER);
    return [before, after] as const;
  };
  const emailFormShown = () => !connecting() && !unavailable() && loginStep() === "email";
  const languageButtonShown = () =>
    (props.state.status === "signed_out" || props.state.status === "error") && pendingAction() === null;
  const otpStatus = (): OtpInputStatus => {
    if (verified()) return "success";
    if (codeBusy()) return "verifying";
    if (displayedCodeError()) return "error";
    return "idle";
  };

  createEffect(
    () => loginStep(),
    (step, previousStep) => {
      if (!previousStep || step === previousStep) return;
      setLoginTransition(step === "email" ? "back" : "forward");
    },
  );

  createEffect(
    () => currentIssue(),
    (issue) => {
      setNow(Date.now());
      setIssueVisible(true);
      setHumanCheckFrameUrl(null);
      setIssueBlockedUntil(issue?.retryAfterSeconds ? Date.now() + issue.retryAfterSeconds * 1_000 : 0);
      if (issue?.code === "invalid_email") showEmailError(sourceText(issue.message));
    },
  );

  createEffect(
    () => (props.state.status === "code_sent" ? props.state.challengeId : null),
    (challengeId, previousChallengeId) => {
      if (!challengeId) return;
      setNow(Date.now());
      if (!previousChallengeId || challengeId === previousChallengeId) return;
      setCode("");
      setCodeError(null);
    },
  );

  createEffect(
    () => props.state.status,
    (status, previousStatus) => {
      if (status === previousStatus) return;
      if (status === "signed_out" || (status === "error" && !unavailable())) {
        queueMicrotask(() => emailInput?.focus());
      }
    },
  );

  function validateEmail(value: string): string | null {
    if (!value.trim()) return t("account.login.emailRequired");
    return normalizeEmailAddress(value) ? null : t("account.login.emailInvalid");
  }

  function clearEmailErrorTimers(): void {
    if (emailShakeTimer !== undefined) window.clearTimeout(emailShakeTimer);
    if (emailRevertTimer !== undefined) window.clearTimeout(emailRevertTimer);
    if (emailMessageTimer !== undefined) window.clearTimeout(emailMessageTimer);
    emailShakeTimer = undefined;
    emailRevertTimer = undefined;
    emailMessageTimer = undefined;
  }

  function motionDuration(name: string, fallback: number): number {
    const value = Number.parseFloat(window.getComputedStyle(document.documentElement).getPropertyValue(name));
    return Number.isFinite(value) ? value : fallback;
  }

  function hideEmailError(): void {
    clearEmailErrorTimers();
    setEmailErrorActive(false);
    setEmailShaking(false);
    emailMessageTimer = window.setTimeout(
      () => {
        emailMessageTimer = undefined;
        setPresentedEmailError(null);
      },
      motionDuration("--revert-dur", 280),
    );
  }

  function showEmailError(message: string): void {
    clearEmailErrorTimers();
    setPresentedEmailError(message);
    setEmailErrorActive(true);

    setEmailShaking(false);
    if (emailInput) void emailInput.offsetWidth;
    setEmailShaking(true);

    const shakeDuration = motionDuration("--shake-dur-a", 80) * 2 + motionDuration("--shake-dur-b", 60) * 2;
    emailShakeTimer = window.setTimeout(() => {
      emailShakeTimer = undefined;
      setEmailShaking(false);
    }, shakeDuration + 20);

    emailRevertTimer = window.setTimeout(() => {
      emailRevertTimer = undefined;
      setEmailErrorActive(false);
      emailMessageTimer = window.setTimeout(
        () => {
          emailMessageTimer = undefined;
          setPresentedEmailError(null);
        },
        motionDuration("--revert-dur", 280),
      );
    }, shakeDuration + motionDuration("--revert-hold", 3_000));
  }

  function showActionError(error: unknown, message: string, keepIssue: boolean): void {
    if (keepIssue && displayedIssue()) return;
    setLocalError({ message, reference: errorReference(error) });
  }

  function handleEmailInput(value: string): void {
    setEmail(value);
    setIssueVisible(false);
    setLocalError(null);
    hideEmailError();
  }

  function applyEmailSuggestion(value: string): void {
    handleEmailInput(value);
    emailInput?.focus();
  }

  async function openHumanCheck(url: string): Promise<void> {
    if (pendingAction()) return;
    if (props.embedHumanCheck) {
      setHumanCheckFrameUrl(url);
      return;
    }
    if (!props.onOpenHumanCheck) return;
    setPendingAction("humanCheck");
    setLocalError(null);
    let passed = false;
    try {
      passed = await props.onOpenHumanCheck(url);
    } catch (error) {
      showActionError(error, t("account.login.humanCheckFailed"), false);
    } finally {
      setPendingAction(null);
    }
    if (passed) await sendAfterHumanCheck();
  }

  async function sendAfterHumanCheck(): Promise<void> {
    setHumanCheckFrameUrl(null);
    setIssueBlockedUntil(0);
    setIssueVisible(false);
    setLocalError(null);
    flush();
    if (props.state.status === "code_sent") await resendCode();
    else await submitEmail();
  }

  const humanCheckPrompt = () => (
    <Show when={humanCheckUrl()}>
      {(url) => (
        <div class="account-login-human-check">
          <p class="account-login-hint">{t("account.login.humanCheckHint")}</p>
          <Show
            when={humanCheckFrameUrl() === url() ? url() : undefined}
            fallback={
              <Button
                type="button"
                variant="outline"
                size="sm"
                class="account-login-human-check-action"
                disabled={pendingAction() !== null}
                onClick={() => void openHumanCheck(url())}
              >
                <Show when={pendingAction() === "humanCheck"} fallback={t("account.login.humanCheck")}>
                  {t("account.login.humanCheckOpen")}
                </Show>
              </Button>
            }
          >
            {(frameUrl) => <HumanCheckFrame url={frameUrl()} onPassed={() => void sendAfterHumanCheck()} />}
          </Show>
        </div>
      )}
    </Show>
  );

  function handleCodeInput(value: string): void {
    setCode(value);
    setIssueVisible(false);
    setLocalError(null);
    setCodeError(null);
  }

  async function submitEmail(): Promise<void> {
    if (pendingAction() || emailBusy() || emailRetryIn() > 0) return;
    const validationError = validateEmail(email());
    if (validationError) {
      showEmailError(validationError);
      emailInput?.focus();
      return;
    }
    const normalizedEmail = normalizeEmailAddress(email());
    if (!normalizedEmail) return;
    sentInviteCode = props.inviteField ? (inviteCode() ?? undefined) : undefined;
    const action: PendingAction = emailDeliveryUncertain() ? "check" : "send";
    setEmail(normalizedEmail);
    setIssueVisible(false);
    setLocalError(null);
    setPendingAction(action);
    try {
      await props.onRequestEmailCode(normalizedEmail);
    } catch (error) {
      showActionError(error, t("account.login.sendFailed"), true);
    } finally {
      setPendingAction(null);
    }
  }

  async function submitCode(value = code()): Promise<void> {
    if (props.state.status !== "code_sent" || pendingAction() || codeBusy() || codeNeedsReplacement()) return;
    const normalizedCode = normalizeOneTimeCode(value);
    if (!normalizedCode) {
      setCodeError(t("account.login.codeIncomplete"));
      return;
    }
    setCodeError(null);
    setIssueVisible(false);
    setLocalError(null);
    setPendingAction("verify");
    try {
      await props.onVerifyEmailCode(props.state.challengeId, formatCode(normalizedCode), sentInviteCode);
    } catch (error) {
      showActionError(error, t("account.login.verifyFailed"), true);
    } finally {
      setPendingAction(null);
    }
  }

  async function resendCode(): Promise<void> {
    if (props.state.status !== "code_sent" || pendingAction() || resendBusy() || resendAvailableIn() > 0) return;
    setIssueVisible(false);
    setLocalError(null);
    setPendingAction("resend");
    try {
      await props.onRequestEmailCode(props.state.email);
    } catch (error) {
      showActionError(error, t("account.login.resendFailed"), true);
    } finally {
      setPendingAction(null);
    }
  }

  async function retryConnection(): Promise<void> {
    if (pendingAction()) return;
    setPendingAction("retry");
    setLocalError(null);
    try {
      await props.onRetry();
    } catch (error) {
      showActionError(error, t("account.login.stillUnreachable"), false);
    } finally {
      setPendingAction(null);
    }
  }

  async function openCompanySignIn(): Promise<void> {
    if (pendingAction() || !props.onOpenCompanySignIn) return;
    setPendingAction("company");
    setIssueVisible(false);
    setLocalError(null);
    try {
      await props.onOpenCompanySignIn();
    } catch (error) {
      showActionError(error, t("account.login.companyOpenFailed"), false);
    } finally {
      setPendingAction(null);
    }
  }

  async function resetEmail(): Promise<void> {
    if (pendingAction()) return;
    setPendingAction("reset");
    setLocalError(null);
    try {
      await props.onReset();
      setCode("");
      setCodeError(null);
      setIssueVisible(false);
    } catch (error) {
      showActionError(error, t("account.login.resetFailed"), false);
    } finally {
      setPendingAction(null);
    }
  }

  return (
    <main class="account-login-screen" ref={screen}>
      <div class="account-login-shell">
        <header class="account-login-brand-lockup">
          <AppLogo variant={props.variant} animation="blink" interactive class="account-login-logo" />
          <span class="account-login-wordmark">{PRODUCT_NAME}</span>
        </header>

        <section
          class="account-login"
          data-step={loginStep()}
          data-transition={loginTransition()}
          aria-labelledby="account-login-title"
          aria-describedby="account-login-description"
        >
          <h1 id="account-login-title" class="account-login-title">
            {connecting()
              ? t("account.login.connectingTitle")
              : unavailable()
                ? t("account.login.unavailableTitle")
                : verified()
                  ? t("account.login.signedInTitle")
                  : companySignIn()
                    ? t("account.login.companyTitle")
                    : codeSent()
                      ? t("account.login.checkInboxTitle")
                      : t("account.login.signInTitle")}
          </h1>
          <p id="account-login-description" class="account-login-description">
            <Show
              when={!companySignIn()}
              fallback={
                <>
                  {companyDescriptionParts()[0]}
                  <strong>{companySignIn()?.email}</strong>
                  {companyDescriptionParts()[1]}
                </>
              }
            >
              <Show
                when={challenge() || verified()}
                fallback={
                  connecting()
                    ? t("account.login.connectingDescription")
                    : unavailable()
                      ? sourceText(currentIssue()?.message ?? t("account.login.unavailableDescription"))
                      : keyringChanged()
                        ? t("account.login.keyringChangedDescription")
                        : (props.recoveryMessage ?? t("account.login.signInDescription"))
                }
              >
                {verified() ? (
                  t("account.login.codeAccepted")
                ) : (
                  <>
                    {codeSentParts()[0]}
                    <strong>{challenge()?.email}</strong>
                    {codeSentParts()[1]}
                  </>
                )}
              </Show>
            </Show>
          </p>

          <Show when={(challenge() || unavailable()) && props.recoveryMessage}>
            {(message) => (
              <p class="account-login-description" role="status">
                {message()}
              </p>
            )}
          </Show>

          <Show when={connecting()}>
            <div class="account-login-loader" role="status" aria-live="polite">
              <span class="account-login-spinner" aria-hidden="true" />
              <span>{t("account.login.connectingSecurely")}</span>
            </div>
          </Show>

          <Show when={unavailableIssue()}>
            {(issue) => (
              <>
                <ErrorReference reference={issue().reference} />
                <Show when={localError()}>
                  {(failure) => (
                    <p class="account-login-error" role="alert">
                      {failure().message}
                      <ErrorReference reference={failure().reference} />
                    </p>
                  )}
                </Show>
                <Button
                  variant="default"
                  type="button"
                  class="account-login-primary"
                  disabled={pendingAction() === "retry"}
                  onClick={() => void retryConnection()}
                >
                  <Show when={pendingAction() === "retry"} fallback={t("common.tryAgain")}>
                    <span class="account-login-button-spinner" aria-hidden="true" />
                    {t("common.connecting")}
                  </Show>
                </Button>
              </>
            )}
          </Show>

          <Show when={companySignIn()}>
            <div class="account-login-form" data-auth-panel="company" aria-busy={pendingAction() ? "true" : "false"}>
              <Show
                when={formIssue()}
                fallback={
                  <div class="account-login-loader" role="status" aria-live="polite">
                    <span class="account-login-spinner" aria-hidden="true" />
                    <span>{t("account.login.companyWaiting")}</span>
                  </div>
                }
              >
                {(issue) => (
                  <p class="account-login-error" role="alert">
                    {sourceText(issue().message)}
                    <ErrorReference reference={issue().reference} />
                  </p>
                )}
              </Show>
              <Show when={localError()}>
                {(failure) => (
                  <p class="account-login-error" role="alert">
                    {failure().message}
                    <ErrorReference reference={failure().reference} />
                  </p>
                )}
              </Show>
              <Show when={props.onOpenCompanySignIn}>
                <Button
                  variant="default"
                  type="button"
                  class="account-login-primary"
                  disabled={pendingAction() !== null}
                  onClick={() => void openCompanySignIn()}
                >
                  <Show when={pendingAction() === "company"} fallback={t("account.login.companyOpenAgain")}>
                    <span class="account-login-button-spinner" aria-hidden="true" />
                    {t("account.login.companyOpening")}
                  </Show>
                </Button>
              </Show>
              <div class="account-login-code-actions">
                <Button
                  type="button"
                  class="account-login-code-action account-login-code-action-change"
                  variant="ghost"
                  size="sm"
                  disabled={pendingAction() !== null}
                  data-cuelume-tap="navigate"
                  onClick={() => void resetEmail()}
                >
                  <ArrowLeft size={14} aria-hidden="true" />
                  {t("account.login.companyUseAnotherEmail")}
                </Button>
              </div>
            </div>
          </Show>

          <Show when={!connecting() && !unavailable() && !companySignIn()}>
            <Show
              when={challenge() || verified()}
              fallback={
                <form
                  class="account-login-form"
                  data-auth-panel="email"
                  aria-busy={emailBusy() ? "true" : "false"}
                  novalidate
                  onSubmit={(event) => {
                    event.preventDefault();
                    void submitEmail();
                  }}
                >
                  <label class="sr-only" for="account-email">
                    {t("account.login.email")}
                  </label>
                  <div class={`account-login-email-field t-input-wrap${emailErrorActive() ? " is-error" : ""}`}>
                    <Input
                      ref={(element) => (emailInput = element)}
                      class={`t-input${emailErrorActive() ? " is-error" : ""}${emailShaking() ? " is-shaking" : ""}`}
                      id="account-email"
                      type="email"
                      autocomplete="email"
                      autocapitalize="none"
                      inputmode="email"
                      spellcheck={false}
                      placeholder={EMAIL_PLACEHOLDER}
                      maxlength={INPUT_LIMITS.email}
                      value={email()}
                      aria-invalid={emailErrorActive() ? "true" : undefined}
                      aria-describedby={emailErrorActive() ? "account-email-error" : undefined}
                      autofocus
                      onBlur={() => {
                        const value = untrack(email);
                        const validationError = value.trim() ? validateEmail(value) : null;
                        if (validationError) showEmailError(validationError);
                        else hideEmailError();
                      }}
                      onValueChange={handleEmailInput}
                    />
                    <p
                      id="account-email-error"
                      class="account-login-field-error t-error-msg"
                      role="alert"
                      aria-hidden={emailErrorActive() ? undefined : "true"}
                    >
                      {presentedEmailError()}
                    </p>
                  </div>
                  <Show when={emailSuggestion()}>
                    {(suggestion) => (
                      <Button
                        type="button"
                        class="account-login-suggestion"
                        variant="ghost"
                        size="sm"
                        disabled={pendingAction() !== null}
                        onClick={() => applyEmailSuggestion(suggestion())}
                      >
                        {t("account.login.emailSuggestion", { email: suggestion() })}
                      </Button>
                    )}
                  </Show>
                  <Show when={formIssue()}>
                    {(issue) => (
                      <p class="account-login-error" role="alert">
                        {sourceText(issue().message)}
                        <ErrorReference reference={issue().reference} />
                      </p>
                    )}
                  </Show>
                  <Show when={localError()}>
                    {(failure) => (
                      <p class="account-login-error" role="alert">
                        {failure().message}
                        <ErrorReference reference={failure().reference} />
                      </p>
                    )}
                  </Show>
                  {humanCheckPrompt()}

                  <Button
                    variant="default"
                    type="submit"
                    class="account-login-primary"
                    disabled={emailBusy() || !email().trim() || emailRetryIn() > 0}
                  >
                    <Show when={emailBusy()} fallback={emailSubmitLabel()}>
                      <span class="account-login-button-spinner" aria-hidden="true" />
                      {pendingAction() === "check"
                        ? t("account.login.checkingDelivery")
                        : t("account.login.sendingCode")}
                    </Show>
                  </Button>
                  {props.consent}
                </form>
              }
            >
              <div
                class="account-login-form"
                data-auth-panel="code"
                aria-busy={codeBusy() || resendBusy() ? "true" : "false"}
              >
                <OtpInput
                  value={code()}
                  status={otpStatus()}
                  hint={t("account.login.codeHint")}
                  errorMessage={displayedCodeError()}
                  successMessage={t("account.login.verified")}
                  disabled={codeNeedsReplacement() || resendBusy()}
                  autofocus
                  onChange={handleCodeInput}
                  onComplete={(value) => void submitCode(value)}
                />

                <Show when={challenge()?.developmentCode}>
                  {(developmentCode) => (
                    <p class="account-login-development-code">
                      {t("account.login.developmentCode", { code: developmentCode() })}
                    </p>
                  )}
                </Show>
                <Show when={!verified() && !displayedCodeError()}>
                  <p class="account-login-hint">{t("account.login.spamHint")}</p>
                </Show>
                <Show when={formIssue()}>
                  {(issue) => (
                    <p class="account-login-error" role="alert">
                      {sourceText(issue().message)}
                      <ErrorReference reference={issue().reference} />
                    </p>
                  )}
                </Show>
                <Show when={localError()}>
                  {(failure) => (
                    <p class="account-login-error" role="alert">
                      {failure().message}
                      <ErrorReference reference={failure().reference} />
                    </p>
                  )}
                </Show>
                {humanCheckPrompt()}

                <Show when={!verified()}>
                  <Show when={codeNeedsReplacement()}>
                    <Button
                      variant="default"
                      type="button"
                      class="account-login-primary"
                      disabled={pendingAction() !== null || resendAvailableIn() > 0}
                      onClick={() => void resendCode()}
                    >
                      <Show
                        when={resendBusy()}
                        fallback={
                          resendAvailableIn() > 0
                            ? resendWaitLabel("account.login.sendNewCodeIn")
                            : t("account.login.sendNewCode")
                        }
                      >
                        <span class="account-login-button-spinner" aria-hidden="true" />
                        {t("account.login.sendingNewCode")}
                      </Show>
                    </Button>
                  </Show>

                  <div class="account-login-code-actions">
                    <Button
                      type="button"
                      class="account-login-code-action account-login-code-action-change"
                      variant="ghost"
                      size="sm"
                      disabled={pendingAction() !== null}
                      data-cuelume-tap="navigate"
                      onClick={() => void resetEmail()}
                    >
                      <ArrowLeft size={14} aria-hidden="true" />
                      {t("account.login.changeEmail")}
                    </Button>
                    <Show when={!codeNeedsReplacement()}>
                      <Button
                        type="button"
                        class="account-login-code-action account-login-code-action-resend"
                        variant="ghost"
                        size="sm"
                        disabled={pendingAction() !== null || resendAvailableIn() > 0}
                        loading={resendBusy()}
                        loadingLabel={t("common.sending")}
                        onClick={() => void resendCode()}
                      >
                        <RefreshCw size={14} aria-hidden="true" />
                        {resendAvailableIn() > 0
                          ? resendWaitLabel("account.login.resendIn")
                          : t("account.login.resend")}
                      </Button>
                    </Show>
                  </div>
                </Show>
              </div>
            </Show>
          </Show>
        </section>
      </div>

      <Show when={languageButtonShown() && props.onChangeLanguage && props.language}>
        {(language) => (
          <Button
            type="button"
            class="account-login-language"
            variant="ghost"
            size="sm"
            lang={appLanguageOption(language()).lang}
            title={t("account.language.change")}
            data-cuelume-tap="navigate"
            onClick={() => props.onChangeLanguage?.()}
          >
            <Globe2 size={14} aria-hidden="true" />
            {appLanguageOption(language()).label}
          </Button>
        )}
      </Show>
      <footer class="account-login-page-footer" data-shown={emailFormShown() ? "true" : undefined}>
        <div class="account-login-page-footer-start">
          <Show when={props.inviteField}>
            <InviteCorner code={inviteCode()} onChange={setInviteCode} onAdded={celebrate} />
          </Show>
        </div>
        <div class="account-login-legal">
          <p class="account-login-local-data">
            <Lock size={14} aria-hidden="true" />
            {t("account.login.localData")}
          </p>
          {props.notice}
        </div>
      </footer>
      <For each={bursts()}>{(burst) => <Confetti origin={burst.origin} />}</For>
    </main>
  );
}

function formatCode(value: string): string {
  const compact = normalizeOneTimeCode(value) ?? value.replaceAll("-", "");
  return compact.length > 4 ? `${compact.slice(0, 4)}-${compact.slice(4)}` : compact;
}

function secondsUntil(timestamp: number, now: number): number {
  return Math.max(0, Math.ceil((timestamp - now) / 1_000));
}

function formatTimer(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  return `${minutes}:${remainder.toString().padStart(2, "0")}`;
}
