import {
  NEEDS_ME_NOTIFICATION_KINDS,
  NOTIFICATION_AWAY_SECONDS,
  NOTIFICATION_DEVICES,
  NOTIFICATION_KINDS,
  NOTIFICATION_RULE_LEVELS,
  NOTIFICATION_SERVER_SCOPE_ID,
  type NotificationDefaults,
  type NotificationDevice,
  type NotificationException,
  type NotificationKind,
  type NotificationRuleLevel,
  type NotificationRules as NotificationRuleSet,
  type NotificationScope,
  type ServerSummary,
} from "@openbot/contracts/ipc";
import type { AppTextKey } from "@openbot/i18n";
import {
  effectiveNotificationKinds,
  findNotificationException,
  kindsForLevel,
  notificationException,
  notificationMuteActive,
} from "@openbot/team-client/notification-rules";
import { classifyFailure } from "@openbot/telemetry";
import {
  Button,
  Check,
  ChevronRight,
  Dialog,
  DropdownMenu,
  Hash,
  IconButton,
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
  Plus,
  RadioGroup,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  SettingsSection,
  SwitchField,
  Trash2,
  toast,
  X,
} from "@openbot/ui";
import { createEffect, createSignal, For, Show } from "solid-js";
import type { AgentProfile } from "../../data";
import { type TextValue, useText } from "../../text";
import { AgentAvatar } from "../agents/AgentAvatar";
import { serverMuteDescription } from "../servers/ServerActionItems";
import { ServerMark } from "../servers/ServerRail";
import { NotificationScopeTitle } from "./NotificationMatrix";

export interface NotificationRulesAgent extends Pick<AgentProfile, "avatarSeed" | "avatarHue" | "avatarUrl"> {
  id: string;
  name: string;
  detail: string;
}

export interface NotificationRulesChannel {
  id: string;
  name: string;
}

export interface NotificationRulesServer {
  id: string;
  name: string;
  logoUrl: string | null;
  appearance: NonNullable<ServerSummary["appearance"]> | null;
  offline: boolean;
  status: "loading" | "failed" | "ready";
  rules: NotificationRuleSet | null;
  agents: readonly NotificationRulesAgent[];
  channels: readonly NotificationRulesChannel[];
}

export interface NotificationRulesTarget {
  serverId: string;
  scope: NotificationScope;
  id: string;
}

export interface NotificationRulesProps {
  servers: readonly NotificationRulesServer[];
  defaults: NotificationDefaults | null;
  onlyMyAgentsAvailable?: boolean | undefined;
  onSetDefaults: (defaults: NotificationDefaults) => Promise<void>;
  onSetException: (serverId: string, exception: NotificationException) => Promise<void>;
  onRemoveException: (serverId: string, scope: NotificationScope, id: string) => Promise<void>;
  onRetry?: ((serverId: string) => void) | undefined;
  focusRequest?: { serverId: string; nonce: number } | null | undefined;
  openTarget?: NotificationRulesTarget | null | undefined;
  menuMount?: HTMLElement | undefined;
  now?: number | undefined;
}

type KindGroup = "needs-me" | "updates";
type MuteChoice = "current" | "off" | "1h" | "8h" | "tomorrow" | "forever";

const KIND_GROUPS: readonly KindGroup[] = ["needs-me", "updates"];
const MUTE_CHOICES: readonly MuteChoice[] = ["off", "1h", "8h", "tomorrow", "forever"];
const TOMORROW_HOUR = 8;
const HOUR_MS = 60 * 60_000;

const GROUP_TITLES = {
  "needs-me": "settings.notificationRules.groupNeedsMe",
  updates: "settings.notificationRules.groupUpdates",
} as const satisfies Record<KindGroup, AppTextKey>;

