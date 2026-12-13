import { AppLogo, ProviderLogo } from "@openbot/brand";
import { agentProviderDescriptor } from "@openbot/contracts/agent-providers";
import type {
  AgentProviderId,
  AgentProviderState,
  AgentProviderStatus,
  CustomProviderSummary,
  ProviderAccountPool,
  ProviderApiKeyStatus,
  ProviderRuntimeStatus,
} from "@openbot/contracts/ipc";
import {
  Badge,
  Button,
  buttonVariants,
  Check,
  ChevronDown,
  CircleAlert,
  Copy,
  DropdownMenu,
  Ellipsis,
  Globe2,
  IconButton,
  Input,
  KeyRound,
  Link,
  Progress,
  RefreshCw,
  RotateCcw,
  SlidersHorizontal,
  Smartphone,
  Spinner,
  Switch,
  UserRoundPlus,
  X,
} from "@openbot/ui";
import type { JSX } from "@solidjs/web";
import { createEffect, createSignal, createStore, createUniqueId, For, Show } from "solid-js";
import { useText } from "../text";
import { MoreProvidersDialog } from "./MoreProvidersDialog";
import { ProviderAccountList } from "./ProviderAccountList";
import { hasKeyAccounts, type ProviderAccountActions, type ProviderPickerAccount } from "./provider-accounts";
import {
  createProviderRow,
  customEngineDownloadAction,
  PROVIDER_ACTION_LABEL,
  PROVIDER_ACTION_TEXT,
  type ProviderAction,
  type ProviderRow,
  providerAction,
  providerStatusLabel,
  providerStatusVariant,
  runtimeStoreAction,
  servesCustomProvider,
  showProviderInUse,
} from "./provider-row";
import { SwapLabel } from "./SwapLabel";

export type ProviderConnectKind = "browser" | "dialog";

export type ProviderAlternativeSignIn = "code" | "address";

export interface ProviderConnection {
  connectKind: (provider: AgentProviderId) => ProviderConnectKind | null;
  alternativeKind: (provider: AgentProviderId) => ProviderAlternativeSignIn | null;
  connect: (provider: AgentProviderId) => void | Promise<void>;
  alternative: (provider: AgentProviderId) => void;
  mainlandChinaSite?: (provider: AgentProviderId) => string | null;
  connectInMainlandChina?: (provider: AgentProviderId) => Promise<void>;
}

export interface ProviderPickerOption {
  id: AgentProviderId;
  name: string;
  state: AgentProviderState;
  description?: string | null;
  message?: string | null | undefined;
  email?: string | null | undefined;
  connectionState?: "connecting" | undefined;
  signInPending?: boolean | undefined;
  checkError?: string | null | undefined;
  restartPending?: boolean | undefined;
  endpointsWaitFor?: readonly string[] | undefined;
  runtimeStatus?: ProviderRuntimeStatus | undefined;
  cliSource?: AgentProviderStatus["cliSource"];
  otherCliVersion?: string | undefined;
  incompleteCliVersion?: string | undefined;
  keyStatus?: ProviderApiKeyStatus | undefined;
  freeModels?: boolean;
  availableVersion?: string | null;
  lastError?: string | null | undefined;
  diagnostics?: string | undefined;
  off?: boolean | undefined;
  usedBy?: readonly string[] | undefined;
  accounts?: readonly ProviderPickerAccount[] | undefined;
  accountPool?: ProviderAccountPool | undefined;
}

export interface ProviderPickerProps {
  value: AgentProviderId | null;
  options: ProviderPickerOption[];
  ariaLabel: string;
  label?: string | undefined;
  hint?: string | undefined;
  embedded?: boolean;
  disabled?: boolean | undefined;
  allowUnavailableSelection?: boolean;
  focusFirst?: boolean;
  refreshingProviders?: boolean | undefined;
  connection?: ProviderConnection | undefined;
  onCancelProviderSignIn?: ((provider: AgentProviderId) => void | Promise<void>) | undefined;
  onDownloadProvider?: ((provider: AgentProviderId) => void | Promise<void>) | undefined;
  onCancelProviderDownload?: ((provider: AgentProviderId) => void | Promise<void>) | undefined;
  onUpdateProvider?: ((provider: AgentProviderId) => void | Promise<void>) | undefined;
  onRestartProvider?: ((provider: AgentProviderId) => void | Promise<void>) | undefined;
  onCancelProviderRestart?: ((provider: AgentProviderId) => void | Promise<void>) | undefined;
  onSetProviderOn?: ((provider: AgentProviderId, on: boolean) => void | Promise<void>) | undefined;
  onInstallProvider?: ((provider: AgentProviderId) => void | Promise<void>) | undefined;
  onSignInProvider?: ((provider: AgentProviderId) => void | Promise<void>) | undefined;
  accountActions?: ProviderAccountActions | undefined;
  menuMount?: HTMLElement | undefined;
  onRefreshProviders?: (() => void | Promise<void>) | undefined;
  onAddCustomProvider?: (() => void) | undefined;
  customProviders?: readonly CustomProviderSummary[] | undefined;
  customSelected?: boolean;
  onSelectCustomProvider?: (() => void) | undefined;
  onManageCustomProviders?: (() => void) | undefined;
  moreProviders?: readonly ProviderPickerOption[] | undefined;
  customInMore?: boolean;
  customEngine?: ProviderPickerOption | undefined;
  onboarding?: boolean;
  onChooseMoreProvider?: ((provider: AgentProviderId) => void) | undefined;
  onChooseMoreCustom?: (() => void) | undefined;
  detected?: JSX.Element;
  onChange: (provider: AgentProviderId) => void;
}

