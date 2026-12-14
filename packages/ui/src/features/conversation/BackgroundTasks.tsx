import {
  type AgentModelId,
  type AgentProviderId,
  type AgentReasoningEffort,
  type AgentStatus,
  type AgentWorkerModel,
  type ClientAgentModelOption,
  type CustomAgentSummary,
  type CustomProviderSummary,
  DEFAULT_PROVIDER_ACCOUNT_ID,
  type ProviderRuntimeStatus,
} from "@openbot/contracts/ipc";
import { Cpu, Layers, Switch, Text } from "@openbot/ui";
import { ProviderModelPicker } from "@openbot/ui/components/ProviderModelPicker";
import { findModelOption } from "@openbot/ui/components/provider-accounts";
import { SettingsLinkGroup } from "@openbot/ui/components/SettingsPanel";
import { useText } from "../../text";

export interface BackgroundTasksPageProps {
  preferBackgroundTasks: boolean;
  workerModel: AgentWorkerModel | null;
  ownProvider: AgentProviderId;
  ownModel: AgentModelId;
  ownReasoningEffort: AgentReasoningEffort;
  ownProviderAccountId?: string | null | undefined;
  agentStatus: AgentStatus;
  modelOptions: ClientAgentModelOption[];
  runtimeStatuses?: Partial<Record<AgentProviderId, ProviderRuntimeStatus>> | undefined;
  customProviders?: readonly CustomProviderSummary[] | undefined;
  customAgents?: readonly CustomAgentSummary[] | undefined;
  onDownloadProvider?: ((provider: AgentProviderId) => void | Promise<void>) | undefined;
  onCancelProviderDownload?: ((provider: AgentProviderId) => void | Promise<void>) | undefined;
  onConnectProvider?: ((provider: AgentProviderId) => void | Promise<void>) | undefined;
  canConnectProvider?: ((provider: AgentProviderId) => boolean) | undefined;
  onManageProviders?: ((trigger: HTMLElement) => void) | undefined;
  workspaceOnly: boolean;
  onPreferBackgroundTasksChange: (next: boolean) => void;
  onWorkerModelChange: (next: AgentWorkerModel | null) => void;
}

export function BackgroundTasksPage(props: BackgroundTasksPageProps) {
  const { t } = useText();
  const activeProvider = () => props.workerModel?.provider ?? props.ownProvider;
  const activeModel = () => props.workerModel?.model ?? props.ownModel;
  const activeAccountId = () =>
    props.workerModel !== null
      ? (props.workerModel.providerAccountId ?? DEFAULT_PROVIDER_ACCOUNT_ID)
      : (props.ownProviderAccountId ?? DEFAULT_PROVIDER_ACCOUNT_ID);
  const activeEffort = (): AgentReasoningEffort => {
    const choice = props.workerModel;
    if (!choice) return props.ownReasoningEffort;
    const option = findModelOption(props.modelOptions, props.agentStatus.providers, choice.provider, choice.model);
    if (choice.reasoningEffort && (!option || option.supportedReasoningEfforts.includes(choice.reasoningEffort)))
      return choice.reasoningEffort;
    return option?.defaultReasoningEffort ?? props.ownReasoningEffort;
  };

  function pickWorkerModel(
    model: AgentModelId,
    provider: AgentProviderId,
    accountId: string | null | undefined,
    preferredEffort?: AgentReasoningEffort,
  ): void {
    const option = findModelOption(props.modelOptions, props.agentStatus.providers, provider, model);
    const effortCandidate = preferredEffort ?? props.workerModel?.reasoningEffort ?? props.ownReasoningEffort;
    const reasoningEffort =
      option && !option.supportedReasoningEfforts.includes(effortCandidate)
        ? option.defaultReasoningEffort
        : effortCandidate;
    const normalizedAccount =
      accountId === null || accountId === undefined || accountId === DEFAULT_PROVIDER_ACCOUNT_ID
        ? undefined
        : accountId;
    props.onWorkerModelChange({
      provider,
      model,
      ...(normalizedAccount ? { providerAccountId: normalizedAccount } : {}),
      ...(reasoningEffort ? { reasoningEffort } : {}),
    });
  }

  function changeWorkerEffort(effort: AgentReasoningEffort): void {
    const current = props.workerModel;
    if (current) {
      props.onWorkerModelChange({ ...current, reasoningEffort: effort });
      return;
    }
    pickWorkerModel(activeModel(), activeProvider(), activeAccountId(), effort);
  }

  function setFollowMain(follow: boolean): void {
    if (follow) props.onWorkerModelChange(null);
    else pickWorkerModel(props.ownModel, props.ownProvider, props.ownProviderAccountId, props.ownReasoningEffort);
  }

  return (
    <div class="backup-models-page">
      <Text as="p" variant="body-sm" tone="secondary" class="backup-models-intro">
        {t("agentSettings.backgroundTasks.preferDescription")}
      </Text>
      <SettingsLinkGroup inset class="agent-settings-runtime-rows">
        <div class="agent-settings-switch-row">
          <span class="settings-link-label">
            <span class="settings-link-icon">
              <Layers aria-hidden="true" />
            </span>
            {t("agentSettings.backgroundTasks.preferTitle")}
          </span>
          <Switch
            size="sm"
            aria-label={t("agentSettings.backgroundTasks.preferTitle")}
            checked={props.preferBackgroundTasks}
            onChange={props.onPreferBackgroundTasksChange}
          />
        </div>
      </SettingsLinkGroup>
      <SettingsLinkGroup
        inset
        class="agent-settings-runtime-rows"
        title={t("agentSettings.backgroundTasks.modelTitle")}
      >
        <div class="agent-settings-switch-row">
          <span class="settings-link-label">{t("agentSettings.backgroundTasks.followMain")}</span>
          <Switch
            size="sm"
            aria-label={t("agentSettings.backgroundTasks.followMain")}
            checked={props.workerModel === null}
            onChange={setFollowMain}
          />
        </div>
        <ProviderModelPicker
          variant="field"
          icon={
            <span class="settings-link-icon">
              <Cpu aria-hidden="true" />
            </span>
          }
          ariaLabel={t("agentSettings.backgroundTasks.modelTitle")}
          provider={activeProvider()}
          value={activeModel()}
          agentStatus={props.agentStatus}
          modelOptions={props.modelOptions}
          runtimeStatuses={props.runtimeStatuses}
          customProviders={props.customProviders}
          customAgents={props.customAgents}
          onDownloadProvider={props.onDownloadProvider}
          onCancelProviderDownload={props.onCancelProviderDownload}
          onConnectProvider={props.onConnectProvider}
          canConnectProvider={props.canConnectProvider}
          onManageProviders={props.onManageProviders}
          disabledReason={t("agentSettings.runtime.modelUnavailable")}
          accountChoice
          providerAccountId={activeAccountId()}
          workspaceOnly={props.workspaceOnly}
          onChange={(nextModel, provider, accountId, effort) => pickWorkerModel(nextModel, provider, accountId, effort)}
          reasoningEffort={activeEffort()}
          onReasoningEffortChange={(effort) => {
            if (effort !== activeEffort() || props.workerModel === null) changeWorkerEffort(effort);
          }}
        />
      </SettingsLinkGroup>
      <Text as="p" class="agent-settings-runtime-note" variant="caption" tone="muted">
        {t("agentSettings.backgroundTasks.modelDescription")}
      </Text>
    </div>
  );
}
