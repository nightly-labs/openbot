import {
  AGENT_REASONING_EFFORTS,
  type AgentProviderId,
  type AgentReasoningEffort,
  type AgentStatus,
  type BrowserUltrafastProviderKind,
  type BrowserUltrafastSettings,
  type BrowserUltrafastTestResult,
  type BrowserUltrafastTextSource,
  type ClientAgentModelOption,
  type CustomAgentSummary,
  type CustomProviderSummary,
  DEFAULT_BROWSER_ULTRAFAST_TEXT_SOURCE,
  DEFAULT_BROWSER_ULTRAFAST_TYPESAFE_BASE_URL,
  DEFAULT_BROWSER_ULTRAFAST_TYPESAFE_MODEL,
  isAgentProvider,
  type OpenBotDesktopApi,
  type UpdateBrowserUltrafastSettingsInput,
} from "@openbot/contracts/ipc";
import {
  Button,
  Input,
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
  SettingsSection,
  Switch,
  Text,
} from "@openbot/ui";
import { ProviderModelPicker } from "@openbot/ui/components/ProviderModelPicker";
import { useText } from "@openbot/ui/text";
import { createEffect, createStore, Show, untrack } from "solid-js";

export type BrowserUltrafastCalls = Pick<
  OpenBotDesktopApi["hostAdmin"],
  "getBrowserUltrafastSettings" | "updateBrowserUltrafastSettings" | "testBrowserUltrafastSettings"
>;

export interface BrowserUltrafastTextHelperModels {
  readonly modelOptions: readonly ClientAgentModelOption[];
  readonly agentStatus: AgentStatus;
  readonly customProviders?: readonly CustomProviderSummary[] | undefined;
  readonly customAgents?: readonly CustomAgentSummary[] | undefined;
}

export interface ServerBrowserUltrafastOptions {
  calls?: BrowserUltrafastCalls;
  textHelperModels?: BrowserUltrafastTextHelperModels | undefined;
}

type ApiKeyField = "typesafeApiKey" | "fallbackApiKey" | "textApiKey";

interface UltrafastDraft {
  provider: BrowserUltrafastProviderKind;
  typesafeApiKey: string;
  typesafeModel: string;
  typesafeBaseUrl: string;
  fallbackBaseUrl: string;
  fallbackModel: string;
  fallbackApiKey: string;
  textSource: BrowserUltrafastTextSource;
  textProvider: AgentProviderId | null;
  textProviderModel: string;
  textProviderAccountId: string | null;
  textProviderReasoningEffort: AgentReasoningEffort | null;
  textBaseUrl: string;
  textModel: string;
  textApiKey: string;
}

interface UltrafastState {
  settings: BrowserUltrafastSettings | null;
  draft: UltrafastDraft;
  localOnly: boolean;
  loadError: string | null;
  saving: boolean;
  saved: boolean;
  testing: boolean;
  testResult: BrowserUltrafastTestResult | null;
  error: string | null;
}

const FALLBACK_BASE_URL_PLACEHOLDER = "http://127.0.0.1:11434/v1";
const FALLBACK_MODEL_PLACEHOLDER = "qwen2.5:7b-instruct";

const EMPTY_DRAFT: UltrafastDraft = {
  provider: "typesafe-jev",
  typesafeApiKey: "",
  typesafeModel: "",
  typesafeBaseUrl: "",
  fallbackBaseUrl: "",
  fallbackModel: "",
  fallbackApiKey: "",
  textSource: DEFAULT_BROWSER_ULTRAFAST_TEXT_SOURCE,
  textProvider: null,
  textProviderModel: "",
  textProviderAccountId: null,
  textProviderReasoningEffort: null,
  textBaseUrl: "",
  textModel: "",
  textApiKey: "",
};

const INITIAL_STATE: UltrafastState = {
  settings: null,
  draft: EMPTY_DRAFT,
  localOnly: false,
  loadError: null,
  saving: false,
  saved: false,
  testing: false,
  testResult: null,
  error: null,
};

