import { REMOTE_RETRY_LIMIT } from "@openbot/team-client";
import { Typography } from "heroui-native";
import { View } from "react-native";

import { ConnectionCountdown } from "@/features/workspace/components/connection-countdown";
import { AnimatedCounter } from "@/features/workspace/components/connection-counter";
import { ConnectionStatusReveal } from "@/features/workspace/components/connection-status-reveal";
import { useLiveServerRecovery } from "@/features/workspace/context/server-recovery-countdown";
import { useMobileWorkspaceActions, useMobileWorkspaceSelector } from "@/features/workspace/context/workspace-store";
import {
  recoveryAttempt,
  recoveryCountdown,
  serverStatusLabel,
  serverUnreachable,
  showsOnline,
} from "@/features/workspace/model/server-status";
import type { MobileServer } from "@/features/workspace/model/workspace-types";
import { InlineAction } from "@/shared/components/states/state-views";
import { useText } from "@/shared/lib/text";

function ConnectionStatusText({ server: shown, note: parentNote }: { server: MobileServer; note: string | null }) {
  const { t, sourceText } = useText();
  const server = useLiveServerRecovery(shown);
  const { reconnectServer } = useMobileWorkspaceActions();
  const hasSavedCopy = useMobileWorkspaceSelector((current) =>
    current.agents.some((agent) => agent.serverId === shown.id),
  );
  const recovery = server.recoveryStatus;
  const reconnecting = recovery && recovery.phase !== "online" && recovery.phase !== "suspended";
  const unreachable = serverUnreachable(server);
  const note = unreachable ? t("mobile.workspace.status.unreachableHint") : parentNote;
  const title = unreachable
    ? t("mobile.workspace.status.unreachable")
    : reconnecting
      ? t("mobile.workspace.status.reconnecting")
      : serverStatusLabel(server, t);
  const savedCopy =
    !reconnecting && server.state === "offline" && hasSavedCopy ? t("mobile.workspace.status.savedCopy") : null;
  const detail = reconnecting
    ? t("mobile.workspace.status.attempt", { attempt: recoveryAttempt(recovery), limit: REMOTE_RETRY_LIMIT })
    : (savedCopy ?? (server.connectionMessage && sourceText(server.connectionMessage)));
  const remainingSeconds = reconnecting ? recoveryCountdown(recovery) : null;
  const canTryNow = !reconnecting && server.state === "offline";

  return (
    <View className="items-center px-5 pb-1 pt-1">
      <View className="flex-row items-center justify-center gap-2">
        <View
          accessible
          accessibilityLabel={[
            title,
            detail,
            remainingSeconds !== null && remainingSeconds > 0
              ? t("mobile.workspace.status.retryIn", { seconds: remainingSeconds })
              : null,
            note,
          ]
            .filter(Boolean)
            .join(". ")}
          className="min-w-0 shrink flex-row items-center"
        >
          <Typography.Paragraph
            type="body-xs"
            className="shrink text-text-secondary"
            numberOfLines={1}
            maxFontSizeMultiplier={1.2}
          >
            {reconnecting ? `${title} · ` : detail ? `${title} · ${detail}` : title}
          </Typography.Paragraph>
          {reconnecting ? (
            <>
              <AnimatedCounter value={String(recoveryAttempt(recovery))} />
              <Typography.Paragraph type="body-xs" className="text-text-secondary" maxFontSizeMultiplier={1.2}>
                /{REMOTE_RETRY_LIMIT}
              </Typography.Paragraph>
            </>
          ) : null}
          <ConnectionCountdown seconds={remainingSeconds} />
        </View>
        {canTryNow ? (
          <InlineAction
            label={t("mobile.workspace.status.tryNow")}
            onPress={() => void reconnectServer(server.id).catch(() => undefined)}
          />
        ) : null}
      </View>
      {note ? (
        <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Typography.Paragraph
            type="body-xs"
            align="center"
            className="text-muted"
            numberOfLines={1}
            maxFontSizeMultiplier={1.2}
          >
            {note}
          </Typography.Paragraph>
        </View>
      ) : null}
    </View>
  );
}

export function ConnectionStatus({ server, note = null }: { server: MobileServer | undefined; note?: string | null }) {
  return (
    <ConnectionStatusReveal
      value={server && !server.initialConnectionPending && !showsOnline(server) ? server : null}
      collapseOnHide
    >
      {(displayed) => <ConnectionStatusText server={displayed} note={note} />}
    </ConnectionStatusReveal>
  );
}