const KIND_TEXT = {
  input: { title: "settings.notificationRules.kindInput", description: "settings.notificationRules.kindInputDetail" },
  approval: {
    title: "settings.notificationRules.kindApproval",
    description: "settings.notificationRules.kindApprovalDetail",
  },
  "sign-in": {
    title: "settings.notificationRules.kindSignIn",
    description: "settings.notificationRules.kindSignInDetail",
  },
  browser: {
    title: "settings.notificationRules.kindBrowser",
    description: "settings.notificationRules.kindBrowserDetail",
  },
  reply: { title: "settings.notificationRules.kindReply", description: "settings.notificationRules.kindReplyDetail" },
  failed: {
    title: "settings.notificationRules.kindFailed",
    description: "settings.notificationRules.kindFailedDetail",
  },
  workflow: {
    title: "settings.notificationRules.kindWorkflow",
    description: "settings.notificationRules.kindWorkflowDetail",
  },
  channel: {
    title: "settings.notificationRules.kindChannel",
    description: "settings.notificationRules.kindChannelDetail",
  },
  thread: {
    title: "settings.notificationRules.kindThread",
    description: "settings.notificationRules.kindThreadDetail",
  },
} as const satisfies Record<NotificationKind, { title: AppTextKey; description: AppTextKey }>;

const LEVEL_LABELS = {
  default: "settings.notificationRules.levelDefault",
  all: "settings.notificationRules.levelAll",
  "needs-me": "settings.notificationRules.levelNeedsMe",
  nothing: "settings.notificationRules.levelNothing",
  custom: "settings.notificationRules.levelCustom",
} as const satisfies Record<NotificationRuleLevel, AppTextKey>;

const LEVEL_DETAILS: Partial<Record<NotificationRuleLevel, AppTextKey>> = {
  "needs-me": "settings.notificationRules.levelNeedsMeDetail",
  custom: "settings.notificationRules.levelCustomDetail",
};

const DEVICE_TEXT = {
  computer: {
    title: "settings.notificationRules.deviceComputer",
    description: "settings.notificationRules.deviceComputerDetail",
  },
  phone: {
    title: "settings.notificationRules.devicePhone",
    description: "settings.notificationRules.devicePhoneDetail",
  },
} as const satisfies Record<NotificationDevice, { title: AppTextKey; description: AppTextKey }>;

const MUTE_LABELS = {
  off: "settings.notificationRules.muteOff",
  "1h": "server.mute.for1Hour",
  "8h": "server.mute.for8Hours",
  tomorrow: "settings.notificationRules.muteUntilTomorrow",
  forever: "server.mute.untilTurnedOn",
} as const satisfies Record<Exclude<MuteChoice, "current">, AppTextKey>;

const SCOPE_TEXT = {
  server: {
    sendTo: "settings.notificationRules.sendToServer",
    mute: "settings.notificationRules.muteServer",
    note: "settings.notificationRules.noteServer",
  },
  agent: {
    sendTo: "settings.notificationRules.sendToAgent",
    mute: "settings.notificationRules.muteAgent",
    note: "settings.notificationRules.noteAgent",
  },
  channel: {
    sendTo: "settings.notificationRules.sendToChannel",
    mute: "settings.notificationRules.muteChannel",
    note: null,
  },
} as const satisfies Record<NotificationScope, { sendTo: AppTextKey; mute: AppTextKey; note: AppTextKey | null }>;

function kindsOf(group: KindGroup): NotificationKind[] {
  return NOTIFICATION_KINDS.filter((kind) => NEEDS_ME_NOTIFICATION_KINDS.includes(kind) === (group === "needs-me"));
}

function isLevel(value: string): value is NotificationRuleLevel {
  return NOTIFICATION_RULE_LEVELS.some((level) => level === value);
}

function muteUntil(choice: MuteChoice, now: number): number | null | undefined {
  if (choice === "1h") return now + HOUR_MS;
  if (choice === "8h") return now + 8 * HOUR_MS;
  if (choice === "forever") return null;
  if (choice === "tomorrow") {
    const tomorrow = new Date(now);
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(TOMORROW_HOUR, 0, 0, 0);
    return tomorrow.getTime();
  }
  return undefined;
}

function serverException(rules: NotificationRuleSet): NotificationException | undefined {
  return findNotificationException(rules, "server", NOTIFICATION_SERVER_SCOPE_ID);
}

function levelSummary(text: TextValue, exception: NotificationException): string {
  if (exception.level !== "custom") return text.t(LEVEL_LABELS[exception.level]);
  const kinds = NOTIFICATION_KINDS.filter((kind) => exception.kinds.includes(kind));
  if (kinds.length === 0) return text.t("settings.notificationRules.levelNothing");
  return text.format.list(kinds.map((kind) => text.t(KIND_TEXT[kind].title)));
}

