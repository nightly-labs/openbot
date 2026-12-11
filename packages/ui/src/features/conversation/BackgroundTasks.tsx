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
import { Button, Cpu, Switch, Text } from "@openbot/ui";
import { ProviderModelPicker } from "@openbot/ui/components/ProviderModelPicker";
import { findModelOption } from "@openbot/ui/components/provider-accounts";
import { SettingsLinkGroup } from "@openbot/ui/components/SettingsPanel";
import { createSignal, Show } from "solid-js";
import { useText } from "../../text";

export interface BackgroundTasksPageProps {
  preferBackgroundTasks: boolean;
  workerModel: AgentWorkerModel | null;
  ownProvider: AgentProviderId;
  ownModel: AgentModelId;
  ownModelName: string;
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
  const [choosing, setChoosing] = createSignal(false);
  const showingPicker = () => props.workerModel !== null || choosing();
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
    setChoosing(false);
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

  function followMainChat(): void {
    setChoosing(false);
    if (props.workerModel !== null) props.onWorkerModelChange(null);
  }

  return (
    <div class="backup-models-page">
      <div class="agent-settings-notifications">
        <div>
          <strong>{t("agentSettings.backgroundTasks.preferTitle")}</strong>
          <span>{t("agentSettings.backgroundTasks.preferDescription")}</span>
        </div>
        <Switch
          size="sm"
          aria-label={t("agentSettings.backgroundTasks.preferTitle")}
          checked={props.preferBackgroundTasks}
          onChange={(next) => props.onPreferBackgroundTasksChange(next)}
        />
      </div>
      <SettingsLinkGroup
        inset
        class="agent-settings-runtime-rows"
        title={t("agentSettings.backgroundTasks.modelTitle")}
      >
        <Show
          when={showingPicker()}
          fallback={
            <div class="agent-settings-notifications">
              <div>
                <strong>{t("agentSettings.backgroundTasks.followMain")}</strong>
                <span>{props.ownModelName}</span>
              </div>
              <Button variant="outline" size="sm" type="button" onClick={() => setChoosing(true)}>
                {t("agentSettings.backgroundTasks.chooseModel")}
              </Button>
            </div>
          }
        >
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
            onChange={(nextModel, provider, accountId, effort) =>
              pickWorkerModel(nextModel, provider, accountId, effort)
            }
            reasoningEffort={activeEffort()}
            onReasoningEffortChange={(effort) => {
              if (effort !== activeEffort() || props.workerModel === null) changeWorkerEffort(effort);
            }}
          />
          <div class="agent-settings-notifications">
            <Button variant="ghost" size="sm" type="button" onClick={followMainChat}>
              {t("agentSettings.backgroundTasks.followMain")}
            </Button>
          </div>
        </Show>
      </SettingsLinkGroup>
      <Text as="p" class="agent-settings-runtime-note" variant="caption" tone="muted">
        {t("agentSettings.backgroundTasks.modelDescription")}
      </Text>
    </div>
  );
}
