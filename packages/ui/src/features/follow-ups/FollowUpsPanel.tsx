import {
  FOLLOW_UP_TOPICS,
  type FollowUpPreferences,
  type FollowUpTopic,
} from "@openbot/contracts/follow-up-preferences";
import {
  FOLLOW_UP_LIMITS,
  type FollowUpChange,
  type FollowUpInclusion,
} from "@openbot/contracts/team-protocol/follow-ups-v1";
import type { AssistanceChange } from "@openbot/contracts/team-protocol/proactive-assistance-v1";
import type { AppTextKey } from "@openbot/i18n";
import {
  type FollowUpListRow,
  type FollowUpMove,
  type FollowUpServer,
  type FollowUpView,
  followUpCoverage,
  followUpDateFormat,
  followUpDescription,
  followUpMove,
  followUpOverview,
  followUpScope,
  followUpSummary,
  followUpTopics,
  followUpTopicTime,
  issueLabel,
  movedFollowUp,
  topicDescription,
  topicLabel,
  viewLabel,
  withFollowUpTopic,
} from "@openbot/team-client/follow-ups";
import {
  Bell,
  Button,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  CircleCheck,
  IconButton,
  Inbox,
  Input,
  ItemGroup,
  Link2,
  RotateCcw,
  SearchSelect,
  SlidersHorizontal,
  SlidingTabs,
  Spinner,
  SwitchField,
  Tabs,
} from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import { Dynamic } from "@solidjs/web";
import { createMemo, createSignal, For, onSettled, Show } from "solid-js";
import proactivity from "../../assets/plush/proactivity.webp";
import deadlines from "../../assets/plush/proactivity-deadlines.webp";
import ideas from "../../assets/plush/proactivity-ideas.webp";
import nextSteps from "../../assets/plush/proactivity-next-steps.webp";
import replies from "../../assets/plush/proactivity-replies.webp";
import { ServerLogo } from "../servers/ServerLogo";
import { AlertSettings, AssistanceOffers, AssistancePanel } from "./AssistancePanel";
import { FollowUpRow } from "./FollowUpRow";
import { FollowUpSources, type PersonalFollowUpControls, reveal } from "./PersonalFollowUpSettings";

const topicImages = { commitment: deadlines, waiting: replies, goal: nextSteps, idea: ideas };
const tabs = [
  { value: "topics", icon: SlidersHorizontal, label: "followUps.topicSettings", anchor: "followUps.topicSettings" },
  { value: "list", icon: Inbox, label: "followUps.list", anchor: "followUps.list" },
  { value: "alerts", icon: Bell, label: "followUps.alertsTab", anchor: "followUps.alerts" },
  { value: "sources", icon: Link2, label: "followUps.sources", anchor: "followUps.sources" },
] as const;
const aria = (value: boolean) => (value ? "true" : "false");

function TopicIcon(props: { topic: FollowUpTopic }) {
  return <img class="follow-up-topic-icon" src={topicImages[props.topic]} alt="" draggable="false" />;
}

export interface FollowUpSettingsAction extends PersonalFollowUpControls {
  unavailableServers: readonly (Omit<FollowUpServer, "online"> & { reason: AppTextKey })[];
  error: string | null;
  target: { serverId: string; anchor?: AppTextKey | undefined };
  assistance: (serverId: string, command: AssistanceChange) => Promise<boolean>;
  retry: () => void;
  retryServer: (serverId: string) => void;
  include: (serverId: string, change: FollowUpInclusion) => Promise<boolean>;
  attach: () => () => void;
  openMessage: (serverId: string, agentId: string, messageId: string) => void;
}

export function FollowUpSettingsPanel(props: {
  settings: FollowUpSettingsAction;
  selectMount: HTMLElement | undefined;
}) {
  return (
    <Show
      when={props.settings.groups.length > 0}
      fallback={
        <div class="follow-up-settings">
          <ItemGroup class="settings-modal-card">
            <ServerPicker {...props.settings} />
          </ItemGroup>
        </div>
      }
    >
      <ActiveFollowUpSettings {...props} />
    </Show>
  );
}

