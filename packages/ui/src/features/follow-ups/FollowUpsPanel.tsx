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
import {
  type FollowUpListRow,
  type FollowUpMove,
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
  Button,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  CircleCheck,
  IconButton,
  Input,
  NativeSelect,
  RotateCcw,
  Spinner,
  SwitchField,
} from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import { createEffect, createMemo, createSignal, createUniqueId, For, onSettled, Show } from "solid-js";
import deadlines from "../../assets/plush/proactivity-deadlines.webp";
import ideas from "../../assets/plush/proactivity-ideas.webp";
import nextSteps from "../../assets/plush/proactivity-next-steps.webp";
import replies from "../../assets/plush/proactivity-replies.webp";
import { ServerLogo } from "../servers/ServerLogo";
import { AlertHours, AssistanceOffers, AssistancePanel } from "./AssistancePanel";
import { FollowUpRow } from "./FollowUpRow";
import { FollowUpSources, type PersonalFollowUpControls } from "./PersonalFollowUpSettings";

const topicImages = { commitment: deadlines, waiting: replies, goal: nextSteps, idea: ideas };
const aria = (value: boolean) => (value ? "true" : "false");

function TopicIcon(props: { topic: FollowUpTopic }) {
  return <img class="follow-up-topic-icon" src={topicImages[props.topic]} alt="" draggable="false" />;
}

export interface FollowUpSettingsAction extends PersonalFollowUpControls {
  error: string | null;
  target: { serverId: string; topics?: boolean };
  assistance: (serverId: string, command: AssistanceChange) => Promise<boolean>;
  retry: () => void;
  retryServer: (serverId: string) => void;
  include: (serverId: string, change: FollowUpInclusion) => Promise<boolean>;
  attach: () => () => void;
  viewDetails: () => () => void;
  openMessage: (serverId: string, agentId: string, messageId: string) => void;
}

