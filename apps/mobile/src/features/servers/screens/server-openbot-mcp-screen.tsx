import { router, useLocalSearchParams } from "expo-router";
import { Typography } from "heroui-native";
import { View } from "react-native";
import { ActionRow, useGrantSummary } from "@/features/servers/components/openbot-mcp-parts";
import { ServerAvatar } from "@/features/servers/components/server-avatar";
import { ServerUnavailablePage } from "@/features/servers/components/server-unavailable-page";
import { useConnectionFlow } from "@/features/servers/model/openbot-mcp-connection";
import { useLockedAction } from "@/features/servers/model/use-locked-action";
import { type ServerLinkState, useServerLinks } from "@/features/servers/model/use-openbot-mcp";
import {
  SettingsContent,
  SettingsNote,
  SettingsRow,
  SettingsSection,
} from "@/features/settings/components/settings-content";
import { RowIcon } from "@/features/settings/components/settings-row-icon";
import { useMobileWorkspaceSelector } from "@/features/workspace/context/mobile-workspace-context";
import type { MobileServer } from "@/features/workspace/model/workspace-types";
import { showConfirmSheet } from "@/shared/lib/state-feedback";
import { useText } from "@/shared/lib/text";
import { History, Link, PlugZap, Plus, RefreshCcw } from "@/shared/ui/icons";

type McpAccessPath =
  | "/server-settings/openbot-mcp-link"
  | "/server-settings/openbot-mcp-new"
  | "/server-settings/openbot-mcp-connect"
  | "/server-settings/openbot-mcp-connection"
  | "/server-settings/openbot-mcp-activity";

export function openMcpAccessPage(pathname: McpAccessPath, serverId: string, params: Record<string, string> = {}) {
  router.push({ pathname, params: { serverId, ...params } });
}

export function ServerOpenBotMcpScreen() {
  const { serverId } = useLocalSearchParams<{ serverId: string }>();
  const available = useMobileWorkspaceSelector((workspace) => workspace.canManageOpenBotMcp(serverId));
  if (!available)
    return <ServerUnavailablePage serverId={serverId} permits={(checks) => checks.canManageOpenBotMcp(serverId)} />;
  return <McpAccess key={serverId} serverId={serverId} />;
}