function ActiveFollowUpSettings(props: { settings: FollowUpSettingsAction; selectMount: HTMLElement | undefined }) {
  const { t } = useText();
  const settings = () => props.settings;
  onSettled(() => settings().attach());
  const [draft, setDraft] = createSignal<FollowUpPreferences | null>(null);
  const [page, setPage] = createSignal<{ tab: string; serverId: string }>(() => {
    const { serverId, anchor } = settings().target;
    const section = tabs.find((tab) => tab.anchor === anchor);
    return { tab: serverId ? "list" : (section?.value ?? "topics"), serverId };
  });
  const preferences = () => draft() ?? settings().preferences;
  const enabled = () => preferences().enabled;
  async function save(value: FollowUpPreferences) {
    if (draft() || settings().pending) return;
    setDraft(value);
    try {
      await settings().save(value);
    } finally {
      setDraft(null);
    }
  }
  return (
    <div class="follow-up-settings">
      <Show when={settings().error}>
        {(error) => (
          <div class="follow-up-actions" role="alert">
            {error()}
            <Button size="sm" variant="outline" onClick={settings().retry}>
              {t("common.retry")}
            </Button>
          </div>
        )}
      </Show>
      <ItemGroup class="settings-modal-card">
        <div class="follow-up-content" data-settings-row="followUps.title">
          <img class="follow-up-plush" src={proactivity} alt="" draggable="false" />
          <SwitchField
            label={t("followUps.title")}
            description={t(followUpDescription(preferences()))}
            checked={enabled()}
            disabled={settings().pending}
            onChange={(value) => void save({ ...preferences(), enabled: value })}
          />
        </div>
        <Show when={!enabled()}>
          <p class="follow-up-usage">{t("followUps.howReviews")}</p>
        </Show>
      </ItemGroup>
      <SlidingTabs.Root
        class="follow-up-tabs"
        value={page().tab}
        activationMode="manual"
        onChange={(tab) => setPage({ tab, serverId: "" })}
      >
        <SlidingTabs.List aria-label={t("followUps.data")}>
          <For each={tabs}>
            {(tab) => (
              <SlidingTabs.Trigger
                value={tab.value}
                title={t(tab.label)}
                aria-label={t(tab.label)}
                data-settings-row={tab.anchor}
              >
                <Dynamic component={tab.icon} aria-hidden="true" />
                <span>{t(tab.label)}</span>
              </SlidingTabs.Trigger>
            )}
          </For>
        </SlidingTabs.List>
        <Tabs.Content value="topics" class="follow-up-main" forceMount>
          <ItemGroup class="settings-modal-card" role="group" aria-label={t("followUps.topicSettings")}>
            <For each={FOLLOW_UP_TOPICS}>
              {(topic) => {
                const checked = () => enabled() && preferences().topics.includes(topic);
                return (
                  <div class="follow-up-topic" data-settings-row={topicLabel[topic]}>
                    <TopicIcon topic={topic} />
                    <SwitchField
                      label={t(topicLabel[topic])}
                      description={t(topicDescription[topic])}
                      checked={checked()}
                      disabled={settings().pending}
                      onChange={(value) => void save(withFollowUpTopic(preferences(), topic, value))}
                    />
                  </div>
                );
              }}
            </For>
            <Show when={enabled()}>
              <p class="follow-up-usage">{t("followUps.howReviews")}</p>
            </Show>
          </ItemGroup>
          <ItemGroup class="settings-modal-card">
            <ServerPicker {...props.settings} />
            <AssistancePanel {...props.settings} selectMount={props.selectMount} />
          </ItemGroup>
        </Tabs.Content>
        <Tabs.Content value="list">
          <ItemGroup class="settings-modal-card">
            <Show when={page()} keyed>
              {(target) => (
                <Reminders {...props.settings} initialServerId={target.serverId} selectMount={props.selectMount} />
              )}
            </Show>
          </ItemGroup>
        </Tabs.Content>
        <Tabs.Content value="alerts">
          <ItemGroup class="settings-modal-card">
            <AlertSettings
              pending={settings().pending}
              preferences={preferences()}
              selectMount={props.selectMount}
              save={(value) => void save(value)}
            />
          </ItemGroup>
        </Tabs.Content>
        <Tabs.Content value="sources">
          <ItemGroup class="settings-modal-card">
            <FollowUpSources {...props.settings} selectMount={props.selectMount} />
          </ItemGroup>
        </Tabs.Content>
      </SlidingTabs.Root>
    </div>
  );
}