function draftFrom(settings: BrowserUltrafastSettings): UltrafastDraft {
  return {
    provider: settings.provider,
    typesafeApiKey: "",
    typesafeModel: settings.typesafeModel,
    typesafeBaseUrl: settings.typesafeBaseUrl,
    fallbackBaseUrl: settings.fallbackBaseUrl,
    fallbackModel: settings.fallbackModel,
    fallbackApiKey: "",
    textSource: settings.textSource,
    textProvider: settings.textProvider,
    textProviderModel: settings.textProviderModel,
    textProviderAccountId: settings.textProviderAccountId,
    textProviderReasoningEffort: settings.textProviderReasoningEffort,
    textBaseUrl: settings.textBaseUrl,
    textModel: settings.textModel,
    textApiKey: "",
  };
}

function clearInput(field: ApiKeyField): UpdateBrowserUltrafastSettingsInput {
  if (field === "typesafeApiKey") return { typesafeApiKey: null };
  if (field === "fallbackApiKey") return { fallbackApiKey: null };
  return { textApiKey: null };
}

function apiKeyInput(
  draft: UltrafastDraft,
): Pick<UpdateBrowserUltrafastSettingsInput, "typesafeApiKey" | "fallbackApiKey" | "textApiKey"> {
  const typesafeApiKey = draft.typesafeApiKey.trim();
  const fallbackApiKey = draft.fallbackApiKey.trim();
  const textApiKey = draft.textApiKey.trim();
  return {
    ...(typesafeApiKey === "" ? {} : { typesafeApiKey }),
    ...(fallbackApiKey === "" ? {} : { fallbackApiKey }),
    ...(textApiKey === "" ? {} : { textApiKey }),
  };
}

