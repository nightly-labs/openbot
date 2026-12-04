import { Stack, useLocalSearchParams } from "expo-router";
import { BitwardenConnectorPage } from "@/features/servers/components/bitwarden-connector-page";
import { GitHubConnectorPage } from "@/features/servers/components/github-connector-page";
import { MessagingConnectorPage } from "@/features/servers/components/messaging-connector-page";
import { OnePasswordConnectorPage } from "@/features/servers/components/onepassword-connector-page";
import { PasswordManagerConnectorPage } from "@/features/servers/components/password-manager-connector-page";
import { ServerUnavailablePage } from "@/features/servers/components/server-unavailable-page";
import { WhatsAppConnectorPage } from "@/features/servers/components/whatsapp-connector-page";
import { CONNECTOR_TITLE_KEYS, isMobileConnectorId } from "@/features/servers/model/connectors";
import { isMobilePasswordManagerId } from "@/features/servers/model/password-managers";
import { useServerUnavailableCause } from "@/features/servers/model/server-unavailable-cause";
import { useServerConnectors } from "@/features/servers/model/use-server-connectors";
import { useText } from "@/shared/lib/text";

export function ServerConnectorScreen() {
  const { t } = useText();
  const { serverId, id } = useLocalSearchParams<{ serverId: string; id: string }>();
  const {
    server,
    agents,
    connectors,
    onePasswordAvailable,
    bitwardenAvailable,
    whatsappAvailable,
    passwordManagersAvailable,
    messaging,
    whatsapp,
    github,
    onePassword,
    bitwarden,
    passwordManagers,
  } = useServerConnectors(serverId, isMobileConnectorId(id) ? id : null);
  const cause = useServerUnavailableCause(serverId, (checks) => {
    if (!isMobileConnectorId(id)) return false;
    if (id === "onepassword") return checks.canManageOnePasswordConnector(serverId);
    if (id === "bitwarden") return checks.canManageBitwardenConnector(serverId);
    if (id === "whatsapp") return checks.canManageWhatsAppConnector(serverId);
    if (isMobilePasswordManagerId(id)) return checks.canManagePasswordManagers(serverId);
    return checks.canManageConnectors(serverId);
  });
  const reachable =
    isMobileConnectorId(id) &&
    (id === "onepassword"
      ? onePasswordAvailable
      : id === "bitwarden"
        ? bitwardenAvailable
        : id === "whatsapp"
          ? whatsappAvailable
          : isMobilePasswordManagerId(id)
            ? passwordManagersAvailable
            : connectors);
  if (!server || !reachable)
    return (
      <ServerUnavailablePage
        serverId={serverId}
        cause={cause}
        message={cause === "permission" ? t("mobile.server.connectors.unavailable") : undefined}
      />
    );
  return (
    <>
      <Stack.Screen options={{ title: t(CONNECTOR_TITLE_KEYS[id]) }} />
      {id === "github" ? (
        <GitHubConnectorPage server={server} query={github} />
      ) : id === "onepassword" ? (
        <OnePasswordConnectorPage server={server} query={onePassword} />
      ) : id === "bitwarden" ? (
        <BitwardenConnectorPage server={server} query={bitwarden} />
      ) : id === "whatsapp" ? (
        <WhatsAppConnectorPage server={server} query={whatsapp} agents={agents} />
      ) : isMobilePasswordManagerId(id) ? (
        <PasswordManagerConnectorPage server={server} manager={id} query={passwordManagers} />
      ) : (
        <MessagingConnectorPage server={server} platform={id} query={messaging[id]} agents={agents} />
      )}
    </>
  );
}