function ServerPicker(props: FollowUpSettingsAction) {
  const { t, format } = useText();
  const [query, setQuery] = createSignal("");
  const [draft, setDraft] = createSignal<{ id: string; included: boolean } | null>(null);
  const total = () => props.groups.length + props.unavailableServers.length;
  const searchable = () => total() > 6;
  const term = () => (searchable() ? query().trim().toLocaleLowerCase() : "");
  const matches = (server: { name: string }) => server.name.toLocaleLowerCase().includes(term());
  const servers = createMemo(() => (term() ? props.groups.filter(matches) : props.groups));
  const unavailable = createMemo(() => (term() ? props.unavailableServers.filter(matches) : props.unavailableServers));
  const coverage = () => followUpCoverage(props.groups, t, format, total());
  const failed = () => props.groups.find((group) => group.online && group.failed);
  function checked(id: string, included: boolean) {
    const value = draft();
    return value?.id === id ? value.included : included;
  }
  async function save(id: string, change: FollowUpInclusion) {
    if (draft() || props.pending) return;
    setDraft({ id, included: change.included });
    try {
      await props.include(id, change);
    } finally {
      setDraft(null);
    }
  }
  return (
    <>
      <Show when={failed()}>
        {(server) => (
          <div class="follow-up-actions" role="alert">
            <bdi>{server().name}</bdi>
            {t("error.agent.followUpsRead")}
            <Button size="sm" variant="outline" disabled={props.pending} onClick={() => props.retryServer(server().id)}>
              {t("common.retry")}
            </Button>
          </div>
        )}
      </Show>
      <details
        class="follow-up-data"
        open={!props.groups.length}
        aria-label={t("server.rail.label")}
        onToggle={(event) => {
          if (event.currentTarget.open) {
            const list = event.currentTarget.querySelector<HTMLElement>(".follow-up-server-list");
            if (list) reveal(list);
          } else setQuery("");
        }}
      >
        <summary data-settings-row="server.rail.label">
          <span>{t("server.rail.label")}</span>
          <span class="follow-up-coverage" aria-live="polite">
            {coverage()}
          </span>
          <ChevronRight aria-hidden="true" />
        </summary>
        <div class="follow-up-server-list">
          <Show when={props.groups.length > 0}>
            <p>{t("followUps.personal")}</p>
          </Show>
          <Show when={searchable()}>
            <Input
              type="search"
              aria-label={t("common.search")}
              placeholder={t("common.search")}
              value={query()}
              onInput={(event) => setQuery(event.currentTarget.value)}
            />
          </Show>
          <Show when={!servers().length && !unavailable().length}>
            <p>{t("common.noMatches")}</p>
          </Show>
          <For each={servers()} keyed={(server) => server.id}>
            {(server) => (
              <div class="follow-up-server-choice">
                <ServerLogo serverId={server().id} url={server().logoUrl ?? null} appearance={server().appearance} />
                <Show
                  when={server().status}
                  fallback={
                    <>
                      <span dir="auto">{server().name}</span>
                      <Show
                        when={server().failed}
                        fallback={
                          <span class="follow-up-note">
                            {t(server().online ? "common.loading" : "settings.notificationMatrix.offline")}
                          </span>
                        }
                      >
                        <Button
                          size="sm"
                          variant="outline"
                          aria-label={`${t("common.retry")} · ${server().name}`}
                          disabled={props.pending}
                          onClick={() => props.retryServer(server().id)}
                        >
                          {t("common.retry")}
                        </Button>
                      </Show>
                    </>
                  }
                >
                  {(status) => (
                    <SwitchField
                      label={server().name}
                      checked={checked(server().id, status().included)}
                      disabled={props.pending}
                      onChange={(included) => void save(server().id, { included, revision: status().revision })}
                    />
                  )}
                </Show>
              </div>
            )}
          </For>
          <For each={unavailable()} keyed={(server) => server.id}>
            {(server) => (
              <div class="follow-up-server-choice">
                <ServerLogo serverId={server().id} url={server().logoUrl ?? null} appearance={server().appearance} />
                <div>
                  <bdi>{server().name}</bdi>
                  <p class="follow-up-note">{t(server().reason)}</p>
                </div>
              </div>
            )}
          </For>
        </div>
      </details>
    </>
  );
}

