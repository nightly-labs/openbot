import {
  FOLLOW_UP_LIMITS,
  type FollowUpItem,
  type FollowUpSettings as Settings,
} from "@openbot/contracts/team-protocol/follow-ups-v1";
import {
  followUpDateFormat,
  followUpInstant,
  followUpLocalDate,
  followUpMailAgent,
  followUpSummary,
  removesScope,
  removeUnusedSources,
  toggleChoice,
} from "@openbot/team-client/follow-ups";
import { router, useLocalSearchParams } from "expo-router";
import { Typography } from "heroui-native";
import { type ReactNode, useEffect, useState } from "react";
import { View } from "react-native";
import { useCSSVariable, useUniwind } from "uniwind";
import { RoutineDatePicker, RoutineTimePicker } from "@/features/agents/components/routine-schedule-time";
import type { FollowUpsScreenState, usePersonalFollowUps } from "@/features/servers/model/use-follow-ups";
import {
  SettingsContent,
  SettingsNote,
  SettingsRow,
  SettingsSection,
} from "@/features/settings/components/settings-content";
import { SettingsPicker, SettingsSwitch } from "@/features/settings/components/settings-controls";
import { SaveError } from "@/shared/components/save-error";
import { SheetFormField } from "@/shared/components/sheet-form-field";
import { SheetSaveAction } from "@/shared/components/sheet-save-action";
import { useText } from "@/shared/lib/text";
import { useDiscardGuard } from "@/shared/lib/use-discard-guard";
import { Check } from "@/shared/ui/icons";

export function useFinish(dirty: boolean, pending: boolean) {
  const [finished, setFinished] = useState(false);
  useDiscardGuard(!finished && (dirty || pending), { busy: () => pending });
  useEffect(() => {
    if (finished) router.back();
  }, [finished]);
  return (saved: boolean) => {
    if (saved) setFinished(true);
  };
}

export function FollowUpToggle({
  value,
  disabled,
  label,
  onChange,
}: {
  value: boolean;
  disabled: boolean;
  label: string;
  onChange: (value: boolean) => void;
}) {
  const { theme } = useUniwind();
  return (
    <View className="px-4 py-2">
      <SettingsSwitch
        value={value}
        disabled={disabled}
        dark={theme === "dark"}
        label={label}
        onValueChange={onChange}
      />
    </View>
  );
}

function selectionOption(pending: boolean, accent: string) {
  return function option(id: string, label: string, checked: boolean, onPress: () => void, full = false) {
    return (
      <SettingsRow
        key={id}
        disabled={pending || full}
        checked={checked}
        multiple
        disclosure={false}
        trailing={checked ? <Check size={18} color={accent} /> : null}
        onPress={onPress}
      >
        <Typography.Paragraph>{label}</Typography.Paragraph>
      </SettingsRow>
    );
  };
}

export function ReloadSettings({ reload }: { reload: () => void }) {
  const { t } = useText();
  return (
    <SettingsSection>
      <SettingsRow supportingText={t("error.agent.followUpsStale")} disclosure={false} onPress={reload}>
        <Typography.Paragraph>{t("common.retry")}</Typography.Paragraph>
      </SettingsRow>
    </SettingsSection>
  );
}

function ConfirmChange({
  title,
  description,
  action,
  pending,
  cancel,
  confirm,
}: {
  title: string;
  description: string;
  action: string;
  pending: boolean;
  cancel: () => void;
  confirm: () => void;
}) {
  const { t } = useText();
  return (
    <SettingsSection title={title}>
      <SettingsRow>
        <Typography.Paragraph>{description}</Typography.Paragraph>
      </SettingsRow>
      <SettingsRow disabled={pending} disclosure={false} onPress={cancel}>
        <Typography.Paragraph>{t("common.cancel")}</Typography.Paragraph>
      </SettingsRow>
      <SettingsRow disabled={pending} disclosure={false} onPress={confirm}>
        <Typography.Paragraph className="text-danger-text">{action}</Typography.Paragraph>
      </SettingsRow>
    </SettingsSection>
  );
}