export function ProviderPicker(props: ProviderPickerProps) {
  const { t, format, sourceText, errorMessage } = useText();
  const inputs = new Set<HTMLInputElement>();
  const inputFor = (provider: AgentProviderId) =>
    [...inputs].find((input) => input.isConnected && input.value === provider);
  let moreButton: HTMLButtonElement | undefined;
  const pickerId = createUniqueId();
  const addCustomId = `${pickerId}-custom`;
  const customRadioId = `${pickerId}-custom-radio`;
  const openCode = () => props.customEngine ?? props.options.find((option) => option.id === "opencode");
  const customReady = () => servesCustomProvider(openCode());
  const endpointCount = () => props.customProviders?.length ?? 0;
  const endpointCountLabel = () => t("provider.endpointCount", { count: endpointCount() });
  const countManageable = () => endpointCount() > 0 && Boolean(props.onManageCustomProviders);
  const customSelectable = () => Boolean(props.onSelectCustomProvider) && endpointCount() > 0;
  const checkedProvider = () => (customSelectable() && props.customSelected ? null : props.value);
  const moreProviders = () => props.moreProviders ?? [];
  const moreOffered = () => moreProviders().length > 0 || Boolean(props.customInMore);
  const [moreDialog, setMoreDialog] = createSignal<"unseen" | "open" | "closed">("unseen");
  const openMore = () => setMoreDialog("open");
  const showFreeHand = () => props.onboarding && !props.options.some((option) => option.email);
  let moreChoice: AgentProviderId | "custom" | null = null;
  let focused = false;
  const [useChanges, setUseChanges] = createStore<
    Partial<Record<AgentProviderId, { pending: boolean; error: string | null }>>
  >({});
  async function setProviderOn(provider: AgentProviderId, on: boolean) {
    if (useChanges[provider]?.pending) return;
    setUseChanges((state) => {
      state[provider] = { pending: true, error: null };
    });
    try {
      await props.onSetProviderOn?.(provider, on);
    } catch (error) {
      setUseChanges((state) => {
        state[provider] = { pending: false, error: errorMessage(error, t("error.provider.useChangeFailed")) };
      });
      return;
    }
    setUseChanges((state) => {
      state[provider] = { pending: false, error: null };
    });
  }
  const customRow = (engine: () => ProviderPickerOption) => (
    <div
      class={[
        "provider-picker-option",
        "provider-picker-option-custom",
        {
          "provider-picker-option-selected": customSelectable() && Boolean(props.customSelected),
          "provider-picker-option-unavailable": !customReady(),
        },
      ]}
    >
      <label
        for={customSelectable() ? customRadioId : customReady() ? addCustomId : undefined}
        class="provider-picker-option-selection"
      >
        <Show when={customSelectable()}>
          <Input
            id={customRadioId}
            type="radio"
            name={props.ariaLabel}
            value="custom"
            checked={Boolean(props.customSelected)}
            disabled={props.disabled || (!props.allowUnavailableSelection && !customReady())}
            onChange={() => props.onSelectCustomProvider?.()}
          />
        </Show>
        <SlidersHorizontal class="provider-picker-custom-mark" aria-hidden="true" />
        <span class="provider-picker-identity">
          <span class="provider-picker-name">{t("provider.custom.name")}</span>
          <small class="provider-picker-email">{t("provider.custom.description")}</small>
        </span>
        <span class="provider-picker-state">
          <Show when={endpointCount() > 0 && !countManageable()}>
            <Badge class="provider-picker-custom-count" variant="secondary">
              {endpointCountLabel()}
            </Badge>
          </Show>
          <Show when={!customReady()}>
            <Badge
              class={`provider-picker-status provider-picker-status-${engine().state}`}
              variant={providerStatusVariant(engine().state)}
            >
              {providerStatusLabel(t, format, engine().state)}
            </Badge>
          </Show>
        </span>
      </label>
      <div class="provider-picker-actions">
        <Show when={countManageable()}>
          <Button
            type="button"
            variant="ghost"
            size="xs"
            class="provider-picker-custom-count"
            aria-label={t("provider.manageEndpoints", { count: endpointCount() })}
            disabled={props.disabled}
            onClick={() => props.onManageCustomProviders?.()}
          >
            {endpointCountLabel()}
          </Button>
        </Show>
        <Show when={customReady() && props.onAddCustomProvider}>
          <Button
            id={addCustomId}
            type="button"
            variant="outline"
            size="xs"
            class="provider-picker-install"
            aria-label={t("provider.custom.addLabel")}
            disabled={props.disabled || props.refreshingProviders}
            onClick={() => props.onAddCustomProvider?.()}
          >
            {t("common.add")}
          </Button>
        </Show>
        <Show
          when={(() => {
            if (!props.onDownloadProvider && !props.onCancelProviderDownload) return undefined;
            if (customReady()) return undefined;
            return customEngineDownloadAction(engine());
          })()}
        >
          {(action) => (
            <Button
              type="button"
              variant={action() === "download" ? "default" : "outline"}
              size="xs"
              class="provider-picker-install"
              aria-label={t(PROVIDER_ACTION_LABEL[action()], { name: engine().name })}
              disabled={props.disabled || (props.refreshingProviders && !runtimeStoreAction(action()))}
              onClick={() => {
                if (action() === "cancel") {
                  void props.onCancelProviderDownload?.(engine().id);
                } else {
                  void props.onDownloadProvider?.(engine().id);
                }
              }}
            >
              {t(PROVIDER_ACTION_TEXT[action()])}
            </Button>
          )}
        </Show>
        <Show
          when={
            !engine().runtimeStatus &&
            engine().state === "not-installed" &&
            agentProviderDescriptor(engine().id).installGuideLink !== null &&
            props.onInstallProvider
          }
        >
          <Button
            type="button"
            variant="outline"
            size="xs"
            class="provider-picker-install"
            aria-label={t("provider.custom.installLabel")}
            disabled={props.disabled || props.refreshingProviders}
            onClick={() => void props.onInstallProvider?.(engine().id)}
          >
            {t("provider.action.install")}
          </Button>
        </Show>
      </div>
    </div>
  );

  createEffect(
    () => ({
      focusFirst: props.focusFirst,
      options: props.options,
      allowUnavailableSelection: props.allowUnavailableSelection,
    }),
    ({ focusFirst, options, allowUnavailableSelection }) => {
      if (!focusFirst || focused) return;
      const first =
        options.find((option) => option.state === "available" && !option.off) ??
        (allowUnavailableSelection ? options.find((option) => !option.off) : undefined);
      const input = first ? inputFor(first.id) : undefined;
      if (!input) return;
      focused = true;
      input.focus();
    },
  );

  return (
    <div
      class={[
        "provider-picker",
        {
          "provider-picker-standalone": !props.embedded,
          "provider-picker-setup": props.onboarding,
          "provider-picker-embedded": Boolean(props.embedded),
        },
      ]}
    >
      <Show when={props.label || props.onRefreshProviders}>
        <div class="provider-picker-heading">
          <Show when={props.label}>{(label) => <div class="provider-picker-label">{label()}</div>}</Show>
          <Show when={props.onRefreshProviders}>
            <Button
              type="button"
              variant="ghost"
              size="xs"
              class="provider-picker-refresh"
              aria-label={props.refreshingProviders ? t("provider.refreshingLabel") : t("provider.refreshLabel")}
              loading={props.refreshingProviders}
              loadingLabel={t("provider.refreshing")}
              disabled={props.disabled}
              onClick={() => void props.onRefreshProviders?.()}
            >
              <RefreshCw size={14} aria-hidden="true" />
              {t("provider.refresh")}
            </Button>
          </Show>
        </div>
      </Show>
      <div class="provider-picker-list">
        <div role="radiogroup" aria-label={props.ariaLabel}>
          <For each={props.options} keyed={(option) => option.id}>
            {(option) => {
              const row = createProviderRow(option, props);
              const {
                state,
                runtimeStatus,
                connecting,
                available,
                off,
                updatable,
                version,
                visualState,
                alternative,
                mainlandChinaSite,
                connectInMainlandChina,
                connectOptional,
                runtimeAction,
                browserConnect,
                keyConnect,
                codeFallbackOffered,
                signInAlternative,
                connectError,
                connect,
                runAction,
                cancelSignIn,
                signingIn,
                hostSignInHint,
                statusMessage,
                updateOffered,
                restartOffered,
                diagnosticsOffered,
                accountsOffered,
                accountError,
                addAccount,
                accountCodeOffered,
                addAccountWithCode,
                installOffered,
                signInOffered,
                apiKeyOffered,
                freeKey,
              } = row;
              const action = () => {
                if (runtimeStatus()) return runtimeAction();
                if (browserConnect() || keyConnect()) return providerAction(state(), connecting());
                return undefined;
              };
              const menuAction = () => {
                const current = action();
                if (!props.onboarding) return undefined;
                if (current === "reconnect" || current === "restart" || connectOptional()) return current;
                return undefined;
              };
              const primaryAction = () => {
                const current = action();
                if (menuAction() || (props.onboarding && current === "cancel")) return undefined;
                return current;
              };
              const retry = () =>
                props.onboarding &&
                (primaryAction() === "retry" || (primaryAction() === "connect" && state() === "error"));
              const run = (current: ProviderAction) => {
                if (props.onboarding && (current === "download" || current === "retry")) props.onChange(option().id);
                if (runtimeStatus()) runAction(current);
                else connect();
              };
              const fallback = () =>
                codeFallbackOffered() || (props.onboarding && signingIn() && alternative() !== null);
              const fallbackText = () => {
                if (alternative() === "address") return t("provider.action.pasteAddress");
                return props.onboarding ? t("onboarding.provider.useCode") : t("provider.action.signInWithCode");
              };
              const fallbackLabel = () => {
                const name = option().name;
                if (props.onboarding) return `${fallbackText()} — ${name}`;
                return t(alternative() === "address" ? "provider.aria.addressFallback" : "provider.aria.codeFallback", {
                  name,
                });
              };
              const menuAlternative = () => (props.onboarding && fallback() ? null : alternative());
              const actionsMenu = () =>
                menuAction() !== undefined ||
                (props.onboarding && (apiKeyOffered() || signInOffered())) ||
                menuAlternative() !== null ||
                mainlandChinaSite() !== null ||
                (accountCodeOffered() && !hasKeyAccounts(option().id)) ||
                updateOffered() ||
                restartOffered() ||
                diagnosticsOffered();
              const split = () => props.onboarding && primaryAction() === "connect" && !retry() && actionsMenu();
              const menuClass = () =>
                split()
                  ? `${buttonVariants({ variant: "default", size: "icon-xs" })} provider-picker-connect provider-setup-methods`
                  : `${buttonVariants({ variant: "ghost", size: "icon-sm" })} ui-icon-button`;
              const free = () => props.onboarding && option().freeModels && !option().email;
              const freeHand = () => free() && showFreeHand();
              const inputId = () => `${pickerId}-${option().id}`;
              const checked = () => !off() && checkedProvider() === option().id;
              const listedAccounts = () => {
                const accounts = option().accounts ?? [];
                return props.accountActions && accounts.length > 1 && !off() ? accounts : null;
              };
              return (
                <div
                  class={[
                    "provider-picker-option",
                    {
                      "provider-picker-option-selected": checked(),
                      "provider-picker-option-unavailable": !available() || off(),
                      "provider-picker-option-runtime": Boolean(runtimeStatus()),
                      "provider-picker-option-selectable-unavailable":
                        !available() && !off() && Boolean(props.allowUnavailableSelection),
                      "provider-picker-option-with-callout": freeHand(),
                    },
                  ]}
                  title={!off() && option().message ? sourceText(option().message ?? "") : undefined}
                >
                  <Show when={freeHand()}>
                    <ProviderHand side="free" disabled={props.disabled} onPress={() => props.onChange(option().id)} />
                  </Show>
                  <label for={inputId()} class="provider-picker-option-selection">
                    <Input
                      id={inputId()}
                      ref={(element) => inputs.add(element)}
                      type="radio"
                      name={props.ariaLabel}
                      value={option().id}
                      checked={checked()}
                      disabled={props.disabled || off() || (!props.allowUnavailableSelection && !available())}
                      onChange={() => props.onChange(option().id)}
                    />
                    <Show when={free()} fallback={<ProviderLogo provider={option().id} class="provider-picker-logo" />}>
                      <AppLogo variant="production" class="provider-picker-logo" />
                    </Show>
                    <span class="provider-picker-identity">
                      <span class="provider-picker-name">
                        {option().name}
                        <Show when={props.onboarding && available() && !free() && !connecting()}>
                          <Check class="provider-setup-connected" aria-hidden="true" />
                          <span class="sr-only"> {t("provider.status.connected")}</span>
                        </Show>
                      </span>
                      <Show when={props.onboarding}>
                        <SetupDetail option={option()} row={row} />
                      </Show>
                      <Show when={!props.onboarding}>
                        <Show
                          when={
                            listedAccounts()
                              ? t("provider.account.count", { count: listedAccounts()?.length ?? 0 })
                              : (option().email ?? option().description)
                          }
                        >
                          {(detail) => <small class="provider-picker-email">{detail()}</small>}
                        </Show>
                      </Show>
                      <Show when={off() ? undefined : option().checkError}>
                        {(checkError) => <small class="provider-picker-check-error">{sourceText(checkError())}</small>}
                      </Show>
                      <Show
                        when={!off() && option().lastError !== option().checkError ? option().lastError : undefined}
                      >
                        {(lastError) => (
                          <small class="provider-picker-check-error" title={sourceText(lastError())}>
                            {t("provider.lastError", { detail: sourceText(lastError()) })}
                          </small>
                        )}
                      </Show>
                      <Show when={!off() && option().restartPending}>
                        <small class="provider-picker-email" role="status">
                          {t("provider.restartPending")}
                        </small>
                      </Show>
                      <Show when={hostSignInHint()}>
                        <small class="provider-picker-email" role="status">
                          {t("provider.gemini.hostSignIn")}
                        </small>
                      </Show>
                      <Show when={!props.onboarding && (connectError() ?? statusMessage())}>
                        {(message) => (
                          <small
                            class={[
                              "provider-picker-status-message",
                              state() === "error" || runtimeStatus()?.phase === "download-error" || connectError()
                                ? "provider-picker-check-error"
                                : "provider-picker-email",
                            ]}
                          >
                            {sourceText(message())}
                          </small>
                        )}
                      </Show>
                      <Show when={!props.onboarding && !off() && signingIn()}>
                        <small class="provider-picker-email" role="status">
                          {t("provider.connecting.browserHint")}
                        </small>
                      </Show>
                    </span>
                    <Show when={!props.onboarding}>
                      <span class="provider-picker-state">
                        <Show
                          when={!off()}
                          fallback={
                            <Badge class="provider-picker-status provider-picker-status-off" variant="secondary">
                              {t("provider.status.off")}
                            </Badge>
                          }
                        >
                          <Show when={version()}>
                            {(installed) => <small class="provider-picker-version">{installed()}</small>}
                          </Show>
                          <Show when={freeKey()}>
                            <Badge class="provider-picker-status provider-picker-key-status" variant="secondary">
                              {t("provider.key.free")}
                            </Badge>
                          </Show>
                          <Show when={runtimeStatus()?.phase !== "not-downloaded" || updatable()}>
                            <Badge
                              class={`provider-picker-status provider-picker-status-${visualState()}`}
                              variant={providerStatusVariant(visualState())}
                            >
                              {providerStatusLabel(t, format, state(), connecting(), runtimeStatus(), updatable())}
                            </Badge>
                          </Show>
                        </Show>
                      </span>
                    </Show>
                  </label>
                  <div class="provider-picker-actions">
                    <Show when={!off()}>
                      <Show when={accountsOffered() && !hasKeyAccounts(option().id)}>
                        <Button
                          type="button"
                          variant="outline"
                          size="xs"
                          class="provider-picker-install provider-picker-add-account"
                          aria-label={t("provider.account.addLabel", { name: option().name })}
                          disabled={props.disabled || props.refreshingProviders}
                          onClick={addAccount}
                        >
                          <UserRoundPlus aria-hidden="true" />
                          {t("provider.account.add")}
                        </Button>
                      </Show>
                      <Show
                        when={
                          props.onboarding &&
                          (runtimeStatus()?.phase === "downloading" || runtimeStatus()?.phase === "finishing")
                        }
                      >
                        <SetupProgress option={option()} />
                      </Show>
                      <Show when={fallback()}>
                        <Button
                          type="button"
                          variant="outline"
                          size="xs"
                          class="provider-picker-install"
                          aria-label={fallbackLabel()}
                          disabled={props.disabled || props.refreshingProviders}
                          onClick={signInAlternative}
                        >
                          {fallbackText()}
                        </Button>
                      </Show>
                      <Show when={primaryAction()}>
                        {(current) => (
                          <Button
                            type="button"
                            variant={
                              current() === "download" || (current() === "connect" && !connectOptional() && !retry())
                                ? "default"
                                : "outline"
                            }
                            size="xs"
                            class={[
                              connectOptional() || retry() ? "provider-picker-install" : providerActionClass(current()),
                              { "provider-setup-split": split() },
                            ]}
                            aria-label={
                              retry()
                                ? `${t("common.tryAgain")} — ${option().name}`
                                : t(PROVIDER_ACTION_LABEL[current()], { name: option().name })
                            }
                            aria-busy={!runtimeStatus() && connecting() ? "true" : undefined}
                            disabled={props.disabled || (props.refreshingProviders && !runtimeStoreAction(current()))}
                            onClick={() => run(current())}
                          >
                            <Show when={!runtimeStatus() && connecting()}>
                              <Spinner size="sm" />
                            </Show>
                            {t(retry() ? "common.tryAgain" : PROVIDER_ACTION_TEXT[current()])}
                          </Button>
                        )}
                      </Show>
                      <Show when={props.onboarding && action() === "cancel" && props.onCancelProviderDownload}>
                        <IconButton
                          variant="ghost"
                          label={t("provider.aria.cancel", { name: option().name })}
                          disabled={props.disabled}
                          onClick={() => runAction("cancel")}
                        >
                          <X />
                        </IconButton>
                      </Show>
                      <Show when={signingIn() && props.onCancelProviderSignIn}>
                        <Button
                          type="button"
                          variant="ghost"
                          size={props.onboarding ? "icon-sm" : "xs"}
                          class={{ "ui-icon-button": props.onboarding }}
                          aria-label={t("provider.aria.cancelSignIn", { name: option().name })}
                          disabled={props.disabled}
                          onClick={cancelSignIn}
                        >
                          <Show when={props.onboarding} fallback={t("common.cancel")}>
                            <X aria-hidden="true" />
                          </Show>
                        </Button>
                      </Show>
                      <Show when={installOffered()}>
                        <Button
                          type="button"
                          variant="outline"
                          size="xs"
                          class="provider-picker-install"
                          aria-label={t("provider.aria.install", { name: option().name })}
                          disabled={props.disabled || props.refreshingProviders}
                          onClick={() => void props.onInstallProvider?.(option().id)}
                        >
                          {t("provider.action.install")}
                        </Button>
                      </Show>
                      <Show when={!props.onboarding && signInOffered()}>
                        <Button
                          type="button"
                          variant="outline"
                          size="xs"
                          class="provider-picker-install"
                          aria-label={t("provider.aria.signIn", { name: option().name })}
                          disabled={props.disabled || props.refreshingProviders}
                          onClick={() => void props.onSignInProvider?.(option().id)}
                        >
                          {t("provider.action.signIn")}
                        </Button>
                      </Show>
                      <Show when={!props.onboarding && apiKeyOffered()}>
                        <Button
                          type="button"
                          variant="outline"
                          size="xs"
                          class="provider-picker-install"
                          aria-label={t("provider.aria.apiKey", { name: option().name })}
                          disabled={props.disabled || props.refreshingProviders}
                          onClick={() => void props.onSignInProvider?.(option().id)}
                        >
                          {t("provider.action.apiKey")}
                        </Button>
                      </Show>

                      <Show when={actionsMenu() && !(props.onboarding && signingIn() && props.onCancelProviderSignIn)}>
                        <DropdownMenu.Root placement="bottom-end" gutter={props.onboarding ? 10 : 4} modal={false}>
                          <DropdownMenu.Trigger
                            class={menuClass()}
                            aria-label={t("provider.aria.moreActions", { name: option().name })}
                            disabled={props.disabled || props.refreshingProviders}
                          >
                            <Show when={split()} fallback={<Ellipsis aria-hidden="true" />}>
                              <ChevronDown aria-hidden="true" />
                            </Show>
                          </DropdownMenu.Trigger>
                          <DropdownMenu.Portal mount={props.menuMount ?? document.body}>
                            <DropdownMenu.Content class={props.onboarding ? "provider-setup-menu" : undefined}>
                              <Show when={menuAction()}>
                                {(current) => (
                                  <DropdownMenu.Item onSelectAfterClose={() => run(current())}>
                                    <RotateCcw aria-hidden="true" />
                                    {t(PROVIDER_ACTION_TEXT[current()])}
                                  </DropdownMenu.Item>
                                )}
                              </Show>
                              <Show when={menuAlternative()}>
                                {(kind) => (
                                  <DropdownMenu.Item onSelectAfterClose={signInAlternative}>
                                    <Show when={kind() === "address"} fallback={<Smartphone aria-hidden="true" />}>
                                      <Link aria-hidden="true" />
                                    </Show>
                                    {t(
                                      kind() === "address"
                                        ? "provider.action.pasteAddress"
                                        : "provider.action.signInWithCode",
                                    )}
                                  </DropdownMenu.Item>
                                )}
                              </Show>
                              <Show when={props.onboarding && (apiKeyOffered() || signInOffered())}>
                                <DropdownMenu.Item
                                  onSelectAfterClose={() => void props.onSignInProvider?.(option().id)}
                                >
                                  <KeyRound aria-hidden="true" />
                                  {t(apiKeyOffered() ? "provider.action.apiKey" : "provider.action.signIn")}
                                </DropdownMenu.Item>
                              </Show>
                              <Show when={updateOffered()}>
                                <DropdownMenu.Item
                                  disabled={connecting()}
                                  onSelect={() => void props.onUpdateProvider?.(option().id)}
                                >
                                  <RefreshCw aria-hidden="true" />
                                  {updatable()
                                    ? t("provider.action.updateTo", { version: option().availableVersion ?? "" })
                                    : t("provider.action.checkForUpdates")}
                                </DropdownMenu.Item>
                              </Show>
                              <Show when={restartOffered()}>
                                <Show
                                  when={option().restartPending}
                                  fallback={
                                    <DropdownMenu.Item onSelect={() => void props.onRestartProvider?.(option().id)}>
                                      <RotateCcw aria-hidden="true" />
                                      {t("provider.action.restart")}
                                    </DropdownMenu.Item>
                                  }
                                >
                                  <DropdownMenu.Item onSelect={() => void props.onCancelProviderRestart?.(option().id)}>
                                    <X aria-hidden="true" />
                                    {t("provider.action.cancelRestart")}
                                  </DropdownMenu.Item>
                                </Show>
                              </Show>
                              <Show when={mainlandChinaSite()}>
                                {(site) => (
                                  <DropdownMenu.Item onSelect={connectInMainlandChina}>
                                    <Globe2 aria-hidden="true" />
                                    {t("provider.action.signInMainlandChina", { site: site() })}
                                  </DropdownMenu.Item>
                                )}
                              </Show>
                              <Show when={accountCodeOffered() && !hasKeyAccounts(option().id)}>
                                <DropdownMenu.Item onSelect={addAccountWithCode}>
                                  <Smartphone aria-hidden="true" />
                                  {t("provider.account.addWithCode")}
                                </DropdownMenu.Item>
                              </Show>
                              <Show when={diagnosticsOffered()}>
                                <DropdownMenu.Item
                                  onSelect={() => void navigator.clipboard.writeText(option().diagnostics ?? "")}
                                >
                                  <Copy aria-hidden="true" />
                                  {t("provider.action.copyDiagnostics")}
                                </DropdownMenu.Item>
                              </Show>
                            </DropdownMenu.Content>
                          </DropdownMenu.Portal>
                        </DropdownMenu.Root>
                      </Show>
                    </Show>
                    <Show when={props.onSetProviderOn}>
                      <Switch
                        size="sm"
                        class="provider-picker-use"
                        checked={!off()}
                        disabled={Boolean(
                          props.disabled || props.refreshingProviders || useChanges[option().id]?.pending,
                        )}
                        aria-busy={useChanges[option().id]?.pending ? "true" : "false"}
                        aria-label={t("provider.aria.use", { name: option().name })}
                        onChange={(on: boolean) => {
                          const usedBy = option().usedBy ?? [];
                          if (!on && usedBy.length > 0) {
                            showProviderInUse(t, usedBy, option().name);
                            return;
                          }
                          void setProviderOn(option().id, on);
                        }}
                      />
                    </Show>
                  </div>
                  <Show when={accountError()}>
                    {(message) => (
                      <small class="provider-picker-check-error provider-picker-used-by" role="alert">
                        {message()}
                      </small>
                    )}
                  </Show>
                  <Show when={listedAccounts()}>
                    {(accounts) => (
                      <Show when={props.accountActions}>
                        {(actions) => (
                          <ProviderAccountList
                            provider={option().id}
                            providerName={option().name}
                            accounts={accounts()}
                            actions={actions()}
                            disabled={props.disabled}
                            menuMount={props.menuMount}
                          />
                        )}
                      </Show>
                    )}
                  </Show>
                  <Show when={useChanges[option().id]?.error}>
                    {(message) => (
                      <small class="provider-picker-check-error provider-picker-used-by" role="alert">
                        {message()}
                      </small>
                    )}
                  </Show>
                </div>
              );
            }}
          </For>
          <Show when={customSelectable() && !props.customInMore ? openCode() : undefined}>
            {(engine) => customRow(engine)}
          </Show>
        </div>
        <Show when={!customSelectable() && props.onAddCustomProvider && !props.customInMore ? openCode() : undefined}>
          {(engine) => customRow(engine)}
        </Show>
      </div>
      {props.detected}
      <Show
        when={moreOffered()}
        fallback={<Show when={props.hint}>{(hint) => <p class="provider-picker-hint">{hint()}</p>}</Show>}
      >
        <div class="provider-picker-footer">
          <Show when={props.hint}>{(hint) => <p class="provider-picker-hint">{hint()}</p>}</Show>
          <Button
            type="button"
            variant="ghost"
            size="xs"
            class="provider-picker-refresh provider-picker-more"
            aria-haspopup="dialog"
            data-cuelume-tap="open"
            ref={(element: HTMLButtonElement) => {
              moreButton = element;
            }}
            disabled={props.disabled}
            onClick={openMore}
          >
            <Show when={moreProviders().length > 0}>
              <span class="provider-picker-logo-stack" aria-hidden="true">
                <For each={moreProviders().slice(0, 2)} keyed={false}>
                  {(option) => (
                    <span class="provider-picker-logo-stack-mark">
                      <ProviderLogo provider={option().id} class="provider-picker-logo" />
                    </span>
                  )}
                </For>
              </span>
            </Show>
            {t("onboarding.provider.more")}
          </Button>
          <Show when={props.onboarding && moreDialog() === "unseen"}>
            <ProviderHand side="more" disabled={props.disabled} onPress={openMore} />
          </Show>
        </div>
        <MoreProvidersDialog
          open={moreDialog() === "open"}
          onOpenChange={(open) => setMoreDialog(open ? "open" : "closed")}
          providers={moreProviders()}
          custom={Boolean(props.customInMore)}
          onChoose={(provider) => {
            moreChoice = provider;
            props.onChooseMoreProvider?.(provider);
          }}
          onChooseCustom={() => {
            moreChoice = "custom";
            props.onChooseMoreCustom?.();
          }}
          onCloseAutoFocus={(event) => {
            const choice = moreChoice;
            moreChoice = null;
            event.preventDefault();
            if (!choice || (choice === "custom" && !customReady())) moreButton?.focus();
            else if (choice !== "custom") inputFor(choice)?.focus();
          }}
        />
      </Show>
    </div>
  );
}

