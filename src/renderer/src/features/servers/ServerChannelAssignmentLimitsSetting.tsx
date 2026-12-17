import {
  CHANNEL_ASSIGNMENT_LIMIT_MAX,
  CHANNEL_PARALLEL_LIMIT_MAX,
  type ChannelAssignmentLimitChannel,
  type HostChannelAssignmentLimits,
  type HostChannelAssignmentLimitsInput,
  type OpenBotDesktopApi,
} from "@openbot/contracts/ipc";
import {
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
} from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import { createEffect, createSignal, For, Show, untrack } from "solid-js";
import { ServerSettingPendingControl } from "./ServerSettingPendingControl";

export type HostChannelAssignmentLimitsCalls = Pick<
  OpenBotDesktopApi["hostAdmin"],
  "getChannelAssignmentLimits" | "setChannelAssignmentLimits"
>;

export interface ServerChannelAssignmentLimitsOptions {
  calls?: HostChannelAssignmentLimitsCalls;
}

type RunningChoice = "default" | `${number}`;
type PerRequestChoice = "default" | `${number}`;

const RUNNING_CHOICES: RunningChoice[] = ["default", "1", "2", "4", "6", "8", "12", `${CHANNEL_PARALLEL_LIMIT_MAX}`];
const PER_REQUEST_CHOICES: PerRequestChoice[] = [
  "default",
  "1",
  "2",
  "4",
  "8",
  "12",
  "16",
  "24",
  "32",
  "48",
  `${CHANNEL_ASSIGNMENT_LIMIT_MAX}`,
];

const withCurrent = <Choice extends RunningChoice | PerRequestChoice>(choices: Choice[], current: Choice): Choice[] =>
  choices.includes(current)
    ? choices
    : [...choices, current].sort((left, right) => {
        const value = (choice: Choice) => (choice === "default" ? 0 : Number(choice));
        return value(left) - value(right);
      });

const runningChoice = (limit: number | null): RunningChoice => (limit === null ? "default" : `${limit}`);
const perRequestChoice = (limit: number | null): PerRequestChoice => (limit === null ? "default" : `${limit}`);
const limitOf = (choice: RunningChoice | PerRequestChoice): number | null =>
  choice === "default" ? null : Number(choice);

const lastSettings = new Map<string, HostChannelAssignmentLimits>();