export function PersonalFollowUpSettings({
  state,
  children,
}: {
  state: ReturnType<typeof usePersonalFollowUps>;
  children: ReactNode;
}) {
  const { t, format } = useText();
  const { preferences, groups, pending, failure, retry, change } = state;
  const date = (value: string) => format.date(new Date(value), followUpDateFormat(value, preferences.timezone));
  const summary = followUpSummary(groups);
  const usage =
    groups.length === 1
      ? t("followUps.usage", { used: format.number(summary.used), limit: format.number(FOLLOW_UP_LIMITS.dailyReviews) })
      : t("followUps.total", { used: format.number(summary.used) });
  const checks = [
    [t("followUps.standard"), usage].join(" · "),
    summary.last && t("followUps.checked", { time: date(summary.last) }),
    summary.next && t("followUps.next", { time: date(summary.next) }),
  ]
    .filter(Boolean)
    .join("\n");
  return (
    <SettingsContent>
      <SaveError failure={failure} />
      {groups.map((server) => {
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
              <SettingsRow
                disabled={pending}
                supportingText={t("error.agent.followUpsRead")}
                disclosure={false}
                onPress={retry}
              >
                <Typography.Paragraph>{t("common.retry")}</Typography.Paragraph>
              </SettingsRow>
            </SettingsSection>
          );
        if (!snapshot)
          return (
            <SettingsNote key={server.id}>
              {server.name} · {t("common.loading")}
            </SettingsNote>
          );
        return (
          <SettingsSection key={server.id} title={server.name}>
            <SettingsRow
              disabled={pending}
              onPress={() =>
                router.push({ pathname: "/settings/proactivity-sources", params: { serverId: server.id } })
              }
            >
              <Typography.Paragraph>{t("followUps.sources")}</Typography.Paragraph>
            </SettingsRow>
            {preferences.enabled && snapshot.settings.enabled ? (
              <SettingsRow
                disclosure={false}
                disabled={pending || snapshot.reviewing}
                onPress={() => void change(server.id, { kind: "review" })}
              >
                <Typography.Paragraph>
                  {t(snapshot.reviewing ? "followUps.reviewing" : "followUps.review")}
                </Typography.Paragraph>
              </SettingsRow>
            ) : null}
          </SettingsSection>
        );
      })}
      <SettingsNote>{checks}</SettingsNote>
      <SettingsNote>
        {t("followUps.standard")} · {t("followUps.use")}
      </SettingsNote>
      {children}
    </SettingsContent>
  );
}

