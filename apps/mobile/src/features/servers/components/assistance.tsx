import {
  type AssistanceChange,
  type AssistanceOffer,
  type AssistanceSettings,
  type AssistanceSnapshot,
  CONTACT_FREQUENCIES,
  type ContactFrequency,
} from "@openbot/contracts/team-protocol/proactive-assistance-v1";
import {
  type AssistanceDraft,
  alertHours,
  assistanceCosts,
  assistanceDraft,
  assistanceLimit,
  assistanceReport,
  assistanceStatus,
  assistanceUpdate,
  editedAssistance,
  type FollowUpGroup,
  followUpDateFormat,
  formatAlertHour,
  frequencyLabel,
  offerLabel,
  primarySelection,
} from "@openbot/team-client/follow-ups";
import * as Clipboard from "expo-clipboard";
import { router, useLocalSearchParams } from "expo-router";
import { Typography } from "heroui-native";
import { useState } from "react";
import { View } from "react-native";
import { useUniwind } from "uniwind";
import { FollowUpToggle, ReloadSettings, useFinish } from "@/features/servers/components/follow-up-forms";
import { ServerLoadFailedView } from "@/features/servers/components/server-load-failed-view";
import { ServerUnavailableView } from "@/features/servers/components/server-unavailable-view";
import {
  type FollowUpsScreenState,
  useAgentAssistance,
  type usePersonalFollowUps,
} from "@/features/servers/model/use-follow-ups";
import {
  SettingsContent,
  SettingsNote,
  SettingsRow,
  SettingsSection,
} from "@/features/settings/components/settings-content";
import { SettingsPicker } from "@/features/settings/components/settings-controls";
import { SaveError } from "@/shared/components/save-error";
import { SheetFormField } from "@/shared/components/sheet-form-field";
import { SheetSaveAction } from "@/shared/components/sheet-save-action";
import { InlineAction, RetryLine } from "@/shared/components/states/state-views";
import { useText } from "@/shared/lib/text";

type Personal = ReturnType<typeof usePersonalFollowUps>;
type Page = FollowUpsScreenState & { data: AssistanceSnapshot };

export function AlertHours({ state }: { state: Personal }) {
  const { t, format } = useText();
  const { theme } = useUniwind();
  const { preferences, pending, save } = state;
  return (
    <SettingsSection footer={preferences.timezone}>
      <FollowUpToggle
        label={t("followUps.alerts")}
        disabled={pending}
        value={preferences.alerts}
        onChange={(alerts) => void save({ ...preferences, alerts })}
      />
      {preferences.alerts
        ? (["startHour", "endHour"] as const).map((field) => {
            const label = t(field === "startHour" ? "followUps.contactFrom" : "followUps.contactTo");
            const hours = alertHours.filter((hour) =>
              field === "startHour" ? hour < preferences.endHour : hour > preferences.startHour,
            );
            return (
              <SettingsRow
                key={field}
                trailing={
                  <SettingsPicker
                    label={label}
                    value={preferences[field]}
                    dark={theme === "dark"}
                    enabled={!pending}
                    options={hours.map((value) => ({ value, label: formatAlertHour(value, format) }))}
                    onChange={(value: number) => void save({ ...preferences, [field]: value })}
                  />
                }
              >
                <Typography.Paragraph>{label}</Typography.Paragraph>
              </SettingsRow>
            );
          })
        : null}
    </SettingsSection>
  );
}

