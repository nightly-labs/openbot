import { FOLLOW_UP_TOPICS } from "@openbot/contracts/follow-up-preferences";
import type { FollowUpChange, FollowUpItem } from "@openbot/contracts/team-protocol/follow-ups-v1";
import { FOLLOW_UP_LIMITS } from "@openbot/contracts/team-protocol/follow-ups-v1";
import {
  type FollowUpListRow,
  type FollowUpMove,
  type FollowUpView,
  followUpCheckBack,
  followUpCoverage,
  followUpDateFormat,
  followUpDescription,
  followUpDueText,
  followUpMove,
  followUpOverview,
  followUpScope,
  followUpSummary,
  followUpTopics,
  followUpTopicTime,
  issueLabel,
  movedFollowUp,
  snoozeChoices,
  snoozeLabel,
  snoozeUntil,
  topicDescription,
  topicLabel,
  viewLabel,
  withFollowUpTopic,
} from "@openbot/team-client/follow-ups";
import * as Clipboard from "expo-clipboard";
import { router, useLocalSearchParams } from "expo-router";
import { Button, Typography } from "heroui-native";
import { useThemeColor } from "heroui-native/hooks";
import { type ComponentType, useState } from "react";
import { View } from "react-native";
import { useCSSVariable, useUniwind } from "uniwind";
import { AlertHours, AssistanceSettingsPage, Suggestions } from "@/features/servers/components/assistance";
import {
  FollowUpEditor,
  FollowUpSettings,
  PersonalFollowUpSettings,
} from "@/features/servers/components/follow-up-forms";
import { ServerAvatar } from "@/features/servers/components/server-avatar";
import { ServerLoadFailedView } from "@/features/servers/components/server-load-failed-view";
import { ServerUnavailableView } from "@/features/servers/components/server-unavailable-view";
import {
  type FollowUpsScreenState,
  useFollowUpActions,
  useFollowUpSelection,
  useFollowUps,
  usePersonalFollowUps,
  useUnavailableFollowUpServers,
} from "@/features/servers/model/use-follow-ups";
import {
  SettingsContent,
  SettingsNote,
  SettingsRow,
  SettingsSection,
} from "@/features/settings/components/settings-content";
import { SettingsPicker, SettingsSwitch } from "@/features/settings/components/settings-controls";
import { SaveError } from "@/shared/components/save-error";
import { SheetFormField } from "@/shared/components/sheet-form-field";
import { InlineAction } from "@/shared/components/states/state-views";
import { useText } from "@/shared/lib/text";
import { ChevronDown, ChevronUp, Info } from "@/shared/ui/icons";

function FollowUpPage({ Page }: { Page: ComponentType<FollowUpsScreenState> }) {
  const { serverId } = useLocalSearchParams<{ serverId: string }>();
  const state = useFollowUps(serverId);
  const { t } = useText();
  const { query } = state;
  if (!state.supported || !state.online)
    return (
      <SettingsContent>
        <ServerUnavailableView serverId={serverId} cause={!state.online ? "offline" : "update"} />
      </SettingsContent>
    );
  if (query.isError || !query.data)
    return (
      <SettingsContent>
        {query.isError ? (
          <ServerLoadFailedView
            title={t("error.agent.followUpsRead")}
            error={query.error}
            retrying={query.isFetching}
            onRetry={() => void query.refetch()}
          />
        ) : (
          <SettingsNote>{t("common.loading")}</SettingsNote>
        )}
      </SettingsContent>
    );
  return <Page key={serverId} {...state} snapshot={query.data} />;
}

export function FollowUpSettingsScreen() {
  const { t } = useText();
  const state = usePersonalFollowUps();
  const muted = String(useCSSVariable("--openbot-text-grouped-secondary"));
  const [showReminders, setShowReminders] = useState(false);
  return (
    <PersonalFollowUpSettings state={state}>
      <AlertHours state={state} />
      <SettingsSection>
        <SettingsRow
          onPress={() => setShowReminders((open) => !open)}
          expanded={showReminders}
          disclosure={false}
          trailing={showReminders ? <ChevronUp size={18} color={muted} /> : <ChevronDown size={18} color={muted} />}
        >
          <Typography.Paragraph>{t("followUps.list")}</Typography.Paragraph>
        </SettingsRow>
      </SettingsSection>
      {showReminders ? <Reminders state={state} /> : null}
    </PersonalFollowUpSettings>
  );
}