function inheritedSummary(
  text: TextValue,
  server: NotificationRulesServer,
  scope: NotificationScope,
): { server: string; summary: string } | null {
  if (scope === "server" || !server.rules) return null;
  const inherited = serverException(server.rules);
  if (!inherited || inherited.level === "default") return null;
  return { server: server.name, summary: levelSummary(text, inherited) };
}

function deviceSummary(text: TextValue, exception: NotificationException): string | null {
  if (exception.level === "nothing") return null;
  const on = NOTIFICATION_DEVICES.filter((device) => exception.devices[device]);
  if (on.length === NOTIFICATION_DEVICES.length) return null;
  const [only] = on;
  if (!only) return text.t("settings.notificationRules.noDevices");
  return text.t("settings.notificationRules.deviceOnly", { device: text.t(DEVICE_TEXT[only].title) });
}

function exceptionSummary(
  text: TextValue,
  server: NotificationRulesServer,
  exception: NotificationException,
  now: number,
): string {
  const parts: string[] = [];
  if (notificationMuteActive(exception, now))
    parts.push(serverMuteDescription({ notificationsMutedUntil: exception.mute?.until ?? null }, text.t, text.format));
  if (exception.level === "default") {
    const inherited = inheritedSummary(text, server, exception.scope);
    parts.push(
      inherited
        ? text.t("settings.notificationRules.usesServer", inherited)
        : text.t("settings.notificationRules.levelDefault"),
    );
  } else parts.push(levelSummary(text, exception));
  const devices = deviceSummary(text, exception);
  if (devices) parts.push(devices);
  return parts.join(" · ");
}

interface TargetInfo {
  name: string;
  agent?: NotificationRulesAgent | undefined;
}

function targetInfo(
  text: TextValue,
  server: NotificationRulesServer,
  scope: NotificationScope,
  id: string,
): TargetInfo {
  if (scope === "server") return { name: server.name };
  if (scope === "agent") {
    const agent = server.agents.find((candidate) => candidate.id === id);
    return agent
      ? { name: agent.name, agent }
      : { name: text.t("settings.notificationRules.unknownAgent"), agent: undefined };
  }
  const channel = server.channels.find((candidate) => candidate.id === id);
  return {
    name: channel ? `#${channel.name}` : text.t("settings.notificationRules.unknownChannel"),
  };
}

function TargetFace(props: {
  server: NotificationRulesServer;
  scope: NotificationScope;
  agent?: NotificationRulesAgent | undefined;
}) {
  return (
    <Show
      when={props.scope === "agent" ? props.agent : undefined}
      fallback={
        <Show
          when={props.scope === "server"}
          fallback={
            <span class="notification-rules-face notification-rules-channel-face" aria-hidden="true">
              <Hash />
            </span>
          }
        >
          <span class="notification-rules-face notification-rules-server-face" aria-hidden="true">
            <ServerMark server={props.server} />
          </span>
        </Show>
      }
    >
      {(agent) => (
        <span class="integrations-agent-face" data-size="sm" aria-hidden="true">
          <AgentAvatar agent={agent()} motion="idle" />
        </span>
      )}
    </Show>
  );
}

function ChoiceSelect<Choice extends string>(props: {
  label: string;
  options: readonly Choice[];
  value: Choice;
  name: (value: Choice) => string;
  disabled?: boolean | undefined;
  mount?: HTMLElement | undefined;
  onChange: (value: Choice) => void;
}) {
  return (
    <Select<Choice>
      class="settings-modal-select notification-rules-select"
      options={[...props.options]}
      optionTextValue={props.name}
      value={props.value}
      disabled={props.disabled === true}
      onChange={(value) => value !== null && props.onChange(value)}
      placement="bottom-end"
      itemComponent={(itemProps) => (
        <SelectItem item={itemProps.item}>{props.name(itemProps.item.rawValue)}</SelectItem>
      )}
    >
      <SelectTrigger size="sm" aria-label={props.label}>
        <SelectValue<Choice>>{(state) => props.name(state.selectedOption())}</SelectValue>
      </SelectTrigger>
      <SelectContent mount={props.mount} />
    </Select>
  );
}

