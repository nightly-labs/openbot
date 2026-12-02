import {
  EXTENSION_SIGN_IN_PLATFORM_NAMES,
  type ExtensionSignInAnswer,
  type ExtensionSignInDenial,
  type ExtensionSignInRequest,
  type ExtensionSignInRequests,
  type ExtensionSignInSnooze,
  isExtensionSignInSnoozedForever,
} from "@openbot/contracts/extension-sign-in";
import type { AppTextKey } from "@openbot/i18n";
import {
  Alert,
  AlertContent,
  AlertDescription,
  AlertDialog,
  AlertIcon,
  BellOff,
  Button,
  buttonVariants,
  ChevronDown,
  CircleCheck,
  CircleX,
  Clock3,
  DropdownMenu,
  ShieldCheck,
  TriangleAlert,
} from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import { createEffect, createMemo, createSignal, createStore, For, Match, Show, Switch } from "solid-js";

export interface ExtensionSignInPromptCalls {
  list(): Promise<ExtensionSignInRequests>;
  answer(id: string, number: number): Promise<ExtensionSignInAnswer>;
  deny(id: string, snooze: ExtensionSignInSnooze | null): Promise<ExtensionSignInDenial>;
  unsnooze(): Promise<void>;
}

type Step = "pending" | "approved" | "blocked" | "snoozed" | "expired";
type Busy = "answer" | "deny" | "snooze" | "undo";

interface Result {
  readonly request: ExtensionSignInRequest;
  readonly step: Exclude<Step, "pending">;
  readonly snoozedUntil: number | null;
}

interface PromptState {
  requests: ExtensionSignInRequest[];
  closed: string[];
  result: Result | null;
  busy: Busy | null;
  error: string | null;
}

const SNOOZE_CHOICES: readonly { readonly snooze: ExtensionSignInSnooze; readonly label: AppTextKey }[] = [
  { snooze: "1h", label: "account.extensionSignIn.snooze1h" },
  { snooze: "8h", label: "account.extensionSignIn.snooze8h" },
  { snooze: "24h", label: "account.extensionSignIn.snooze24h" },
  { snooze: "off", label: "account.extensionSignIn.snoozeOff" },
];

const TITLES: Record<Step, AppTextKey> = {
  pending: "account.extensionSignIn.pendingTitle",
  approved: "account.extensionSignIn.approvedTitle",
  blocked: "account.extensionSignIn.blockedTitle",
  snoozed: "account.extensionSignIn.snoozedTitle",
  expired: "account.extensionSignIn.expiredTitle",
};

function StepIcon(props: { step: Step }) {
  return (
    <Switch fallback={<ShieldCheck />}>
      <Match when={props.step === "approved"}>
        <CircleCheck />
      </Match>
      <Match when={props.step === "blocked"}>
        <CircleX />
      </Match>
      <Match when={props.step === "snoozed"}>
        <BellOff />
      </Match>
      <Match when={props.step === "expired"}>
        <Clock3 />
      </Match>
    </Switch>
  );
}