export function FollowUpSettingsPanel(props: { settings: FollowUpSettingsAction }) {
  const { t, format } = useText();
  const settings = () => props.settings;
  onSettled(() => settings().attach());
  const [draft, setDraft] = createSignal<FollowUpPreferences | null>(null);
  const [showTopics, setShowTopics] = createSignal(false);
  createEffect(
    () => settings().target,
    (target) => {
      if (target.topics) setShowTopics(true);
      if (target.serverId) setShowTopics(false);
    },
  );
  const preferences = () => draft() ?? settings().preferences;
  const enabled = () => preferences().enabled;
  const description = () => t(showTopics() && enabled() ? "followUps.topics" : followUpDescription(preferences()));
  const selectedTopics = () =>
    enabled() ? format.list(preferences().topics.map((topic) => t(topicLabel[topic]))) : t("followUps.off");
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
      <div class="follow-up-card" data-settings-row="followUps.title">
        <div class="follow-up-content">
          <span class="follow-up-plush" aria-hidden="true" />
          <SwitchField
            label={t("followUps.title")}
            description={description()}
            checked={enabled()}
            disabled={settings().pending}
            onChange={(value) => void save({ ...preferences(), enabled: value })}
          />
        </div>
        <details
          class="follow-up-data follow-up-topics"
          open={showTopics()}
          aria-label={t("followUps.topicSettings")}
          onToggle={(event) => setShowTopics(event.currentTarget.open)}
        >
          <summary>
            {t("followUps.topicSettings")}
            <span class="follow-up-coverage">{selectedTopics()}</span>
            <ChevronRight aria-hidden="true" />
          </summary>
          <div class="follow-up-info">
            <fieldset>
              <legend class="sr-only">{t("followUps.topics")}</legend>
              <For each={FOLLOW_UP_TOPICS}>
                {(topic) => {
                  const checked = () => enabled() && preferences().topics.includes(topic);
                  return (
                    <div class="follow-up-topic">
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
            </fieldset>
          </div>
        </details>
        <Show when={showTopics() || !enabled()}>
          <p class="follow-up-usage">{t("followUps.howReviews")}</p>
        </Show>
      </div>
      <Show keyed when={settings().target}>
        {(target) => (
          <div class="follow-up-options-card">
            <ServerPicker {...props.settings} />
            <AssistancePanel {...props.settings} reveal={reveal} />
            <FollowUpData {...props.settings} initialServerId={target.serverId} />
          </div>
        )}
      </Show>
    </div>
  );
}

function ServerPicker(props: FollowUpSettingsAction) {
  const { t, format } = useText();
  const [query, setQuery] = createSignal("");
  const [draft, setDraft] = createSignal<{ id: string; included: boolean } | null>(null);
  const searchable = () => props.groups.length > 6;
  const servers = createMemo(() => {
    const term = searchable() ? query().trim().toLocaleLowerCase() : "";
    return term ? props.groups.filter((server) => server.name.toLocaleLowerCase().includes(term)) : props.groups;
  });
  const coverage = () => followUpCoverage(props.groups, t, format);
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
          <p>{t("followUps.personal")}</p>
          <Show when={searchable()}>
            <Input
              type="search"
              aria-label={t("common.search")}
              placeholder={t("common.search")}
              value={query()}
              onInput={(event) => setQuery(event.currentTarget.value)}
            />
          </Show>
          <For each={servers()} keyed={(server) => server.id} fallback={<p>{t("common.noMatches")}</p>}>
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
        </div>
      </details>
    </>
  );
}

function reveal(element: HTMLElement) {
  requestAnimationFrame(() => {
    if (element.isConnected) element.scrollIntoView({ block: "nearest" });
  });
}

function FollowUpData(props: FollowUpSettingsAction & { initialServerId: string }) {
  const { t } = useText();
  const optionsId = createUniqueId();
  const [open, setOpen] = createSignal(() => !!props.initialServerId);
  createEffect(
    () => (open() ? props.viewDetails : null),
    (view) => view?.(),
  );
  return (
    <details
      class="follow-up-data"
      aria-label={t("followUps.data")}
      open={!!props.initialServerId}
      onToggle={(event) => {
        const current = event.currentTarget;
        setOpen(current.open);
        if (!current.open) for (const section of current.querySelectorAll("details")) section.open = false;
      }}
    >
      <summary data-settings-row="followUps.data">
        <span>{t("followUps.data")}</span>
        <ChevronRight aria-hidden="true" />
      </summary>
      <div class="follow-up-tools">
        <AlertHours
          optionsId={optionsId}
          preferences={props.preferences}
          pending={props.pending}
          save={(value) => void props.save(value)}
        />
        <FollowUpSources {...props} optionsId={optionsId} />
        <Reminders {...props} optionsId={optionsId} />
      </div>
    </details>
  );
}

function Reminders(
  props: FollowUpSettingsAction & {
    initialServerId: string;
    optionsId?: string;
  },
) {
  const { t, format, sourceText } = useText();
  const [showList, setShowList] = createSignal(() => !!props.initialServerId);
  const [expanded, setExpanded] = createSignal<string | null>(null);
  const [current, setView] = createSignal<FollowUpView | null>(() => (props.initialServerId ? "today" : null));
  const [picked, setPicked] = createSignal(() => props.initialServerId);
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
  let reminders: HTMLElement | undefined;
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
    <details
      class="follow-up-options"
      aria-label={t("followUps.list")}
      name={props.optionsId}
      open={!!props.initialServerId}
      onToggle={(event) => {
        setShowList(event.currentTarget.open);
        if (!event.currentTarget.open) setExpanded(null);
        else if (!props.initialServerId) reveal(event.currentTarget);
      }}
    >
      <summary ref={reminders} data-settings-row="followUps.list">
        <ChevronLeft class="follow-up-back" aria-hidden="true" />
        <span>{t("followUps.list")}</span>
        <ChevronRight class="follow-up-forward" aria-hidden="true" />
      </summary>
      <Show when={showList() && missing()}>
        <div class="follow-up-actions" role="alert">
          {t("error.agent.followUpsRead")}
          <Button size="sm" variant="outline" onClick={() => selectView(null)}>
            {t("followUps.allServers")}
          </Button>
        </div>
      </Show>
      <Show when={showList() && !missing()}>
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
                <NativeSelect
                  class="follow-up-filter"
                  aria-label={t("followUps.allServers")}
                  value={picked()}
                  onChange={(event) => {
                    setLastMove(null);
                    setPicked(event.currentTarget.value);
                  }}
                >
                  <option value="">{t("followUps.allServers")}</option>
                  <For each={props.groups} keyed={(server) => server.id}>
                    {(server) => <option value={server().id}>{server().name}</option>}
                  </For>
                </NativeSelect>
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
    </details>
  );
}
