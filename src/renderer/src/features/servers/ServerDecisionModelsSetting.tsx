import { type DecisionModelOption, type HostDecisionSettings, isDecisionProviderId } from "@openbot/contracts/ipc";
import {
  Button,
  Input,
  Item,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  SettingsSection,
  SwitchField,
  Text,
} from "@openbot/ui";
import { ResizableTextarea } from "@openbot/ui/components/ResizableTextarea";
import { useText } from "@openbot/ui/text";
import { createEffect, createMemo, createSignal, Show } from "solid-js";

function sameSettings(a: HostDecisionSettings, b: HostDecisionSettings): boolean {
  return (
    a.enabled === b.enabled &&
    a.provider === b.provider &&
    a.model === b.model &&
    a.threshold === b.threshold &&
    a.timeoutMs === b.timeoutMs &&
    a.fallback === b.fallback
  );
}

function sameIds(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((value, index) => value === b[index]);
}

export function ServerDecisionModelsSetting(props: {
  serverId: string;
  disabled?: boolean;
  selectMount?: HTMLElement;
}) {
  const { t, errorMessage } = useText();
  const [settings, setSettings] = createSignal<HostDecisionSettings | null>(null);
  const [models, setModels] = createSignal<readonly DecisionModelOption[]>([]);
  const [saving, setSaving] = createSignal(false);
  const [error, setError] = createSignal<string | null>(null);
  const [state, setState] = createSignal("My payments have failed for three days and I am losing sales.");
  const [testing, setTesting] = createSignal(false);
  const [result, setResult] = createSignal<string | null>(null);
  let generation = 0;

  createEffect(
    () => props.serverId,
    (serverId) => {
      const current = ++generation;
      setSettings(null);
      setModels([]);
      setError(null);
      setResult(null);
      void Promise.all([
        window.openbot.hostAdmin.getDecisionSettings(serverId),
        window.openbot.hostAdmin.getDecisionModels(serverId),
      ]).then(
        ([loaded, available]) => {
          if (current !== generation) return;
          setSettings(loaded);
          setModels(available);
        },
        (cause: unknown) => {
          if (current === generation) setError(errorMessage(cause, t("server.settings.decisionModels.loadFailed")));
        },
      );
    },
  );

  async function change(patch: Partial<HostDecisionSettings>): Promise<void> {
    const current = settings();
    if (!current) return;
    const next = { ...current, ...patch };
    if (sameSettings(current, next)) return;
    setSettings(next);
    setSaving(true);
    try {
      setSettings(await window.openbot.hostAdmin.setDecisionSettings(next, props.serverId));
      setError(null);
    } catch (cause) {
      setError(errorMessage(cause, t("server.settings.decisionModels.saveFailed")));
    } finally {
      setSaving(false);
    }
  }

  async function test(): Promise<void> {
    const current = settings();
    if (!current) return;
    setTesting(true);
    setResult(null);
    setError(null);
    try {
      const response = await window.openbot.hostAdmin.testDecision(
        {
          provider: current.provider,
          model: current.model,
          state: state(),
          questions: {
            condition: {
              type: "noul",
              instructions: "Does this request require urgent attention?",
            },
          },
        },
        props.serverId,
      );
      const answer = response.answers.condition;
      setResult(
        answer?.noul === undefined
          ? t("server.settings.decisionModels.testInvalid")
          : t("server.settings.decisionModels.testResult", {
              model: response.model,
              probability: answer.noul.toFixed(3),
              confidence: (answer.confidence ?? answer.noul).toFixed(3),
            }),
      );
    } catch (cause) {
      setError(errorMessage(cause, t("server.settings.decisionModels.testFailed")));
    } finally {
      setTesting(false);
    }
  }

  const providers = createMemo(() => [...new Set(models().map((model) => model.provider))], {
    equals: sameIds,
  });
  const providerModels = createMemo(() => models().filter((model) => model.provider === settings()?.provider), {
    equals: (a, b) => a.length === b.length && a.every((model, index) => model.id === b[index]?.id),
  });
  const modelIds = createMemo(() => providerModels().map((model) => model.id), { equals: sameIds });
  const selected = createMemo(() => providerModels().find((model) => model.id === settings()?.model));

  return (
    <SettingsSection title={t("server.settings.decisionModels.title")}>
      <Show
        when={settings()}
        fallback={
          <ItemGroup class="settings-modal-card">
            <Item class="settings-modal-row">
              <ItemContent>
                <ItemDescription>{error() ?? t("server.settings.decisionModels.loading")}</ItemDescription>
              </ItemContent>
            </Item>
          </ItemGroup>
        }
      >
        {(current) => (
          <ItemGroup class="settings-modal-card">
            <Item class="settings-modal-row">
              <ItemContent>
                <SwitchField
                  checked={current().enabled}
                  disabled={props.disabled || saving()}
                  onChange={(enabled) => void change({ enabled })}
                  label={t("server.settings.decisionModels.enable")}
                  description={t("server.settings.decisionModels.enableDescription")}
                />
              </ItemContent>
            </Item>
            <Show when={current().enabled}>
              <Item class="settings-modal-row">
                <ItemContent>
                  <ItemTitle>{t("server.settings.decisionModels.provider")}</ItemTitle>
                </ItemContent>
                <Select<string>
                  class="settings-modal-select"
                  options={providers()}
                  value={current().provider}
                  disabled={props.disabled || saving()}
                  onChange={(provider) => {
                    if (!isDecisionProviderId(provider)) return;
                    const first = models().find((model) => model.provider === provider);
                    void change({ provider, ...(first ? { model: first.id } : {}) });
                  }}
                  itemComponent={(item) => <SelectItem item={item.item}>{item.item.rawValue}</SelectItem>}
                >
                  <SelectTrigger size="sm" aria-label={t("server.settings.decisionModels.provider")}>
                    <SelectValue<string>>{(state) => state.selectedOption()}</SelectValue>
                  </SelectTrigger>
                  <SelectContent mount={props.selectMount} />
                </Select>
              </Item>
              <Item class="settings-modal-row">
                <ItemContent>
                  <ItemTitle>{t("server.settings.decisionModels.model")}</ItemTitle>
                  <ItemDescription>{selected()?.privacy}</ItemDescription>
                </ItemContent>
                <Select<string>
                  class="settings-modal-select"
                  options={modelIds()}
                  value={current().model}
                  disabled={props.disabled || saving()}
                  onChange={(model) => {
                    if (model) void change({ model });
                  }}
                  itemComponent={(item) => (
                    <SelectItem item={item.item}>
                      {providerModels().find((model) => model.id === item.item.rawValue)?.name ?? item.item.rawValue}
                    </SelectItem>
                  )}
                >
                  <SelectTrigger size="sm" aria-label={t("server.settings.decisionModels.model")}>
                    <SelectValue<string>>{(state) => state.selectedOption()}</SelectValue>
                  </SelectTrigger>
                  <SelectContent mount={props.selectMount} />
                </Select>
              </Item>
              <Item class="settings-modal-row">
                <ItemContent>
                  <ItemTitle>{t("server.settings.decisionModels.threshold")}</ItemTitle>
                  <ItemDescription>{t("server.settings.decisionModels.thresholdDescription")}</ItemDescription>
                </ItemContent>
                <Input
                  type="number"
                  size="sm"
                  min="0"
                  max="1"
                  step="0.05"
                  value={String(current().threshold)}
                  disabled={props.disabled || saving()}
                  onChange={(event) => {
                    const threshold = Number(event.currentTarget.value);
                    if (!Number.isFinite(threshold)) return;
                    void change({ threshold: Math.min(1, Math.max(0, threshold)) });
                  }}
                />
              </Item>
              <Item class="settings-modal-row">
                <ItemContent>
                  <ItemTitle>{t("server.settings.decisionModels.fallback")}</ItemTitle>
                  <ItemDescription>{t("server.settings.decisionModels.fallbackDescription")}</ItemDescription>
                </ItemContent>
                <Select<HostDecisionSettings["fallback"]>
                  class="settings-modal-select"
                  options={["fail", "text"]}
                  value={current().fallback}
                  disabled={props.disabled || saving()}
                  onChange={(fallback) => {
                    if (fallback) void change({ fallback });
                  }}
                  itemComponent={(item) => (
                    <SelectItem item={item.item}>
                      {t(
                        item.item.rawValue === "text"
                          ? "server.settings.decisionModels.fallbackText"
                          : "server.settings.decisionModels.fallbackFail",
                      )}
                    </SelectItem>
                  )}
                >
                  <SelectTrigger size="sm" aria-label={t("server.settings.decisionModels.fallback")}>
                    <SelectValue<HostDecisionSettings["fallback"]>>
                      {(state) =>
                        t(
                          state.selectedOption() === "text"
                            ? "server.settings.decisionModels.fallbackText"
                            : "server.settings.decisionModels.fallbackFail",
                        )
                      }
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent mount={props.selectMount} />
                </Select>
              </Item>
              <Item class="settings-modal-row">
                <ItemContent>
                  <ItemTitle>{t("server.settings.decisionModels.test")}</ItemTitle>
                  <ItemDescription>{t("server.settings.decisionModels.testDescription")}</ItemDescription>
                  <ResizableTextarea
                    class="settings-instructions-input"
                    rows="3"
                    aria-label={t("server.settings.decisionModels.test")}
                    resizeLabel={t("server.settings.decisionModels.test")}
                    value={state()}
                    disabled={props.disabled || testing()}
                    onValueChange={setState}
                  />
                </ItemContent>
              </Item>
              <Item class="settings-modal-row">
                <ItemContent>
                  <Button size="sm" disabled={props.disabled || testing()} onClick={() => void test()}>
                    {testing()
                      ? t("server.settings.decisionModels.testing")
                      : t("server.settings.decisionModels.testAction")}
                  </Button>
                </ItemContent>
                <ItemContent>
                  <Show when={result()}>{(message) => <Text variant="caption">{message()}</Text>}</Show>
                </ItemContent>
              </Item>
            </Show>
            <Show when={error()}>
              <Item class="settings-modal-row">
                <ItemContent>
                  <ItemDescription>{error()}</ItemDescription>
                </ItemContent>
              </Item>
            </Show>
          </ItemGroup>
        )}
      </Show>
    </SettingsSection>
  );
}
