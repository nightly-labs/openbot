import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import {
  CHANNEL_PARALLEL_LIMIT,
  CHANNEL_PARALLEL_LIMIT_MAX,
  type ChannelDraft,
  type ChannelRetryRule,
  type ChannelSummary,
  canAdministerServer,
  channelParallelLimit,
  isChannelDraft,
} from "@openbot/contracts/ipc";
import * as Crypto from "expo-crypto";
import { router, useLocalSearchParams } from "expo-router";
import { usePreventRemove } from "expo-router/react-navigation";
import { Typography } from "heroui-native";
import { useThemeColor } from "heroui-native/hooks";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Pressable, View } from "react-native";
import { useUniwind } from "uniwind";
import { showFailureAlert } from "@/features/analytics/failure-reports";
import { ChannelAvatar } from "@/features/channels/components/channel-avatar";
import { ChannelContextActions } from "@/features/channels/components/channel-context-actions";
import { ChannelFoldersRow } from "@/features/channels/components/channel-folders";
import { useChannels } from "@/features/channels/components/use-channels";
import { SettingsRow, SettingsSection } from "@/features/settings/components/settings-content";
import { SettingsPicker } from "@/features/settings/components/settings-controls";
import { RowIcon } from "@/features/settings/components/settings-row-icon";
import {
  useMobileWorkspaceReader,
  useMobileWorkspaceSelector,
} from "@/features/workspace/context/mobile-workspace-context";
import { SaveError } from "@/shared/components/save-error";
import { SheetCloseAction } from "@/shared/components/sheet-close-action";
import { SheetFormField } from "@/shared/components/sheet-form-field";
import { SheetSaveAction } from "@/shared/components/sheet-save-action";
import { SheetScrollView } from "@/shared/components/sheet-scroll-view";
import { type UnavailableCause, UnavailableView } from "@/shared/components/states/state-views";
import { haptics } from "@/shared/lib/haptics";
import { useSaveFailure } from "@/shared/lib/save-failure";
import { showConfirmSheet } from "@/shared/lib/state-feedback";
import { currentText, useText } from "@/shared/lib/text";
import { BookBookmark, CalendarClock, Crown, Pencil, Trash2, Users } from "@/shared/ui/icons";
import { useChannelAgentPicker } from "../model/channel-agent-picker";
import { toggleChannelMember } from "../model/channel-draft";
import type { MobileChannelStore } from "../model/channel-store";

const AVATAR_SIZE = 112;

const EMPTY_DRAFT: ChannelDraft = { name: "", title: "", instructions: "", members: [], leadAgentId: null };

export function ChannelFormScreen({ create = false }: { create?: boolean }) {
  const { t } = useText();
  const params = useLocalSearchParams<{ serverId?: string; channelId?: string }>();
  const workspace = useMobileWorkspaceReader();
  const [serverId] = useState(params.serverId ?? workspace().activeServer.id);
  const [channelId] = useState(() => (create ? `channel-${Crypto.randomUUID()}` : (params.channelId ?? "")));
  const state = useChannels(serverId);
  const current = state.channels.find((channel) => channel.id === channelId);
  const last = useRef(current);
  if (current) last.current = current;
  const online = useMobileWorkspaceSelector((current) =>
    current.servers.some((server) => server.id === serverId && server.state === "online"),
  );
  const available = state.supported && online && (create || Boolean(current));
  const unavailableCause: UnavailableCause | null = !online ? "offline" : !state.supported ? "update" : null;
  if (!create && !last.current)
    return (
      <SheetScrollView>
        <Typography.Paragraph>
          {t(state.loading ? "mobile.channel.form.loading" : "mobile.channel.form.gone")}
        </Typography.Paragraph>
      </SheetScrollView>
    );
  return (
    <ChannelForm
      key={`${serverId}:${channelId}`}
      create={create}
      serverId={serverId}
      channelId={channelId}
      channel={create ? undefined : (current ?? last.current)}
      available={available}
      unavailableCause={unavailableCause}
      retrySupported={state.canRetryTasks}
      parallelLimitSupported={state.canSetParallelLimit}
      pictureSupported={state.canSetPicture}
      contextActionsSupported={state.canUseContextActions}
      store={state.store}
    />
  );
}