function KindSwitches(props: {
  kinds: readonly NotificationKind[];
  disabled?: boolean | undefined;
  onChange: (kind: NotificationKind, on: boolean) => void;
}) {
  const { t } = useText();
  return (
    <For each={KIND_GROUPS}>
      {(group) => (
        <div class="notification-rules-group">
          <span class="notification-rules-group-label">{t(GROUP_TITLES[group])}</span>
          <ItemGroup class="settings-modal-card">
            <For each={kindsOf(group)}>
              {(kind) => (
                <SwitchField
                  checked={props.kinds.includes(kind)}
                  disabled={props.disabled === true}
                  onChange={(checked) => props.onChange(kind, checked)}
                  label={t(KIND_TEXT[kind].title)}
                  description={t(KIND_TEXT[kind].description)}
                />
              )}
            </For>
          </ItemGroup>
        </div>
      )}
    </For>
  );
}

function awayName(text: TextValue, value: string): string {
  const seconds = Number(value);
  return seconds < 60
    ? text.t("settings.notificationRules.awaySeconds", { seconds })
    : text.t("settings.notificationRules.awayMinutes", { minutes: seconds / 60 });
}

export function NotificationRules(props: NotificationRulesProps) {
  const text = useText();
  const { t } = text;
  const [open, setOpen] = createSignal<NotificationRulesTarget | null>(null);
  let root: HTMLDivElement | undefined;
  let handledFocus = 0;
  const now = () => props.now ?? Date.now();

  function showFailure(error: unknown): void {
    toast.error(t("server.notifications.changeFailedTitle"), {
      error,
      fallback: t("server.notifications.changeFailedDescription"),
      report: { operation: "settings", source: "action", cause_code: classifyFailure(error) },
    });
  }

  function run(action: () => Promise<void>): void {
    void action().catch(showFailure);
  }

  const shownDefaults = () => props.defaults;

  function changeDefaults(change: (defaults: NotificationDefaults) => NotificationDefaults): void {
    const current = shownDefaults();
    if (!current) return;
    run(() => props.onSetDefaults(change(current)));
  }

  const readyServers = () => props.servers.filter((server) => server.status === "ready" && server.rules !== null);

  const exceptionRows = () =>
    readyServers().flatMap((server) => {
      const rules = server.rules;
      if (!rules) return [];
      const order: NotificationScope[] = ["server", "agent", "channel"];
      const name = (exception: NotificationException) => targetInfo(text, server, exception.scope, exception.id).name;
      return [...rules.exceptions]
        .sort(
          (left, right) =>
            order.indexOf(left.scope) - order.indexOf(right.scope) ||
            name(left).localeCompare(name(right), text.format.locale),
        )
        .map((exception) => ({ server, exception }));
    });

  const unavailableServers = () => props.servers.filter((server) => server.status !== "ready" || server.offline);

  const findServer = (serverId: string) => props.servers.find((server) => server.id === serverId);

  createEffect(
    () => {
      const request = props.focusRequest;
      if (!request || request.nonce === handledFocus) return null;
      const server = findServer(request.serverId);
      if (server?.status === "loading") return null;
      const hasException = server?.rules ? serverException(server.rules) !== undefined : false;
      return { request, hasException };
    },
    (focus) => {
      if (!focus) return;
      handledFocus = focus.request.nonce;
      if (focus.hasException) {
        setOpen({ serverId: focus.request.serverId, scope: "server", id: NOTIFICATION_SERVER_SCOPE_ID });
        return;
      }
      requestAnimationFrame(() => root?.scrollIntoView({ block: "start" }));
    },
  );

  createEffect(
    () => props.openTarget ?? null,
    (target) => {
      if (target) setOpen(target);
    },
  );

  const awayOptions = NOTIFICATION_AWAY_SECONDS.map(String);

  return (
    <div
      class="notification-rules"
      ref={(element) => {
        root = element;
      }}
    >
      <SettingsSection
        data-settings-row="settings.notifications.whatYouHear"
        title={
          <NotificationScopeTitle
            title={t("settings.notifications.whatYouHear")}
            scope="settings.notifications.allDevices"
          />
        }
        description={t("settings.notificationRules.defaultsDescription")}
      >
        <div class="notification-rules-stack">
          <KindSwitches
            kinds={shownDefaults()?.kinds ?? []}
            disabled={!shownDefaults()}
            onChange={(kind, on) =>
              changeDefaults((defaults) => ({
                ...defaults,
                kinds: NOTIFICATION_KINDS.filter((item) => (item === kind ? on : defaults.kinds.includes(item))),
              }))
            }
          />
          <Show when={props.onlyMyAgentsAvailable}>
            <div class="notification-rules-group">
              <span class="notification-rules-group-label">{t("settings.notificationRules.groupAgents")}</span>
              <ItemGroup class="settings-modal-card">
                <SwitchField
                  checked={shownDefaults()?.onlyMyAgents === true}
                  disabled={!shownDefaults()}
                  onChange={(checked) => changeDefaults((defaults) => ({ ...defaults, onlyMyAgents: checked }))}
                  label={t("settings.notificationRules.onlyMyAgents")}
                  description={t("settings.notificationRules.onlyMyAgentsDetail")}
                />
              </ItemGroup>
            </div>
          </Show>
        </div>
      </SettingsSection>

      <SettingsSection
        title={t("settings.notificationRules.exceptions")}
        description={t("settings.notificationRules.exceptionsDescription")}
      >
        <ItemGroup class="settings-modal-card">
          <For each={exceptionRows()} keyed={(row) => `${row.server.id} ${row.exception.scope}:${row.exception.id}`}>
            {(row) => {
              const info = () => targetInfo(text, row().server, row().exception.scope, row().exception.id);
              return (
                <Item class="settings-modal-row" size="compact">
                  <ItemMedia class="notification-rules-media">
                    <TargetFace server={row().server} scope={row().exception.scope} agent={info().agent} />
                  </ItemMedia>
                  <ItemContent>
                    <ItemTitle>{info().name}</ItemTitle>
                    <ItemDescription class="notification-rules-summary">
                      {row().server.offline
                        ? t("settings.notificationRules.offline")
                        : exceptionSummary(text, row().server, row().exception, now())}
                    </ItemDescription>
                  </ItemContent>
                  <ItemActions>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      disabled={row().server.offline}
                      aria-haspopup="dialog"
                      aria-label={t("settings.notificationRules.editFor", { name: info().name })}
                      onClick={() =>
                        setOpen({ serverId: row().server.id, scope: row().exception.scope, id: row().exception.id })
                      }
                    >
                      {t("common.edit")}
                      <ChevronRight aria-hidden="true" />
                    </Button>
                  </ItemActions>
                </Item>
              );
            }}
          </For>
          <For each={unavailableServers()} keyed={(server) => server.id}>
            {(server) => (
              <Item class="settings-modal-row" size="compact">
                <ItemMedia class="notification-rules-media">
                  <TargetFace server={server()} scope="server" />
                </ItemMedia>
                <ItemContent>
                  <ItemTitle>{server().name}</ItemTitle>
                  <ItemDescription class="notification-rules-summary" aria-live="polite">
                    {server().offline
                      ? t("settings.notificationRules.offline")
                      : server().status === "loading"
                        ? t("common.loading")
                        : t("settings.notificationRules.loadFailed")}
                  </ItemDescription>
                </ItemContent>
                <Show when={!server().offline && server().status === "failed" && props.onRetry}>
                  {(retry) => (
                    <ItemActions>
                      <Button type="button" size="sm" variant="ghost" onClick={() => retry()(server().id)}>
                        {t("common.retry")}
                      </Button>
                    </ItemActions>
                  )}
                </Show>
              </Item>
            )}
          </For>
          <AddExceptionMenu
            servers={readyServers().filter((server) => !server.offline)}
            menuMount={props.menuMount}
            onChoose={(target) => {
              const server = findServer(target.serverId);
              if (server?.rules) {
                const kinds = effectiveNotificationKinds(server.rules, {
                  agentId: target.scope === "agent" ? target.id : null,
                  channelId: target.scope === "channel" ? target.id : null,
                });
                run(() =>
                  props.onSetException(
                    target.serverId,
                    notificationException(target.scope, target.id, "custom", kinds),
                  ),
                );
              }
              setOpen(target);
            }}
          />
        </ItemGroup>
      </SettingsSection>

      <SettingsSection title={t("settings.notificationRules.betweenDevices")}>
        <ItemGroup class="settings-modal-card">
          <SwitchField
            checked={shownDefaults()?.phoneOnlyWhenAway ?? false}
            disabled={!shownDefaults()}
            onChange={(checked) => changeDefaults((defaults) => ({ ...defaults, phoneOnlyWhenAway: checked }))}
            label={t("settings.notificationRules.phoneWhenAway")}
            description={t("settings.notificationRules.phoneWhenAwayDetail")}
          />
          <Item class="settings-modal-row">
            <ItemContent>
              <ItemTitle>{t("settings.notificationRules.awayAfter")}</ItemTitle>
              <ItemDescription>{t("settings.notificationRules.awayAfterDetail")}</ItemDescription>
            </ItemContent>
            <ItemActions>
              <ChoiceSelect
                label={t("settings.notificationRules.awayAfter")}
                options={awayOptions}
                value={String(shownDefaults()?.awayAfterSeconds ?? NOTIFICATION_AWAY_SECONDS[0])}
                name={(value) => awayName(text, value)}
                disabled={!shownDefaults()?.phoneOnlyWhenAway}
                mount={props.menuMount}
                onChange={(value) => changeDefaults((defaults) => ({ ...defaults, awayAfterSeconds: Number(value) }))}
              />
            </ItemActions>
          </Item>
        </ItemGroup>
      </SettingsSection>

      <Show
        when={(() => {
          const target = open();
          const server = target ? findServer(target.serverId) : undefined;
          return target && server?.rules && !server.offline ? { target, server } : undefined;
        })()}
      >
        {(panel) => (
          <ExceptionPanel
            server={panel().server}
            target={panel().target}
            defaults={shownDefaults()}
            now={now()}
            onChange={(exception) => run(() => props.onSetException(panel().server.id, exception))}
            onRemove={() => {
              const target = panel().target;
              run(() => props.onRemoveException(target.serverId, target.scope, target.id));
              setOpen(null);
            }}
            onClose={() => setOpen(null)}
          />
        )}
      </Show>
    </div>
  );
}