export function PrimaryAgentScreen() {
  return <FollowUpPage Page={AssistanceSettingsPage} />;
}

export function FollowUpSourcesScreen() {
  return <FollowUpPage Page={FollowUpSettings} />;
}

export function EditFollowUpScreen() {
  return <FollowUpPage Page={FollowUpEditor} />;
}

function ReminderPreview({ row, expanded, onPress }: { row: FollowUpListRow; expanded: boolean; onPress: () => void }) {
  const { t, format, sourceText } = useText();
  const muted = String(useCSSVariable("--openbot-text-grouped-secondary"));
  const { item } = row;
  const title = item.source === "github" ? sourceText(item.title) : item.title;
  const due = followUpTopicTime(row, t, format);
  return (
    <SettingsRow
      onPress={onPress}
      expanded={expanded}
      disclosure={false}
      supportingText={due ?? undefined}
      trailing={expanded ? <ChevronUp size={18} color={muted} /> : <ChevronDown size={18} color={muted} />}
    >
      <Typography.Paragraph>{title}</Typography.Paragraph>
    </SettingsRow>
  );
}

function ProactivitySettings() {
  const { t, format } = useText();
  const { theme } = useUniwind();
  const { preferences, pending, failure, save, include } = useFollowUpActions();
  const servers = useFollowUpSelection();
  const unavailable = useUnavailableFollowUpServers();
  const supported = servers.filter((entry) => entry.hasAssistance && entry.online);
  const syncError = servers.find((server) => server.syncFailed);
  const total = servers.length + unavailable.length;
  const coverage = followUpCoverage(servers, t, format, total);
  const [expanded, setExpanded] = useState(false);
  const [search, setSearch] = useState("");
  const searchable = total > 6;
  const term = searchable ? search.trim().toLocaleLowerCase() : "";
  const matches = term ? servers.filter((entry) => entry.name.toLocaleLowerCase().includes(term)) : servers;
  const otherMatches = term
    ? unavailable.filter(({ server }) => server.name.toLocaleLowerCase().includes(term))
    : unavailable;
  const searchField = searchable ? (
    <SheetFormField
      label={t("common.search")}
      hideLabel
      placeholder={t("common.search")}
      value={search}
      onChangeText={setSearch}
    />
  ) : null;
  const noMatches =
    !matches.length && !otherMatches.length ? <SettingsNote>{t("common.noMatches")}</SettingsNote> : null;
  const unavailableRows =
    expanded || !servers.length
      ? otherMatches.map(({ server, reason }) => (
          <SettingsRow
            key={server.id}
            leading={<ServerAvatar server={server} size={28} showStatus={false} />}
            supportingText={reason}
            disclosure={false}
          >
            <Typography.Paragraph>{server.name}</Typography.Paragraph>
          </SettingsRow>
        ))
      : null;
  const [showInfo, setShowInfo] = useState(true);
  const muted = useThemeColor("muted");
  const description = t(followUpDescription(preferences));
  if (!servers.length)
    return (
      <SettingsContent>
        <SettingsSection title={t("mobile.server.drawer.title")}>
          {searchField}
          {unavailableRows}
          {noMatches}
        </SettingsSection>
      </SettingsContent>
    );
  return (
    <SettingsContent>
      <SettingsSection failure={failure} footer={showInfo ? t("followUps.howReviews") : description}>
        <SettingsRow
          description={showInfo ? (preferences.enabled ? t("followUps.topics") : description) : undefined}
          leading={
            <Button
              isIconOnly
              size="sm"
              variant="ghost"
              accessibilityLabel={t("followUps.how")}
              accessibilityState={{ expanded: showInfo }}
              onPress={() => setShowInfo((shown) => !shown)}
            >
              <Info size={18} color={String(muted)} />
            </Button>
          }
        >
          <SettingsSwitch
            label={t("followUps.title")}
            value={preferences.enabled}
            dark={theme === "dark"}
            disabled={pending}
            onValueChange={(enabled) => void save({ ...preferences, enabled })}
          />
        </SettingsRow>
        {showInfo
          ? FOLLOW_UP_TOPICS.map((topic) => (
              <SettingsRow key={topic} description={t(topicDescription[topic])}>
                <SettingsSwitch
                  label={t(topicLabel[topic])}
                  value={preferences.enabled && preferences.topics.includes(topic)}
                  dark={theme === "dark"}
                  disabled={pending}
                  onValueChange={(checked) => void save(withFollowUpTopic(preferences, topic, checked))}
                />
              </SettingsRow>
            ))
          : null}
      </SettingsSection>
      <SettingsSection>
        {syncError && !expanded ? (
          <SettingsRow
            onPress={syncError.retry}
            value={t("common.retry")}
            supportingText={t("error.agent.followUpsChange")}
          >
            <Typography.Paragraph>{syncError.name}</Typography.Paragraph>
          </SettingsRow>
        ) : null}
        <SettingsRow
          onPress={() => {
            setExpanded((open) => !open);
            setSearch("");
          }}
          description={expanded ? t("followUps.personal") : undefined}
          expanded={expanded}
          disclosure={false}
          trailing={
            <View className="flex-row items-center gap-2">
              {coverage ? (
                <Typography.Paragraph className="text-grouped-secondary">{coverage}</Typography.Paragraph>
              ) : null}
              {expanded ? (
                <ChevronUp size={18} color={String(muted)} />
              ) : (
                <ChevronDown size={18} color={String(muted)} />
              )}
            </View>
          }
        >
          <Typography.Paragraph>{t("mobile.server.drawer.title")}</Typography.Paragraph>
        </SettingsRow>
        {expanded ? searchField : null}
        {expanded
          ? matches.map(({ id, name, online, server, status, failed, syncFailed, retry }) => {
              const avatar = <ServerAvatar server={server} size={28} showStatus={false} />;
              if (status)
                return (
                  <SettingsRow key={id} leading={avatar}>
                    <SettingsSwitch
                      label={name}
                      value={status.included}
                      dark={theme === "dark"}
                      disabled={pending}
                      onValueChange={(included) => void include(id, { revision: status.revision, included })}
                    />
                  </SettingsRow>
                );
              return (
                <SettingsRow
                  key={id}
                  leading={avatar}
                  disclosure={false}
                  value={t(failed ? "common.retry" : online ? "common.loading" : "mobile.workspace.status.offline")}
                  {...(failed
                    ? {
                        onPress: retry,
                        supportingText: t(syncFailed ? "error.agent.followUpsChange" : "error.agent.followUpsRead"),
                      }
                    : {})}
                >
                  <Typography.Paragraph>{name}</Typography.Paragraph>
                </SettingsRow>
              );
            })
          : null}
        {unavailableRows}
        {expanded ? noMatches : null}
        {supported.map((server) => (
          <SettingsRow
            key={server.id}
            value={server.name}
            disabled={pending}
            onPress={() => router.push({ pathname: "/settings/proactivity-primary", params: { serverId: server.id } })}
          >
            <Typography.Paragraph>{t("followUps.primary")}</Typography.Paragraph>
          </SettingsRow>
        ))}
        <SettingsRow onPress={() => router.push("/settings/proactivity-options")}>
          <Typography.Paragraph>{t("followUps.data")}</Typography.Paragraph>
        </SettingsRow>
      </SettingsSection>
    </SettingsContent>
  );
}