function ChannelForm({
  create,
  serverId,
  channelId,
  channel,
  available,
  unavailableCause,
  retrySupported,
  parallelLimitSupported,
  pictureSupported,
  contextActionsSupported,
  store,
}: {
  create: boolean;
  serverId: string;
  channelId: string;
  channel?: ChannelSummary;
  available: boolean;
  unavailableCause: UnavailableCause | null;
  retrySupported: boolean;
  parallelLimitSupported: boolean;
  pictureSupported: boolean;
  contextActionsSupported: boolean;
  store: MobileChannelStore;
}) {
  const { t, errorMessage, format } = useText();
  const agents = useMobileWorkspaceSelector((current) => current.agents);
  const role = useMobileWorkspaceSelector((current) => current.servers.find((server) => server.id === serverId)?.role);
  const canManage = role !== "member";
  const canManageFolders = useMobileWorkspaceSelector((current) => current.canManageChannelFolders(serverId));
  const { theme } = useUniwind();
  const openAgentPicker = useChannelAgentPicker((state) => state.open);
  const foreground = String(useThemeColor("foreground"));
  const [edits, setEdits] = useState<Partial<ChannelDraft>>({});
  const [saving, setSaving] = useState(false);
  const [finished, setFinished] = useState(false);
  const { failure, fail, clear } = useSaveFailure();
  const lock = useRef(false);
  const operation = useRef<{ signature: string; id: string } | null>(null);
  const base = channel ?? EMPTY_DRAFT;
  const draft: ChannelDraft = {
    name: base.name,
    title: base.title,
    instructions: base.instructions,
    members: base.members,
    leadAgentId: base.leadAgentId,
    ...edits,
  };
  if (!draft.members.some((member) => member.agentId === draft.leadAgentId))
    draft.leadAgentId = draft.members[0]?.agentId ?? null;
  const [retryEdit, setRetryEdit] = useState<ChannelRetryRule>();
  const rule = retryEdit ?? channel?.retryRule ?? "wait";
  const ruleChanged = retrySupported && rule !== (channel?.retryRule ?? "wait");
  const draftChanged = (["name", "title", "instructions", "members", "leadAgentId"] as const).some(
    (key) => JSON.stringify(draft[key]) !== JSON.stringify(base[key]),
  );
  const [limitEdit, setLimitEdit] = useState<number>();
  const savedLimit = channel ? channelParallelLimit(channel) : CHANNEL_PARALLEL_LIMIT;
  const parallelLimit = limitEdit ?? savedLimit;
  const limitChanged = parallelLimitSupported && !create && parallelLimit !== savedLimit;
  const dirty = draftChanged || ruleChanged || limitChanged;
  const valid = isChannelDraft(draft);
  const choices = useMemo(() => agents.filter((agent) => agent.serverId === serverId), [agents, serverId]);
  const agentsById = useMemo(() => new Map(choices.map((agent) => [agent.id, agent])), [choices]);
  const disabled = saving || !available || finished || Boolean(channel?.archived);
  const [discarding, setDiscarding] = useState(false);
  usePreventRemove(!discarding && !finished && (dirty || saving), ({ repeat }) => {
    if (lock.current) return;
    const text = currentText();
    showConfirmSheet(text.t("mobile.channel.discard.title"), text.t("mobile.channel.discard.body"), [
      { text: text.t("mobile.channel.discard.keepEditing"), style: "cancel" },
      {
        text: text.t("mobile.channel.discard.discard"),
        style: "destructive",
        onPress: () => {
          setDiscarding(true);
          repeat();
        },
      },
    ]);
  });
  useEffect(() => {
    if (!finished) return;
    if (create) router.replace({ pathname: "/channel/[channelId]", params: { channelId, serverId } });
    else router.back();
  }, [finished, create, channelId, serverId]);
  async function run(action: () => Promise<unknown>, close: boolean, onFailure: (cause: unknown) => void) {
    if (lock.current || disabled) return;
    lock.current = true;
    setSaving(true);
    clear();
    try {
      await action();
      void haptics.notification("success");
      operation.current = null;
      setEdits({});
      if (close) setFinished(true);
    } catch (cause) {
      onFailure(cause);
    } finally {
      lock.current = false;
      setSaving(false);
    }
  }
  function save() {
    if (!valid || !dirty) return;
    const signature = JSON.stringify(draft);
    if (operation.current?.signature !== signature) operation.current = { signature, id: Crypto.randomUUID() };
    const operationId = operation.current.id;
    void run(
      async () => {
        if (draftChanged)
          await store.command(serverId, {
            type: "save",
            operationId,
            channelId,
            draft: { ...draft, name: draft.name.trim() },
            ...(!create ? { update: true } : {}),
          });
        if (ruleChanged)
          await store.command(serverId, { type: "set-retry", channelId, operationId: Crypto.randomUUID(), rule });
        if (limitChanged)
          await store.command(serverId, {
            type: "set-parallel-limit",
            channelId,
            operationId: Crypto.randomUUID(),
            limit: parallelLimit,
          });
        setRetryEdit(undefined);
        setLimitEdit(undefined);
      },
      create,
      (cause) => {
        fail(cause, errorMessage(cause, t("mobile.channel.form.saveFailed")));
      },
    );
  }
  function remove() {
    void run(
      () => store.command(serverId, { type: "archive", operationId: Crypto.randomUUID(), channelId }),
      true,
      (cause) => {
        const text = currentText();
        showFailureAlert(
          cause,
          "team",
          text.t("mobile.channel.list.deleteFailed"),
          text.errorMessage(cause, text.t("mobile.channel.list.deleteFailedBody")),
        );
      },
    );
  }
  const leadOptions = draft.members.flatMap((member) => {
    const agent = agentsById.get(member.agentId);
    return agent ? [{ value: agent.id, label: agent.name }] : [];
  });
  const draftRef = useRef(draft);
  draftRef.current = draft;
  const toggle = useCallback((id: string) => {
    setEdits((current) => {
      const next = toggleChannelMember({ ...draftRef.current, ...current }, id);
      return { ...current, members: next.members, leadAgentId: next.leadAgentId };
    });
  }, []);
  return (
    <SheetScrollView
      className="bg-sheet"
      contentContainerClassName="gap-5 px-5 pt-5 pb-safe-offset-5"
      keyboardDismissMode="interactive"
      keyboardShouldPersistTaps="handled"
    >
      {create ? (
        <SheetCloseAction
          disabled={saving}
          onPress={() => {
            void haptics.impact("soft");
            router.back();
          }}
        />
      ) : null}
      <SheetSaveAction
        dirty={dirty}
        canSave={valid && !disabled}
        pending={saving}
        label={t(create ? "mobile.channel.form.create" : "mobile.channel.form.save")}
        onSave={save}
      />
      {!create && channel ? (
        pictureSupported && !channel.archived ? (
          <Pressable
            className="self-center"
            accessibilityRole="button"
            accessibilityLabel={t("mobile.channel.picture.title")}
            disabled={saving || finished}
            onPress={() => {
              void haptics.impact("soft");
              router.push({ pathname: "/channel-info/[channelId]/picture", params: { channelId, serverId } });
            }}
          >
            <ChannelAvatar channel={channel} agents={agentsById} size={AVATAR_SIZE} serverId={serverId} />
            <View className="absolute -right-2 -bottom-2 size-9 items-center justify-center rounded-full border-4 border-sheet bg-grouped">
              <Pencil color={foreground} size={14} />
            </View>
          </Pressable>
        ) : (
          <View className="self-center">
            <ChannelAvatar channel={channel} agents={agentsById} size={AVATAR_SIZE} serverId={serverId} />
          </View>
        )
      ) : null}
      <SheetFormField
        label={t("mobile.channel.form.name")}
        placeholder={t("mobile.channel.form.namePlaceholder")}
        appearance="soft"
        value={draft.name}
        onChangeText={(name) => setEdits((current) => ({ ...current, name }))}
        editable={!disabled}
        maxLength={INPUT_LIMITS.agentName}
        error={dirty && draft.name.trim().length === 0 ? t("mobile.channel.form.invalidName") : undefined}
      />
      {!create ? (
        <>
          <SheetFormField
            label={t("mobile.channel.form.title")}
            appearance="soft"
            placeholder={t("mobile.channel.form.titlePlaceholder")}
            value={draft.title}
            onChangeText={(title) => setEdits((current) => ({ ...current, title }))}
            editable={!disabled}
            maxLength={INPUT_LIMITS.agentTitle}
          />
          <SheetFormField
            label={t("mobile.channel.form.instructions")}
            appearance="soft"
            placeholder={t("mobile.channel.form.instructionsPlaceholder")}
            multiline
            value={draft.instructions}
            onChangeText={(instructions) => setEdits((current) => ({ ...current, instructions }))}
            editable={!disabled}
            maxLength={INPUT_LIMITS.agentDescription}
          />
        </>
      ) : null}
      <SettingsSection>
        <SettingsRow
          leading={<RowIcon icon={Users} />}
          value={String(draft.members.length)}
          disabled={disabled}
          onPress={() => {
            openAgentPicker({ serverId, members: draft.members.map((member) => member.agentId), toggle });
            router.push(
              create
                ? { pathname: "/add-channel/agents" }
                : { pathname: "/channel-info/[channelId]/agents", params: { channelId, serverId } },
            );
          }}
        >
          <Typography.Paragraph>{t("mobile.channel.form.agents")}</Typography.Paragraph>
        </SettingsRow>
        {leadOptions.length > 0 && draft.leadAgentId ? (
          <SettingsRow
            leading={<RowIcon icon={Crown} />}
            trailing={
              <SettingsPicker
                value={draft.leadAgentId}
                options={leadOptions}
                enabled={!disabled}
                dark={theme === "dark"}
                label={t("mobile.channel.form.lead")}
                onChange={(leadAgentId) => {
                  void haptics.selection();
                  setEdits((current) => ({ ...current, leadAgentId }));
                }}
              />
            }
          >
            <Typography.Paragraph>{t("mobile.channel.form.lead")}</Typography.Paragraph>
          </SettingsRow>
        ) : null}
      </SettingsSection>
      {retrySupported && !create && !channel?.archived ? (
        <SettingsSection title={t("mobile.channel.retry.settings")} footer={t("mobile.channel.retry.cost")}>
          <View className="gap-2 p-4">
            <Typography.Paragraph>{t("mobile.channel.retry.when")}</Typography.Paragraph>
            <SettingsPicker<ChannelRetryRule>
              value={rule}
              enabled={!disabled}
              dark={theme === "dark"}
              fullWidth
              label={t("mobile.channel.retry.when")}
              options={[
                { value: "wait", label: t("mobile.channel.retry.wait") },
                { value: "backup", label: t("mobile.channel.retry.backup") },
                { value: "lead", label: t("mobile.channel.retry.lead") },
              ]}
              onChange={(value) => setRetryEdit(value)}
            />
          </View>
        </SettingsSection>
      ) : null}
      {parallelLimitSupported && !create && !channel?.archived ? (
        <SettingsSection footer={t("mobile.channel.parallel.hint")}>
          <View className="gap-2 p-4">
            <Typography.Paragraph>{t("mobile.channel.parallel.label")}</Typography.Paragraph>
            <SettingsPicker<number>
              value={parallelLimit}
              enabled={!disabled}
              dark={theme === "dark"}
              fullWidth
              label={t("mobile.channel.parallel.label")}
              options={Array.from({ length: CHANNEL_PARALLEL_LIMIT_MAX }, (_, index) => {
                const value = index + 1;
                return {
                  value,
                  label:
                    value === CHANNEL_PARALLEL_LIMIT
                      ? t("mobile.channel.parallel.default", { count: format.number(value) })
                      : format.number(value),
                };
              })}
              onChange={(value) => setLimitEdit(value)}
            />
          </View>
        </SettingsSection>
      ) : null}
      {!create && !channel?.archived ? (
        <SettingsSection>
          <SettingsRow
            leading={<RowIcon icon={BookBookmark} />}
            disabled={saving}
            onPress={() =>
              router.push({ pathname: "/channel-info/[channelId]/memories", params: { channelId, serverId } })
            }
          >
            <Typography.Paragraph>{t("mobile.channel.form.memories")}</Typography.Paragraph>
          </SettingsRow>
          <SettingsRow
            leading={<RowIcon icon={CalendarClock} />}
            disabled={saving}
            onPress={() =>
              router.push({ pathname: "/channel-info/[channelId]/routines", params: { channelId, serverId } })
            }
          >
            <Typography.Paragraph>{t("mobile.channel.form.routines")}</Typography.Paragraph>
          </SettingsRow>
          {canManageFolders ? (
            <ChannelFoldersRow serverId={serverId} channelId={channelId} available={available} disabled={saving} />
          ) : null}
        </SettingsSection>
      ) : null}
      {!create && channel && !channel.archived && contextActionsSupported ? (
        <ChannelContextActions
          serverId={serverId}
          channelId={channelId}
          channelName={channel.name}
          memberKey={channel.members
            .map((member) => `${member.agentId}:${agentsById.get(member.agentId)?.provider ?? ""}`)
            .join(",")}
          store={store}
          available={available && !saving && !finished}
          canDeleteHistory={canAdministerServer(role)}
        />
      ) : null}
      {!create && !channel?.archived ? (
        <SettingsSection>
          {canManage ? (
            <SettingsRow
              leading={<RowIcon icon={Trash2} tone="danger" />}
              disabled={disabled || dirty || (channel?.activeTasks ?? 0) > 0}
              disclosure={false}
              onPress={() => {
                const text = currentText();
                showConfirmSheet(text.t("mobile.channel.form.deleteTitle"), text.t("mobile.channel.form.deleteBody"), [
                  { text: text.t("common.cancel"), style: "cancel" },
                  { text: text.t("common.delete"), style: "destructive", onPress: remove },
                ]);
              }}
            >
              <Typography.Paragraph className="text-danger-text">
                {t("mobile.channel.form.delete")}
              </Typography.Paragraph>
            </SettingsRow>
          ) : null}
        </SettingsSection>
      ) : null}
      {available ? null : unavailableCause ? (
        <UnavailableView cause={unavailableCause} />
      ) : (
        <Typography.Paragraph className="text-text-secondary">{t("mobile.channel.form.gone")}</Typography.Paragraph>
      )}
      <SaveError failure={failure} />
    </SheetScrollView>
  );
}
