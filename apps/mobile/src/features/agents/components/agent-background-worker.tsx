import {
  type AgentBackgroundWorkerSettings,
  type AgentModelOption,
  type AgentReasoningEffort,
  type AgentWorkerModel,
  agentProviderName,
  canAdministerServer,
  DEFAULT_PROVIDER_ACCOUNT_ID,
  type HostProviderAccounts,
  sameAgentModelChoice,
  workspaceAccessEnforced,
} from "@openbot/contracts/ipc";
import type { MobileTextKey } from "@openbot/i18n/mobile";
import { useQuery } from "@tanstack/react-query";
import { router, useNavigation } from "expo-router";
import { Typography } from "heroui-native";
import Check from "lucide-react-native/icons/check";
import Layers from "lucide-react-native/icons/layers";
import { useState } from "react";
import { useCSSVariable, useUniwind } from "uniwind";
import { useAgentAdminSettings } from "@/features/agents/components/agent-access-fields";
import { type AgentHostFieldsProps, useAgentHostRecord } from "@/features/agents/components/agent-host-fields";
import { useProviderAccountName, useProviderAccounts } from "@/features/agents/components/agent-runtime-fields";
import { useQueryScope } from "@/features/auth/context/mobile-session-context";
import { ProviderMark } from "@/features/servers/components/provider-mark";
import { SettingsRow, SettingsSection } from "@/features/settings/components/settings-content";
import { SettingsPicker, SettingsSwitch } from "@/features/settings/components/settings-controls";
import { RowIcon } from "@/features/settings/components/settings-row-icon";
import {
  useMobileWorkspaceActions,
  useMobileWorkspaceSelector,
} from "@/features/workspace/context/mobile-workspace-context";
import { queryKeys } from "@/features/workspace/model/query-keys";
import { SaveError } from "@/shared/components/save-error";
import { SheetFormField } from "@/shared/components/sheet-form-field";
import { LoadFailedView, RetryLine, UnavailableView } from "@/shared/components/states/state-views";
import { useText } from "@/shared/lib/text";

const EFFORT_LABELS = {
  none: "mobile.agent.runtime.effort.none",
  minimal: "mobile.agent.runtime.effort.minimal",
  low: "mobile.agent.runtime.effort.low",
  medium: "mobile.agent.runtime.effort.medium",
  high: "mobile.agent.runtime.effort.high",
  xhigh: "mobile.agent.runtime.effort.xhigh",
  max: "mobile.agent.runtime.effort.max",
  ultra: "mobile.agent.runtime.effort.ultra",
} as const satisfies Record<AgentReasoningEffort, MobileTextKey>;

interface WorkerModelOption {
  key: string;
  choice: AgentWorkerModel;
  label: string;
  ready: boolean;
  defaultEffort: AgentReasoningEffort;
}

function useAgentBackgroundWorker(props: AgentHostFieldsProps) {
  const workspace = useMobileWorkspaceActions();
  const canManage = useMobileWorkspaceSelector((current) =>
    current.canManageAgentBackgroundWorker(props.agent.serverId),
  );
  const record = useAgentHostRecord<
    AgentBackgroundWorkerSettings,
    Partial<Pick<AgentBackgroundWorkerSettings, "preferBackgroundTasks" | "workerModel">>
  >(
    { ...props, available: props.available && canManage },
    "background-worker",
    workspace.loadAgentBackgroundWorker,
    workspace.updateAgentBackgroundWorker,
  );
  return { canManage, ...record };
}

function choiceKey(choice: Pick<AgentWorkerModel, "provider" | "model" | "providerAccountId">): string {
  return `${choice.provider}\u0000${choice.providerAccountId ?? DEFAULT_PROVIDER_ACCOUNT_ID}\u0000${choice.model}`;
}