export function FollowUpSettings({
  agents,
  snapshot,
  change,
  pending,
  failure,
  serverName,
  clear,
}: FollowUpsScreenState) {
  const { t } = useText();
  const { theme } = useUniwind();
  const dark = theme === "dark";
  const accent = String(useCSSVariable("--openbot-accent"));
  const [base, setBase] = useState(() => ({
    revision: snapshot.revision,
    settings: { ...snapshot.settings, enabled: snapshot.included },
  }));
  const stale = base.revision !== snapshot.revision;
  const [draft, setDraft] = useState(base.settings);
  function reload() {
    const settings = { ...snapshot.settings, enabled: snapshot.included };
    setBase({ revision: snapshot.revision, settings });
    setDraft(settings);
    setRecent(false);
    setConfirmation(null);
    clear();
  }
  const [recent, setRecent] = useState(false);
  const [confirmation, setConfirmation] = useState<"scope" | "forget" | null>(null);
  const [search, setSearch] = useState("");
  const patch = (delta: Partial<Settings>) => setDraft((current) => ({ ...current, ...delta }));
  const dirty = recent || JSON.stringify(draft) !== JSON.stringify(base.settings);
  const valid =
    !stale &&
    draft.agentIds?.length !== 0 &&
    draft.topics.length > 0 &&
    draft.startHour < draft.endHour &&
    (draft.agentIds ?? []).every((id) => agents.some((agent) => agent.id === id));
  const finish = useFinish(dirty, pending);
  const selected = followUpMailAgent(draft, agents);
  const settings = removeUnusedSources(draft, agents);
  const apply = () => void change({ kind: "settings", revision: base.revision, settings, recent }).then(finish);
  function save() {
    if (!valid || pending) return;
    if (!removesScope(base.settings, settings)) return apply();
    setConfirmation("scope");
  }
  if (confirmation && !stale) {
    const forget = confirmation === "forget";
    return (
      <SettingsContent>
        <ConfirmChange
          title={serverName}
          description={t(forget ? "followUps.confirm" : "followUps.scope")}
          action={t(forget ? "common.delete" : "common.save")}
          pending={pending}
          cancel={() => setConfirmation(null)}
          confirm={() => {
            setConfirmation(null);
            if (forget) void change({ kind: "forget", revision: base.revision }).then(finish);
            else apply();
          }}
        />
      </SettingsContent>
    );
  }
  const matches = agents.filter((agent) => agent.name.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()));
  const option = selectionOption(pending, accent);
  return (
    <SettingsContent>
      <SheetSaveAction dirty={dirty} canSave={valid} pending={pending} label={t("common.save")} onSave={save} />
      {stale && !pending ? <ReloadSettings reload={reload} /> : null}
      <SettingsNote>
        {serverName} · {t("followUps.local")}
      </SettingsNote>
      <SheetFormField
        label={t("followUps.focus")}
        multiline
        placeholder={t("followUps.example")}
        editable={!pending}
        maxLength={FOLLOW_UP_LIMITS.focus}
        value={draft.focus}
        onChangeText={(focus) => patch({ focus })}
      />
      <SettingsSection title={t("followUps.agents")}>
        <FollowUpToggle
          value={draft.agentIds === null}
          label={t("followUps.allAgents")}
          disabled={pending}
          onChange={(all) => patch({ agentIds: all ? null : [] })}
        />
      </SettingsSection>
      {draft.agentIds !== null ? (
        <View className="gap-2">
          {agents.length > 6 ? (
            <SheetFormField
              label={t("common.search")}
              hideLabel
              placeholder={t("common.search")}
              value={search}
              editable={!pending}
              onChangeText={setSearch}
            />
          ) : null}
          {matches.length ? (
            <SettingsSection>
              {matches.map((agent) =>
                option(
                  agent.id,
                  agent.name,
                  draft.agentIds?.includes(agent.id) ?? false,
                  () => patch({ agentIds: toggleChoice(draft.agentIds ?? [], agent.id) }),
                  !draft.agentIds?.includes(agent.id) && (draft.agentIds?.length ?? 0) >= FOLLOW_UP_LIMITS.agents,
                ),
              )}
            </SettingsSection>
          ) : (
            <SettingsNote>{t(agents.length ? "common.noMatches" : "followUps.noAgents")}</SettingsNote>
          )}
        </View>
      ) : null}
      {!draft.topics.includes("waiting") && (base.settings.mailboxId || base.settings.github) ? (
        <SettingsNote>{t("followUps.sourcesPaused")}</SettingsNote>
      ) : null}
      {(draft.topics.includes("waiting") || base.settings.mailboxId) && snapshot.mailboxes.length > 0 && selected ? (
        <SettingsSection
          title={t("followUps.email")}
          footer={selected && draft.mailboxId ? t("followUps.mailDetail", { agent: selected.name }) : undefined}
        >
          <SettingsRow
            trailing={
              <SettingsPicker
                value={draft.mailboxId ?? ""}
                label={t("followUps.email")}
                enabled={!pending}
                dark={dark}
                options={[
                  { value: "", label: t("followUps.off") },
                  ...snapshot.mailboxes.map((box) => ({ value: box.id, label: box.address })),
                ]}
                onChange={(id: string) => patch({ mailboxId: id || null })}
              />
            }
          >
            <Typography.Paragraph>{t("followUps.mailbox")}</Typography.Paragraph>
          </SettingsRow>
          {draft.mailboxId && agents.length > 1 ? (
            <SettingsRow
              trailing={
                <SettingsPicker
                  label={t("followUps.mailAgent")}
                  dark={dark}
                  value={selected.id}
                  enabled={!pending}
                  options={agents
                    .filter((agent) => !draft.agentIds || draft.agentIds.includes(agent.id))
                    .map((agent) => ({ value: agent.id, label: agent.name }))}
                  onChange={(mailAgentId: string) => patch({ mailAgentId })}
                />
              }
            >
              <Typography.Paragraph>{t("followUps.mailAgent")}</Typography.Paragraph>
            </SettingsRow>
          ) : null}
        </SettingsSection>
      ) : null}
      {(draft.topics.includes("waiting") || base.settings.github) && snapshot.githubAvailable ? (
        <SettingsSection footer={t("followUps.gitDetail")}>
          <FollowUpToggle
            label={t("followUps.github")}
            value={draft.github}
            disabled={pending}
            onChange={(github) => patch({ github })}
          />
        </SettingsSection>
      ) : null}
      {settings.enabled && (snapshot.preferences?.enabled ?? true) ? (
        <SettingsSection title={t("followUps.standard")} footer={t("followUps.use")}>
          <FollowUpToggle value={recent} label={t("followUps.reviewRecent")} disabled={pending} onChange={setRecent} />
        </SettingsSection>
      ) : (
        <SettingsNote>
          {t("followUps.standard")} · {t("followUps.use")}
        </SettingsNote>
      )}
      <SaveError failure={failure} />
      {base.revision > 0 || snapshot.items.length > 0 || snapshot.pending > 0 || snapshot.watches.length > 0 ? (
        <SettingsSection>
          <SettingsRow disclosure={false} disabled={pending || stale} onPress={() => setConfirmation("forget")}>
            <Typography.Paragraph className="text-danger-text">{t("followUps.forget")}</Typography.Paragraph>
          </SettingsRow>
        </SettingsSection>
      ) : null}
    </SettingsContent>
  );
}

