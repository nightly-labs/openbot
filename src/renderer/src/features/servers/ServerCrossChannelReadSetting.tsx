import type { HostCrossChannelRead, OpenBotDesktopApi } from "@openbot/contracts/ipc";
import { Item, ItemActions, ItemContent, ItemDescription, ItemTitle, Switch } from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import { createEffect, createSignal, Show, untrack } from "solid-js";

export type HostCrossChannelReadCalls = Pick<
  OpenBotDesktopApi["hostAdmin"],
  "getCrossChannelRead" | "setCrossChannelRead"
>;

export interface ServerCrossChannelReadOptions {
  calls?: HostCrossChannelReadCalls;
}

const lastSettings = new Map<string, HostCrossChannelRead>();

export function ServerCrossChannelReadSetting(
  props: ServerCrossChannelReadOptions & {
    serverId: string;
    disabled: boolean;
    run: (key: string, action: () => Promise<void>) => Promise<boolean>;
  },
) {
  const { t, errorMessage } = useText();
  const calls = (): HostCrossChannelReadCalls => props.calls ?? window.openbot.hostAdmin;
  const [settings, setSettings] = createSignal<HostCrossChannelRead | null>(null);
  const [loadError, setLoadError] = createSignal<string | null>(null);
  let generation = 0;

  createEffect(
    () => props.serverId,
    (serverId) => {
      const current = ++generation;
      setSettings(lastSettings.get(serverId) ?? null);
      setLoadError(null);
      untrack(calls)
        .getCrossChannelRead(serverId)
        .then(
          (next) => {
            if (current !== generation) return;
            lastSettings.set(serverId, next);
            setSettings(next);
          },
          (error: unknown) => {
            if (current === generation) {
              lastSettings.delete(serverId);
              setSettings(null);
              setLoadError(errorMessage(error, t("server.settings.crossChannelReadLoadFailed")));
            }
          },
        );
    },
  );

  function change(enabled: boolean): void {
    const current = settings();
    if (!current || enabled === current.enabled) return;
    const serverId = props.serverId;
    const request = ++generation;
    void props.run("crossChannelRead", async () => {
      const next = await calls().setCrossChannelRead(enabled, serverId);
      lastSettings.set(serverId, next);
      if (request === generation) setSettings(next);
    });
  }

  return (
    <Item>
      <ItemContent>
        <ItemTitle id="server-settings-cross-channel-read-label">{t("server.settings.crossChannelRead")}</ItemTitle>
        <ItemDescription>{loadError() ?? t("server.settings.crossChannelReadDescription")}</ItemDescription>
      </ItemContent>
      <Show when={settings()}>
        {(current) => (
          <ItemActions>
            <Switch
              checked={current().enabled}
              disabled={props.disabled}
              onChange={change}
              aria-labelledby="server-settings-cross-channel-read-label"
            />
          </ItemActions>
        )}
      </Show>
    </Item>
  );
}