function SnoozeMenu(props: {
  mount: HTMLElement | undefined;
  disabled: boolean;
  onSnooze: (snooze: ExtensionSignInSnooze) => void;
}) {
  const { t } = useText();
  return (
    <DropdownMenu.Root placement="top-start" gutter={4} modal={false}>
      <DropdownMenu.Trigger
        class={`${buttonVariants({ variant: "ghost" })} extension-sign-in-snooze`}
        disabled={props.disabled}
      >
        <BellOff aria-hidden="true" />
        {t("account.extensionSignIn.snooze")}
        <ChevronDown aria-hidden="true" />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal mount={props.mount ?? document.body}>
        <DropdownMenu.Content>
          <For each={SNOOZE_CHOICES}>
            {(choice) => (
              <DropdownMenu.Item onSelect={() => props.onSnooze(choice.snooze)}>{t(choice.label)}</DropdownMenu.Item>
            )}
          </For>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

export function ExtensionSignInPrompt(props: { calls: ExtensionSignInPromptCalls; email: string; reloadKey: unknown }) {
  const { t, format, errorMessage } = useText();
  const [state, setState] = createStore<PromptState>({
    requests: [],
    closed: [],
    result: null,
    busy: null,
    error: null,
  });
  const [dialog, setDialog] = createSignal<HTMLElement>();
  const [expiries, setExpiries] = createSignal(0);
  let denyButton: HTMLButtonElement | undefined;

  const shown = createMemo(
    () => state.result?.request ?? state.requests.find((request) => !state.closed.includes(request.id)) ?? null,
  );
  const step = (): Step => state.result?.step ?? "pending";
  const busy = () => state.busy !== null;
  const denyDisabled = () => state.busy !== null && state.busy !== "deny";
  const snoozedUntil = () => state.result?.snoozedUntil ?? null;

  const reload = (calls: ExtensionSignInPromptCalls = props.calls) =>
    calls
      .list()
      .then((listed) => {
        setState((draft) => {
          draft.requests = [...listed.requests];
        });
        return listed;
      })
      .catch(() => {
        const now = Date.now();
        setState((draft) => {
          draft.requests = draft.requests.filter((request) => request.expiresAt > now);
        });
        return null;
      });

  createEffect(
    () => [props.reloadKey, expiries(), props.calls] as const,
    ([, , calls]) => {
      void reload(calls);
    },
  );

  createEffect(
    () => (state.result ? null : (shown()?.expiresAt ?? null)),
    (expiresAt) => {
      if (expiresAt === null) return;
      const timer = setTimeout(() => setExpiries((count) => count + 1), Math.max(0, expiresAt - Date.now()) + 1_000);
      return () => clearTimeout(timer);
    },
  );

  function dismiss(request: ExtensionSignInRequest): void {
    setState((draft) => {
      draft.closed = [...draft.closed, request.id];
      draft.requests = draft.requests.filter((item) => item.id !== request.id);
      draft.result = null;
      draft.busy = null;
      draft.error = null;
    });
  }

  function close(): void {
    const request = shown();
    if (!request || state.busy) return;
    dismiss(request);
  }

  function begin(busy: Busy): void {
    setState((draft) => {
      draft.busy = busy;
      draft.error = null;
    });
  }

  function finish(result: Result | null, error: string | null = null): void {
    setState((draft) => {
      draft.busy = null;
      draft.error = error;
      if (result) draft.result = result;
    });
  }

  async function failed(request: ExtensionSignInRequest, error: unknown): Promise<void> {
    const listed = await reload();
    const stillListed = listed?.requests.some((item) => item.id === request.id) ?? true;
    if (stillListed) finish(null, errorMessage(error, t("account.extensionSignIn.failed")));
    else if (request.expiresAt > Date.now()) dismiss(request);
    else finish({ request, step: "expired", snoozedUntil: null });
  }

  async function pick(request: ExtensionSignInRequest, number: number): Promise<void> {
    if (state.busy || state.result) return;
    begin("answer");
    try {
      const answer = await props.calls.answer(request.id, number);
      finish({ request, step: answer.status, snoozedUntil: null });
    } catch (error) {
      await failed(request, error);
    }
  }

  async function deny(request: ExtensionSignInRequest, snooze: ExtensionSignInSnooze | null): Promise<void> {
    if (state.busy || state.result) return;
    begin(snooze ? "snooze" : "deny");
    try {
      const denial = await props.calls.deny(request.id, snooze);
      if (snooze) {
        finish({ request, step: "snoozed", snoozedUntil: denial.snoozedUntil });
        return;
      }
      dismiss(request);
    } catch (error) {
      await failed(request, error);
    }
  }

  async function undo(): Promise<void> {
    const request = shown();
    if (!request || state.busy) return;
    begin("undo");
    try {
      await props.calls.unsnooze();
      dismiss(request);
    } catch (error) {
      finish(null, errorMessage(error, t("settings.profile.extensionSignIn.failed")));
    }
  }

  const pendingBody = (request: ExtensionSignInRequest) => {
    const platform = EXTENSION_SIGN_IN_PLATFORM_NAMES[request.platform];
    return platform
      ? t("account.extensionSignIn.pendingBody", { platform, email: props.email })
      : t("account.extensionSignIn.pendingBodyUnknown", { email: props.email });
  };

  const snoozedBody = (snoozedUntil: number | null) =>
    snoozedUntil === null || isExtensionSignInSnoozedForever(snoozedUntil)
      ? t("account.extensionSignIn.snoozedBodyOff")
      : t("account.extensionSignIn.snoozedBody", {
          time: format.date(snoozedUntil, { weekday: "short", hour: "numeric", minute: "2-digit" }),
        });

  return (
    <Show when={shown()}>
      {(request) => (
        <AlertDialog.Root open onOpenChange={(open) => !open && close()}>
          <AlertDialog.Portal>
            <AlertDialog.Overlay class="ui-confirm-dialog-overlay">
              <AlertDialog.Content
                ref={setDialog}
                class={`ui-confirm-dialog extension-sign-in-dialog is-${step()}`}
                data-tone="default"
                onOpenAutoFocus={(event) => {
                  event.preventDefault();
                  denyButton?.focus({ preventScroll: true });
                }}
              >
                <div class="ui-confirm-dialog-main">
                  <span class="ui-confirm-dialog-icon" aria-hidden="true">
                    <StepIcon step={step()} />
                  </span>
                  <div class="ui-confirm-dialog-content">
                    <AlertDialog.Title as="h2" class="ui-confirm-dialog-title">
                      {t(TITLES[step()])}
                    </AlertDialog.Title>
                    <div class="ui-confirm-dialog-body extension-sign-in-body">
                      <Switch>
                        <Match when={step() === "pending"}>
                          <p class="extension-sign-in-text">{pendingBody(request())}</p>
                          <fieldset class="extension-sign-in-numbers" aria-label={t("account.extensionSignIn.numbers")}>
                            <For each={request().choices}>
                              {(value) => (
                                <Button
                                  variant="outline"
                                  class="extension-sign-in-number"
                                  disabled={busy()}
                                  onClick={() => void pick(request(), value)}
                                >
                                  {value}
                                </Button>
                              )}
                            </For>
                          </fieldset>
                        </Match>
                        <Match when={step() === "approved"}>
                          <p class="extension-sign-in-text">
                            {t("account.extensionSignIn.approvedBody", { email: props.email })}
                          </p>
                        </Match>
                        <Match when={step() === "blocked"}>
                          <p class="extension-sign-in-text">{t("account.extensionSignIn.blockedBody")}</p>
                        </Match>
                        <Match when={step() === "snoozed"}>
                          <p class="extension-sign-in-text">{snoozedBody(snoozedUntil())}</p>
                        </Match>
                        <Match when={step() === "expired"}>
                          <p class="extension-sign-in-text">{t("account.extensionSignIn.expiredBody")}</p>
                        </Match>
                      </Switch>
                      <Show when={state.error}>
                        {(message) => (
                          <Alert tone="danger" report={false} role="alert" class="ui-confirm-dialog-error">
                            <AlertIcon>
                              <TriangleAlert />
                            </AlertIcon>
                            <AlertContent>
                              <AlertDescription>{message()}</AlertDescription>
                            </AlertContent>
                          </Alert>
                        )}
                      </Show>
                    </div>
                  </div>
                </div>
                <footer class="ui-confirm-dialog-actions">
                  <Show
                    when={step() === "pending"}
                    fallback={
                      <>
                        <Show when={step() === "snoozed"}>
                          <Button variant="ghost" loading={state.busy === "undo"} onClick={() => void undo()}>
                            {t("account.extensionSignIn.undo")}
                          </Button>
                        </Show>
                        <Button disabled={busy()} onClick={close}>
                          {t("common.done")}
                        </Button>
                      </>
                    }
                  >
                    <SnoozeMenu
                      mount={dialog()}
                      disabled={busy()}
                      onSnooze={(snooze) => void deny(request(), snooze)}
                    />
                    <Button
                      ref={(element: HTMLButtonElement) => {
                        denyButton = element;
                      }}
                      variant="ghost"
                      disabled={denyDisabled()}
                      loading={state.busy === "deny"}
                      onClick={() => void deny(request(), null)}
                    >
                      {t("account.extensionSignIn.deny")}
                    </Button>
                  </Show>
                </footer>
              </AlertDialog.Content>
            </AlertDialog.Overlay>
          </AlertDialog.Portal>
        </AlertDialog.Root>
      )}
    </Show>
  );
}