export function FollowUpsScreen() {
  const { serverId } = useLocalSearchParams<{ serverId?: string }>();
  if (serverId) return <PrivateAlert key={serverId} serverId={serverId} />;
  return <ProactivitySettings />;
}

function PrivateAlert({ serverId }: { serverId: string }) {
  const state = usePersonalFollowUps();
  return (
    <SettingsContent>
      <SaveError failure={state.failure} />
      <Reminders state={state} serverId={serverId} />
    </SettingsContent>
  );
}

function Reminders({ state, serverId }: { state: ReturnType<typeof usePersonalFollowUps>; serverId?: string }) {
  const { t, format, sourceText } = useText();
  const { theme } = useUniwind();
  const { groups, change, pending, preferences, retry } = state;
  const [picked, setPicked] = useState(serverId ?? "");
  const [view, setView] = useState<FollowUpView | null>(serverId ? "today" : null);
  const [expanded, setExpanded] = useState<string | null>(null);
  const showing = followUpScope(groups, picked);
  const topics = followUpTopics(showing, preferences);
  const previews = Object.values(topics.previews);
  const [lastMove, setLastMove] = useState<FollowUpMove | null>(null);
  if (picked && !showing.length)
    return (
      <SettingsSection>
        <SettingsRow
          supportingText={t("error.agent.followUpsRead")}
          disclosure={false}
          onPress={() => {
            setLastMove(null);
            setExpanded(null);
            setPicked("");
            setView(null);
          }}
        >
          <Typography.Paragraph>{t("followUps.allServers")}</Typography.Paragraph>
        </SettingsRow>
      </SettingsSection>
    );
  const recent = movedFollowUp(showing, lastMove, view ?? "today");
  async function changeItem(id: string, command: FollowUpChange) {
    const saved = await change(id, command);
    if (saved) {
      const move = followUpMove(id, command);
      setLastMove(move);
      if (move) setExpanded(null);
    }
    return saved;
  }
  const summary = followUpSummary(showing);
  const { rows, views, title, hasContent } = followUpOverview(showing, view ?? "today");
  const alternatives = view ? views.filter((entry) => entry !== view) : topics.views;
  const date = (at: string, zone = preferences.timezone) => format.date(new Date(at), followUpDateFormat(at, zone));
  const showEmpty =
    (view === "history" ||
      !showing.some((server) => server.assistance?.offers.length || (server.hasAssistance && !server.assistance))) &&
    !recent &&
    (view ? !hasContent : !topics.count && !topics.views.includes("following") && !summary.incomplete) &&
    !summary.loading &&
    !summary.reviewing &&
    !summary.pending &&
    (view !== "today" || (preferences.enabled && summary.active > 0 && !summary.incomplete));
  function card(row: FollowUpListRow, inline = false) {
    return (
      <FollowUpCard
        key={row.key}
        inline={inline}
        item={row.item}
        pending={pending}
        snapshot={row.snapshot}
        agents={row.snapshot.agents}
        serverId={row.serverId}
        serverName={row.serverName}
        showServer={!inline && showing.length > 1}
        change={(command) => changeItem(row.serverId, command)}
        date={(at) => date(at, row.snapshot.settings.timezone)}
      />
    );
  }
  return (
    <>
      {view !== "history" ? <Suggestions groups={showing} state={state} /> : null}
      <View className="gap-2">
        {view || alternatives.length ? (
          <View className="flex-row flex-wrap items-center gap-3 px-4">
            {view ? (
              <InlineAction
                label={t("common.back")}
                onPress={() => {
                  setLastMove(null);
                  setPicked("");
                  setView(null);
                }}
              />
            ) : null}
            {view ? (
              <Typography.Paragraph weight="medium" className="me-auto">
                {t(title)}
              </Typography.Paragraph>
            ) : null}
            {alternatives.map((next) => (
              <InlineAction
                key={next}
                label={t(viewLabel[next])}
                disabled={pending}
                onPress={() => {
                  setLastMove(null);
                  setExpanded(null);
                  setView(next);
                }}
              />
            ))}
          </View>
        ) : null}
        {view && groups.length > 1 ? (
          <View className="px-4 py-2">
            <SettingsPicker
              fullWidth
              value={picked}
              label={t("followUps.allServers")}
              dark={theme === "dark"}
              enabled={!pending}
              options={[
                { value: "", label: t("followUps.allServers") },
                ...groups.map((server) => ({ value: server.id, label: server.name })),
              ]}
              onChange={(id: string) => {
                setLastMove(null);
                setPicked(id);
              }}
            />
          </View>
        ) : null}
      </View>
      {showing.map((server) => {
        const snapshot = server.snapshot;
        if (!server.online)
          return (
            <SettingsNote key={server.id}>
              {server.name} · {t("followUps.offline")}
            </SettingsNote>
          );
        if (server.failed)
          return (
            <SettingsSection key={server.id} title={server.name}>
              <SettingsRow onPress={retry} supportingText={t("error.agent.followUpsRead")}>
                <Typography.Paragraph>{t("common.retry")}</Typography.Paragraph>
              </SettingsRow>
            </SettingsSection>
          );
        if (!snapshot) return null;
        const issue =
          !snapshot.included && (showing.length === 1 || !summary.active)
            ? t("followUps.off")
            : snapshot.settings.enabled && snapshot.issue
              ? t(issueLabel[snapshot.issue])
              : snapshot.items.filter((item) => item.state === "open").length >= FOLLOW_UP_LIMITS.items
                ? t("followUps.full")
                : null;
        return issue ? (
          <SettingsNote key={server.id}>
            {server.name} · {issue}
          </SettingsNote>
        ) : null;
      })}
      {summary.loading || summary.reviewing ? (
        <SettingsNote>{t(summary.reviewing ? "followUps.reviewing" : "common.loading")}</SettingsNote>
      ) : null}
      {summary.pending && !summary.loading && !summary.reviewing ? (
        <SettingsNote>{t("followUps.pending", { total: format.number(summary.pending) })}</SettingsNote>
      ) : null}
      {recent ? (
        <SettingsSection>
          <SettingsRow
            supportingText={
              recent.item.snoozedUntil
                ? t("followUps.snoozed", { time: date(recent.item.snoozedUntil) })
                : t(recent.item.state === "done" ? "common.done" : "followUps.dismissed")
            }
            trailing={
              <InlineAction
                label={t(recent.item.snoozedUntil ? "followUps.unsnooze" : "followUps.reopen")}
                disabled={pending}
                onPress={() => void changeItem(recent.serverId, recent.reverse)}
              />
            }
          >
            <Typography.Paragraph>
              {recent.item.source === "github" ? sourceText(recent.item.title) : recent.item.title}
            </Typography.Paragraph>
          </SettingsRow>
        </SettingsSection>
      ) : null}
      {showEmpty ? (
        <SettingsNote>
          {t(view === "today" ? "followUps.clear" : view === "history" ? "followUps.emptyHistory" : "followUps.empty")}
        </SettingsNote>
      ) : null}
      {view
        ? rows.map((row) => card(row))
        : previews.map((row) => (
            <View key={row.key} className="gap-2">
              <SettingsSection>
                <ReminderPreview
                  row={row}
                  expanded={expanded === row.key}
                  onPress={() => setExpanded(expanded === row.key ? null : row.key)}
                />
              </SettingsSection>
              {expanded === row.key ? card(row, true) : null}
            </View>
          ))}
      {view === "following"
        ? showing.map((server) =>
            server.online &&
            !server.failed &&
            (server.snapshot?.watches.length || server.snapshot?.unwatched.length) ? (
              <SettingsSection key={server.id} title={`${server.name} · ${t("followUps.github")}`}>
                {server.snapshot.watches.map((watch) => (
                  <SettingsRow
                    key={JSON.stringify([watch.repo, watch.number])}
                    supportingText={t("followUps.next", { time: date(watch.nextCheck) })}
                    trailing={
                      <InlineAction
                        label={t("followUps.dismiss")}
                        disabled={pending}
                        onPress={() =>
                          void change(server.id, { kind: "unwatch", repo: watch.repo, number: watch.number })
                        }
                      />
                    }
                  >
                    <Typography.Paragraph>
                      {watch.repo}#{watch.number}
                    </Typography.Paragraph>
                  </SettingsRow>
                ))}
                {server.snapshot.unwatched.map((watch) => (
                  <SettingsRow
                    key={JSON.stringify(["unwatched", watch.repo, watch.number])}
                    trailing={
                      <InlineAction
                        label={t("followUps.watchAgain")}
                        disabled={pending}
                        onPress={() =>
                          void change(server.id, { kind: "watch", repo: watch.repo, number: watch.number })
                        }
                      />
                    }
                  >
                    <Typography.Paragraph>
                      {watch.repo}#{watch.number}
                    </Typography.Paragraph>
                  </SettingsRow>
                ))}
              </SettingsSection>
            ) : null,
          )
        : null}
    </>
  );
}