function Reminders(props: FollowUpSettingsAction & { initialServerId: string; selectMount: HTMLElement | undefined }) {
  const { t, format, sourceText } = useText();
  onSettled(() => props.viewDetails("list"));
  const [expanded, setExpanded] = createSignal<string | null>(null);
  const [current, setView] = createSignal<FollowUpView | null>(() => (props.initialServerId ? "today" : null));
  const [picked, setPicked] = createSignal(() => props.initialServerId);
  const filters = createMemo(() => [
    { id: "", name: t("followUps.allServers") },
    ...props.groups.map(({ id, name }) => ({ id, name })),
  ]);
  const filter = () => filters().find((server) => server.id === picked()) ?? null;
  const groups = createMemo(() => followUpScope(props.groups, picked()));
  const missing = () => !!picked() && !groups().length;
  const topics = createMemo(() => followUpTopics(groups(), props.preferences));
  const [lastMove, setLastMove] = createSignal<FollowUpMove | null>(null);
  const recent = createMemo(() => movedFollowUp(groups(), lastMove(), current() ?? "today"));
  const summary = createMemo(() => followUpSummary(groups()));
  async function changeItem(serverId: string, command: FollowUpChange) {
    const saved = await props.change(serverId, command);
    if (saved) {
      const move = followUpMove(serverId, command);
      setLastMove(move);
      if (move) setExpanded(null);
    }
    return saved;
  }
  const overview = createMemo(() => followUpOverview(groups(), current() ?? "today"));
  const alternatives = createMemo(() =>
    current() ? overview().views.filter((view) => view !== current()) : topics().views,
  );
  const previews = createMemo(() => Object.values(topics().previews));
  const connected = createMemo(() => groups().filter((server) => server.online && !server.failed));
  const watches = createMemo(() =>
    connected().flatMap((server) => server.snapshot?.watches.map((watch) => ({ server, watch })) ?? []),
  );
  const stopped = createMemo(() =>
    connected().flatMap((server) => server.snapshot?.unwatched.map((watch) => ({ server, watch })) ?? []),
  );
  const date = (at: string, zone = props.preferences.timezone) =>
    format.date(new Date(at), followUpDateFormat(at, zone));
  const empty = () => {
    if (summary().loading) return t("common.loading");
    if (current() === "history") return t("followUps.emptyHistory");
    if (summary().reviewing) return t("followUps.reviewing");
    if (summary().pending) return t("followUps.pending", { total: format.number(summary().pending) });
    return t(current() === "today" ? "followUps.clear" : "followUps.empty");
  };
  let reminders: HTMLDivElement | undefined;
  let heading: HTMLHeadingElement | undefined;
  onSettled(() => {
    if (props.initialServerId && heading) reveal(heading);
  });
  function selectView(tab: FollowUpView | null) {
    setLastMove(null);
    setExpanded(null);
    if (!tab) setPicked("");
    setView(tab);
    requestAnimationFrame(() => (tab ? heading : reminders)?.focus({ preventScroll: true }));
  }
  const reviewing = () => summary().reviewing || summary().loading || summary().pending > 0;
  const hasOffers = () => current() !== "history" && groups().some((server) => server.assistance?.offers.length);
  const showEmpty = () =>
    !hasOffers() &&
    (current() === "history" || !connected().some((server) => server.hasAssistance && !server.assistance)) &&
    current() &&
    !recent() &&
    !overview().hasContent &&
    (reviewing() || current() !== "today" || (props.preferences.enabled && summary().active && !summary().incomplete));
  const renderRow = (row: () => FollowUpListRow, close?: () => void) => (
    <FollowUpRow
      item={row().item}
      serverName={row().serverName}
      showServer={!close && groups().length > 1}
      snapshot={row().snapshot}
      agents={row().snapshot.agents}
      pending={props.pending}
      change={(command) => changeItem(row().serverId, command)}
      date={(value) => date(value, row().snapshot.settings.timezone)}
      openMessage={(agentId, messageId) => props.openMessage(row().serverId, agentId, messageId)}
      close={close}
    />
  );
  function reminder(row: () => FollowUpListRow) {
    const item = () => row().item;
    const visible = () => expanded() === row().key;
    let container!: HTMLDivElement;
    let button!: HTMLButtonElement;
    function close() {
      setExpanded(null);
      button.focus({ preventScroll: true });
    }
    return (
      <div ref={container} class="follow-up-reminder">
        <Button
          ref={button}
          variant="ghost"
          class="follow-up-preview"
          aria-expanded={aria(visible())}
          onClick={() => {
            if (visible()) close();
            else {
              setExpanded(row().key);
              reveal(container);
            }
          }}
        >
          <TopicIcon topic={item().topic} />
          <bdi>{item().source === "github" ? sourceText(item().title) : item().title}</bdi>
          <Show when={followUpTopicTime(row(), t, format)}>
            {(time) => <time datetime={item().dueAt ?? undefined}>{time()}</time>}
          </Show>
          <Show when={visible()} fallback={<ChevronRight />}>
            <ChevronUp />
          </Show>
        </Button>
        <Show when={visible()}>{renderRow(row, close)}</Show>
      </div>
    );
  }
  return (
    <div ref={reminders} class="follow-up-reminders" tabindex={-1}>
      <Show when={missing()}>
        <div class="follow-up-actions" role="alert">
          {t("error.agent.followUpsRead")}
          <Button size="sm" variant="outline" onClick={() => selectView(null)}>
            {t("followUps.allServers")}
          </Button>
        </div>
      </Show>
      <Show when={!missing()}>
        <div class="follow-up-list">
          <Show when={current() || alternatives().length}>
            <div class="follow-up-nav">
              <Show when={current()}>
                <IconButton variant="ghost" label={t("common.back")} onClick={() => selectView(null)}>
                  <ChevronLeft />
                </IconButton>
                <h3 ref={heading} tabindex={-1}>
                  {t(overview().title)}
                </h3>
              </Show>
              <For each={alternatives()}>
                {(view) => (
                  <Button size="sm" variant="ghost" disabled={props.pending} onClick={() => selectView(view)}>
                    {t(viewLabel[view])}
                  </Button>
                )}
              </For>
              <Show when={current() && props.groups.length > 1}>
                <SearchSelect
                  class="settings-modal-select"
                  size="sm"
                  placement="bottom-end"
                  mount={props.selectMount}
                  aria-label={t("followUps.allServers")}
                  options={filters()}
                  value={filter()}
                  label={(server) => server.name}
                  optionValue={(server) => `server:${server.id}`}
                  onChange={(server) => {
                    setLastMove(null);
                    setPicked(server.id);
                  }}
                />
              </Show>
            </div>
          </Show>
          <div class="follow-up-results">
            <For each={groups()} keyed={(server) => server.id}>
              {(server) => (
                <>
                  <Show when={!server().online || server().failed}>
                    <div class="follow-up-actions" role="status">
                      <strong dir="auto">{server().name}</strong>
                      <span class="follow-up-note">
                        {t(server().failed ? "error.agent.followUpsRead" : "followUps.offline")}
                      </span>
                      <Show when={server().failed}>
                        <Button variant="outline" size="sm" onClick={props.retry}>
                          {t("common.retry")}
                        </Button>
                      </Show>
                    </div>
                  </Show>
                  <Show when={server().online && !server().failed && server().snapshot}>
                    {(snapshot) => (
                      <>
                        <Show when={current() !== "history" && server().hasAssistance && !server().assistance}>
                          <div class="follow-up-actions" role="status">
                            <bdi>{server().name}</bdi>
                            <span>{t("error.agent.followUpsRead")}</span>
                            <Button variant="outline" size="sm" onClick={() => props.retryServer(server().id)}>
                              {t("common.retry")}
                            </Button>
                          </div>
                        </Show>
                        <Show when={!snapshot().included && (groups().length === 1 || !summary().active)}>
                          <div class="follow-up-meta">
                            <bdi>{server().name}</bdi>
                            <span>{t("followUps.off")}</span>
                          </div>
                        </Show>
                        <Show
                          when={
                            snapshot().items.filter((item) => item.state === "open").length >= FOLLOW_UP_LIMITS.items
                          }
                        >
                          <p class="follow-up-disclosure" role="status">
                            <bdi>{server().name}</bdi> · {t("followUps.full")}
                          </p>
                        </Show>
                        <Show when={snapshot().settings.enabled && snapshot().issue}>
                          {(issue) => (
                            <p class="follow-up-disclosure" role="status">
                              <bdi>{server().name}</bdi> · {t(issueLabel[issue()])}
                            </p>
                          )}
                        </Show>
                      </>
                    )}
                  </Show>
                </>
              )}
            </For>
            <Show when={hasOffers()}>
              <For each={groups()} keyed={(server) => server.id}>
                {(server) => <AssistanceOffers {...props} group={server()} showServer={groups().length > 1} />}
              </For>
            </Show>
            <Show when={(current() ? overview().hasContent : true) && reviewing()}>
              <div class="follow-up-meta" role="status">
                <Show
                  when={summary().reviewing}
                  fallback={
                    summary().loading
                      ? t("common.loading")
                      : t("followUps.pending", { total: format.number(summary().pending) })
                  }
                >
                  <Spinner /> {t("followUps.reviewing")}
                </Show>
              </div>
            </Show>
            <Show when={recent()}>
              {(result) => {
                const item = () => result().item;
                const title = () => (item().source === "github" ? sourceText(item().title) : item().title);
                const status = () => {
                  const until = item().snoozedUntil;
                  if (until) return t("followUps.snoozed", { time: date(until) });
                  return t(item().state === "done" ? "common.done" : "followUps.dismissed");
                };
                return (
                  <div class="follow-up-result" role="status">
                    <div>
                      <span class="follow-up-note">{status()}</span>
                      <div dir="auto">{title()}</div>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={props.pending}
                      onClick={() => void changeItem(result().serverId, result().reverse)}
                    >
                      <RotateCcw /> {t(item().snoozedUntil ? "followUps.unsnooze" : "followUps.reopen")}
                    </Button>
                  </div>
                );
              }}
            </Show>
            <Show when={showEmpty()}>
              <div class="follow-up-empty" role="status">
                <Show when={reviewing()} fallback={<CircleCheck aria-hidden="true" />}>
                  <Spinner />
                </Show>
                <strong>{empty()}</strong>
              </div>
            </Show>
            <Show when={current()}>
              <For each={overview().rows} keyed={(row) => row.key}>
                {(row) => renderRow(row)}
              </For>
            </Show>
            <Show when={current() === "following"}>
              <For
                each={watches()}
                keyed={(entry) => JSON.stringify([entry.server.id, entry.watch.repo, entry.watch.number])}
              >
                {(entry) => (
                  <div class="follow-up-bar">
                    <div>
                      <strong>
                        <bdi>{entry().server.name}</bdi> ·{" "}
                        <bdi dir="ltr">
                          {entry().watch.repo}#{entry().watch.number}
                        </bdi>
                      </strong>
                      <p>{t("followUps.next", { time: date(entry().watch.nextCheck) })}</p>
                    </div>
                    <Button
                      class="follow-up-save"
                      size="sm"
                      variant="ghost"
                      disabled={props.pending}
                      onClick={() =>
                        void props.change(entry().server.id, {
                          kind: "unwatch",
                          repo: entry().watch.repo,
                          number: entry().watch.number,
                        })
                      }
                    >
                      {t("followUps.dismiss")}
                    </Button>
                  </div>
                )}
              </For>
              <For
                each={stopped()}
                keyed={(entry) => JSON.stringify([entry.server.id, entry.watch.repo, entry.watch.number])}
              >
                {(entry) => (
                  <div class="follow-up-bar">
                    <div>
                      <strong>
                        <bdi>{entry().server.name}</bdi> ·{" "}
                        <bdi dir="ltr">
                          {entry().watch.repo}#{entry().watch.number}
                        </bdi>
                      </strong>
                    </div>
                    <Button
                      class="follow-up-save"
                      size="sm"
                      variant="ghost"
                      disabled={props.pending}
                      onClick={() =>
                        void props.change(entry().server.id, {
                          kind: "watch",
                          repo: entry().watch.repo,
                          number: entry().watch.number,
                        })
                      }
                    >
                      {t("followUps.watchAgain")}
                    </Button>
                  </div>
                )}
              </For>
            </Show>
          </div>
          <Show when={!current()}>
            <Show when={previews().length}>
              <div class="follow-up-previews">
                <For each={previews()} keyed={(row) => row.key}>
                  {reminder}
                </For>
              </div>
            </Show>
            <Show
              when={
                !topics().count &&
                !hasOffers() &&
                !recent() &&
                !reviewing() &&
                !summary().incomplete &&
                !watches().length &&
                !stopped().length
              }
            >
              <p class="follow-up-note">{t("followUps.empty")}</p>
            </Show>
          </Show>
        </div>
      </Show>
    </div>
  );
}
