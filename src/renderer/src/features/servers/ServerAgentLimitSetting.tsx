import { HOST_AGENT_LIMIT_MAX, type HostAgentLimit, type OpenBotDesktopApi } from "@openbot/contracts/ipc";
import { AGENT_LIST_LIMIT_WITHOUT_LARGE_LISTS } from "@openbot/contracts/team-protocol/large-agent-lists-v1";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemTitle,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import { createEffect, createSignal, Show, untrack } from "solid-js";
import { ServerSettingPendingControl, ServerSettingPendingLine } from "./ServerSettingPendingControl";

export type HostAgentLimitCalls = Pick<OpenBotDesktopApi["hostAdmin"], "getAgentLimit" | "setAgentLimit">;

export interface ServerAgentLimitOptions {
  calls?: HostAgentLimitCalls;
}

type AgentLimitChoice = "default" | `${number}`;

const AGENT_LIMIT_CHOICES: AgentLimitChoice[] = [
  "default",
  "25",
  "50",
  "150",
  "200",
  "300",
  "400",
  `${HOST_AGENT_LIMIT_MAX}`,
];

const agentLimitChoice = (limit: number | null): AgentLimitChoice => (limit === null ? "default" : `${limit}`);
const agentLimitOf = (choice: AgentLimitChoice): number | null => (choice === "default" ? null : Number(choice));
const choicesWith = (current: AgentLimitChoice): AgentLimitChoice[] =>
  AGENT_LIMIT_CHOICES.includes(current)
    ? AGENT_LIMIT_CHOICES
    : [...AGENT_LIMIT_CHOICES, current].sort((left, right) => (agentLimitOf(left) ?? 0) - (agentLimitOf(right) ?? 0));

const lastSettings = new Map<string, HostAgentLimit>();

export function ServerAgentLimitSetting(
  props: ServerAgentLimitOptions & {
    serverId: string;
    disabled: boolean;
    menuMount: HTMLElement | undefined;
    run: (key: string, action: () => Promise<void>) => Promise<boolean>;
  },
) {
  const { t, errorMessage, format } = useText();
  const calls = (): HostAgentLimitCalls => props.calls ?? window.openbot.hostAdmin;
  const [settings, setSettings] = createSignal<HostAgentLimit | null>(null);
  const [loadError, setLoadError] = createSignal<string | null>(null);
  const [loaded, setLoaded] = createSignal(false);
  let generation = 0;

  createEffect(
    () => props.serverId,
    (serverId) => {
      setSettings(lastSettings.get(serverId) ?? null);
      setLoadError(null);
      setLoaded(false);
      const current = ++generation;
      untrack(calls)
        .getAgentLimit(serverId)
        .then(
          (next) => {
            if (current !== generation) return;
            lastSettings.set(serverId, next);
            setSettings(next);
            setLoaded(true);
          },
          (error: unknown) => {
            if (current !== generation) return;
            lastSettings.delete(serverId);
            setSettings(null);
            setLoadError(errorMessage(error, t("server.settings.agentLimitLoadFailed")));
          },
        );
    },
  );

  function save(limit: number | null): void {
    const current = settings();
    if (!current || current.limit === limit) return;
    const serverId = props.serverId;
    const request = ++generation;
    void props.run("agentLimit", async () => {
      const next = await calls().setAgentLimit({ limit }, serverId);
      lastSettings.set(serverId, next);
      if (request === generation) setSettings(next);
    });
  }

  const label = (choice: AgentLimitChoice) =>
    choice === "default"
      ? t("server.settings.agentLimitDefault", { count: settings()?.defaultLimit ?? 0 })
      : format.number(Number(choice));
  const description = () => {
    const error = loadError();
    if (error !== null) return error;
    const current = settings();
    return current ? t("server.settings.agentLimitDescription", { count: current.agentCount }) : null;
  };
  const allowsLargeLists = (current: HostAgentLimit) =>
    (current.limit ?? current.defaultLimit) > AGENT_LIST_LIMIT_WITHOUT_LARGE_LISTS;

  return (
    <Item>
      <ItemContent>
        <ItemTitle id="server-settings-agent-limit-label">{t("server.settings.agentLimit")}</ItemTitle>
        <Show when={description()} fallback={<ServerSettingPendingLine />}>
          {(text) => <ItemDescription>{text()}</ItemDescription>}
        </Show>
        <Show when={settings()}>
          {(current) => (
            <Show when={allowsLargeLists(current())}>
              <ItemDescription>
                {t("server.settings.agentLimitOldApps", { count: AGENT_LIST_LIMIT_WITHOUT_LARGE_LISTS })}
              </ItemDescription>
            </Show>
          )}
        </Show>
      </ItemContent>
      <Show
        when={settings()}
        fallback={
          <Show when={loadError() === null}>
            <ServerSettingPendingControl />
          </Show>
        }
      >
        {(current) => (
          <ItemActions>
            <Select<AgentLimitChoice>
              class="settings-modal-select"
              options={choicesWith(agentLimitChoice(current().limit))}
              value={agentLimitChoice(current().limit)}
              disabled={props.disabled || !loaded()}
              placement="bottom-end"
              onChange={(next) => {
                if (next) save(agentLimitOf(next));
              }}
              itemComponent={(item) => <SelectItem item={item.item}>{label(item.item.rawValue)}</SelectItem>}
            >
              <SelectTrigger size="sm" aria-labelledby="server-settings-agent-limit-label">
                <SelectValue<AgentLimitChoice>>{() => label(agentLimitChoice(current().limit))}</SelectValue>
              </SelectTrigger>
              <SelectContent mount={props.menuMount} />
            </Select>
          </ItemActions>
        )}
      </Show>
    </Item>
  );
}
