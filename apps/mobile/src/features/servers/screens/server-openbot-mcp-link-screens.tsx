import { router, Stack, useLocalSearchParams } from "expo-router";
import { Spinner, Typography } from "heroui-native";
import { useState } from "react";
import { useCSSVariable } from "uniwind";
import { HeaderTextAction, type LinkPhase, ServerLinkHero } from "@/features/servers/components/openbot-mcp-parts";
import { ServerAvatar } from "@/features/servers/components/server-avatar";
import { ServerUnavailablePage } from "@/features/servers/components/server-unavailable-page";
import { type LinkSideResult, useServerLinks } from "@/features/servers/model/use-openbot-mcp";
import {
  SettingsContent,
  SettingsNote,
  SettingsRow,
  SettingsSection,
} from "@/features/settings/components/settings-content";
import { useMobileWorkspaceSelector } from "@/features/workspace/context/mobile-workspace-context";
import type { MobileServer } from "@/features/workspace/model/workspace-types";
import { SheetSaveAction } from "@/shared/components/sheet-save-action";
import { haptics } from "@/shared/lib/haptics";
import { useText } from "@/shared/lib/text";
import { CircleCheck, CircleX, Clock } from "@/shared/ui/icons";

function useLinkAvailable(serverId: string) {
  return useMobileWorkspaceSelector((workspace) => workspace.canManageOpenBotMcp(serverId));
}

export function ServerOpenBotMcpLinkScreen() {
  const { t } = useText();
  const { serverId } = useLocalSearchParams<{ serverId: string }>();
  const available = useLinkAvailable(serverId);
  const links = useServerLinks(serverId);
  if (!available)
    return <ServerUnavailablePage serverId={serverId} permits={(checks) => checks.canManageOpenBotMcp(serverId)} />;
  const candidates = links.peers.filter(
    (peer) => ["off", "partial"].includes(links.stateOf(peer)) && links.linkable(peer),
  );
  return (
    <SettingsContent>
      {candidates.length === 0 && links.loading ? <SettingsNote>{t("common.loading")}</SettingsNote> : null}
      {candidates.length > 0 ? (
        <SettingsSection>
          {candidates.map((peer) => (
            <SettingsRow
              key={peer.id}
              leading={<ServerAvatar server={peer} size={40} />}
              supportingText={
                links.asleep(peer) ? t("mobile.server.incomingMcp.asleep") : t("mobile.server.incomingMcp.online")
              }
              onPress={() =>
                router.push({
                  pathname: "/server-settings/openbot-mcp-link-confirm",
                  params: { serverId, peerId: peer.id },
                })
              }
            >
              <Typography.Paragraph numberOfLines={1}>{peer.name}</Typography.Paragraph>
            </SettingsRow>
          ))}
        </SettingsSection>
      ) : null}
    </SettingsContent>
  );
}

function phaseOf(result: { self: LinkSideResult; peer: LinkSideResult }): LinkPhase {
  if (result.self === "failed" || result.peer === "failed") return "failed";
  if (result.self === "waiting" || result.peer === "waiting") return "waiting";
  return "linked";
}

