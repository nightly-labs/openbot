import {
  type OpenBotDesktopApi,
  REMOTE_CONTROL_ACCESS_LEVELS,
  type RemoteControlAccess,
  type RemoteControlPolicy,
  type RemoteControlPolicySettings,
} from "@openbot/contracts/ipc";
import type { AppTextKey } from "@openbot/i18n";
import {
  Alert,
  AlertContent,
  AlertDescription,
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
  SwitchField,
} from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import { createEffect, createStore, Show } from "solid-js";
import { serversPort } from "./servers-port";

const ACCESS_LABELS = {
  owner: "server.desktop.accessOwner",
  admins: "server.desktop.accessAdmins",
  members: "server.desktop.accessMembers",
} as const satisfies Record<RemoteControlAccess, AppTextKey>;

export type RemoteControlPolicyCalls = Pick<
  OpenBotDesktopApi["host"],
  "getRemoteControlPolicy" | "setRemoteControlPolicy"
>;

interface PolicyState {
  policy: RemoteControlPolicySettings | null;
  busy: boolean;
  error: string | null;
}

export function RemoteControlPolicySection(props: {
  serverId: string;
  remote: boolean;
  calls?: RemoteControlPolicyCalls | undefined;
  activeSessions: number;
  menuMount: HTMLElement | undefined;
}) {
  const { t, errorMessage } = useText();
  const [state, setState] = createStore<PolicyState>({ policy: null, busy: false, error: null });
  const calls = (): RemoteControlPolicyCalls => props.calls ?? serversPort().host;
  let loadedServerId: string | null = null;
  const askLocked = () => props.remote && state.policy?.askAvailable === true && state.policy.askOnHost;
  const askDisabled = () => state.busy || askLocked();

  createEffect(
    () => props.serverId,
    (serverId) => {
      if (serverId === loadedServerId) return;
      loadedServerId = serverId;
      setState((draft) => {
        draft.policy = null;
        draft.busy = false;
        draft.error = null;
      });
      calls()
        .getRemoteControlPolicy(serverId)
        .then(
          (policy) =>
            setState((draft) => {
              if (serverId === props.serverId) draft.policy = policy;
            }),
          (error: unknown) =>
            setState((draft) => {
              if (serverId === props.serverId) draft.error = errorMessage(error, t("server.desktop.policyLoadFailed"));
            }),
        );
    },
  );

  async function run(action: () => Promise<void>, fallback: AppTextKey): Promise<void> {
    const serverId = props.serverId;
    setState((draft) => {
      draft.busy = true;
      draft.error = null;
    });
    try {
      await action();
    } catch (error) {
      setState((draft) => {
        if (serverId === props.serverId) draft.error = errorMessage(error, t(fallback));
      });
    } finally {
      setState((draft) => {
        if (serverId === props.serverId) draft.busy = false;
      });
    }
  }

  function save(change: Partial<RemoteControlPolicy>): void {
    if (!state.policy) return;
    const serverId = props.serverId;
    void run(async () => {
      const latest = await calls().getRemoteControlPolicy(serverId);
      const saved = await calls().setRemoteControlPolicy(
        { access: latest.access, askOnHost: latest.askOnHost, ...change },
        serverId,
      );
      setState((draft) => {
        if (serverId === props.serverId) draft.policy = saved;
      });
    }, "server.desktop.policySaveFailed");
  }

  return (
    <>
      <Show when={state.error}>
        <Alert tone="warning" role="alert">
          <AlertContent>
            <AlertDescription>{state.error}</AlertDescription>
          </AlertContent>
        </Alert>
      </Show>
      <ItemGroup class="settings-modal-card">
        <Show when={state.policy}>
          {(policy) => (
            <>
              <Item>
                <ItemContent>
                  <ItemTitle id="server-settings-remote-control-access-label">
                    {t("server.desktop.accessLabel")}
                  </ItemTitle>
                  <ItemDescription>{t("server.desktop.accessDescription")}</ItemDescription>
                </ItemContent>
                <ItemActions>
                  <Select<RemoteControlAccess>
                    class="settings-modal-select"
                    options={[...REMOTE_CONTROL_ACCESS_LEVELS]}
                    value={policy().access}
                    disabled={state.busy}
                    placement="bottom-end"
                    onChange={(access) => {
                      if (access && access !== policy().access) save({ access });
                    }}
                    itemComponent={(item) => (
                      <SelectItem item={item.item}>{t(ACCESS_LABELS[item.item.rawValue])}</SelectItem>
                    )}
                  >
                    <SelectTrigger size="sm" aria-labelledby="server-settings-remote-control-access-label">
                      <SelectValue<RemoteControlAccess>>
                        {(select) => {
                          const access = select.selectedOption();
                          return access ? t(ACCESS_LABELS[access]) : "";
                        }}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent mount={props.menuMount} />
                  </Select>
                </ItemActions>
              </Item>
              <Show when={policy().askAvailable || policy().askOnHost}>
                <SwitchField
                  checked={policy().askOnHost}
                  disabled={askDisabled()}
                  onChange={(askOnHost) => save({ askOnHost })}
                  label={t("server.desktop.askLabel")}
                  description={t("server.desktop.askDescription")}
                />
              </Show>
            </>
          )}
        </Show>
        <Show when={props.activeSessions > 0}>
          <Item>
            <ItemContent>
              <ItemTitle>{t("server.desktop.activeTitle", { active: props.activeSessions })}</ItemTitle>
              <ItemDescription>{t("server.desktop.activeDescription")}</ItemDescription>
            </ItemContent>
            <ItemActions>
              <Button
                type="button"
                size="sm"
                variant="destructive"
                disabled={state.busy}
                onClick={() =>
                  void run(async () => {
                    await serversPort().host.stopRemoteControl();
                  }, "server.desktop.stopFailed")
                }
              >
                {t("server.desktop.stopAll")}
              </Button>
            </ItemActions>
          </Item>
        </Show>
      </ItemGroup>
    </>
  );
}