function McpAccess({ serverId }: { serverId: string }) {
  const { t, format, errorMessage } = useText();
  const links = useServerLinks(serverId);
  const { snapshot, state } = links.own;
  const summary = useGrantSummary(state);
  const startConnection = useConnectionFlow((flow) => flow.start);
  const action = useLockedAction();
  const busy = action.busy || snapshot.isFetching;
  const error = action.error ?? (snapshot.error && errorMessage(snapshot.error, t("error.mcp.managementFailed")));
  const linkStatus = (peer: MobileServer, linkState: ServerLinkState) => {
    if (linkState === "linked") return t("mobile.server.incomingMcp.linked");
    if (linkState === "partial")
      return t("mobile.server.incomingMcp.partial", { name: links.missingSide(peer)?.name ?? peer.name });
    return t("mobile.server.incomingMcp.waiting", { name: peer.name });
  };
  const canLinkMore = links.peers.some((peer) => links.stateOf(peer) === "off" && links.linkable(peer));
  const showsLinks = Boolean(state?.hostId) && links.peers.length > 0;
  const date = (value: string) => format.date(new Date(value), { dateStyle: "medium", timeStyle: "short" });

  function unlink(peer: MobileServer) {
    const self = links.self;
    if (!self) return;
    showConfirmSheet(
      t("mobile.server.incomingMcp.unlinkTitle", { first: self.name, second: peer.name }),
      t("mobile.server.incomingMcp.unlinkMessage"),
      [
        { text: t("common.cancel"), style: "cancel" },
        ...(links.stateOf(peer) === "partial" && links.linkable(peer)
          ? [
              {
                text: t("mobile.server.incomingMcp.linkAgain"),
                onPress: () =>
                  router.push({
                    pathname: "/server-settings/openbot-mcp-link-confirm",
                    params: { serverId, peerId: peer.id },
                  }),
              },
            ]
          : []),
        {
          text: t("mobile.server.incomingMcp.unlink"),
          style: "destructive",
          onPress: () =>
            void action.perform(
              async () => {
                const result = await links.change(peer, false);
                const failed = result.self === "failed" ? self : result.peer === "failed" ? peer : null;
                if (failed) throw new Error(failed.name);
              },
              (failure) =>
                t("mobile.server.incomingMcp.linkFailed", {
                  name: failure instanceof Error ? failure.message : peer.name,
                }),
            ),
        },
      ],
    );
  }

  function newConnection() {
    if (!state) return;
    startConnection(serverId, state);
    openMcpAccessPage("/server-settings/openbot-mcp-new", serverId);
  }

  return (
    <SettingsContent>
      {error ? <SettingsNote>{error}</SettingsNote> : null}
      {!state && snapshot.isPending ? <SettingsNote>{t("common.loading")}</SettingsNote> : null}
      {showsLinks ? (
        <SettingsSection
          title={t("mobile.server.incomingMcp.linksTitle")}
          footer={t("mobile.server.incomingMcp.linksFooter")}
        >
          {links.linkedPeers.map((peer) => (
            <SettingsRow
              key={peer.id}
              disclosure={false}
              disabled={busy}
              leading={<ServerAvatar server={peer} size={36} />}
              supportingText={linkStatus(peer, links.stateOf(peer))}
              accessibilityLabel={`${peer.name}, ${linkStatus(peer, links.stateOf(peer))}`}
              onPress={() => unlink(peer)}
            >
              <Typography.Paragraph numberOfLines={1}>{peer.name}</Typography.Paragraph>
            </SettingsRow>
          ))}
          <ActionRow
            icon={Link}
            label={t("mobile.server.incomingMcp.linkServer")}
            disabled={busy || !canLinkMore}
            onPress={() => openMcpAccessPage("/server-settings/openbot-mcp-link", serverId)}
          />
        </SettingsSection>
      ) : null}
      {state ? (
        <SettingsSection title={t("mobile.server.incomingMcp.connectionsTitle")}>
          {state.grants.length === 0 ? (
            <SettingsRow disclosure={false}>
              <Typography.Paragraph className="text-grouped-secondary">
                {t("mobile.server.incomingMcp.empty")}
              </Typography.Paragraph>
            </SettingsRow>
          ) : null}
          {state.grants.map((grant) => (
            <SettingsRow
              key={grant.name}
              disabled={busy}
              supportingText={[
                summary.summary(grant),
                grant.expiresAt ? t("mobile.server.incomingMcp.expires", { date: date(grant.expiresAt) }) : "",
              ]
                .filter(Boolean)
                .join(" · ")}
              onPress={() =>
                openMcpAccessPage("/server-settings/openbot-mcp-connection", serverId, { name: grant.name })
              }
            >
              <View className="min-w-0 flex-row items-center gap-2">
                <Typography.Paragraph numberOfLines={1} className="shrink">
                  {grant.name}
                </Typography.Paragraph>
                {grant.remote ? (
                  <Typography
                    type="body-xs"
                    className="rounded-full border border-grouped-border px-2 text-grouped-secondary"
                  >
                    {t("mobile.server.incomingMcp.serverBadge")}
                  </Typography>
                ) : null}
              </View>
            </SettingsRow>
          ))}
          <ActionRow
            icon={Plus}
            label={t("mobile.server.incomingMcp.newConnection")}
            disabled={busy}
            onPress={newConnection}
          />
        </SettingsSection>
      ) : null}
      <SettingsSection>
        <ActionRow
          icon={PlugZap}
          label={t("mobile.server.incomingMcp.connectServer")}
          disabled={busy || !state}
          onPress={() => openMcpAccessPage("/server-settings/openbot-mcp-connect", serverId)}
        />
        <ActionRow
          icon={RefreshCcw}
          label={busy ? t("common.loading") : t("mobile.server.incomingMcp.refresh")}
          disabled={busy}
          onPress={() => void snapshot.refetch()}
        />
      </SettingsSection>
      <SettingsSection>
        <SettingsRow
          leading={<RowIcon icon={History} />}
          disabled={!state}
          onPress={() => openMcpAccessPage("/server-settings/openbot-mcp-activity", serverId)}
        >
          <Typography.Paragraph>{t("mobile.server.incomingMcp.activityTitle")}</Typography.Paragraph>
        </SettingsRow>
      </SettingsSection>
    </SettingsContent>
  );
}