export function ServerBrowserUltrafastSetting(props: ServerBrowserUltrafastOptions & { serverId: string }) {
  const { t, errorMessage } = useText();
  const calls = (): BrowserUltrafastCalls => props.calls ?? window.openbot.hostAdmin;
  const [state, setState] = createStore<UltrafastState>({ ...INITIAL_STATE, draft: { ...EMPTY_DRAFT } });
  let generation = 0;

  const settings = () => state.settings;
  const enabled = () => state.settings?.enabled === true;
  const envOverride = () => state.settings?.envOverride === true;
  const hasTypesafeApiKey = () => state.settings?.hasTypesafeApiKey === true;
  const hasFallbackApiKey = () => state.settings?.hasFallbackApiKey === true;
  const hasTextApiKey = () => state.settings?.hasTextApiKey === true;
  const decisionConfigured = () => state.settings?.decisionConfigured === true;
  const providerIsTypesafe = () => state.draft.provider === "typesafe-jev";
  const saving = () => state.saving;
  const testing = () => state.testing;
  const busy = () => state.saving || state.testing;
  const controlsDisabled = () => busy() || state.settings === null;
  const switchDisabled = () => controlsDisabled() || (!decisionConfigured() && !enabled() && !envOverride());
  const showDecisionHint = () => state.settings !== null && !decisionConfigured() && !envOverride();
  const hasError = () => state.error !== null;
  const showSaved = () => state.saved && state.error === null;
  const sectionVisible = () => !state.localOnly;
  const textSource = () => state.draft.textSource;
  const firstTextHelperModel = () => props.textHelperModels?.modelOptions[0];
  const pickerProvider = (): AgentProviderId => {
    const current = state.draft.textProvider;
    if (current !== null) return current;
    const first = firstTextHelperModel();
    return first !== undefined && isAgentProvider(first.provider) ? first.provider : "codex";
  };
  const pickerModel = () => {
    const current = state.draft.textProviderModel;
    if (current !== "") return current;
    const provider = pickerProvider();
    return props.textHelperModels?.modelOptions.find((model) => model.provider === provider)?.id ?? "";
  };
  const fastestEffortFor = (provider: AgentProviderId, modelId: string): AgentReasoningEffort | undefined => {
    const option = props.textHelperModels?.modelOptions.find(
      (candidate) => candidate.provider === provider && candidate.id === modelId,
    );
    if (!option || option.reasoningEffortConfigurable === false) return undefined;
    return AGENT_REASONING_EFFORTS.find((effort) => option.supportedReasoningEfforts.includes(effort));
  };
  const pickerReasoningEffort = (): AgentReasoningEffort | undefined => {
    const provider = pickerProvider();
    const modelId = pickerModel();
    const current = state.draft.textProviderReasoningEffort;
    const option = props.textHelperModels?.modelOptions.find(
      (candidate) => candidate.provider === provider && candidate.id === modelId,
    );
    if (current !== null && (!option || option.supportedReasoningEfforts.includes(current))) return current;
    return fastestEffortFor(provider, modelId);
  };

  const typesafeButtonVariant = () => (providerIsTypesafe() ? "default" : "outline");
  const fallbackButtonVariant = () => (providerIsTypesafe() ? "outline" : "default");
  const typesafePressed = () => (providerIsTypesafe() ? "true" : "false");
  const fallbackPressed = () => (providerIsTypesafe() ? "false" : "true");
  const textSourceButtonVariant = (source: BrowserUltrafastTextSource) =>
    textSource() === source ? "default" : "outline";
  const textSourcePressed = (source: BrowserUltrafastTextSource) => (textSource() === source ? "true" : "false");
  const apiKeyPlaceholder = (saved: boolean) =>
    saved ? t("browser.ultrafast.apiKeySaved") : t("browser.ultrafast.apiKeyPlaceholder");

  createEffect(
    () => props.serverId,
    (serverId) => {
      const current = ++generation;
      setState((current) => {
        current.settings = null;
        current.draft = { ...EMPTY_DRAFT };
        current.localOnly = false;
        current.loadError = null;
        current.saving = false;
        current.saved = false;
        current.testing = false;
        current.testResult = null;
        current.error = null;
      });
      untrack(calls)
        .getBrowserUltrafastSettings(serverId)
        .then(
          (next) => {
            if (current !== generation) return;
            setState((current) => {
              current.settings = next;
              current.draft = draftFrom(next);
              current.localOnly = false;
              current.loadError = null;
            });
          },
          (error: unknown) => {
            if (current !== generation) return;
            const message = errorMessage(error, t("browser.ultrafast.loadFailed"));
            if (
              message === t("error.agent.settingsLocalOnly") ||
              message === t("error.team.browserUltrafastUnsupported")
            ) {
              setState((current) => {
                current.settings = null;
                current.localOnly = true;
              });
              return;
            }
            setState((current) => {
              current.settings = null;
              current.loadError = message;
            });
          },
        );
    },
  );

  function draftField<K extends keyof UltrafastDraft>(key: K, value: UltrafastDraft[K]): void {
    setState((current) => {
      current.draft[key] = value;
      current.saved = false;
      current.testResult = null;
      current.error = null;
    });
  }

  function selectTextSource(source: BrowserUltrafastTextSource): void {
    setState((current) => {
      current.draft.textSource = source;
      if (source === "openbot-provider" && current.draft.textProvider === null) {
        const first = firstTextHelperModel();
        if (first !== undefined && isAgentProvider(first.provider)) {
          current.draft.textProvider = first.provider;
          current.draft.textProviderModel = first.id;
          current.draft.textProviderAccountId = null;
        }
      }
      current.saved = false;
      current.testResult = null;
      current.error = null;
    });
  }

  async function updateSettings(input: UpdateBrowserUltrafastSettingsInput, keepDraft: boolean): Promise<boolean> {
    if (!state.settings || state.saving) return false;
    const serverId = props.serverId;
    const request = ++generation;
    setState((current) => {
      current.saving = true;
      current.saved = false;
      current.error = null;
    });
    try {
      const next = await calls().updateBrowserUltrafastSettings(input, serverId);
      if (request !== generation) return false;
      setState((current) => {
        current.settings = next;
        if (!keepDraft) current.draft = draftFrom(next);
        current.saving = false;
        current.saved = true;
        current.error = null;
      });
      return true;
    } catch (error) {
      if (request !== generation) return false;
      setState((current) => {
        current.saving = false;
        current.error = errorMessage(error, t("browser.ultrafast.saveFailed"));
      });
      return false;
    }
  }

  function changeEnabled(next: boolean): void {
    const current = state.settings;
    if (!current || state.saving || next === current.enabled) return;
    void updateSettings({ enabled: next }, true);
  }

  function buildDraftInput(): UpdateBrowserUltrafastSettingsInput {
    const draft = state.draft;
    const first = firstTextHelperModel();
    const fallbackProvider = first !== undefined && isAgentProvider(first.provider) ? first.provider : null;
    const textProvider = draft.textProvider ?? (draft.textSource === "openbot-provider" ? fallbackProvider : null);
    const textProviderModel =
      draft.textSource === "openbot-provider"
        ? draft.textProviderModel.trim() || (first !== undefined && first.provider === textProvider ? first.id : "")
        : draft.textProviderModel.trim();
    return {
      provider: draft.provider,
      typesafeModel: draft.typesafeModel.trim(),
      typesafeBaseUrl: draft.typesafeBaseUrl.trim(),
      fallbackBaseUrl: draft.fallbackBaseUrl.trim(),
      fallbackModel: draft.fallbackModel.trim(),
      textSource: draft.textSource,
      textProvider,
      textProviderModel,
      textProviderAccountId: draft.textProviderAccountId,
      textProviderReasoningEffort: draft.textProviderReasoningEffort,
      textBaseUrl: draft.textBaseUrl.trim(),
      textModel: draft.textModel.trim(),
      ...apiKeyInput(draft),
    };
  }

  function save(): void {
    if (!state.settings || busy()) return;
    void updateSettings(buildDraftInput(), false);
  }

  async function testConnection(): Promise<void> {
    if (!state.settings || busy()) return;
    const serverId = props.serverId;
    const request = ++generation;
    setState((current) => {
      current.testing = true;
      current.testResult = null;
      current.error = null;
    });
    try {
      const result = await calls().testBrowserUltrafastSettings(buildDraftInput(), serverId);
      if (request !== generation) return;
      setState((current) => {
        current.testing = false;
        current.testResult = result;
      });
    } catch (error) {
      if (request !== generation) return;
      setState((current) => {
        current.testing = false;
        current.error = errorMessage(error, t("browser.ultrafast.testFailed"));
      });
    }
  }

  async function clearKey(field: ApiKeyField): Promise<void> {
    if (!state.settings || state.saving) return;
    const cleared = await updateSettings(clearInput(field), true);
    if (cleared) {
      setState((current) => {
        current.draft[field] = "";
      });
    }
  }

  return (
    <Show when={sectionVisible()}>
      <SettingsSection title={t("browser.ultrafast.sectionTitle")}>
        <ItemGroup class="settings-modal-card">
          <Item>
            <ItemContent>
              <ItemTitle id="server-settings-browser-ultrafast-label">{t("browser.ultrafast.title")}</ItemTitle>
              <ItemDescription>
                {state.loadError ?? t("browser.ultrafast.description")}
                <Show when={envOverride()}> {t("browser.ultrafast.envOverride")}</Show>
              </ItemDescription>
              <Show when={showDecisionHint()}>
                <Text variant="caption" tone="secondary">
                  {t("browser.ultrafast.requiresDecisionApi")}
                </Text>
              </Show>
            </ItemContent>
            <Show when={settings()}>
              <ItemActions>
                <Switch
                  checked={enabled()}
                  disabled={switchDisabled()}
                  onChange={changeEnabled}
                  aria-labelledby="server-settings-browser-ultrafast-label"
                />
              </ItemActions>
            </Show>
          </Item>
          <Show when={settings()}>
            <Item class="server-ultrafast-item">
              <ItemContent>
                <ItemTitle>{t("browser.ultrafast.provider")}</ItemTitle>
              </ItemContent>
              <ItemActions class="server-ultrafast-item-actions">
                <div class="server-ultrafast-provider">
                  <Button
                    type="button"
                    size="sm"
                    variant={typesafeButtonVariant()}
                    aria-pressed={typesafePressed()}
                    disabled={saving()}
                    onClick={() => draftField("provider", "typesafe-jev")}
                  >
                    {t("browser.ultrafast.providerTypesafe")}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={fallbackButtonVariant()}
                    aria-pressed={fallbackPressed()}
                    disabled={saving()}
                    onClick={() => draftField("provider", "openai-compatible")}
                  >
                    {t("browser.ultrafast.providerFallback")}
                  </Button>
                </div>
              </ItemActions>
            </Item>
            <Show
              when={providerIsTypesafe()}
              fallback={
                <>
                  <Item class="server-ultrafast-item">
                    <ItemContent>
                      <ItemTitle>{t("browser.ultrafast.fallbackBaseUrl")}</ItemTitle>
                    </ItemContent>
                    <ItemActions class="server-ultrafast-item-actions server-ultrafast-input-actions">
                      <Input
                        size="md"
                        aria-label={t("browser.ultrafast.fallbackBaseUrl")}
                        autocomplete="off"
                        spellcheck={false}
                        placeholder={FALLBACK_BASE_URL_PLACEHOLDER}
                        value={state.draft.fallbackBaseUrl}
                        disabled={saving()}
                        onValueChange={(value) => draftField("fallbackBaseUrl", value)}
                      />
                    </ItemActions>
                  </Item>
                  <Item class="server-ultrafast-item">
                    <ItemContent>
                      <ItemTitle>{t("browser.ultrafast.fallbackModel")}</ItemTitle>
                    </ItemContent>
                    <ItemActions class="server-ultrafast-item-actions server-ultrafast-input-actions">
                      <Input
                        size="md"
                        aria-label={t("browser.ultrafast.fallbackModel")}
                        autocomplete="off"
                        spellcheck={false}
                        placeholder={FALLBACK_MODEL_PLACEHOLDER}
                        value={state.draft.fallbackModel}
                        disabled={saving()}
                        onValueChange={(value) => draftField("fallbackModel", value)}
                      />
                    </ItemActions>
                  </Item>
                  <Item class="server-ultrafast-item">
                    <ItemContent>
                      <ItemTitle>{t("browser.ultrafast.fallbackApiKey")}</ItemTitle>
                      <ItemDescription>{t("browser.ultrafast.fallbackApiKeyHint")}</ItemDescription>
                    </ItemContent>
                    <ItemActions class="server-ultrafast-item-actions server-ultrafast-input-actions">
                      <div class="server-ultrafast-key-row">
                        <Input
                          size="md"
                          type="password"
                          aria-label={t("browser.ultrafast.fallbackApiKey")}
                          autocomplete="off"
                          spellcheck={false}
                          placeholder={apiKeyPlaceholder(hasFallbackApiKey())}
                          value={state.draft.fallbackApiKey}
                          disabled={saving()}
                          onValueChange={(value) => draftField("fallbackApiKey", value)}
                        />
                        <Show when={hasFallbackApiKey()}>
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            disabled={saving()}
                            onClick={() => void clearKey("fallbackApiKey")}
                          >
                            {t("browser.ultrafast.clear")}
                          </Button>
                        </Show>
                      </div>
                    </ItemActions>
                  </Item>
                </>
              }
            >
              <Item class="server-ultrafast-item">
                <ItemContent>
                  <ItemTitle>{t("browser.ultrafast.typesafeApiKey")}</ItemTitle>
                </ItemContent>
                <ItemActions class="server-ultrafast-item-actions server-ultrafast-input-actions">
                  <div class="server-ultrafast-key-row">
                    <Input
                      size="md"
                      type="password"
                      aria-label={t("browser.ultrafast.typesafeApiKey")}
                      autocomplete="off"
                      spellcheck={false}
                      placeholder={apiKeyPlaceholder(hasTypesafeApiKey())}
                      value={state.draft.typesafeApiKey}
                      disabled={saving()}
                      onValueChange={(value) => draftField("typesafeApiKey", value)}
                    />
                    <Show when={hasTypesafeApiKey()}>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        disabled={saving()}
                        onClick={() => void clearKey("typesafeApiKey")}
                      >
                        {t("browser.ultrafast.clear")}
                      </Button>
                    </Show>
                  </div>
                </ItemActions>
              </Item>
              <Item class="server-ultrafast-item">
                <ItemContent>
                  <ItemTitle>{t("browser.ultrafast.typesafeModel")}</ItemTitle>
                </ItemContent>
                <ItemActions class="server-ultrafast-item-actions server-ultrafast-input-actions">
                  <Input
                    size="md"
                    aria-label={t("browser.ultrafast.typesafeModel")}
                    autocomplete="off"
                    spellcheck={false}
                    placeholder={DEFAULT_BROWSER_ULTRAFAST_TYPESAFE_MODEL}
                    value={state.draft.typesafeModel}
                    disabled={saving()}
                    onValueChange={(value) => draftField("typesafeModel", value)}
                  />
                </ItemActions>
              </Item>
              <Item class="server-ultrafast-item">
                <ItemContent>
                  <ItemTitle>{t("browser.ultrafast.typesafeBaseUrl")}</ItemTitle>
                </ItemContent>
                <ItemActions class="server-ultrafast-item-actions server-ultrafast-input-actions">
                  <Input
                    size="md"
                    aria-label={t("browser.ultrafast.typesafeBaseUrl")}
                    autocomplete="off"
                    spellcheck={false}
                    placeholder={DEFAULT_BROWSER_ULTRAFAST_TYPESAFE_BASE_URL}
                    value={state.draft.typesafeBaseUrl}
                    disabled={saving()}
                    onValueChange={(value) => draftField("typesafeBaseUrl", value)}
                  />
                </ItemActions>
              </Item>
            </Show>
            <Item class="server-ultrafast-item">
              <ItemContent>
                <ItemTitle>{t("browser.ultrafast.textSource")}</ItemTitle>
                <ItemDescription>
                  {textSource() === "agent"
                    ? t("browser.ultrafast.textSourceAgentHint")
                    : t("browser.ultrafast.textHelper")}
                </ItemDescription>
              </ItemContent>
              <ItemActions class="server-ultrafast-item-actions">
                <div class="server-ultrafast-provider">
                  <Button
                    type="button"
                    size="sm"
                    variant={textSourceButtonVariant("openbot-provider")}
                    aria-pressed={textSourcePressed("openbot-provider")}
                    disabled={saving()}
                    onClick={() => selectTextSource("openbot-provider")}
                  >
                    {t("browser.ultrafast.textSourceOpenBotProvider")}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={textSourceButtonVariant("agent")}
                    aria-pressed={textSourcePressed("agent")}
                    disabled={saving()}
                    onClick={() => selectTextSource("agent")}
                  >
                    {t("browser.ultrafast.textSourceAgent")}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={textSourceButtonVariant("openai-compatible")}
                    aria-pressed={textSourcePressed("openai-compatible")}
                    disabled={saving()}
                    onClick={() => selectTextSource("openai-compatible")}
                  >
                    {t("browser.ultrafast.textSourceCustom")}
                  </Button>
                </div>
              </ItemActions>
            </Item>
            <Show when={textSource() === "openbot-provider"}>
              <Item class="server-ultrafast-item">
                <ItemContent>
                  <ItemTitle>{t("browser.ultrafast.textProviderModel")}</ItemTitle>
                  <ItemDescription>
                    {props.textHelperModels
                      ? t("browser.ultrafast.textProviderModelHint")
                      : t("browser.ultrafast.textProviderUnavailable")}
                  </ItemDescription>
                </ItemContent>
                <Show when={props.textHelperModels}>
                  {(models) => (
                    <ItemActions class="server-ultrafast-item-actions">
                      <ProviderModelPicker
                        ariaLabel={t("browser.ultrafast.textProviderModel")}
                        provider={pickerProvider()}
                        value={pickerModel()}
                        reasoningEffort={pickerReasoningEffort()}
                        modelOptions={[...models().modelOptions]}
                        agentStatus={models().agentStatus}
                        customProviders={models().customProviders}
                        customAgents={models().customAgents}
                        disabled={saving()}
                        onReasoningEffortChange={(effort) => draftField("textProviderReasoningEffort", effort)}
                        onChange={(model, provider, accountId, reasoningEffort) => {
                          draftField("textProvider", provider);
                          draftField("textProviderModel", model);
                          draftField("textProviderAccountId", accountId ?? null);
                          draftField(
                            "textProviderReasoningEffort",
                            reasoningEffort ?? fastestEffortFor(provider, model) ?? null,
                          );
                        }}
                      />
                    </ItemActions>
                  )}
                </Show>
              </Item>
            </Show>
            <Show when={textSource() === "openai-compatible"}>
              <Item class="server-ultrafast-item">
                <ItemContent>
                  <ItemTitle>{t("browser.ultrafast.textBaseUrl")}</ItemTitle>
                </ItemContent>
                <ItemActions class="server-ultrafast-item-actions server-ultrafast-input-actions">
                  <Input
                    size="md"
                    aria-label={t("browser.ultrafast.textBaseUrl")}
                    autocomplete="off"
                    spellcheck={false}
                    placeholder={FALLBACK_BASE_URL_PLACEHOLDER}
                    value={state.draft.textBaseUrl}
                    disabled={saving()}
                    onValueChange={(value) => draftField("textBaseUrl", value)}
                  />
                </ItemActions>
              </Item>
              <Item class="server-ultrafast-item">
                <ItemContent>
                  <ItemTitle>{t("browser.ultrafast.textModel")}</ItemTitle>
                </ItemContent>
                <ItemActions class="server-ultrafast-item-actions server-ultrafast-input-actions">
                  <Input
                    size="md"
                    aria-label={t("browser.ultrafast.textModel")}
                    autocomplete="off"
                    spellcheck={false}
                    placeholder={FALLBACK_MODEL_PLACEHOLDER}
                    value={state.draft.textModel}
                    disabled={saving()}
                    onValueChange={(value) => draftField("textModel", value)}
                  />
                </ItemActions>
              </Item>
              <Item class="server-ultrafast-item">
                <ItemContent>
                  <ItemTitle>{t("browser.ultrafast.textApiKey")}</ItemTitle>
                </ItemContent>
                <ItemActions class="server-ultrafast-item-actions server-ultrafast-input-actions">
                  <div class="server-ultrafast-key-row">
                    <Input
                      size="md"
                      type="password"
                      aria-label={t("browser.ultrafast.textApiKey")}
                      autocomplete="off"
                      spellcheck={false}
                      placeholder={apiKeyPlaceholder(hasTextApiKey())}
                      value={state.draft.textApiKey}
                      disabled={saving()}
                      onValueChange={(value) => draftField("textApiKey", value)}
                    />
                    <Show when={hasTextApiKey()}>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        disabled={saving()}
                        onClick={() => void clearKey("textApiKey")}
                      >
                        {t("browser.ultrafast.clear")}
                      </Button>
                    </Show>
                  </div>
                </ItemActions>
              </Item>
            </Show>
            <Item class="server-ultrafast-item server-ultrafast-footer">
              <ItemContent>
                <Show when={hasError()}>
                  <Text class="server-ultrafast-status" variant="caption" tone="danger" role="alert">
                    {state.error}
                  </Text>
                </Show>
                <Show when={showSaved() && state.testResult === null}>
                  <Text class="server-ultrafast-status" variant="caption" tone="success" role="status">
                    {t("browser.ultrafast.saved")}
                  </Text>
                </Show>
                <Show when={state.testResult}>
                  {(result) => (
                    <div class="server-ultrafast-test-results" role="status">
                      <Text
                        class="server-ultrafast-status"
                        variant="caption"
                        tone={result().decision.ok ? "success" : "danger"}
                      >
                        {result().decision.ok
                          ? t("browser.ultrafast.testDecisionOk", {
                              model: result().decision.model ?? result().decision.provider ?? "",
                              ms: String(result().decision.latencyMs ?? 0),
                              detail: result().decision.message,
                            })
                          : t("browser.ultrafast.testDecisionFailed", { detail: result().decision.message })}
                      </Text>
                      <Text
                        class="server-ultrafast-status"
                        variant="caption"
                        tone={result().textHelper.skipped ? "secondary" : result().textHelper.ok ? "success" : "danger"}
                      >
                        {result().textHelper.skipped
                          ? t("browser.ultrafast.testTextHelperSkipped", { detail: result().textHelper.message })
                          : result().textHelper.ok
                            ? t("browser.ultrafast.testTextHelperOk", {
                                model: result().textHelper.model ?? result().textHelper.provider ?? "",
                                ms: String(result().textHelper.latencyMs ?? 0),
                              })
                            : t("browser.ultrafast.testTextHelperFailed", { detail: result().textHelper.message })}
                      </Text>
                    </div>
                  )}
                </Show>
              </ItemContent>
              <ItemActions class="server-ultrafast-item-actions server-ultrafast-footer-actions">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  loading={testing()}
                  loadingLabel={t("browser.ultrafast.testing")}
                  disabled={busy()}
                  onClick={() => void testConnection()}
                >
                  {t("browser.ultrafast.test")}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="default"
                  loading={saving()}
                  loadingLabel={t("common.saving")}
                  disabled={busy()}
                  onClick={save}
                >
                  {t("common.save")}
                </Button>
              </ItemActions>
            </Item>
          </Show>
        </ItemGroup>
      </SettingsSection>
    </Show>
  );
}