export function FollowUpEditor(props: FollowUpsScreenState) {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useText();
  const item = props.snapshot.items.find((entry) => entry.id === id && entry.state === "open");
  if (!item)
    return (
      <SettingsContent>
        <SettingsNote>{t("error.agent.followUpsStale")}</SettingsNote>
      </SettingsContent>
    );
  return <EditFields {...props} item={item} />;
}

function EditFields({ item, snapshot, pending, change, failure }: FollowUpsScreenState & { item: FollowUpItem }) {
  const { t } = useText();
  const [base] = useState(item);
  const [zone] = useState(snapshot.settings.timezone);
  const [title, setTitle] = useState(item.title);
  const [hasDeadline, setHasDeadline] = useState(!!item.dueAt);
  const [withTime, setWithTime] = useState(item.dueAt?.length !== 10);
  const [local, setLocal] = useState(() => {
    const date = followUpLocalDate(item.dueAt ?? new Date(Date.now() + 3600000).toISOString(), zone);
    return date.length === 10 ? `${date}T09:00` : date;
  });
  const dueAt = hasDeadline ? followUpInstant(withTime ? local : local.slice(0, 10), zone) : null;
  const dirty = base.title !== title || base.dueAt !== dueAt || hasDeadline !== !!base.dueAt;
  const finish = useFinish(dirty, pending);
  const valid = !!title.trim() && (!hasDeadline || !!dueAt);
  return (
    <SettingsContent>
      <SheetSaveAction
        dirty={dirty}
        canSave={valid}
        pending={pending}
        label={t("common.save")}
        onSave={() => void change({ kind: "edit", id: base.id, title, dueAt, updatedAt: base.updatedAt }).then(finish)}
      />
      <SheetFormField
        label={t("followUps.action")}
        multiline
        editable={!pending}
        maxLength={FOLLOW_UP_LIMITS.title}
        value={title}
        onChangeText={setTitle}
      />
      <SettingsSection footer={hasDeadline && !dueAt ? t("followUps.invalidDate") : zone}>
        <FollowUpToggle
          label={t("followUps.deadline")}
          value={hasDeadline}
          disabled={pending}
          onChange={setHasDeadline}
        />
        {hasDeadline ? (
          <RoutineDatePicker
            date={local.slice(0, 10)}
            disabled={pending}
            onChange={(date) => setLocal((value) => date + value.slice(10))}
          />
        ) : null}
        {hasDeadline ? (
          <FollowUpToggle label={t("followUps.withTime")} value={withTime} disabled={pending} onChange={setWithTime} />
        ) : null}
        {hasDeadline && withTime ? (
          <RoutineTimePicker
            time={local.slice(11)}
            disabled={pending}
            onChange={(time) => setLocal((value) => value.slice(0, 11) + time)}
          />
        ) : null}
      </SettingsSection>
      <SaveError failure={failure} />
    </SettingsContent>
  );
}
