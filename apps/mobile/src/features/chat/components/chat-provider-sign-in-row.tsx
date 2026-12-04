import { type AgentProviderId, providerDisplayName } from "@openbot/contracts/agent-providers";
import { router } from "expo-router";
import LogIn from "lucide-react-native/icons/log-in";
import { View } from "react-native";
import { useServerProviderStatus } from "@/features/servers/model/use-server-providers";
import { useMobileWorkspaceSelector } from "@/features/workspace/context/mobile-workspace-context";
import { useText } from "@/shared/lib/text";
import { ChatAgentNotice } from "./chat-agent-notice";

export function useProviderSignInNeeded(serverId: string, provider: AgentProviderId | undefined): boolean {
  const status = useServerProviderStatus(serverId);
  if (!provider) return false;
  return (status.data?.providers ?? []).some((entry) => entry.id === provider && entry.state === "sign-in-required");
}

export function ChatProviderSignInRow({ serverId, provider }: { serverId: string; provider: AgentProviderId }) {
  const { t } = useText();
  const canManageProviders = useMobileWorkspaceSelector((current) => current.canManageProviders(serverId));
  const label = t("mobile.chat.providerSignIn.title", { provider: providerDisplayName(provider) });
  return (
    <View className="pb-3">
      <ChatAgentNotice
        icon={LogIn}
        tone="danger"
        text={label}
        action={
          canManageProviders
            ? {
                label: t("mobile.chat.providerSignIn.action"),
                onPress: () => router.push({ pathname: "/server-settings/provider", params: { serverId, provider } }),
              }
            : null
        }
      />
    </View>
  );
}