function useWorkerModelOptions(
  models: readonly AgentModelOption[] | undefined,
  accounts: HostProviderAccounts | null,
  workspaceOnly: boolean,
) {
  const { t } = useText();
  const accountName = useProviderAccountName();
  const labelFor = (
    choice: Pick<AgentWorkerModel, "provider" | "model" | "providerAccountId">,
    namesProvider: boolean,
  ): WorkerModelOption => {
    const accountId = choice.providerAccountId ?? DEFAULT_PROVIDER_ACCOUNT_ID;
    const providerAccounts = accounts?.providers.find((entry) => entry.provider === choice.provider)?.accounts;
    const accountIndex = providerAccounts?.findIndex((candidate) => candidate.id === accountId) ?? -1;
    const account = providerAccounts?.[accountIndex];
    const model = models?.find((candidate) => candidate.provider === choice.provider && candidate.id === choice.model);
    const modelName = namesProvider
      ? t("mobile.agent.backupModels.withProvider", {
          model: model?.name ?? choice.model,
          provider: agentProviderName(choice.provider),
        })
      : (model?.name ?? choice.model);
    const showsAccount = providerAccounts !== undefined && providerAccounts.length > 1;
    const blocked =
      workspaceOnly &&
      (models?.some((candidate) => candidate.provider === choice.provider && candidate.workspaceOnlyUnavailable) ??
        false);
    return {
      key: choiceKey(choice),
      choice: {
        provider: choice.provider,
        model: choice.model,
        ...(choice.providerAccountId ? { providerAccountId: choice.providerAccountId } : {}),
      },
      label:
        showsAccount && account
          ? t("mobile.agent.backupModels.withAccount", {
              model: modelName,
              account: accountName(account, accountIndex, providerAccounts ?? []),
            })
          : modelName,
      ready:
        !blocked &&
        (models === undefined || model !== undefined) &&
        (providerAccounts !== undefined
          ? account?.state === "connected"
          : accounts === null || accountId === DEFAULT_PROVIDER_ACCOUNT_ID),
      defaultEffort: model?.defaultReasoningEffort ?? "medium",
    };
  };

  const all = (): WorkerModelOption[] =>
    (models ?? [])
      .filter((model) => model.listing !== "kept")
      .flatMap((model) => {
        const accountIds = accounts?.providers
          .find((entry) => entry.provider === model.provider)
          ?.accounts.map((account) => account.id) ?? [DEFAULT_PROVIDER_ACCOUNT_ID];
        return accountIds.map((accountId) =>
          labelFor(
            {
              provider: model.provider,
              model: model.id,
              ...(accountId === DEFAULT_PROVIDER_ACCOUNT_ID ? {} : { providerAccountId: accountId }),
            },
            false,
          ),
        );
      })
      .filter((candidate) => candidate.ready);

  return { labelFor, all };
}

function useBackgroundWorkerEditor(props: AgentHostFieldsProps) {
  const { agent, available } = props;
  const workspace = useMobileWorkspaceActions();
  const queryScope = useQueryScope();
  const { canManage, current, enabled, failed, loadError, retrying, retry, error, errorCause, save } =
    useAgentBackgroundWorker(props);
  const { accounts } = useProviderAccounts(agent, available);
  const models = useQuery({
    queryKey: queryKeys.agentModels(queryScope, agent.serverId),
    queryFn: () => workspace.loadAgentModels(agent.serverId),
    enabled: available && canManage,
    retry: false,
  });
  const { settings: adminSettings } = useAgentAdminSettings(agent, props.server, available && canManage);
  const { labelFor, all } = useWorkerModelOptions(
    models.data,
    accounts,
    adminSettings ? workspaceAccessEnforced(adminSettings) : false,
  );
  const status = { canManage, failed, loadError, retrying, retry };
  if (!canManage || !current) return { status, editor: null };

  const workerModel = current.workerModel;
  const selectedModelOption = workerModel
    ? models.data?.find(
        (candidate) => candidate.provider === workerModel.provider && candidate.id === workerModel.model,
      )
    : undefined;

  return {
    status,
    editor: {
      current,
      preferBackgroundTasks: current.preferBackgroundTasks,
      workerModel,
      selectedLabel: workerModel ? labelFor(workerModel, true).label : null,
      selectedModelOption,
      options: all(),
      enabled,
      models: {
        pending: models.isPending,
        failed: models.isError,
        retrying: models.isFetching,
        retry: () => void models.refetch(),
      },
      error,
      errorCause,
      save: (input: Partial<Pick<AgentBackgroundWorkerSettings, "preferBackgroundTasks" | "workerModel">>) =>
        save(current, input),
    },
  };
}