function providerActionClass(action: ProviderAction) {
  return action === "connect" ? "provider-picker-install provider-picker-connect" : "provider-picker-install";
}

function SetupDetail(props: { option: ProviderPickerOption; row: ProviderRow }) {
  const { t, sourceText } = useText();
  const runtime = props.row.runtimeStatus;
  const error = () => {
    const status = runtime();
    if (props.row.connectError()) return props.row.connectError();
    if (status?.phase === "download-error") {
      return status.message ? sourceText(status.message) : t("provider.status.setupFailed");
    }
    if (props.row.state() !== "error" || props.row.connecting() || !props.row.runtimeReady()) return;
    if (props.option.checkError) return;
    const message = props.row.statusMessage();
    return message ? sourceText(message) : t("provider.status.unavailable");
  };
  const pending = () => {
    const status = runtime();
    if (status?.phase === "finishing") return t("onboarding.provider.installing");
    if (status?.phase === "downloading" && status.message) return sourceText(status.message);
    if (props.row.signingIn()) return t("onboarding.provider.waiting");
    if (props.row.connecting()) return t("provider.status.connecting");
    if (props.option.state === "checking" && props.row.runtimeReady()) return t("provider.status.checking");
    return undefined;
  };
  const detail = () => {
    const status = error() ?? pending();
    if (status) return status;
    if (!props.row.runtimeReady()) return props.option.description;
    if (props.option.state === "outdated") return t("provider.status.updateRequired");
    if (props.row.updatable()) return t("provider.status.updateAvailable");
    const message = props.row.statusMessage();
    const canConnect = props.row.connectKind() || props.row.keyConnect() || props.row.connectOptional();
    if (message && (!canConnect || message !== agentProviderDescriptor(props.option.id).signInMessage)) {
      return sourceText(message);
    }
    return props.option.email ?? props.option.description ?? props.row.version();
  };
  return (
    <Show when={detail()}>
      <small
        class="provider-picker-email provider-setup-detail"
        aria-live="polite"
        title={detail() ?? undefined}
        data-pending={!error() && Boolean(pending())}
      >
        <Show when={error()}>
          <CircleAlert aria-hidden="true" />
        </Show>
        {detail()}
      </small>
    </Show>
  );
}