export function ServerChannelAssignmentLimitsSetting(
  props: ServerChannelAssignmentLimitsOptions & {
    serverId: string;
    disabled: boolean;
    menuMount: HTMLElement | undefined;
    run: (key: string, action: () => Promise<void>) => Promise<boolean>;
  },
) {
  const { t, errorMessage, format } = useText();
  const calls = (): HostChannelAssignmentLimitsCalls => props.calls ?? window.openbot.hostAdmin;
  const [settings, setSettings] = createSignal<HostChannelAssignmentLimits | null>(null);
  const [loadError, setLoadError] = createSignal<string | null>(null);
  const [loaded, setLoaded] = createSignal(false);
  let generation = 0;

  function load(serverId: string): void {
    const current = ++generation;
    untrack(calls)
      .getChannelAssignmentLimits(serverId)
      .then(
        (next) => {
          if (current !== generation) return;
          lastSettings.set(serverId, next);
          setSettings(next);
          setLoadError(null);
          setLoaded(true);
        },
        (error: unknown) => {
          if (current !== generation) return;
          lastSettings.delete(serverId);
          setSettings(null);
          setLoadError(errorMessage(error, t("server.settings.channelAssignmentLimitsLoadFailed")));
        },
      );
  }

  createEffect(
    () => props.serverId,
    (serverId) => {
      setSettings(lastSettings.get(serverId) ?? null);
      setLoadError(null);
      setLoaded(false);
      load(serverId);
    },
  );

  function save(channel: ChannelAssignmentLimitChannel, change: Partial<HostChannelAssignmentLimitsInput>): void {
    const input: HostChannelAssignmentLimitsInput = {
      channelId: channel.id,
      running: channel.running,
      perRequest: channel.perRequest,
      ...change,
    };
    if (input.running === channel.running && input.perRequest === channel.perRequest) return;
    const serverId = props.serverId;
    const request = ++generation;
    void props.run("channelAssignmentLimits", async () => {
      const next = await calls().setChannelAssignmentLimits(input, serverId);
      lastSettings.set(serverId, next);
      if (request === generation) setSettings(next);
    });
  }

  const runningLabel = (choice: RunningChoice) =>
    choice === "default"
      ? t("server.settings.channelAssignmentLimitsDefault", { count: settings()?.defaultRunning ?? 0 })
      : format.number(Number(choice));
  const perRequestLabel = (choice: PerRequestChoice) =>
    choice === "default"
      ? t("server.settings.channelAssignmentLimitsDefault", { count: settings()?.defaultPerRequest ?? 0 })
      : format.number(Number(choice));
  const runningChoiceLabel = (choice: RunningChoice) =>
    t("server.settings.channelAssignmentLimitsRunningValue", { value: runningLabel(choice) });
  const perRequestChoiceLabel = (choice: PerRequestChoice) =>
    t("server.settings.channelAssignmentLimitsPerRequestValue", { value: perRequestLabel(choice) });
  const channels = () => (settings()?.channels ?? []).filter((channel) => !channel.archived);

  return (
    <SettingsSection title={t("server.settings.channelAssignmentLimits")}>
      <ItemGroup class="settings-modal-card">
        <Item>
          <ItemContent>
            <Show
              when={loadError()}
              fallback={<ItemDescription>{t("server.settings.channelAssignmentLimitsDescription")}</ItemDescription>}
            >
              {(error) => <ItemDescription>{error()}</ItemDescription>}
            </Show>
          </ItemContent>
          <Show when={loadError() === null && !settings()}>
            <ServerSettingPendingControl />
          </Show>
        </Item>
        <Show when={settings()}>
          <For
            each={channels()}
            fallback={
              <Item>
                <ItemContent>
                  <ItemDescription>{t("server.settings.channelAssignmentLimitsEmpty")}</ItemDescription>
                </ItemContent>
              </Item>
            }
          >
            {(channel) => (
              <Item class="settings-modal-row">
                <ItemContent>
                  <ItemTitle>{channel.name}</ItemTitle>
                </ItemContent>
                <ItemActions>
                  <Select<RunningChoice>
                    class="settings-modal-select"
                    options={withCurrent(RUNNING_CHOICES, runningChoice(channel.running))}
                    value={runningChoice(channel.running)}
                    disabled={props.disabled || !loaded()}
                    placement="bottom-end"
                    onChange={(next) => {
                      if (next) save(channel, { running: limitOf(next) });
                    }}
                    itemComponent={(item) => (
                      <SelectItem item={item.item}>{runningLabel(item.item.rawValue)}</SelectItem>
                    )}
                  >
                    <SelectTrigger
                      size="sm"
                      aria-label={t("server.settings.channelAssignmentLimitsRunningFor", { channel: channel.name })}
                    >
                      <SelectValue<RunningChoice>>
                        {(state) => runningChoiceLabel(state.selectedOption() ?? "default")}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent mount={props.menuMount} />
                  </Select>
                  <Select<PerRequestChoice>
                    class="settings-modal-select"
                    options={withCurrent(PER_REQUEST_CHOICES, perRequestChoice(channel.perRequest))}
                    value={perRequestChoice(channel.perRequest)}
                    disabled={props.disabled || !loaded()}
                    placement="bottom-end"
                    onChange={(next) => {
                      if (next) save(channel, { perRequest: limitOf(next) });
                    }}
                    itemComponent={(item) => (
                      <SelectItem item={item.item}>{perRequestLabel(item.item.rawValue)}</SelectItem>
                    )}
                  >
                    <SelectTrigger
                      size="sm"
                      aria-label={t("server.settings.channelAssignmentLimitsPerRequestFor", {
                        channel: channel.name,
                      })}
                    >
                      <SelectValue<PerRequestChoice>>
                        {(state) => perRequestChoiceLabel(state.selectedOption() ?? "default")}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent mount={props.menuMount} />
                  </Select>
                </ItemActions>
              </Item>
            )}
          </For>
        </Show>
      </ItemGroup>
    </SettingsSection>
  );
}