function AddExceptionMenu(props: {
  servers: readonly NotificationRulesServer[];
  menuMount: HTMLElement | undefined;
  onChoose: (target: NotificationRulesTarget) => void;
}) {
  const { t } = useText();
  const has = (server: NotificationRulesServer, scope: NotificationScope, id: string) =>
    server.rules ? findNotificationException(server.rules, scope, id) !== undefined : false;
  const groups = () =>
    props.servers
      .map((server) => ({
        server,
        whole: !has(server, "server", NOTIFICATION_SERVER_SCOPE_ID),
        agents: server.agents.filter((agent) => !has(server, "agent", agent.id)),
        channels: server.channels.filter((channel) => !has(server, "channel", channel.id)),
      }))
      .filter((group) => group.whole || group.agents.length > 0 || group.channels.length > 0);
  return (
    <Show when={groups().length > 0}>
      <DropdownMenu.Root placement="bottom-start" gutter={4} modal={false}>
        <DropdownMenu.Trigger class="notification-matrix-add">
          <span class="notification-matrix-add-icon">
            <Plus aria-hidden="true" />
          </span>
          <span>{t("settings.notificationRules.addException")}</span>
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal mount={props.menuMount ?? document.body}>
          <DropdownMenu.Content class="notification-rules-menu">
            <For each={groups()} keyed={(group) => group.server.id}>
              {(group) => (
                <DropdownMenu.Sub gutter={4}>
                  <DropdownMenu.SubTrigger>
                    <TargetFace server={group().server} scope="server" />
                    <span>{group().server.name}</span>
                    <ChevronRight class="notification-rules-menu-chevron size-4" aria-hidden="true" />
                  </DropdownMenu.SubTrigger>
                  <DropdownMenu.Portal mount={props.menuMount ?? document.body}>
                    <DropdownMenu.SubContent
                      class="ui-action-menu notification-rules-menu"
                      aria-label={group().server.name}
                    >
                      <Show when={group().whole}>
                        <DropdownMenu.Item
                          onSelect={() =>
                            props.onChoose({
                              serverId: group().server.id,
                              scope: "server",
                              id: NOTIFICATION_SERVER_SCOPE_ID,
                            })
                          }
                        >
                          <TargetFace server={group().server} scope="server" />
                          <span>{t("settings.notificationRules.wholeServer")}</span>
                        </DropdownMenu.Item>
                      </Show>
                      <For each={group().agents} keyed={(agent) => agent.id}>
                        {(agent) => (
                          <DropdownMenu.Item
                            onSelect={() =>
                              props.onChoose({ serverId: group().server.id, scope: "agent", id: agent().id })
                            }
                          >
                            <TargetFace server={group().server} scope="agent" agent={agent()} />
                            <span>{agent().name}</span>
                          </DropdownMenu.Item>
                        )}
                      </For>
                      <Show when={group().channels.length > 0 && (group().whole || group().agents.length > 0)}>
                        <DropdownMenu.Separator />
                      </Show>
                      <For each={group().channels} keyed={(channel) => channel.id}>
                        {(channel) => (
                          <DropdownMenu.Item
                            onSelect={() =>
                              props.onChoose({ serverId: group().server.id, scope: "channel", id: channel().id })
                            }
                          >
                            <TargetFace server={group().server} scope="channel" />
                            <span>#{channel().name}</span>
                          </DropdownMenu.Item>
                        )}
                      </For>
                    </DropdownMenu.SubContent>
                  </DropdownMenu.Portal>
                </DropdownMenu.Sub>
              )}
            </For>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
    </Show>
  );
}

