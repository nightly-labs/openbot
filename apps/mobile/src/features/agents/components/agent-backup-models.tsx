import {
  AGENT_BACKUP_MODEL_LIMIT,
  type AgentBackupModelSettings,
  type AgentBackupModels,
  type AgentModelChoice,
  type AgentModelOption,
  agentProviderName,
  canAdministerServer,
  DEFAULT_PROVIDER_ACCOUNT_ID,
  type HostProviderAccounts,
  sameAgentModelChoice,
  workspaceAccessEnforced,
} from "@openbot/contracts/ipc";
import { useQuery } from "@tanstack/react-query";
import { router, useNavigation } from "expo-router";
import { Typography } from "heroui-native";
import { type ReactNode, useState } from "react";
import { Pressable, View } from "react-native";
import { useCSSVariable, useUniwind } from "uniwind";
import { useAgentAdminSettings } from "@/features/agents/components/agent-access-fields";
import { type AgentHostFieldsProps, useAgentHostRecord } from "@/features/agents/components/agent-host-fields";
import { useProviderAccountName, useProviderAccounts } from "@/features/agents/components/agent-runtime-fields";
import { cursorModelSelected, cursorModelSpeedLabel } from "@/features/agents/model/cursor-model-speed";
import { useQueryScope } from "@/features/auth/context/mobile-session-context";
import { ProviderMark } from "@/features/servers/components/provider-mark";
import { SettingsRow, SettingsSection } from "@/features/settings/components/settings-content";
import { SettingsSwitch } from "@/features/settings/components/settings-controls";
import { RowIcon } from "@/features/settings/components/settings-row-icon";
import {
  useMobileWorkspaceActions,
  useMobileWorkspaceSelector,
} from "@/features/workspace/context/mobile-workspace-context";
import { queryKeys } from "@/features/workspace/model/query-keys";
import { serverRowShown } from "@/features/workspace/model/server-row-state";
import { SaveError } from "@/shared/components/save-error";
import { SheetFormField } from "@/shared/components/sheet-form-field";
import { LoadFailedView, RetryLine, UnavailableView } from "@/shared/components/states/state-views";
import { haptics } from "@/shared/lib/haptics";
import { useText } from "@/shared/lib/text";
import { ArrowLeftRight, ChevronDown, ChevronUp, Plus, Trash2 } from "@/shared/ui/icons";

interface BackupModelOption {
  key: string;
  choice: AgentModelChoice;
  label: string;
  ready: boolean;
  blocked: boolean;
}

type BackupModelsProps = AgentHostFieldsProps;

function useAgentBackupModels(props: BackupModelsProps) {
  const workspace = useMobileWorkspaceActions();
  const canManage = useMobileWorkspaceSelector((current) => current.canManageAgentBackupModels(props.agent.serverId));
  const record = useAgentHostRecord<AgentBackupModelSettings, Pick<AgentBackupModelSettings, "backupModels">>(
    { ...props, available: props.available && canManage },
    "backup-models",
    workspace.loadAgentBackupModels,
    workspace.updateAgentBackupModels,
  );
  return { canManage, ...record };
}

function useBackupModelSummary() {
  const { t } = useText();
  return (value: AgentBackupModels | null) => {
    const mode = t(
      value?.automatic ? "mobile.agent.backupModels.valueAutomatic" : "mobile.agent.backupModels.valueAsk",
    );
    const count = value?.order.length ?? 0;
    return count > 0 ? t("mobile.agent.backupModels.valueCount", { mode, count }) : mode;
  };
}

export function AgentBackupModelsRow(props: BackupModelsProps) {
  const { t } = useText();
  const summary = useBackupModelSummary();
  const { current } = useAgentBackupModels(props);
  const { agent } = props;
  const shown = useMobileWorkspaceSelector((workspace) =>
    serverRowShown(workspace, agent.serverId, (checks) => checks.canManageAgentBackupModels(agent.serverId)),
  );
  if (!shown) return null;
  return (
    <SettingsRow
      leading={<RowIcon icon={ArrowLeftRight} />}
      supportingText={current ? summary(current.backupModels) : undefined}
      disabled={!props.available}
      onPress={() =>
        router.push({
          pathname: "/agent-info/[agentId]/backup-models",
          params: { agentId: agent.id, serverId: agent.serverId },
        })
      }
    >
      <Typography.Paragraph>{t("mobile.agent.backupModels.title")}</Typography.Paragraph>
    </SettingsRow>
  );
}

function move<T>(list: readonly T[], index: number, by: -1 | 1): T[] {
  const item = list[index];
  const other = index + by;
  if (item === undefined || other < 0 || other >= list.length) return [...list];
  const rest = list.filter((_, position) => position !== index);
  return [...rest.slice(0, other), item, ...rest.slice(other)];
}

