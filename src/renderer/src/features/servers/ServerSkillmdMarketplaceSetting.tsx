import type { HostSkillmdMarketplace } from "@openbot/contracts/ipc";
import { Item, ItemContent, ItemDescription, SwitchField } from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import { createEffect, createSignal, Show } from "solid-js";

export function ServerSkillmdMarketplaceSetting(props: { serverId: string; disabled?: boolean }) {
  const { t, errorMessage } = useText();
  const [setting, setSetting] = createSignal<HostSkillmdMarketplace | null>(null);
  const [saving, setSaving] = createSignal(false);
  const [error, setError] = createSignal<string | null>(null);
  let generation = 0;

  createEffect(
    () => props.serverId,
    (serverId) => {
      const current = ++generation;
      setSetting(null);
      setError(null);
      void window.openbot.hostAdmin.getSkillmdMarketplace(serverId).then(
        (loaded) => {
          if (current === generation) setSetting(loaded);
        },
        (cause: unknown) => {
          if (current === generation) setError(errorMessage(cause, t("server.settings.skillmdMarketplace.loadFailed")));
        },
      );
    },
  );

  async function toggle(enabled: boolean): Promise<void> {
    const current = setting();
    if (!current) return;
    setSaving(true);
    try {
      setSetting(await window.openbot.hostAdmin.setSkillmdMarketplace({ ...current, enabled }, props.serverId));
      setError(null);
    } catch (cause) {
      setError(errorMessage(cause, t("server.settings.skillmdMarketplace.saveFailed")));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Show when={setting()}>
      {(current) => (
        <>
          <Item class="settings-modal-row">
            <ItemContent>
              <SwitchField
                checked={current().enabled}
                disabled={props.disabled || saving()}
                onChange={(next) => void toggle(next)}
                label={t("server.settings.skillmdMarketplace.title")}
                description={t("server.settings.skillmdMarketplace.description")}
              />
            </ItemContent>
          </Item>
          <Show when={error()}>
            {(message) => (
              <Item class="settings-modal-row">
                <ItemContent>
                  <ItemDescription>{message()}</ItemDescription>
                </ItemContent>
              </Item>
            )}
          </Show>
        </>
      )}
    </Show>
  );
}