function EditorStatus({
  status,
  server,
  available,
}: {
  status: ReturnType<typeof useBackgroundWorkerEditor>["status"];
  server: AgentHostFieldsProps["server"];
  available: boolean;
}) {
  const { t } = useText();
  if (!available) return null;
  if (!status.canManage) return <UnavailableView cause={canAdministerServer(server?.role) ? "update" : "permission"} />;
  if (status.failed)
    return (
      <LoadFailedView
        icon={Layers}
        title={t("mobile.agent.backgroundTasks.readFailed")}
        error={status.loadError ?? undefined}
        retrying={status.retrying}
        onRetry={status.retry}
      />
    );
  return <Typography.Paragraph>{t("mobile.agent.edit.loading")}</Typography.Paragraph>;
}

export function AgentBackgroundWorkerRow(props: AgentHostFieldsProps) {
  const { t } = useText();
  const { canManage, current } = useAgentBackgroundWorker(props);
  const { agent } = props;
  if (!canManage) return null;
  const summary = current
    ? current.preferBackgroundTasks && current.workerModel
      ? t("mobile.agent.backgroundTasks.valuePreferWithModel", { model: current.workerModel.model })
      : current.preferBackgroundTasks
        ? t("mobile.agent.backgroundTasks.valuePrefer")
        : current.workerModel
          ? current.workerModel.model
          : t("mobile.agent.backgroundTasks.valueDefault")
    : undefined;
  return (
    <SettingsRow
      leading={<RowIcon icon={Layers} />}
      supportingText={summary}
      onPress={() =>
        router.push({
          pathname: "/agent-info/[agentId]/background-worker",
          params: { agentId: agent.id, serverId: agent.serverId },
        })
      }
    >
      <Typography.Paragraph>{t("mobile.agent.backgroundTasks.title")}</Typography.Paragraph>
    </SettingsRow>
  );
}

export function AgentBackgroundWorkerPage(props: AgentHostFieldsProps) {
  const { agent, available } = props;
  const { t } = useText();
  const { theme } = useUniwind();
  const { status, editor } = useBackgroundWorkerEditor(props);
  if (!editor) return <EditorStatus status={status} server={props.server} available={available} />;
  const {
    preferBackgroundTasks,
    workerModel,
    selectedLabel,
    selectedModelOption,
    enabled,
    models,
    error,
    errorCause,
    save,
  } = editor;
  const efforts = selectedModelOption?.supportedReasoningEfforts ?? [];
  const currentEffort =
    workerModel?.reasoningEffort && efforts.includes(workerModel.reasoningEffort)
      ? workerModel.reasoningEffort
      : (selectedModelOption?.defaultReasoningEffort ?? "medium");

  return (
    <>
      <SettingsSection footer={t("mobile.agent.backgroundTasks.preferFooter")}>
        <SettingsRow>
          <SettingsSwitch
            value={preferBackgroundTasks}
            disabled={!enabled}
            label={t("mobile.agent.backgroundTasks.preferTitle")}
            dark={theme === "dark"}
            onValueChange={(next) => void save({ preferBackgroundTasks: next })}
          />
        </SettingsRow>
      </SettingsSection>
      <SettingsSection footer={t("mobile.agent.backgroundTasks.modelFooter")}>
        <SettingsRow
          disabled={!enabled}
          leading={workerModel ? <ProviderMark provider={workerModel.provider} size={20} /> : undefined}
          supportingText={selectedLabel ?? t("mobile.agent.backgroundTasks.followMain")}
          onPress={() =>
            router.push({
              pathname: "/agent-info/[agentId]/background-model",
              params: { agentId: agent.id, serverId: agent.serverId },
            })
          }
        >
          <Typography.Paragraph>{t("mobile.agent.backgroundTasks.modelTitle")}</Typography.Paragraph>
        </SettingsRow>
        {workerModel && efforts.length > 1 ? (
          <SettingsRow
            trailing={
              <SettingsPicker<AgentReasoningEffort>
                value={currentEffort}
                options={efforts.map((effort) => ({ value: effort, label: t(EFFORT_LABELS[effort]) }))}
                enabled={enabled}
                dark={theme === "dark"}
                label={t("mobile.agent.runtime.reasoning")}
                onChange={(effort) => {
                  if (effort !== currentEffort) void save({ workerModel: { ...workerModel, reasoningEffort: effort } });
                }}
              />
            }
          >
            <Typography.Paragraph>{t("mobile.agent.runtime.reasoning")}</Typography.Paragraph>
          </SettingsRow>
        ) : null}
        {models.failed ? (
          <SettingsRow disclosure={false}>
            <RetryLine
              message={t("mobile.agent.runtime.modelsFailed")}
              retrying={models.retrying}
              onRetry={models.retry}
            />
          </SettingsRow>
        ) : null}
      </SettingsSection>
      <SaveError error={error} cause={errorCause} />
    </>
  );
}