function choiceKey(choice: AgentModelChoice): string {
  return `${choice.provider}\u0000${choice.providerAccountId ?? DEFAULT_PROVIDER_ACCOUNT_ID}\u0000${choice.model}`;
}

function listedModel(
  models: readonly AgentModelOption[] | undefined,
  provider: AgentModelChoice["provider"],
  id: string,
): AgentModelOption | undefined {
  return models?.find((candidate) =>
    provider === "cursor"
      ? candidate.provider === provider && cursorModelSelected(candidate.id, id)
      : candidate.provider === provider && candidate.id === id,
  );
}

function listedModelName(model: AgentModelOption | undefined, fallback: string, fastLabel: string): string {
  if (!model) return fallback;
  return model.provider === "cursor" ? cursorModelSpeedLabel(model.name, model.id, fastLabel) : model.name;
}

function choiceAlreadyListed(saved: AgentModelChoice, listed: AgentModelChoice): boolean {
  if (sameAgentModelChoice(saved, listed)) return true;
  if (listed.provider !== "cursor" || saved.provider !== "cursor") return false;
  const savedAccount = saved.providerAccountId ?? DEFAULT_PROVIDER_ACCOUNT_ID;
  const listedAccount = listed.providerAccountId ?? DEFAULT_PROVIDER_ACCOUNT_ID;
  return savedAccount === listedAccount && cursorModelSelected(listed.model, saved.model);
}

function useBackupModelOptions(
  models: readonly AgentModelOption[] | undefined,
  accounts: HostProviderAccounts | null,
  workspaceOnly: boolean,
) {
  const { t } = useText();
  const accountName = useProviderAccountName();
  const option = (choice: AgentModelChoice, namesProvider: boolean): BackupModelOption => {
    const accountId = choice.providerAccountId ?? DEFAULT_PROVIDER_ACCOUNT_ID;
    const providerAccounts = accounts?.providers.find((entry) => entry.provider === choice.provider)?.accounts;
    const accountIndex = providerAccounts?.findIndex((candidate) => candidate.id === accountId) ?? -1;
    const account = providerAccounts?.[accountIndex];
    const model = listedModel(models, choice.provider, choice.model);
    const shownModelName = listedModelName(model, choice.model, t("mobile.agent.runtime.fast"));
    const modelName = namesProvider
      ? t("mobile.agent.backupModels.withProvider", {
          model: shownModelName,
          provider: agentProviderName(choice.provider),
        })
      : shownModelName;
    const showsAccount = providerAccounts !== undefined && providerAccounts.length > 1;
    const blocked =
      workspaceOnly &&
      (models?.some((candidate) => candidate.provider === choice.provider && candidate.workspaceOnlyUnavailable) ??
        false);
    return {
      key: choiceKey(choice),
      choice,
      label:
        showsAccount && account
          ? t("mobile.agent.backupModels.withAccount", {
              model: modelName,
              account: accountName(account, accountIndex, providerAccounts ?? []),
            })
          : modelName,
      blocked,
      ready:
        !blocked &&
        (models === undefined || model !== undefined) &&
        (providerAccounts !== undefined
          ? account?.state === "connected"
          : accounts === null || accountId === DEFAULT_PROVIDER_ACCOUNT_ID),
    };
  };
  const all = (exclude: readonly AgentModelChoice[]): BackupModelOption[] =>
    (models ?? []).flatMap((model) => {
      const accountIds = accounts?.providers
        .find((entry) => entry.provider === model.provider)
        ?.accounts.map((account) => account.id) ?? [DEFAULT_PROVIDER_ACCOUNT_ID];
      return accountIds.flatMap((accountId) => {
        const choice: AgentModelChoice = {
          provider: model.provider,
          model: model.id,
          ...(accountId === DEFAULT_PROVIDER_ACCOUNT_ID ? {} : { providerAccountId: accountId }),
        };
        return exclude.some((other) => choiceAlreadyListed(other, choice)) ? [] : [option(choice, false)];
      });
    });
  return { option, all };
}

