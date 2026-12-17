import type { AgentSummary, ComputerAccessSetting, OpenBotDesktopApi } from "@openbot/contracts/ipc";
import {
  CLIENT_COMPUTER_ACCESS,
  CLIENT_COMPUTER_LIMITS,
  type ClientComputerAccess,
  type ClientComputerDelegation,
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
import { createEffect, createSignal, For, onCleanup, Show, untrack } from "solid-js";

type ServerComputerAccessCalls = Pick<OpenBotDesktopApi["agent"], "getComputerAccess" | "setComputerAccess">;

export interface ServerComputerAccessOptions {
  calls: ServerComputerAccessCalls;
  onServersChanged: OpenBotDesktopApi["servers"]["onEvent"];
  computerUse: boolean;
  listAgents: () => Promise<readonly Pick<AgentSummary, "id" | "name">[]>;
}

const ACCESS_LABEL = {
  ask: "server.settings.computerAccessAsk",
  full: "server.settings.computerAccessFull",
} as const;

const DELEGATION_MODES = ["off", "all", "chosen"] as const;
type DelegationMode = (typeof DELEGATION_MODES)[number];

const DELEGATION_LABEL = {
  off: "server.settings.computerDelegationOff",
  all: "server.settings.computerDelegationAll",
  chosen: "server.settings.computerDelegationChosen",
} as const;

const DELEGATION_DESCRIPTION = {
  off: "server.settings.computerDelegationDescription",
  all: "server.settings.computerDelegationAllDescription",
  chosen: "server.settings.computerDelegationChosenDescription",
} as const;

function delegationMode(delegation: ClientComputerDelegation | null): DelegationMode {
  if (delegation === null) return "off";
  return delegation.agents === "all" ? "all" : "chosen";
}

function chosenAgents(delegation: ClientComputerDelegation | null): readonly string[] {
  return delegation === null || delegation.agents === "all" ? [] : delegation.agents;
}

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
  const [agents, setAgents] = createSignal<readonly Pick<AgentSummary, "id" | "name">[] | null>(null);
  const [agentsError, setAgentsError] = createSignal<string | null>(null);
  const [choosing, setChoosing] = createSignal(false);
  let generation = 0;

  createEffect(
    () => props.serverId,
    (serverId) => {
      const current = ++generation;
      setSetting(null);
      setLoadError(null);
      setAgents(null);
      setAgentsError(null);
      setChoosing(false);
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

  createEffect(
    () => (setting()?.delegationAvailable === true && setting()?.sharing === true ? props.serverId : null),
    (serverId) => {
      if (serverId === null || agents() !== null) return;
      untrack(() => props.listAgents)().then(
        (list) => {
          if (serverId === props.serverId) setAgents(list);
        },
        (error: unknown) => {
          if (serverId === props.serverId)
            setAgentsError(errorMessage(error, t("server.settings.computerDelegationAgentsLoadFailed")));
        },
      );
    },
  );

  function sameSetting(left: ComputerAccessSetting | null, right: ComputerAccessSetting): boolean {
    return (
      left?.sharing === right.sharing &&
      left.access === right.access &&
      left.name === right.name &&
      JSON.stringify(left.delegation) === JSON.stringify(right.delegation)
    );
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

  function save(next: ComputerAccessSetting): void {
    const serverId = props.serverId;
    const request = ++generation;
    void props.run("computerAccess", async () => {
      await props.calls.setComputerAccess(next, serverId);
      if (request === generation) setSetting(next);
      const saved = await props.calls.getComputerAccess(serverId);
      if (request === generation) setSetting(saved);
    });
  }

  function rename(current: ComputerAccessSetting, input: HTMLInputElement): void {
    const name = input.value.trim();
    if (name === current.name) return;
    input.value = name || current.name;
    save({ ...current, name });
  }

  const label = (access: ClientComputerAccess | null) => (access === null ? "" : t(ACCESS_LABEL[access]));
  const delegationLabel = (mode: DelegationMode | null) => (mode === null ? "" : t(DELEGATION_LABEL[mode]));
  const mode = (current: ComputerAccessSetting) =>
    choosing() && current.delegation === null ? "chosen" : delegationMode(current.delegation);

  const chosenSetting = () => {
    const current = setting();
    return current?.sharing && current.delegationAvailable && mode(current) === "chosen" ? current : null;
  };

  function chooseMode(current: ComputerAccessSetting, next: DelegationMode): void {
    setChoosing(next === "chosen");
    if (next === "off" && current.delegation !== null) save({ ...current, delegation: null });
    if (next === "all") save({ ...current, delegation: { agents: "all" } });
    if (next === "chosen" && current.delegation?.agents === "all") save({ ...current, delegation: null });
  }

  function toggleAgent(current: ComputerAccessSetting, agentId: string, allowed: boolean): void {
    const others = chosenAgents(current.delegation).filter((id) => id !== agentId);
    const next = allowed ? [...others, agentId] : others;
    setChoosing(true);
    save({ ...current, delegation: next.length ? { agents: next } : null });
  }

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
                    checked={current().sharing}
                    disabled={props.disabled}
                    onChange={(sharing) => save({ ...current(), sharing })}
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
                      if (access !== null && access !== current().access) save({ ...current(), access });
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
          <Show when={setting()?.sharing && setting()?.delegationAvailable ? setting() : null}>
            {(current) => (
              <Item>
                <ItemContent>
                  <ItemTitle id="server-settings-computer-delegation-label">
                    {t("server.settings.computerDelegation")}
                  </ItemTitle>
                  <ItemDescription>{t(DELEGATION_DESCRIPTION[mode(current())])}</ItemDescription>
                </ItemContent>
                <ItemActions>
                  <Select<DelegationMode>
                    class="settings-modal-select"
                    options={[...DELEGATION_MODES]}
                    value={mode(current())}
                    disabled={props.disabled}
                    placement="bottom-end"
                    onChange={(next) => {
                      if (next !== null && next !== mode(current())) chooseMode(current(), next);
                    }}
                    itemComponent={(item) => (
                      <SelectItem item={item.item}>{delegationLabel(item.item.rawValue)}</SelectItem>
                    )}
                  >
                    <SelectTrigger size="sm" aria-labelledby="server-settings-computer-delegation-label">
                      <SelectValue<DelegationMode>>
                        {(state) => delegationLabel(state.selectedOption() ?? null)}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent mount={props.menuMount} />
                  </Select>
                </ItemActions>
              </Item>
            )}
          </Show>
          <Show when={chosenSetting()}>
            {(current) => (
              <>
                <Show
                  when={
                    agentsError() ?? (agents()?.length === 0 ? t("server.settings.computerDelegationNoAgents") : null)
                  }
                >
                  {(message) => (
                    <Item>
                      <ItemContent>
                        <ItemDescription>{message()}</ItemDescription>
                      </ItemContent>
                    </Item>
                  )}
                </Show>
                <For each={agents() ?? []}>
                  {(agent) => (
                    <Item>
                      <ItemContent>
                        <ItemTitle id={`server-settings-computer-delegation-agent-${agent.id}`}>{agent.name}</ItemTitle>
                      </ItemContent>
                      <ItemActions>
                        <Switch
                          checked={chosenAgents(current().delegation).includes(agent.id)}
                          disabled={props.disabled}
                          onChange={(allowed) => toggleAgent(current(), agent.id, allowed)}
                          aria-labelledby={`server-settings-computer-delegation-agent-${agent.id}`}
                        />
                      </ItemActions>
                    </Item>
                  )}
                </For>
              </>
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