function FollowUpCard(
  props: Pick<FollowUpsScreenState, "agents" | "pending" | "snapshot" | "change" | "serverId" | "serverName"> & {
    item: FollowUpItem;
    showServer: boolean;
    inline: boolean;
    date: (instant: string) => string;
  },
) {
  const { t, format, sourceText } = useText();
  const { agents, item, date, change, serverId, snapshot, pending } = props;
  const { id, agentId, messageId } = item;
  type Section = "draft" | "details" | "snooze" | "more";
  const [section, setSection] = useState<Section | null>(null);
  const details = props.inline || section === "details" || section === "snooze";
  const openSource = (sourceId: string | null) => {
    if (sourceId)
      router.dismissTo({
        pathname: "/chat/[agentId]",
        params: { agentId, serverId, messageId: sourceId, focusAt: String(Date.now()) },
      });
  };
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState<unknown>(null);
  const agent = agents.find((value) => value.id === agentId);
  const title = item.source === "github" ? sourceText(item.title) : item.title;
  const reason = item.source === "github" ? sourceText(item.reason) : item.reason;
  const open = item.state === "open";
  const label = [
    props.showServer ? props.serverName : null,
    open ? null : t(item.state === "done" ? "common.done" : "followUps.dismissed"),
  ]
    .filter(Boolean)
    .join(" · ");
  const source = [
    props.showServer ? null : props.serverName,
    agent?.name,
    props.inline ? null : t(topicLabel[item.topic]),
    date(item.sourceAt),
  ]
    .filter(Boolean)
    .join(" · ");
  async function copy() {
    if (!item.draft) return;
    try {
      setCopyError(null);
      setCopied(await Clipboard.setStringAsync(item.draft, { android: { isSensitive: true } }));
    } catch (error) {
      setCopyError(error);
    }
  }
  return (
    <SettingsSection title={label}>
      <View className="gap-2 px-4 py-3">
        {followUpCheckBack(item) ? <Typography type="body-xs">{t("followUps.checkBack")}</Typography> : null}
        {!props.inline ? <Typography.Paragraph weight="medium">{title}</Typography.Paragraph> : null}
        {!props.inline && open && item.dueAt ? (
          <Typography type="body-sm">{followUpDueText(item.dueAt, snapshot.settings.timezone, t, format)}</Typography>
        ) : null}
        {item.snoozedUntil ? (
          <Typography type="body-xs">{t("followUps.snoozed", { time: date(item.snoozedUntil) })}</Typography>
        ) : null}
        <View className="flex-row flex-wrap items-center gap-3">
          {item.draft ? (
            <InlineAction
              label={t(section === "draft" ? "followUps.hideDraft" : "followUps.viewDraft")}
              onPress={() => setSection(section === "draft" ? null : "draft")}
            />
          ) : messageId && !item.previous ? (
            <InlineAction label={t("followUps.openChat")} onPress={() => openSource(messageId)} />
          ) : null}
          {!props.inline ? (
            <InlineAction
              label={t(details ? "followUps.hide" : item.previous ? "followUps.why" : "followUps.details")}
              onPress={() => setSection(details ? null : "details")}
            />
          ) : null}
          {open && item.previous ? (
            <InlineAction
              label={t("followUps.undo")}
              disabled={pending}
              onPress={() => void change({ kind: "undo", id, updatedAt: item.updatedAt })}
            />
          ) : null}
          {open && item.snoozedUntil ? (
            <InlineAction
              label={t("followUps.unsnooze")}
              disabled={pending}
              onPress={() => void change({ kind: "item", id, action: "unsnooze" })}
            />
          ) : null}
          <Button
            size="sm"
            variant="secondary"
            isDisabled={pending}
            onPress={() => void change({ kind: "item", id, action: open ? "done" : "reopen" })}
          >
            <Button.Label>{t(open ? "common.done" : "followUps.reopen")}</Button.Label>
          </Button>
        </View>
        {section === "draft" && item.draft ? (
          <View className="gap-2">
            <Typography.Paragraph selectable>{item.draft}</Typography.Paragraph>
            <InlineAction label={t(copied ? "common.copied" : "common.copy")} onPress={() => void copy()} />
            {copyError ? <SaveError error={t("common.tryAgain")} cause={copyError} /> : null}
          </View>
        ) : null}
        {details && (open || !item.previous) && reason !== item.evidence ? (
          <Typography.Paragraph className="text-grouped-secondary">{reason}</Typography.Paragraph>
        ) : null}
      </View>
      {details && open && !item.snoozedUntil ? (
        <SettingsRow
          disclosure={false}
          disabled={pending}
          onPress={() => setSection(section === "snooze" ? "details" : "snooze")}
        >
          <Typography.Paragraph>{t("followUps.snooze")}</Typography.Paragraph>
        </SettingsRow>
      ) : null}
      {open && section === "snooze" && !item.snoozedUntil
        ? snoozeChoices.map((choice) => (
            <SettingsRow
              key={choice}
              disabled={pending}
              disclosure={false}
              onPress={() => {
                setSection(null);
                void change({ kind: "snooze", id, until: snoozeUntil(snapshot.settings, choice) });
              }}
            >
              <Typography.Paragraph>{t(snoozeLabel[choice])}</Typography.Paragraph>
            </SettingsRow>
          ))
        : null}
      {details && item.previous ? (
        <SettingsRow
          onPress={() => openSource(item.previous?.messageId ?? null)}
          supportingText={`${t("followUps.earlier")} · ${date(item.previous.sourceAt)}`}
        >
          <Typography.Paragraph>{item.previous.evidence}</Typography.Paragraph>
        </SettingsRow>
      ) : null}
      {details ? (
        <SettingsRow
          supportingText={item.previous ? `${t("followUps.latest")} · ${source}` : source}
          onPress={item.previous ? () => openSource(messageId) : undefined}
        >
          <Typography.Paragraph selectable={!item.previous}>{item.evidence}</Typography.Paragraph>
        </SettingsRow>
      ) : null}
      {details && item.draft && !item.previous && messageId ? (
        <SettingsRow onPress={() => openSource(messageId)}>
          <Typography.Paragraph>{t("followUps.openChat")}</Typography.Paragraph>
        </SettingsRow>
      ) : null}
      {props.inline && open ? (
        <SettingsRow
          disclosure={false}
          expanded={section === "more"}
          onPress={() => setSection(section === "more" ? null : "more")}
        >
          <Typography.Paragraph>{t("followUps.more")}</Typography.Paragraph>
        </SettingsRow>
      ) : null}
      {details && open && (!props.inline || section === "more") ? (
        <>
          <SettingsRow
            disabled={pending}
            onPress={() => router.push({ pathname: "/settings/proactivity-edit", params: { serverId, id } })}
          >
            <Typography.Paragraph>{t("common.edit")}</Typography.Paragraph>
          </SettingsRow>
          <SettingsRow
            disabled={pending}
            disclosure={false}
            onPress={() => void change({ kind: "item", id, action: item.pinned ? "unpin" : "pin" })}
          >
            <Typography.Paragraph>{t(item.pinned ? "followUps.unpin" : "followUps.pin")}</Typography.Paragraph>
          </SettingsRow>
          <SettingsRow
            disabled={pending}
            disclosure={false}
            onPress={() => void change({ kind: "item", id, action: "dismiss" })}
          >
            <Typography.Paragraph className="text-danger-text">{t("followUps.dismiss")}</Typography.Paragraph>
          </SettingsRow>
        </>
      ) : null}
    </SettingsSection>
  );
}