function useBackupModelEditor(props: BackupModelsProps) {
  const { agent, available } = props;
  const workspace = useMobileWorkspaceActions();
  const queryScope = useQueryScope();
  const { t } = useText();
  const { canManage, current, enabled, failed, loadError, retrying, retry, error, errorCause, save } =
    useAgentBackupModels(props);
  const { accounts } = useProviderAccounts(agent, available);
  const models = useQuery({
    queryKey: queryKeys.agentModels(queryScope, agent.serverId),
    queryFn: () => workspace.loadAgentModels(agent.serverId),
    enabled: available && canManage,
    retry: false,
  });
  const { settings: adminSettings } = useAgentAdminSettings(agent, props.server, available && canManage);
  const { option, all } = useBackupModelOptions(
    models.data,
    accounts,
    adminSettings ? workspaceAccessEnforced(adminSettings) : false,
  );
  const status = { canManage, failed, loadError, retrying, retry };
  if (!canManage || !current) return { status, editor: null };

  const automatic = current.backupModels?.automatic === true;
  const order = current.backupModels?.order ?? [];
  const ownAccount =
    accounts?.agents.find((entry) => entry.agentId === agent.id)?.accountId ?? DEFAULT_PROVIDER_ACCOUNT_ID;
  const own: AgentModelChoice | null =
    current.usageLimitReturn ??
    (agent.provider && agent.model
      ? {
          provider: agent.provider,
          model: agent.model,
          ...(ownAccount === DEFAULT_PROVIDER_ACCOUNT_ID ? {} : { providerAccountId: ownAccount }),
        }
      : null);
  const ownListed = own ? listedModel(models.data, own.provider, own.model) : undefined;
  const ownModel = own ? listedModelName(ownListed, own.model, t("mobile.agent.runtime.fast")) : (agent.model ?? "");

  return {
    status,
    editor: {
      automatic,
      order,
      ownModel,
      entries: order.map((choice) => option(choice, true)),
      addable: all(own ? [own, ...order] : order).filter(
        (candidate) =>
          candidate.ready &&
          !models.data?.some(
            (model) =>
              model.listing === "kept" &&
              model.provider === candidate.choice.provider &&
              model.id === candidate.choice.model,
          ),
      ),
      enabled,
      models: {
        pending: models.isPending,
        failed: models.isError,
        retrying: models.isFetching,
        retry: () => void models.refetch(),
      },
      error,
      errorCause,
      save: (next: AgentBackupModels) =>
        save(current, { backupModels: next.automatic || next.order.length > 0 ? next : null }),
    },
  };
}

function EditorStatus({
  status,
  server,
  available,
}: {
  status: ReturnType<typeof useBackupModelEditor>["status"];
  server: BackupModelsProps["server"];
  available: boolean;
}) {
  const { t } = useText();
  if (!available) return null;
  if (!status.canManage) return <UnavailableView cause={canAdministerServer(server?.role) ? "update" : "permission"} />;
  if (status.failed)
    return (
      <LoadFailedView
        icon={ArrowLeftRight}
        title={t("mobile.agent.backupModels.readFailed")}
        error={status.loadError ?? undefined}
        retrying={status.retrying}
        onRetry={status.retry}
      />
    );
  return <Typography.Paragraph>{t("mobile.agent.edit.loading")}</Typography.Paragraph>;
}