export function AgentBackgroundWorkerModelPicker(props: AgentHostFieldsProps) {
  const { available } = props;
  const { t } = useText();
  const navigation = useNavigation();
  const accent = String(useCSSVariable("--openbot-accent"));
  const [query, setQuery] = useState("");
  const { status, editor } = useBackgroundWorkerEditor(props);
  if (!editor) return <EditorStatus status={status} server={props.server} available={available} />;
  const { workerModel, options, enabled, error, errorCause, save } = editor;
  const words = query.trim().toLocaleLowerCase().split(/\s+/u).filter(Boolean);
  const matches = options.filter((candidate) => {
    const text =
      `${candidate.label} ${agentProviderName(candidate.choice.provider)} ${candidate.choice.model}`.toLocaleLowerCase();
    return words.every((word) => text.includes(word));
  });
  const providers = Array.from(new Set(matches.map((candidate) => candidate.choice.provider)));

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
      <SettingsSection>
        <SettingsRow
          disabled={!enabled}
          disclosure={false}
          trailing={workerModel === null ? <Check size={18} color={accent} /> : undefined}
          onPress={() => {
            void save({ workerModel: null }).then((saved) => {
              if (saved && navigation.isFocused()) router.back();
            });
          }}
        >
          <Typography.Paragraph>{t("mobile.agent.backgroundTasks.followMain")}</Typography.Paragraph>
        </SettingsRow>
      </SettingsSection>
      {matches.length === 0 ? (
        <Typography.Paragraph className="px-4 text-grouped-secondary">
          {t("mobile.agent.backupModels.noMatches")}
        </Typography.Paragraph>
      ) : null}
      {providers.map((provider) => (
        <SettingsSection key={provider} title={agentProviderName(provider)}>
          {matches
            .filter((candidate) => candidate.choice.provider === provider)
            .map((candidate) => {
              const selected = workerModel !== null && sameAgentModelChoice(workerModel, candidate.choice);
              return (
                <SettingsRow
                  key={candidate.key}
                  disabled={!enabled}
                  disclosure={false}
                  leading={<ProviderMark provider={provider} size={20} />}
                  trailing={selected ? <Check size={18} color={accent} /> : undefined}
                  onPress={() => {
                    const next: AgentWorkerModel = {
                      ...candidate.choice,
                      reasoningEffort: selected
                        ? (workerModel?.reasoningEffort ?? candidate.defaultEffort)
                        : candidate.defaultEffort,
                    };
                    void save({ workerModel: next }).then((saved) => {
                      if (saved && navigation.isFocused()) router.back();
                    });
                  }}
                >
                  <Typography.Paragraph numberOfLines={2}>{candidate.label}</Typography.Paragraph>
                </SettingsRow>
              );
            })}
        </SettingsSection>
      ))}
    </>
  );
}
