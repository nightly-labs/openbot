import type { ComputerAccessSetting, OpenBotDesktopApi } from "@openbot/contracts/ipc";
import {
  CLIENT_COMPUTER_ACCESS,
  CLIENT_COMPUTER_LIMITS,
  type ClientComputerAccess,
} from "@openbot/contracts/team-protocol/client-computer-v1";
import {
  Input,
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
  Switch,
} from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import { createEffect, createSignal, onCleanup, Show, untrack } from "solid-js";
import { createSwitchChoice } from "./switch-choice";

type ServerComputerAccessCalls = Pick<OpenBotDesktopApi["agent"], "getComputerAccess" | "setComputerAccess">;

export interface ServerComputerAccessOptions {
  calls: ServerComputerAccessCalls;
  onServersChanged: OpenBotDesktopApi["servers"]["onEvent"];
  computerUse: boolean;
}

const ACCESS_LABEL = {
  ask: "server.settings.computerAccessAsk",
  full: "server.settings.computerAccessFull",
} as const;

export function ServerComputerAccessSetting(
  props: ServerComputerAccessOptions & {
    serverId: string;
    disabled: boolean;
    menuMount: HTMLElement | undefined;
    run: (key: string, action: () => Promise<void>) => Promise<boolean>;
  },
) {
  const { t, errorMessage } = useText();
  const [setting, setSetting] = createSignal<ComputerAccessSetting | null>(null);
  const [loadError, setLoadError] = createSignal<string | null>(null);
  const sharingChoice = createSwitchChoice(() => props.serverId);
  let generation = 0;

  createEffect(
    () => props.serverId,
    (serverId) => {
      const current = ++generation;
      setSetting(null);
      setLoadError(null);
      untrack(() => props.calls)
        .getComputerAccess(serverId)
        .then(
          (next) => {
            if (current === generation) setSetting(next);
          },
          (error: unknown) => {
            if (current === generation)
              setLoadError(errorMessage(error, t("server.settings.computerAccessLoadFailed")));
          },
        );
    },
  );

  function sameSetting(left: ComputerAccessSetting | null, right: ComputerAccessSetting): boolean {
    return left?.sharing === right.sharing && left.access === right.access && left.name === right.name;
  }

  function refresh(): void {
    const current = generation;
    const serverId = props.serverId;
    props.calls.getComputerAccess(serverId).then(
      (next) => {
        if (current === generation && next && !sameSetting(setting(), next)) setSetting(next);
      },
      () => undefined,
    );
  }

  onCleanup(untrack(() => props.onServersChanged(refresh)));

  function save(change: Partial<ComputerAccessSetting>): Promise<boolean> {
    const serverId = props.serverId;
    const sameServer = () => untrack(() => props.serverId) === serverId;
    generation += 1;
    return props.run("computerAccess", async () => {
      const current = setting();
      if (!sameServer() || !current) return;
      const next = { ...current, ...change };
      await props.calls.setComputerAccess(next, serverId);
      if (sameServer()) setSetting(next);
      const saved = await props.calls.getComputerAccess(serverId);
      if (sameServer()) setSetting(saved);
    });
  }

  function rename(current: ComputerAccessSetting, input: HTMLInputElement): void {
    const name = input.value.trim();
    if (name === current.name) return;
    input.value = name || current.name;
    void save({ name });
  }

  const label = (access: ClientComputerAccess | null) => (access === null ? "" : t(ACCESS_LABEL[access]));

  return (
    <Show when={setting() !== null || loadError() !== null}>
      <SettingsSection title={t("server.settings.computerAccessTitle")}>
        <ItemGroup class="settings-modal-card">
          <Item>
            <ItemContent>
              <ItemTitle id="server-settings-computer-access-label">{t("server.settings.computerAccess")}</ItemTitle>
              <ItemDescription>
                {loadError() ??
                  t(
                    props.computerUse
                      ? "server.settings.computerAccessComputerUseDescription"
                      : "server.settings.computerAccessDescription",
                  )}
              </ItemDescription>
            </ItemContent>
            <Show when={setting()}>
              {(current) => (
                <ItemActions>
                  <Switch
                    checked={sharingChoice.shown(current().sharing)}
                    disabled={props.disabled}
                    onChange={(sharing) => sharingChoice.choose(sharing, () => save({ sharing }))}
                    aria-labelledby="server-settings-computer-access-label"
                  />
                </ItemActions>
              )}
            </Show>
          </Item>
          <Show when={setting()?.sharing ? setting() : null}>
            {(current) => (
              <Item>
                <ItemContent>
                  <ItemTitle id="server-settings-computer-access-mode-label">
                    {t("server.settings.computerAccessMode")}
                  </ItemTitle>
                  <ItemDescription>
                    {current().access === "full"
                      ? t("server.settings.computerAccessFullDescription")
                      : t("server.settings.computerAccessAskDescription")}
                  </ItemDescription>
                </ItemContent>
                <ItemActions>
                  <Select<ClientComputerAccess>
                    class="settings-modal-select"
                    options={[...CLIENT_COMPUTER_ACCESS]}
                    value={current().access}
                    disabled={props.disabled}
                    placement="bottom-end"
                    onChange={(access) => {
                      if (access !== null && access !== current().access) void save({ access });
                    }}
                    itemComponent={(item) => <SelectItem item={item.item}>{label(item.item.rawValue)}</SelectItem>}
                  >
                    <SelectTrigger size="sm" aria-labelledby="server-settings-computer-access-mode-label">
                      <SelectValue<ClientComputerAccess>>
                        {(state) => label(state.selectedOption() ?? null)}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent mount={props.menuMount} />
                  </Select>
                </ItemActions>
              </Item>
            )}
          </Show>
          <Show when={setting()?.sharing ? setting() : null}>
            {(current) => (
              <Item>
                <ItemContent>
                  <ItemTitle id="server-settings-computer-name-label">{t("server.settings.computerName")}</ItemTitle>
                  <ItemDescription id="server-settings-computer-name-description">
                    {t("server.settings.computerNameDescription")}
                  </ItemDescription>
                </ItemContent>
                <ItemActions>
                  <Input
                    size="sm"
                    maxlength={CLIENT_COMPUTER_LIMITS.name}
                    value={current().name}
                    disabled={props.disabled}
                    aria-labelledby="server-settings-computer-name-label"
                    aria-describedby="server-settings-computer-name-description"
                    onBlur={(event) => rename(current(), event.currentTarget)}
                    onKeyDown={(event) => {
                      if (event.key !== "Enter" || event.isComposing) return;
                      event.preventDefault();
                      rename(current(), event.currentTarget);
                    }}
                  />
                </ItemActions>
              </Item>
            )}
          </Show>
        </ItemGroup>
      </SettingsSection>
    </Show>
  );
}