export function AgentBackupModelsPage(props: BackupModelsProps) {
  const { agent, available } = props;
  const { t } = useText();
  const { theme } = useUniwind();
  const [muted, danger] = useCSSVariable(["--openbot-text-grouped-secondary", "--openbot-danger-text"]);
  const { status, editor } = useBackupModelEditor(props);
  if (!editor) return <EditorStatus status={status} server={props.server} available={available} />;
  const { automatic, order, ownModel, entries, addable, enabled, models, error, errorCause, save } = editor;

  const iconButton = (label: string, disabled: boolean, onPress: () => void, icon: ReactNode) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      hitSlop={6}
      onPress={() => {
        void haptics.selection();
        onPress();
      }}
      style={{ opacity: disabled ? 0.35 : 1 }}
    >
      {icon}
    </Pressable>
  );

  return (
    <>
      <Typography.Paragraph type="body-sm" className="px-4 text-grouped-secondary">
        {t(automatic ? "mobile.agent.backupModels.introAutomatic" : "mobile.agent.backupModels.intro", {
          model: ownModel,
          name: agent.name,
        })}
      </Typography.Paragraph>
      <SettingsSection>
        <SettingsRow>
          <SettingsSwitch
            value={!automatic}
            disabled={!enabled}
            label={t("mobile.agent.backupModels.ask")}
            dark={theme === "dark"}
            onValueChange={(ask) => void save({ automatic: !ask, order })}
          />
        </SettingsRow>
      </SettingsSection>
      <SettingsSection
        title={t("mobile.agent.backupModels.order")}
        footer={t("mobile.agent.backupModels.note", { model: ownModel, name: agent.name })}
      >
        {entries.length === 0 ? (
          <SettingsRow>
            <Typography.Paragraph type="body-sm" className="text-grouped-secondary">
              {t("mobile.agent.backupModels.empty", { name: agent.name })}
            </Typography.Paragraph>
          </SettingsRow>
        ) : null}
        {entries.map((entry, index) => (
          <SettingsRow
            key={entry.key}
            leading={
              <View className="flex-row items-center gap-2">
                <Typography type="body-sm" className="w-5 text-grouped-secondary">
                  {index + 1}
                </Typography>
                <View style={{ opacity: entry.ready ? 1 : 0.45 }}>
                  <ProviderMark provider={entry.choice.provider} size={20} />
                </View>
              </View>
            }
            supportingText={
              entry.blocked
                ? t("mobile.agent.backupModels.workspaceOnly")
                : entry.ready
                  ? undefined
                  : t("mobile.agent.backupModels.unavailable")
            }
            trailing={
              <View className="flex-row items-center gap-4">
                {iconButton(
                  t("mobile.agent.backupModels.moveUp", { model: entry.label }),
                  !enabled || index === 0,
                  () => void save({ automatic, order: move(order, index, -1) }),
                  <ChevronUp size={20} color={String(muted)} />,
                )}
                {iconButton(
                  t("mobile.agent.backupModels.moveDown", { model: entry.label }),
                  !enabled || index === entries.length - 1,
                  () => void save({ automatic, order: move(order, index, 1) }),
                  <ChevronDown size={20} color={String(muted)} />,
                )}
                {iconButton(
                  t("mobile.agent.backupModels.remove", { model: entry.label }),
                  !enabled,
                  () => void save({ automatic, order: order.filter((_, position) => position !== index) }),
                  <Trash2 size={18} color={String(danger)} />,
                )}
              </View>
            }
          >
            <Typography.Paragraph numberOfLines={2} className={entry.ready ? undefined : "text-grouped-secondary"}>
              {entry.label}
            </Typography.Paragraph>
          </SettingsRow>
        ))}
        {models.failed ? (
          <SettingsRow disclosure={false}>
            <RetryLine
              message={t("mobile.agent.runtime.modelsFailed")}
              retrying={models.retrying}
              onRetry={models.retry}
            />
          </SettingsRow>
        ) : models.pending && available ? (
          <SettingsRow>
            <Typography.Paragraph className="text-grouped-secondary">
              {t("mobile.agent.runtime.loadingModels")}
            </Typography.Paragraph>
          </SettingsRow>
        ) : null}
        {order.length < AGENT_BACKUP_MODEL_LIMIT && addable.length > 0 ? (
          <SettingsRow
            disabled={!enabled}
            disclosure={false}
            leading={<Plus size={18} color={String(muted)} />}
            onPress={() =>
              router.push({
                pathname: "/agent-info/[agentId]/backup-model-picker",
                params: { agentId: agent.id, serverId: agent.serverId },
              })
            }
          >
            <Typography.Paragraph>{t("mobile.agent.backupModels.add")}</Typography.Paragraph>
          </SettingsRow>
        ) : null}
      </SettingsSection>
      <SaveError error={error} cause={errorCause} />
    </>
  );
}

export function AgentBackupModelPicker(props: BackupModelsProps) {
  const { available } = props;
  const { t } = useText();
  const navigation = useNavigation();
  const [query, setQuery] = useState("");
  const { status, editor } = useBackupModelEditor(props);
  if (!editor) return <EditorStatus status={status} server={props.server} available={available} />;
  const { automatic, order, addable, enabled, error, errorCause, save } = editor;
  const words = query.trim().toLocaleLowerCase().split(/\s+/u).filter(Boolean);
  const matches = addable.filter((candidate) => {
    const text =
      `${candidate.label} ${agentProviderName(candidate.choice.provider)} ${candidate.choice.model}`.toLocaleLowerCase();
    return words.every((word) => text.includes(word));
  });
  const providers = Array.from(new Set(matches.map((candidate) => candidate.choice.provider)));
  const full = order.length >= AGENT_BACKUP_MODEL_LIMIT;

  return (
    <>
      <SaveError error={error} cause={errorCause} />
      <SheetFormField
        label={t("mobile.agent.backupModels.search")}
        hideLabel
        appearance="soft"
        placeholder={t("mobile.agent.backupModels.search")}
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="search"
        value={query}
        onChangeText={setQuery}
      />
      {matches.length === 0 ? (
        <Typography.Paragraph className="px-4 text-grouped-secondary">
          {t("mobile.agent.backupModels.noMatches")}
        </Typography.Paragraph>
      ) : null}
      {providers.map((provider) => (
        <SettingsSection key={provider} title={agentProviderName(provider)}>
          {matches
            .filter((candidate) => candidate.choice.provider === provider)
            .map((candidate) => (
              <SettingsRow
                key={candidate.key}
                disabled={!enabled || full}
                disclosure={false}
                leading={<ProviderMark provider={provider} size={20} />}
                onPress={() => {
                  void save({ automatic, order: [...order, candidate.choice] }).then((saved) => {
                    if (saved && navigation.isFocused()) router.back();
                  });
                }}
              >
                <Typography.Paragraph numberOfLines={2}>{candidate.label}</Typography.Paragraph>
              </SettingsRow>
            ))}
        </SettingsSection>
      ))}
    </>
  );
}