function ExceptionPanel(props: {
  server: NotificationRulesServer;
  target: NotificationRulesTarget;
  defaults: NotificationDefaults | null;
  now: number;
  onChange: (exception: NotificationException) => void;
  onRemove: () => void;
  onClose: () => void;
}) {
  const text = useText();
  const { t } = text;
  const [panel, setPanel] = createSignal<HTMLElement>();
  const own = () =>
    props.server.rules ? findNotificationException(props.server.rules, props.target.scope, props.target.id) : undefined;
  const current = (): NotificationException =>
    own() ?? notificationException(props.target.scope, props.target.id, "default");
  const level = () => current().level;
  const info = () => targetInfo(text, props.server, props.target.scope, props.target.id);
  const inherited = () => inheritedSummary(text, props.server, props.target.scope);
  const shownKinds = (): readonly NotificationKind[] => {
    const exception = current();
    if (exception.level === "custom") return exception.kinds;
    if (exception.level === "default") {
      const parent = props.server.rules ? serverException(props.server.rules) : undefined;
      if (props.target.scope !== "server" && parent && parent.level !== "default") {
        return parent.level === "custom" ? parent.kinds : kindsForLevel(parent.level);
      }
      return props.defaults?.kinds ?? [];
    }
    return kindsForLevel(exception.level);
  };
  const mute = (): MuteChoice => {
    const exception = current();
    if (!notificationMuteActive(exception, props.now)) return "off";
    return exception.mute?.until === null ? "forever" : "current";
  };
  const muteOptions = (): MuteChoice[] => (mute() === "current" ? ["current", ...MUTE_CHOICES] : [...MUTE_CHOICES]);
  const muteName = (choice: MuteChoice) =>
    choice === "current"
      ? serverMuteDescription({ notificationsMutedUntil: current().mute?.until ?? null }, t, text.format)
      : t(MUTE_LABELS[choice]);
  const kindLine = () => {
    if (props.target.scope === "server") return t("settings.notificationRules.kindServer");
    return props.target.scope === "agent"
      ? t("settings.notificationRules.kindAgentOn", { server: props.server.name })
      : t("settings.notificationRules.kindChannelOn", { server: props.server.name });
  };
  const update = (change: Partial<NotificationException>) => props.onChange({ ...current(), ...change });
  let content: HTMLElement | undefined;
  return (
    <Dialog.Root open onOpenChange={(isOpen) => !isOpen && props.onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay class="notification-rules-panel-overlay">
          <Dialog.Content
            as="section"
            class="custom-provider-dialog notification-rules-panel"
            tabindex={-1}
            ref={(element) => {
              content = element;
              setPanel(element);
            }}
            onOpenAutoFocus={(event) => {
              event.preventDefault();
              content?.focus({ preventScroll: true });
            }}
          >
            <header class="custom-provider-header">
              <TargetFace server={props.server} scope={props.target.scope} agent={info().agent} />
              <span class="notification-rules-panel-heading">
                <Dialog.Title as="h2" class="notification-rules-panel-title">
                  {info().name}
                </Dialog.Title>
                <Dialog.Description as="span" class="notification-rules-detail">
                  {kindLine()}
                </Dialog.Description>
              </span>
              <IconButton
                class="custom-provider-close"
                label={t("common.close")}
                variant="ghost"
                onClick={() => props.onClose()}
              >
                <X />
              </IconButton>
            </header>
            <div class="notification-rules-panel-body">
              <SettingsSection
                title={t("settings.notificationRules.notifications")}
                description={(() => {
                  const parent = inherited();
                  return parent
                    ? t("settings.notificationRules.defaultUses", parent)
                    : t("settings.notificationRules.defaultFollows");
                })()}
              >
                <RadioGroup.Root
                  class="settings-modal-card notification-rules-levels"
                  aria-label={t("settings.notificationRules.levelsOf", { name: info().name })}
                  value={level()}
                  onChange={(value: string) => {
                    if (!isLevel(value) || value === level()) return;
                    update({ level: value, kinds: value === "custom" ? [...shownKinds()] : [] });
                  }}
                >
                  <For each={NOTIFICATION_RULE_LEVELS}>
                    {(item) => (
                      <RadioGroup.Item value={item} class="notification-rules-level">
                        <RadioGroup.ItemInput class="notification-rules-level-input" />
                        <span class="notification-rules-level-copy">
                          <RadioGroup.ItemLabel class="notification-rules-level-label">
                            {item === "default" ? t("settings.notificationRules.useDefault") : t(LEVEL_LABELS[item])}
                          </RadioGroup.ItemLabel>
                          <Show when={LEVEL_DETAILS[item]}>
                            {(detail) => (
                              <RadioGroup.ItemDescription class="notification-rules-detail">
                                {t(detail())}
                              </RadioGroup.ItemDescription>
                            )}
                          </Show>
                        </span>
                        <RadioGroup.ItemIndicator class="notification-rules-level-check">
                          <Check aria-hidden="true" />
                        </RadioGroup.ItemIndicator>
                      </RadioGroup.Item>
                    )}
                  </For>
                </RadioGroup.Root>
              </SettingsSection>
              <Show when={level() === "custom"}>
                <div class="notification-rules-stack">
                  <KindSwitches
                    kinds={shownKinds()}
                    onChange={(kind, on) =>
                      update({
                        kinds: NOTIFICATION_KINDS.filter((item) =>
                          item === kind ? on : current().kinds.includes(item),
                        ),
                      })
                    }
                  />
                </div>
              </Show>
              <SettingsSection
                title={t("settings.notificationRules.sendTo")}
                description={t(SCOPE_TEXT[props.target.scope].sendTo)}
              >
                <ItemGroup class="settings-modal-card">
                  <For each={NOTIFICATION_DEVICES}>
                    {(device) => (
                      <SwitchField
                        checked={current().devices[device]}
                        disabled={level() === "nothing"}
                        onChange={(checked) => update({ devices: { ...current().devices, [device]: checked } })}
                        label={t(DEVICE_TEXT[device].title)}
                        description={t(DEVICE_TEXT[device].description)}
                      />
                    )}
                  </For>
                </ItemGroup>
              </SettingsSection>
              <SettingsSection
                title={t("settings.notificationRules.mute")}
                description={t(SCOPE_TEXT[props.target.scope].mute)}
              >
                <ItemGroup class="settings-modal-card">
                  <Item class="settings-modal-row">
                    <ItemContent>
                      <ItemTitle>{t("settings.notificationRules.mute")}</ItemTitle>
                    </ItemContent>
                    <ItemActions>
                      <ChoiceSelect<MuteChoice>
                        label={t("settings.notificationRules.muteFor", { name: info().name })}
                        options={muteOptions()}
                        value={mute()}
                        name={muteName}
                        mount={panel()}
                        onChange={(choice) => {
                          if (choice === "current" || choice === mute()) return;
                          const until = muteUntil(choice, Date.now());
                          update({ mute: until === undefined ? null : { until } });
                        }}
                      />
                    </ItemActions>
                  </Item>
                </ItemGroup>
              </SettingsSection>
              <Show when={SCOPE_TEXT[props.target.scope].note}>
                {(note) => <p class="notification-rules-detail notification-rules-panel-note">{t(note())}</p>}
              </Show>
            </div>
            <footer class="notification-rules-panel-footer">
              <Button type="button" variant="destructive-ghost" disabled={!own()} onClick={() => props.onRemove()}>
                <Trash2 aria-hidden="true" />
                {t("settings.notificationRules.removeException")}
              </Button>
              <Button type="button" variant="outline" onClick={() => props.onClose()}>
                {t("common.done")}
              </Button>
            </footer>
          </Dialog.Content>
        </Dialog.Overlay>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
