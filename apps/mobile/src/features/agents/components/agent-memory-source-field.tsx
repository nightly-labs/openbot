import {
  AGENT_MEMORY_APP_NAMES,
  AGENT_MEMORY_CHOICES,
  type AgentMemoryApp,
  type AgentMemoryChoice,
  type AgentMemorySourceSettings,
  agentMemoryAppConfig,
  agentMemoryAppServerId,
  agentMemoryAppSupportsSelfHosted,
  agentMemoryServerHostLabel,
  HINDSIGHT_LOCAL_DEFAULT_URL,
  hindsightSingleBankUrl,
  isAgentMemoryApp,
  isAgentMemoryBankId,
  isValidMemoryAppUrl,
  type UpdateAgentMemorySourceInput,
} from "@openbot/contracts/ipc";
import { useQueryClient } from "@tanstack/react-query";
import { Typography } from "heroui-native";
import { useState } from "react";
import { View } from "react-native";
import { useUniwind } from "uniwind";
import { type AgentHostFieldsProps, useAgentHostRecord } from "@/features/agents/components/agent-host-fields";
import { useQueryScope } from "@/features/auth/context/mobile-session-context";
import { SignInSteps } from "@/features/servers/components/sign-in-steps";
import { RELAY_PASTE_PLACEHOLDER, useMcpSignInRelay } from "@/features/servers/model/use-mcp-sign-in-relay";
import { SettingsGroupRow, SettingsRow } from "@/features/settings/components/settings-content";
import { SettingsPicker, SettingsSwitch } from "@/features/settings/components/settings-controls";
import {
  useMobileWorkspaceActions,
  useMobileWorkspaceSelector,
} from "@/features/workspace/context/mobile-workspace-context";
import { queryKeys } from "@/features/workspace/model/query-keys";
import { SaveError } from "@/shared/components/save-error";
import { SheetFormField } from "@/shared/components/sheet-form-field";
import { haptics } from "@/shared/lib/haptics";
import { showConfirmSheet } from "@/shared/lib/state-feedback";
import { useText } from "@/shared/lib/text";

type MemoryChoiceInput = Partial<AgentMemorySourceSettings> & Pick<AgentMemorySourceSettings, "memory">;

function memorySourceInput(agentId: string, memory: AgentMemoryChoice, bankId?: string): UpdateAgentMemorySourceInput {
  return isAgentMemoryApp(memory)
    ? {
        agentId,
        memory,
        mcpServerId: agentMemoryAppServerId(memory, agentId),
        ...(memory === "hindsight" && bankId ? { bankId } : {}),
      }
    : { agentId, memory };
}

