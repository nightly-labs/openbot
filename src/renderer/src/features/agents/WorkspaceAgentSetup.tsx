import { TEAM_AGENT_CREATE_MODEL_CAPABILITY } from "@openbot/contracts/team-protocol/current";
import { PROVIDER_ACCOUNTS_CAPABILITY } from "@openbot/contracts/team-protocol/provider-accounts-v1";
import { resolveCreationModel } from "@openbot/ui/features/agents/agent-creation-model";
import { FIRST_AGENT_SUGGESTIONS, FirstAgentSetup } from "@openbot/ui/features/agents/FirstAgentSetup";
import { createEffect, createMemo } from "solid-js";
import { useProviders } from "../../providers";
import { useAuth } from "../account/account-context";
import { useCustomAgents } from "../custom-agents/custom-agents-context";
import { useSetup } from "../onboarding/onboarding-context";
import { serverCanAdminister } from "../servers/server-capabilities";
import { useServerSettings } from "../servers/server-settings";
import { useServers } from "../servers/servers-context";
import { useAgentActions } from "./agent-actions";
import { useAgents } from "./agents-context";
import { createHermesProfiles } from "./hermes-profiles";
import { withHostAccountUsage } from "./host-provider-accounts";

export function WorkspaceAgentSetup() {
  const {
    agentList,
    agentSetupDraft,
    setAgentSetupDraft,
    agentSetupModelTouched,
    setAgentSetupModelTouched,
    agentSetupError,
    creatingAgent,
    cancelAgentSetup,
    modelOptions,
    agentStatus,
    serverSetupChoice,
    hostAccountLimits,
    developmentCreation,
  } = useAgents();
  const { createAgent } = useAgentActions();
  const { setupState } = useSetup();
  const { customAgents } = useCustomAgents();
  const { activeServer, activeServerSupportsCapability } = useServers();
  const {
    providerRuntimeStatuses,
    providerRuntimeDownloadsAvailable,
    downloadProviderRuntime,
    cancelProviderRuntimeDownload,
    connectProvider,
    providerAdminServerId,
    activeCustomProviders,
  } = useProviders();
  const { openServerSettings } = useServerSettings();
  const localHost = () => activeServer()?.kind === "local";
  const hermesProfiles = createHermesProfiles(
    () => localHost() && (agentSetupDraft().provider === "hermes" || agentSetupDraft().hermesProfileId !== undefined),
    () => agentSetupDraft().hermesProfileId,
    modelOptions,
  );
  const pickerStatus = createMemo(() => hermesProfiles.pickerStatus(agentStatus()));
  const auth = useAuth();
  const accountChoice = createMemo(() => serverCanAdminister(activeServer(), PROVIDER_ACCOUNTS_CAPABILITY));
  const localProviderDownloads = createMemo(
    () => activeServer()?.kind === "local" && providerRuntimeDownloadsAvailable(),
  );
  const manageProviders = createMemo(() => activeServer()?.kind === "local" || providerAdminServerId() !== undefined);
  const openProviderSettings = (trigger: HTMLElement) => {
    const server = activeServer();
    if (server) openServerSettings(server.id, trigger, "providers");
  };
  const createModelSupported = createMemo(
    () => activeServer()?.kind !== "remote" || activeServerSupportsCapability(TEAM_AGENT_CREATE_MODEL_CAPABILITY),
  );
  createEffect(
    () => ({
      touched: agentSetupModelTouched(),
      setup: serverSetupChoice() ?? setupState(),
      options: modelOptions(),
      status: agentStatus(),
      development: developmentCreation(),
      draft: agentSetupDraft(),
      profileModels: localHost() ? hermesProfiles.models() : undefined,
      profileLoading: hermesProfiles.options().loading,
    }),
    ({ touched, setup, options, status, development, draft, profileModels, profileLoading }) => {
      const resolved = touched ? null : resolveCreationModel(setup, options, status, development);
      let next = resolved ? { ...draft, ...resolved, reasoningEffort: resolved.reasoningEffort } : draft;
      if (next.provider === "hermes" && profileModels && !profileLoading) {
        const selected = profileModels.find((model) => model.provider === "hermes" && model.id === next.model);
        const model = selected ?? profileModels.find((model) => model.provider === "hermes");
        if (
          model &&
          (!selected ||
            (next.reasoningEffort !== undefined && !model.supportedReasoningEfforts.includes(next.reasoningEffort)))
        )
          next = { ...next, model: model.id, reasoningEffort: model.defaultReasoningEffort };
      }
      if (
        draft.provider === next.provider &&
        draft.model === next.model &&
        draft.reasoningEffort === next.reasoningEffort
      )
        return;
      setAgentSetupDraft(next);
    },
  );

  return (
    <FirstAgentSetup
      value={agentSetupDraft()}
      suggestions={FIRST_AGENT_SUGGESTIONS}
      mode={agentList().length === 0 ? "first" : "additional"}
      submitting={creatingAgent()}
      error={agentSetupError()}
      modelOptions={createModelSupported() ? hermesProfiles.models() : undefined}
      hermesProfiles={localHost() ? hermesProfiles.options() : undefined}
      agentStatus={pickerStatus()}
      accountChoice={accountChoice()}
      accountUsage={accountChoice() ? withHostAccountUsage(auth.accountUsage(), hostAccountLimits()) : undefined}
      runtimeStatuses={localProviderDownloads() ? providerRuntimeStatuses() : undefined}
      customProviders={activeCustomProviders()}
      customAgents={activeServer()?.kind === "local" ? customAgents() : undefined}
      onDownloadProvider={localProviderDownloads() ? downloadProviderRuntime : undefined}
      onCancelProviderDownload={localProviderDownloads() ? cancelProviderRuntimeDownload : undefined}
      onConnectProvider={localProviderDownloads() ? connectProvider : undefined}
      canConnectProvider={hermesProfiles.canConnectProvider}
      onAddCustomProvider={manageProviders() ? openProviderSettings : undefined}
      onManageProviders={manageProviders() ? openProviderSettings : undefined}
      onChange={(next) => {
        const current = agentSetupDraft();
        if (
          next.provider !== current.provider ||
          next.model !== current.model ||
          next.reasoningEffort !== current.reasoningEffort ||
          next.providerAccountId !== current.providerAccountId ||
          next.hermesProfileId !== current.hermesProfileId
        )
          setAgentSetupModelTouched(true);
        setAgentSetupDraft(next);
      }}
      onSubmit={createAgent}
      onCancel={agentList().length > 0 ? cancelAgentSetup : undefined}
    />
  );
}