export function ServerOpenBotMcpLinkConfirmScreen() {
  const { t } = useText();
  const { serverId, peerId } = useLocalSearchParams<{ serverId: string; peerId: string }>();
  const available = useLinkAvailable(serverId);
  const links = useServerLinks(serverId);
  const [phase, setPhase] = useState<LinkPhase>("idle");
  const [sides, setSides] = useState<{ self: LinkSideResult; peer: LinkSideResult } | null>(null);
  const self = links.self;
  const peer = links.peers.find((server) => server.id === peerId);
  if (!available)
    return <ServerUnavailablePage serverId={serverId} permits={(checks) => checks.canManageOpenBotMcp(serverId)} />;
  if (!self || !peer) return <SettingsContent />;

  async function link() {
    if (!peer) return;
    setPhase("linking");
    setSides(null);
    const result = await links.change(peer, true);
    setSides(result);
    const next = phaseOf(result);
    setPhase(next);
    void haptics.notification(next === "failed" ? "error" : "success");
  }

  const finished = phase === "linked" || phase === "waiting";
  return (
    <SettingsContent>
      <Stack.Screen
        options={{
          title: t(
            phase === "idle" ? "mobile.server.incomingMcp.linkConfirmTitle" : "mobile.server.incomingMcp.linkingTitle",
          ),
          gestureEnabled: phase !== "linking",
        }}
      />
      {finished ? (
        <HeaderTextAction
          label={t("common.done")}
          onPress={() => router.dismissTo({ pathname: "/server-settings/openbot-mcp", params: { serverId } })}
        />
      ) : (
        <SheetSaveAction
          dirty
          canSave
          pending={phase === "linking"}
          label={t(phase === "failed" ? "mobile.server.incomingMcp.retry" : "mobile.server.incomingMcp.linkAction")}
          pendingLabel={t("mobile.server.incomingMcp.linking")}
          onSave={() => void link()}
        />
      )}
      <ServerLinkHero self={self} peer={peer} phase={phase} />
      <Typography type="h4" className="text-center">
        {t("mobile.server.incomingMcp.pair", { first: self.name, second: peer.name })}
      </Typography>
      {phase === "idle" ? (
        <SettingsSection
          footer={links.asleep(peer) ? t("mobile.server.incomingMcp.linkAsleep", { name: peer.name }) : null}
        >
          <SettingsRow disclosure={false}>
            <Typography.Paragraph>
              {t("mobile.server.incomingMcp.pairUses", { first: self.name, second: peer.name })}
            </Typography.Paragraph>
          </SettingsRow>
          <SettingsRow disclosure={false}>
            <Typography.Paragraph>
              {t("mobile.server.incomingMcp.pairUses", { first: peer.name, second: self.name })}
            </Typography.Paragraph>
          </SettingsRow>
          <SettingsRow disclosure={false}>
            <Typography.Paragraph type="body-xs" className="text-grouped-secondary">
              {t("mobile.server.incomingMcp.linkNoKey")}
            </Typography.Paragraph>
          </SettingsRow>
        </SettingsSection>
      ) : (
        <SettingsSection>
          <LinkSideRow server={self} result={sides?.self ?? null} />
          <LinkSideRow server={peer} result={sides?.peer ?? null} />
        </SettingsSection>
      )}
    </SettingsContent>
  );
}

function LinkSideRow({ server, result }: { server: MobileServer; result: LinkSideResult | null }) {
  const { t } = useText();
  const success = String(useCSSVariable("--openbot-success"));
  const warning = String(useCSSVariable("--openbot-warning"));
  const danger = String(useCSSVariable("--openbot-danger"));
  const accent = String(useCSSVariable("--openbot-accent"));
  const status =
    result === null
      ? t("mobile.server.incomingMcp.linking")
      : result === "done"
        ? t("mobile.server.incomingMcp.linked")
        : result === "waiting"
          ? t("mobile.server.incomingMcp.sideWaiting")
          : t("mobile.server.incomingMcp.sideFailed");
  const mark =
    result === null ? (
      <Spinner size="sm" color={accent} />
    ) : result === "done" ? (
      <CircleCheck size={22} color={success} />
    ) : result === "waiting" ? (
      <Clock size={22} color={warning} />
    ) : (
      <CircleX size={22} color={danger} />
    );
  return (
    <SettingsRow
      disclosure={false}
      leading={<ServerAvatar server={server} size={36} showStatus={false} />}
      supportingText={status}
      trailing={mark}
      accessibilityLabel={`${server.name}, ${status}`}
    >
      <Typography.Paragraph numberOfLines={1}>{server.name}</Typography.Paragraph>
    </SettingsRow>
  );
}