export function AgentMemorySourceField(props: AgentHostFieldsProps) {
  const { t, errorMessage } = useText();
  const { theme } = useUniwind();
  const { agent } = props;
  const workspace = useMobileWorkspaceActions();
  const canRelay = useMobileWorkspaceSelector((state) => state.canRelayMcpSignIn(agent.serverId));
  const canSelfHosted = useMobileWorkspaceSelector((state) => state.canUseSelfHostedMemorySource(agent.serverId));
  const queryClient = useQueryClient();
  const queryScope = useQueryScope();
  const relay = useMcpSignInRelay(agent.serverId);
  const [signingIn, setSigningIn] = useState<AgentMemoryApp | null>(null);
  const [editingLocal, setEditingLocal] = useState<AgentMemoryApp | null>(null);
  const [connectingLocal, setConnectingLocal] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [serverUrl, setServerUrl] = useState(HINDSIGHT_LOCAL_DEFAULT_URL);
  const [apiKey, setApiKey] = useState("");
  const [removeApiKey, setRemoveApiKey] = useState(false);
  const [bankId, setBankId] = useState("");
  const [address, setAddress] = useState("");
  const { current, enabled, error, errorCause, save } = useAgentHostRecord<
    AgentMemorySourceSettings,
    MemoryChoiceInput
  >(props, "memory-source", workspace.loadAgentMemorySource, (input, serverId) =>
    workspace.updateAgentMemorySource(memorySourceInput(input.agentId, input.memory, input.account?.bankId), serverId),
  );
  if (!current) return null;
  const settings = current;
  const currentApp = isAgentMemoryApp(settings.memory) ? settings.memory : null;
  const busy = !enabled || signingIn !== null || connectingLocal;

  const choiceName = (choice: AgentMemoryChoice) =>
    isAgentMemoryApp(choice)
      ? AGENT_MEMORY_APP_NAMES[choice]
      : choice === "off"
        ? t("mobile.agent.memorySource.off")
        : t("mobile.agent.memorySource.openbot");

  const supportsLocal = (app: AgentMemoryApp) => canSelfHosted && agentMemoryAppSupportsSelfHosted(app);

  const choices = AGENT_MEMORY_CHOICES.filter(
    (choice) => !isAgentMemoryApp(choice) || canRelay || supportsLocal(choice) || choice === settings.memory,
  );

  function openLocalEditor(app: AgentMemoryApp) {
    const existing = settings.memory === app ? settings.account : null;
    setEditingLocal(app);
    setServerUrl(existing?.selfHosted && existing.url ? existing.url : HINDSIGHT_LOCAL_DEFAULT_URL);
    setApiKey("");
    setRemoveApiKey(false);
    setBankId(existing?.selfHosted ? (existing.bankId ?? "") : "");
    setLocalError(null);
    relay.setError(null);
  }

  async function signIn(app: AgentMemoryApp) {
    if (signingIn || connectingLocal) return;
    setEditingLocal(null);
    setLocalError(null);
    setSigningIn(app);
    setAddress("");
    relay.setError(null);
    const config = agentMemoryAppConfig(app, agent.id);
    try {
      await relay.signIn(config, true);
      const list = await workspace.saveMcpServer(config, agent.serverId);
      queryClient.setQueryData(queryKeys.mcpServers(queryScope, agent.serverId), list);
    } catch (cause) {
      if (relay.mounted.current) {
        void haptics.notification("error");
        relay.setError(errorMessage(cause, t("mobile.marketplace.app.connectFailed")));
        setSigningIn(null);
      }
      return;
    }
    if (!relay.mounted.current) return;
    setSigningIn(null);
    await save(settings, { memory: app });
  }

  async function connectLocal() {
    const app = editingLocal;
    if (!app || connectingLocal) return;
    const trimmedUrl = serverUrl.trim();
    if (!isValidMemoryAppUrl(trimmedUrl)) {
      setLocalError(t("mobile.agent.memorySource.urlInvalid"));
      return;
    }
    const singleBank = hindsightSingleBankUrl(trimmedUrl);
    const trimmedBank = singleBank ? "" : bankId.trim();
    if (trimmedBank && !isAgentMemoryBankId(trimmedBank)) {
      setLocalError(t("mobile.agent.memorySource.bankInvalid"));
      return;
    }
    const trimmedKey = apiKey.trim();
    const existing = settings.memory === app ? settings.account : null;
    const keepApiKey = Boolean(
      existing?.selfHosted && existing.signedIn && existing.url === trimmedUrl && !trimmedKey && !removeApiKey,
    );
    setConnectingLocal(true);
    setLocalError(null);
    const config = agentMemoryAppConfig(app, agent.id, {
      url: trimmedUrl,
      ...(trimmedKey ? { apiKey: trimmedKey } : {}),
    });
    try {
      if (!keepApiKey) {
        const result = await workspace.testMcpServer(config, agent.serverId);
        if (result.error !== null) throw new Error(result.error.trim() || t("error.backend.mcpAccessUnconfirmed"));
        const list = await workspace.saveMcpServer(config, agent.serverId);
        queryClient.setQueryData(queryKeys.mcpServers(queryScope, agent.serverId), list);
      }
    } catch (cause) {
      if (relay.mounted.current) {
        void haptics.notification("error");
        setLocalError(errorMessage(cause, t("mobile.marketplace.app.connectFailed")));
        setConnectingLocal(false);
      }
      return;
    }
    if (!relay.mounted.current) return;
    const updated = await save(settings, {
      memory: app,
      account: {
        mcpServerId: config.id,
        name: config.name,
        signedIn: true,
        selfHosted: true,
        url: trimmedUrl,
        ...(trimmedKey || (keepApiKey && existing?.hasApiKey) ? { hasApiKey: true } : {}),
        ...(trimmedBank ? { bankId: trimmedBank } : {}),
      },
    });
    if (!relay.mounted.current) return;
    setConnectingLocal(false);
    if (updated) setEditingLocal(null);
  }

  function confirmConnect(app: AgentMemoryApp) {
    if (busy) return;
    const allowLocal = supportsLocal(app);
    if (!canRelay && !allowLocal) return;
    if (allowLocal && !canRelay) {
      openLocalEditor(app);
      return;
    }
    const names = { name: AGENT_MEMORY_APP_NAMES[app], agent: agent.name };
    showConfirmSheet(
      t(allowLocal ? "mobile.agent.memorySource.connectTitle" : "mobile.agent.memorySource.signInTitle", names),
      t(
        allowLocal ? "mobile.agent.memorySource.connectDescription" : "mobile.agent.memorySource.signInDescription",
        names,
      ),
      [
        { text: t("common.cancel"), style: "cancel" },
        ...(allowLocal
          ? [{ text: t("mobile.agent.memorySource.localServer"), onPress: () => openLocalEditor(app) }]
          : []),
        {
          text: t(allowLocal ? "mobile.agent.memorySource.cloud" : "mobile.agent.memorySource.signIn"),
          onPress: () => void signIn(app),
        },
      ],
    );
  }

  function choose(next: AgentMemoryChoice) {
    if (busy || next === settings.memory) return;
    if (isAgentMemoryApp(next)) {
      confirmConnect(next);
      return;
    }
    setEditingLocal(null);
    setLocalError(null);
    void save(settings, { memory: next });
  }

  const relayPage = relay.state.phase === "signIn" ? relay.state : null;
  const signInName = signingIn ? AGENT_MEMORY_APP_NAMES[signingIn] : null;
  const savedKeyMatchesUrl = Boolean(
    editingLocal &&
      settings.memory === editingLocal &&
      settings.account?.selfHosted &&
      settings.account.signedIn &&
      settings.account.hasApiKey &&
      settings.account.url === serverUrl.trim(),
  );
  const secondRowValue = settings.account?.selfHosted
    ? settings.account.signedIn
      ? (agentMemoryServerHostLabel(settings.account.url) ?? t("mobile.agent.memorySource.connected"))
      : t("mobile.agent.memorySource.connect")
    : settings.account?.signedIn
      ? t("mobile.agent.memorySource.signedIn")
      : t("mobile.agent.memorySource.signIn");

  return (
    <>
      <SettingsGroupRow>
        <SettingsRow
          trailing={
            <SettingsPicker<AgentMemoryChoice>
              value={settings.memory}
              options={choices.map((choice) => ({ value: choice, label: choiceName(choice) }))}
              enabled={!busy}
              dark={theme === "dark"}
              label={t("mobile.agent.memorySource.title")}
              onChange={choose}
            />
          }
        >
          <Typography.Paragraph>{t("mobile.agent.memorySource.title")}</Typography.Paragraph>
        </SettingsRow>
      </SettingsGroupRow>
      {currentApp ? (
        <SettingsGroupRow>
          <SettingsRow
            value={secondRowValue}
            disabled={busy || (!canRelay && !supportsLocal(currentApp))}
            onPress={
              canRelay || supportsLocal(currentApp)
                ? () =>
                    settings.account?.selfHosted && supportsLocal(currentApp)
                      ? openLocalEditor(currentApp)
                      : confirmConnect(currentApp)
                : undefined
            }
          >
            <Typography.Paragraph>
              {t(
                settings.account?.selfHosted ? "mobile.agent.memorySource.server" : "mobile.agent.memorySource.account",
                { name: AGENT_MEMORY_APP_NAMES[currentApp] },
              )}
            </Typography.Paragraph>
          </SettingsRow>
        </SettingsGroupRow>
      ) : null}
      {editingLocal ? (
        <SettingsGroupRow>
          <View className="gap-3 py-3">
            <SheetFormField
              label={t("mobile.agent.memorySource.serverAddress")}
              placeholder={HINDSIGHT_LOCAL_DEFAULT_URL}
              value={serverUrl}
              autoCapitalize="none"
              autoCorrect={false}
              inputMode="url"
              onChangeText={(value) => {
                setServerUrl(value);
                setRemoveApiKey(false);
                setLocalError(null);
              }}
            />
            <SheetFormField
              label={t("mobile.agent.memorySource.apiKey")}
              placeholder={t(
                savedKeyMatchesUrl && !removeApiKey
                  ? "mobile.agent.memorySource.apiKeySavedPlaceholder"
                  : "mobile.agent.memorySource.apiKeyPlaceholder",
              )}
              value={apiKey}
              autoCapitalize="none"
              autoCorrect={false}
              secureTextEntry
              onChangeText={(value) => {
                setApiKey(value);
                if (value.trim()) setRemoveApiKey(false);
                setLocalError(null);
              }}
            />
            {savedKeyMatchesUrl && !apiKey.trim() ? (
              <SettingsRow disclosure={false}>
                <SettingsSwitch
                  value={removeApiKey}
                  disabled={connectingLocal}
                  label={t("mobile.agent.memorySource.removeApiKey")}
                  dark={theme === "dark"}
                  onValueChange={setRemoveApiKey}
                />
              </SettingsRow>
            ) : null}
            {!hindsightSingleBankUrl(serverUrl) ? (
              <SheetFormField
                label={t("mobile.agent.memorySource.bank")}
                placeholder={t("mobile.agent.memorySource.bankPlaceholder")}
                value={bankId}
                autoCapitalize="none"
                autoCorrect={false}
                onChangeText={(value) => {
                  setBankId(value);
                  setLocalError(null);
                }}
              />
            ) : null}
            <SettingsRow
              disclosure={false}
              disabled={!serverUrl.trim() || connectingLocal}
              onPress={() => void connectLocal()}
            >
              <Typography.Paragraph className="text-accent">
                {connectingLocal ? t("mobile.agent.memorySource.connecting") : t("mobile.agent.memorySource.connect")}
              </Typography.Paragraph>
            </SettingsRow>
            {canRelay ? (
              <SettingsRow disclosure={false} disabled={connectingLocal} onPress={() => void signIn(editingLocal)}>
                <Typography.Paragraph>{t("mobile.agent.memorySource.useCloud")}</Typography.Paragraph>
              </SettingsRow>
            ) : null}
            <SettingsRow
              disclosure={false}
              disabled={connectingLocal}
              onPress={() => {
                setEditingLocal(null);
                setLocalError(null);
              }}
            >
              <Typography.Paragraph>{t("common.cancel")}</Typography.Paragraph>
            </SettingsRow>
          </View>
        </SettingsGroupRow>
      ) : null}
      {signInName ? (
        <SettingsGroupRow>
          {relayPage?.paste && !relayPage.returnsToApp ? (
            <SignInSteps
              steps={[
                t("mobile.marketplace.app.stepOpen", { name: signInName }),
                t("mobile.marketplace.app.stepAllow"),
                t("mobile.marketplace.app.stepBlank"),
                t("mobile.marketplace.app.stepCopy"),
                t("mobile.marketplace.app.stepPaste"),
              ]}
            />
          ) : null}
          <SettingsRow
            disclosure={false}
            disabled={!relayPage}
            onPress={relayPage ? relay.reopen : undefined}
            description={t("mobile.marketplace.app.signInIntro")}
          >
            <Typography.Paragraph className="text-accent">
              {relayPage ? t("mobile.marketplace.app.openAgain") : t("mobile.marketplace.app.waiting")}
            </Typography.Paragraph>
          </SettingsRow>
          {relayPage?.paste ? (
            <View className="gap-3 pb-3">
              <SheetFormField
                label={t("mobile.marketplace.app.pasteLabel")}
                placeholder={RELAY_PASTE_PLACEHOLDER}
                value={address}
                autoCapitalize="none"
                autoCorrect={false}
                inputMode="url"
                onChangeText={setAddress}
              />
              <SettingsRow
                disclosure={false}
                disabled={!address.trim() || relay.pasting}
                onPress={() => void relay.paste(address)}
              >
                <Typography.Paragraph className="text-accent">
                  {relay.pasting ? t("mobile.marketplace.app.connecting") : t("mobile.marketplace.app.finishSignIn")}
                </Typography.Paragraph>
              </SettingsRow>
            </View>
          ) : null}
        </SettingsGroupRow>
      ) : null}
      {localError || relay.error || error ? (
        <View className="px-4 pb-3">
          <SaveError
            error={localError ?? relay.error ?? error}
            cause={localError || relay.error ? undefined : errorCause}
          />
        </View>
      ) : null}
    </>
  );
}
