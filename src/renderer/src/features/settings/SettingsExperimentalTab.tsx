import { agentProviderDescriptor, isAgentProvider } from "@openbot/contracts/agent-providers";
import { type AgentProviderId, type HostSystemPrompts, LOCAL_SERVER_ID } from "@openbot/contracts/ipc";
import {
  Button,
  Item,
  ItemActions,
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
} from "@openbot/ui";
import { ResizableTextarea } from "@openbot/ui/components/ResizableTextarea";
import { useText } from "@openbot/ui/text";
import { createEffect, createSignal, Show } from "solid-js";
import { SettingsMarketplaceV2 } from "./SettingsMarketplaceV2";

export function SettingsExperimentalTab(props: {
  serverId: string;
  disabled?: boolean;
  supported?: boolean;
  selectMount?: HTMLElement | undefined;
}) {
  const { t, errorMessage } = useText();
  const [prompts, setPrompts] = createSignal<HostSystemPrompts | null>(null);
  const [providers, setProviders] = createSignal<readonly AgentProviderId[]>([]);
  const [selected, setSelected] = createSignal<AgentProviderId | null>(null);
  const [text, setText] = createSignal("");
  const [error, setError] = createSignal<string | null>(null);
  const [saving, setSaving] = createSignal(false);
  let generation = 0;

  createEffect(
    () => props.serverId,
    (serverId) => {
      const current = ++generation;
      setPrompts(null);
      setProviders([]);
      setSelected(null);
      setText("");
      setError(null);
      if (props.supported === false) return;
      void Promise.all([
        window.openbot.hostAdmin.getSystemPrompts(serverId),
        window.openbot.agent.listAgents(serverId),
      ]).then(
        ([loaded, agents]) => {
          if (current !== generation) return;
          const installed = [...new Set(agents.map((agent) => agent.provider))].filter(isAgentProvider);
          const first = installed[0] ?? null;
          setProviders(installed);
          setPrompts(loaded);
          setSelected(first);
          setText(first ? (loaded.providers[first] ?? "") : "");
        },
        (cause: unknown) => {
          if (current === generation)
            setError(errorMessage(cause, t("settings.experimental.systemPrompts.loadFailed")));
        },
      );
    },
  );

  function choose(provider: AgentProviderId | null): void {
    setSelected(provider);
    const current = prompts();
    setText(provider && current ? (current.providers[provider] ?? "") : "");
  }

  async function persist(next: HostSystemPrompts): Promise<void> {
    setSaving(true);
    try {
      const saved = await window.openbot.hostAdmin.setSystemPrompts(next, props.serverId);
      setPrompts(saved);
      const provider = selected();
      setText(provider ? (saved.providers[provider] ?? "") : "");
      setError(null);
    } catch (cause) {
      setError(errorMessage(cause, t("settings.experimental.systemPrompts.saveFailed")));
    } finally {
      setSaving(false);
    }
  }

  function toggle(enabled: boolean): void {
    const current = prompts();
    if (current) void persist({ ...current, enabled });
  }

  function save(): void {
    const current = prompts();
    const provider = selected();
    if (!current || !provider) return;
    const value = text().trim();
    const nextProviders = { ...current.providers };
    if (value) nextProviders[provider] = value;
    else delete nextProviders[provider];
    void persist({ ...current, providers: nextProviders });
  }

  function reset(): void {
    setText("");
    save();
  }

  const providerLabel = (provider: AgentProviderId): string => agentProviderDescriptor(provider).displayName;

  return (
    <>
      <SettingsSection title={t("settings.experimental.systemPrompts.title")}>
        <Show
          when={props.supported !== false}
          fallback={
            <ItemGroup class="settings-modal-card">
              <Item class="settings-modal-row">
                <ItemContent>
                  <ItemDescription>{t("settings.experimental.systemPrompts.unsupported")}</ItemDescription>
                </ItemContent>
              </Item>
            </ItemGroup>
          }
        >
          <Show when={prompts()}>
            {(current) => (
              <ItemGroup class="settings-modal-card">
                <SwitchField
                  checked={current().enabled}
                  onChange={toggle}
                  disabled={props.disabled || saving()}
                  label={t("settings.experimental.systemPrompts.enable")}
                  description={t("settings.experimental.systemPrompts.description")}
                />
                <Show when={providers().length > 0 && selected()}>
                  <Item class="settings-modal-row">
                    <ItemContent>
                      <ItemTitle>{t("settings.experimental.systemPrompts.provider")}</ItemTitle>
                    </ItemContent>
                    <ItemActions>
                      <Select<AgentProviderId>
                        class="settings-modal-select"
                        options={[...providers()]}
                        value={selected() ?? undefined}
                        disabled={props.disabled || saving()}
                        onChange={choose}
                        itemComponent={(item) => (
                          <SelectItem item={item.item}>{providerLabel(item.item.rawValue)}</SelectItem>
                        )}
                      >
                        <SelectTrigger size="sm" aria-label={t("settings.experimental.systemPrompts.provider")}>
                          <SelectValue<AgentProviderId>>{(state) => providerLabel(state.selectedOption())}</SelectValue>
                        </SelectTrigger>
                        <SelectContent mount={props.selectMount} />
                      </Select>
                    </ItemActions>
                  </Item>
                  <Item class="settings-modal-row">
                    <ItemContent>
                      <ItemTitle>{t("settings.experimental.systemPrompts.text")}</ItemTitle>
                    </ItemContent>
                    <ResizableTextarea
                      class="settings-instructions-input"
                      rows="6"
                      aria-label={t("settings.experimental.systemPrompts.text")}
                      resizeLabel={t("settings.experimental.systemPrompts.text")}
                      value={text()}
                      disabled={props.disabled || saving()}
                      onValueChange={setText}
                    />
                  </Item>
                  <Item class="settings-modal-row">
                    <ItemActions>
                      <Button size="sm" disabled={props.disabled || saving()} onClick={save}>
                        {t("settings.experimental.systemPrompts.save")}
                      </Button>
                      <Button size="sm" variant="ghost" disabled={props.disabled || saving()} onClick={reset}>
                        {t("settings.experimental.systemPrompts.reset")}
                      </Button>
                    </ItemActions>
                  </Item>
                </Show>
              </ItemGroup>
            )}
          </Show>
          <Show when={props.supported !== false && error()}>
            <ItemGroup class="settings-modal-card">
              <Item class="settings-modal-row">
                <ItemContent>
                  <ItemDescription>{error()}</ItemDescription>
                </ItemContent>
              </Item>
            </ItemGroup>
          </Show>
        </Show>
      </SettingsSection>
      <Show when={props.serverId === LOCAL_SERVER_ID}>
        <SettingsMarketplaceV2 serverId={props.serverId} disabled={props.disabled} selectMount={props.selectMount} />
      </Show>
    </>
  );
}