export function AssistanceSettingsPage(props: FollowUpsScreenState) {
  const { t } = useText();
  const { account } = useLocalSearchParams<{ account?: string }>();
  const { enabled, query } = useAgentAssistance(props.serverId);
  if (!enabled)
    return (
      <SettingsContent>
        <ServerUnavailableView serverId={props.serverId} cause="update" />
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
  if (account) {
    if (!query.data.account)
      return (
        <SettingsContent>
          <SettingsNote>{t("error.agent.followUpsStale")}</SettingsNote>
        </SettingsContent>
      );
    return <SharedLimit {...props} data={query.data} account={query.data.account} />;
  }
  return <PrimaryForm {...props} data={query.data} />;
}

function LimitField({
  value,
  set,
  disabled,
  shared,
}: {
  value: string;
  set: (value: string) => void;
  disabled: boolean;
  shared?: boolean;
}) {
  const { t } = useText();
  return (
    <SheetFormField
      label={t(shared ? "followUps.accountLimit" : "followUps.limit")}
      value={value}
      inputMode="numeric"
      editable={!disabled}
      onChangeText={set}
      {...(assistanceLimit(value) === undefined ? { error: t("followUps.invalidLimit") } : {})}
    />
  );
}

function SharedLimit({
  data,
  account,
  pending,
  assistance,
  failure,
  serverName,
}: Page & { account: NonNullable<AssistanceSnapshot["account"]> }) {
  const { t, format } = useText();
  const initial = () => ({
    revision: data.revision,
    accountRevision: account.revision,
    value: String(account.dailyLimitCents ?? ""),
  });
  const [edit, setEdit] = useState<{ base: ReturnType<typeof initial>; value: string } | null>(null);
  const base = edit?.base ?? initial();
  const value = edit?.value ?? base.value;
  const setValue = (next: string) => setEdit(next === base.value ? null : { base, value: next });
  const stale = data.revision !== base.revision || base.accountRevision !== account.revision;
  const limit = assistanceLimit(value);
  const dirty = !!edit;
  const finish = useFinish(dirty, pending);
  const save = () => {
    if (limit === undefined || stale) return;
    void assistance({
      kind: "account",
      dailyLimitCents: limit,
      revision: base.revision,
      accountRevision: base.accountRevision,
    }).then(finish);
  };
  return (
    <SettingsContent>
      <SheetSaveAction dirty={dirty} pending={pending} canSave={!stale && limit !== undefined} onSave={save} />
      {stale && !pending ? <ReloadSettings reload={() => setEdit(null)} /> : null}
      <SettingsNote>{serverName}</SettingsNote>
      <LimitField shared value={value} set={setValue} disabled={pending || stale} />
      <SettingsNote>{t("followUps.estimate")}</SettingsNote>
      <SettingsNote>{assistanceCosts(account, t, format).join("\n")}</SettingsNote>
      <SaveError failure={failure} />
    </SettingsContent>
  );
}

function PrimaryForm({ data, snapshot, agents, serverName, serverId, assistance, pending, failure, clear }: Page) {
  const { t, format } = useText();
  const { theme } = useUniwind();
  const dark = theme === "dark";
  const [edit, setEdit] = useState<AssistanceDraft | null>(null);
  const [expanded, setExpanded] = useState(false);
  const initial = assistanceDraft(data);
  const draft = edit ?? initial;
  const setDraft = (next: AssistanceDraft) => setEdit(editedAssistance(data, next));
  const dirty = !!edit;
  const stale = draft.revision !== data.revision;
  const disabled = pending || stale;
  const finish = useFinish(dirty, pending);
  const update = (patch: Partial<AssistanceSettings>) =>
    setDraft({ ...draft, settings: { ...draft.settings, ...patch } });
  const settings = draft.settings;
  const choice = data.choices.find((entry) => entry.selection === settings.selection);
  const command = assistanceUpdate(data, draft);
  const zone = snapshot.settings.timezone;
  const date = (time: string) => format.date(new Date(time), followUpDateFormat(time, zone));
  const options = data.choices.map((entry) => ({
    value: entry.selection,
    label: agents.find((agent) => agent.id === entry.agentId)?.name ?? entry.model,
  }));
  const status = assistanceStatus(data, zone, t, format, settings);
  return (
    <SettingsContent>
      <SheetSaveAction
        dirty={dirty}
        canSave={!!command}
        pending={pending}
        onSave={() => {
          if (command) void assistance(command).then(finish);
        }}
      />
      {stale && !pending ? (
        <ReloadSettings
          reload={() => {
            setDraft(initial);
            clear();
          }}
        />
      ) : null}
      <SettingsSection title={serverName} footer={t("followUps.smart")}>
        <SettingsRow
          supportingText={
            choice
              ? [choice.provider, choice.model].join(" / ")
              : t(options.length ? "followUps.selectModel" : "followUps.noAgents")
          }
          trailing={
            <SettingsPicker
              value={settings.selection ?? ""}
              label={t("followUps.primary")}
              enabled={!disabled}
              dark={dark}
              options={[{ value: "", label: t("followUps.off") }, ...options]}
              onChange={(selection: string) => update(primarySelection(data, selection))}
            />
          }
        >
          <Typography.Paragraph>{t("followUps.primary")}</Typography.Paragraph>
        </SettingsRow>
        {choice && !choice.priced ? (
          <FollowUpToggle
            value={settings.allowUnpriced}
            label={t("followUps.unpriced")}
            disabled={disabled}
            onChange={(allowUnpriced) => update({ allowUnpriced })}
          />
        ) : null}
        {choice ? (
          <FollowUpToggle
            value={settings.contact}
            label={t("followUps.contact")}
            disabled={disabled}
            onChange={(contact) => update({ contact })}
          />
        ) : null}
        {choice && settings.contact ? (
          <SettingsRow
            trailing={
              <SettingsPicker
                label={t("followUps.frequency")}
                enabled={!disabled}
                dark={dark}
                value={settings.frequency}
                options={CONTACT_FREQUENCIES.map((value) => ({ value, label: t(frequencyLabel[value]) }))}
                onChange={(frequency: ContactFrequency) => update({ frequency })}
              />
            }
          >
            <Typography.Paragraph>{t("followUps.frequency")}</Typography.Paragraph>
          </SettingsRow>
        ) : null}
      </SettingsSection>
      {!choice && !dirty && (data.issue === "access" || data.issue === "model") ? (
        <SettingsSection>
          <SettingsRow
            disabled={disabled || !command}
            disclosure={false}
            onPress={() => {
              if (command) void assistance(command).then(finish);
            }}
          >
            <Typography.Paragraph>{t("followUps.off")}</Typography.Paragraph>
          </SettingsRow>
        </SettingsSection>
      ) : null}
      {choice && !choice.priced && assistanceLimit(draft.limit) !== null ? (
        <SettingsNote>{t("followUps.priceNeeded")}</SettingsNote>
      ) : null}
      {choice && settings.contact ? (
        <SettingsNote>{t(snapshot.settings.alerts ? "followUps.adaptive" : "followUps.silent")}</SettingsNote>
      ) : null}
      {status.length ? <SettingsNote>{status.join("\n")}</SettingsNote> : null}
      {choice?.remainingPercent != null ? (
        <SettingsNote>
          {t("followUps.remaining", { value: format.percent(choice.remainingPercent / 100) })}
        </SettingsNote>
      ) : null}
      <Offers
        serverId={serverId}
        serverName={serverName}
        timezone={zone}
        pending={disabled || dirty}
        data={data}
        assistance={assistance}
      />
      {choice ? <SettingsNote>{t("followUps.independent")}</SettingsNote> : null}
      {settings.selection === data.settings.selection && data.routines.length ? (
        <SettingsSection>
          {data.routines.map((routine) => (
            <SettingsRow
              key={routine.id}
              supportingText={[
                routine.id,
                routine.expression,
                routine.timezone,
                t("followUps.next", { time: date(routine.nextRunAt) }),
              ]
                .filter(Boolean)
                .join(" · ")}
            >
              <Typography.Paragraph>{routine.name}</Typography.Paragraph>
            </SettingsRow>
          ))}
        </SettingsSection>
      ) : null}
      <SettingsSection>
        <SettingsRow
          disabled={disabled || dirty}
          onPress={() => router.push({ pathname: "/settings/proactivity-sources", params: { serverId } })}
        >
          <Typography.Paragraph>{t("followUps.sources")}</Typography.Paragraph>
        </SettingsRow>
        <SettingsRow expanded={expanded} disclosure={false} onPress={() => setExpanded(!expanded)}>
          <Typography.Paragraph>{t(expanded ? "followUps.hide" : "followUps.details")}</Typography.Paragraph>
        </SettingsRow>
      </SettingsSection>
      {expanded ? (
        <>
          <LimitField value={draft.limit} disabled={disabled} set={(limit) => setDraft({ ...draft, limit })} />
          <SettingsNote>{t("followUps.estimate")}</SettingsNote>
          <SettingsSection>
            <SettingsRow
              trailing={
                <SettingsPicker
                  value={settings.reservePercent}
                  label={t("followUps.reserve")}
                  enabled={!disabled}
                  dark={dark}
                  options={Array.from({ length: 101 }, (_, value) => ({ value, label: format.percent(value / 100) }))}
                  onChange={(reservePercent: number) => update({ reservePercent })}
                />
              }
            >
              <Typography.Paragraph>{t("followUps.reserve")}</Typography.Paragraph>
            </SettingsRow>
            {data.account ? (
              <SettingsRow
                disabled={disabled || dirty}
                onPress={() =>
                  router.push({ pathname: "/settings/proactivity-primary", params: { serverId, account: "1" } })
                }
              >
                <Typography.Paragraph>{t("followUps.accountLimit")}</Typography.Paragraph>
              </SettingsRow>
            ) : null}
          </SettingsSection>
          <SettingsNote>{assistanceReport(data, zone, t, format).join("\n")}</SettingsNote>
          {data.stopped.length + data.quiet.length + data.ratings.length > 0 ? (
            <SettingsSection>
              {data.ratings
                .filter((entry) => entry.accepted)
                .map(({ kind }) => (
                  <SettingsRow key={`rating-${kind}`} value={t("followUps.useful")}>
                    <Typography.Paragraph>{t(offerLabel[kind])}</Typography.Paragraph>
                  </SettingsRow>
                ))}
              {data.stopped.map((kind) => (
                <SettingsRow key={kind} value={t("followUps.off")}>
                  <Typography.Paragraph>{t(offerLabel[kind])}</Typography.Paragraph>
                </SettingsRow>
              ))}
              {data.quiet.map(({ kind, until }) => (
                <SettingsRow key={kind} value={t("followUps.fewerAlerts", { time: date(until) })}>
                  <Typography.Paragraph>{t(offerLabel[kind])}</Typography.Paragraph>
                </SettingsRow>
              ))}
              <SettingsRow
                disabled={disabled || dirty}
                disclosure={false}
                onPress={() => void assistance({ kind: "reset", revision: data.revision })}
              >
                <Typography.Paragraph>{t("followUps.restore")}</Typography.Paragraph>
              </SettingsRow>
            </SettingsSection>
          ) : null}
        </>
      ) : null}
      <SaveError failure={failure} />
    </SettingsContent>
  );
}

export function Suggestions({ groups, state }: { groups: readonly FollowUpGroup[]; state: Personal }) {
  const { t } = useText();
  return (
    <>
      {groups.map((server) => {
        if (!server.online || !server.hasAssistance || server.failed) return null;
        if (state.assistanceFailed(server.id))
          return <RetryLine key={server.id} message={t("error.agent.followUpsRead")} onRetry={state.retry} />;
        const data = server.assistance;
        if (!data) return <SettingsNote key={server.id}>{t("common.loading")}</SettingsNote>;
        return (
          <Offers
            key={server.id}
            serverId={server.id}
            serverName={server.name}
            timezone={state.preferences.timezone}
            pending={state.pending}
            data={data}
            assistance={(command) => state.assistance(server.id, command)}
          />
        );
      })}
    </>
  );
}

type OfferControls = Pick<Page, "data" | "serverId" | "serverName" | "pending" | "assistance"> & { timezone: string };

function Offers(props: OfferControls) {
  return props.data.offers.map((offer) => <Offer key={offer.id} {...props} offer={offer} />);
}

function Offer({
  offer,
  data,
  serverId,
  serverName,
  pending,
  timezone,
  assistance,
}: OfferControls & {
  offer: AssistanceOffer;
}) {
  const { t, format } = useText();
  const [draft, setDraft] = useState(offer.draft);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [showDraft, setShowDraft] = useState(false);
  const [showWhy, setShowWhy] = useState(false);
  const date = (time: string) => format.date(new Date(time), followUpDateFormat(time, timezone));
  const act = (action: Extract<AssistanceChange, { kind: "offer" }>["action"]) =>
    void assistance({
      kind: "offer",
      action,
      id: offer.id,
      version: offer.version,
      revision: data.revision,
    });
  function openSource(messageId: string | null) {
    const agentId = data.settings.agentId;
    if (agentId && messageId)
      router.dismissTo({
        pathname: "/chat/[agentId]",
        params: { agentId, serverId, messageId, focusAt: String(Date.now()) },
      });
  }
  async function copy() {
    try {
      setError(null);
      setCopied(await Clipboard.setStringAsync(draft, { android: { isSensitive: true } }));
    } catch (cause) {
      setError(cause);
    }
  }
  return (
    <SettingsSection title={[serverName, t(offerLabel[offer.kind])].join(" · ")}>
      <View className="gap-2 px-4 py-3">
        <Typography.Paragraph weight="medium">{offer.message}</Typography.Paragraph>
        {offer.laterUntil ? (
          <Typography type="body-xs">{t("followUps.snoozed", { time: date(offer.laterUntil) })}</Typography>
        ) : null}
        <View className="flex-row flex-wrap items-center gap-3">
          <InlineAction
            label={t(showDraft ? "followUps.hideDraft" : "followUps.viewDraft")}
            onPress={() => setShowDraft(!showDraft)}
          />
          <InlineAction label={t("followUps.why")} onPress={() => setShowWhy(!showWhy)} />
          <InlineAction
            disabled={pending}
            label={t(offer.laterUntil ? "followUps.unsnooze" : "followUps.later")}
            onPress={() => act(offer.laterUntil ? "resume" : "later")}
          />
          <InlineAction disabled={pending} label={t("followUps.skip")} onPress={() => act("dismiss")} />
        </View>
        {showDraft ? (
          <>
            <SheetFormField
              label={t("followUps.viewDraft")}
              hideLabel
              multiline
              editable={!pending}
              value={draft}
              onChangeText={(text) => {
                setDraft(text);
                setCopied(false);
              }}
            />
            <View className="flex-row flex-wrap items-center gap-3">
              <InlineAction
                disabled={pending || !draft}
                label={t(copied ? "common.copied" : "common.copy")}
                onPress={() => void copy()}
              />
              <InlineAction disabled={pending} label={t("followUps.useful")} onPress={() => act("accept")} />
            </View>
            {error ? <SaveError error={t("common.tryAgain")} cause={error} /> : null}
          </>
        ) : null}
      </View>
      {showWhy ? (
        <>
          {offer.sources.map((source) => (
            <SettingsRow
              key={JSON.stringify([source.messageId, source.at])}
              supportingText={date(source.at)}
              {...(source.messageId ? { onPress: () => openSource(source.messageId) } : {})}
            >
              <Typography.Paragraph selectable>{source.evidence}</Typography.Paragraph>
            </SettingsRow>
          ))}
          <SettingsRow disabled={pending} disclosure={false} onPress={() => act("stop")}>
            <Typography.Paragraph>{t("followUps.stop")}</Typography.Paragraph>
          </SettingsRow>
        </>
      ) : null}
    </SettingsSection>
  );
}
