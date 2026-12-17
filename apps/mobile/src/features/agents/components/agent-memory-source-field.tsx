import {
  AGENT_MEMORY_APP_NAMES,
  AGENT_MEMORY_CHOICES,
  type AgentMemoryApp,
  type AgentMemoryChoice,
  type AgentMemorySourceSettings,
  agentMemoryAppConfig,
  agentMemoryAppServerId,
  isAgentMemoryApp,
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
import { SettingsPicker } from "@/features/settings/components/settings-controls";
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

type MemoryChoiceInput = Pick<AgentMemorySourceSettings, "memory">;

function memorySourceInput(agentId: string, memory: AgentMemoryChoice): UpdateAgentMemorySourceInput {
  return isAgentMemoryApp(memory)
    ? { agentId, memory, mcpServerId: agentMemoryAppServerId(memory, agentId) }
    : { agentId, memory };
}

export function AgentMemorySourceField(props: AgentHostFieldsProps) {
  const { t, errorMessage } = useText();
  const { theme } = useUniwind();
  const { agent } = props;
  const workspace = useMobileWorkspaceActions();
  const canRelay = useMobileWorkspaceSelector((state) => state.canRelayMcpSignIn(agent.serverId));
  const queryClient = useQueryClient();
  const queryScope = useQueryScope();
  const relay = useMcpSignInRelay(agent.serverId);
  const [signingIn, setSigningIn] = useState<AgentMemoryApp | null>(null);
  const [address, setAddress] = useState("");
  const { current, enabled, error, errorCause, save } = useAgentHostRecord<
    AgentMemorySourceSettings,
    MemoryChoiceInput
  >(props, "memory-source", workspace.loadAgentMemorySource, (input, serverId) =>
    workspace.updateAgentMemorySource(memorySourceInput(input.agentId, input.memory), serverId),
  );
  if (!current) return null;
  const settings = current;
  const currentApp = isAgentMemoryApp(settings.memory) ? settings.memory : null;
  const busy = !enabled || signingIn !== null;

  const choiceName = (choice: AgentMemoryChoice) =>
    isAgentMemoryApp(choice)
      ? AGENT_MEMORY_APP_NAMES[choice]
      : choice === "off"
        ? t("mobile.agent.memorySource.off")
        : t("mobile.agent.memorySource.openbot");

  const choices = AGENT_MEMORY_CHOICES.filter(
    (choice) => !isAgentMemoryApp(choice) || canRelay || choice === settings.memory,
  );

  async function signIn(app: AgentMemoryApp) {
    if (signingIn) return;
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

  function confirmSignIn(app: AgentMemoryApp) {
    if (busy || !canRelay) return;
    const names = { name: AGENT_MEMORY_APP_NAMES[app], agent: agent.name };
    showConfirmSheet(
      t("mobile.agent.memorySource.signInTitle", names),
      t("mobile.agent.memorySource.signInDescription", names),
      [
        { text: t("common.cancel"), style: "cancel" },
        { text: t("mobile.agent.memorySource.signIn"), onPress: () => void signIn(app) },
      ],
    );
  }

  function choose(next: AgentMemoryChoice) {
    if (busy || next === settings.memory) return;
    if (isAgentMemoryApp(next)) {
      confirmSignIn(next);
      return;
    }
    void save(settings, { memory: next });
  }

  const relayPage = relay.state.phase === "signIn" ? relay.state : null;
  const signInName = signingIn ? AGENT_MEMORY_APP_NAMES[signingIn] : null;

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
            value={
              settings.account?.signedIn
                ? t("mobile.agent.memorySource.signedIn")
                : t("mobile.agent.memorySource.signIn")
            }
            disabled={busy || !canRelay}
            onPress={canRelay ? () => confirmSignIn(currentApp) : undefined}
          >
            <Typography.Paragraph>
              {t("mobile.agent.memorySource.account", { name: AGENT_MEMORY_APP_NAMES[currentApp] })}
            </Typography.Paragraph>
          </SettingsRow>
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
      {relay.error || error ? (
        <View className="px-4 pb-3">
          <SaveError error={relay.error ?? error} cause={relay.error ? undefined : errorCause} />
        </View>
      ) : null}
    </>
  );
}