function SetupProgress(props: { option: ProviderPickerOption }) {
  const { t, format } = useText();
  const progress = () => {
    const status = props.option.runtimeStatus;
    if (!status || status.progress === null || (status.message && status.progress === 0)) return undefined;
    return Math.round(Math.max(0, Math.min(100, status.progress)));
  };
  const label = () =>
    props.option.runtimeStatus?.phase === "finishing"
      ? t("onboarding.provider.installing")
      : t("provider.picker.download", { name: props.option.name });
  return (
    <div class="provider-setup-progress" data-installing={props.option.runtimeStatus?.phase === "finishing"}>
      <Progress value={progress()} indeterminate={progress() === undefined} aria-label={label()} />
      <span class="provider-setup-percent" aria-hidden="true">
        <Show when={progress() !== undefined}>
          <SwapLabel text={format.percent((progress() ?? 0) / 100)} />
        </Show>
      </span>
    </div>
  );
}

function ProviderHand(props: { side: "free" | "more"; disabled: boolean | undefined; onPress: () => void }) {
  const { t } = useText();
  const more = () => props.side === "more";
  const popup = (): "dialog" | undefined => (more() ? "dialog" : undefined);
  return (
    <span class={`provider-hand provider-hand-${props.side}`}>
      <Button
        type="button"
        variant="ghost"
        class="provider-hand-button"
        aria-haspopup={popup()}
        disabled={props.disabled}
        onClick={props.onPress}
      >
        <span class="provider-hand-label">
          <span class="provider-hand-title">
            {t(more() ? "onboarding.provider.moreTitle" : "onboarding.provider.tryFree")}
          </span>
          <span class="provider-hand-detail">
            {t(more() ? "onboarding.provider.moreDetail" : "onboarding.provider.noSignIn")}
          </span>
        </span>
      </Button>
    </span>
  );
}
