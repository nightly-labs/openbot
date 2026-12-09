import { REMOTE_RETRY_LIMIT } from "@openbot/team-client";
import { Typography } from "heroui-native";
import { useWindowDimensions, View } from "react-native";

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
import { ErrorReference } from "@/shared/components/error-reference";
import { InlineAction } from "@/shared/components/states/state-views";
import { isIOS } from "@/shared/lib/platform";
import { useText } from "@/shared/lib/text";

function StatusText({ server: shown }: { server: MobileServer }) {
  const { t, sourceText } = useText();
  const server = useLiveServerRecovery(shown);
  const { reconnectServer } = useMobileWorkspaceActions();
  const hasSavedCopy = useMobileWorkspaceSelector((current) =>
    current.agents.some((agent) => agent.serverId === shown.id),
  );
  const recovery = server.recoveryStatus;
  const reconnecting = recovery && recovery.phase !== "online" && recovery.phase !== "suspended";
  const title = serverUnreachable(server)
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
  const failure = server.connectionFailure;
  const reference = savedCopy ? null : (failure?.reference ?? null);
  const canTryNow = !reconnecting && server.state === "offline";

  return (
    <View className="flex-row items-center gap-2">
      <View
        accessible
        className="min-w-0 shrink"
        accessibilityLabel={[
          title,
          detail,
          remainingSeconds !== null && remainingSeconds > 0
            ? t("mobile.workspace.status.retryIn", { seconds: remainingSeconds })
            : null,
          reconnecting && failure ? sourceText(failure.message) : null,
          reference ? t("error.reference.label", { code: reference }) : null,
        ]
          .filter(Boolean)
          .join(". ")}
      >
        <Typography.Paragraph weight="semibold" numberOfLines={1} maxFontSizeMultiplier={1.2}>
          {title}
        </Typography.Paragraph>
        <View className="flex-row items-center">
          {reconnecting ? (
            <>
              <Typography.Paragraph type="body-xs" className="text-text-secondary" maxFontSizeMultiplier={1.2}>
                {t("mobile.workspace.status.attemptPrefix")}
              </Typography.Paragraph>
              <AnimatedCounter value={String(recoveryAttempt(recovery))} />
              <Typography.Paragraph type="body-xs" className="text-text-secondary" maxFontSizeMultiplier={1.2}>
                /{REMOTE_RETRY_LIMIT}
              </Typography.Paragraph>
            </>
          ) : reference ? (
            <ErrorReference reference={reference} numberOfLines={1} />
          ) : detail ? (
            <Typography.Paragraph
              type="body-xs"
              className="shrink text-text-secondary"
              numberOfLines={1}
              maxFontSizeMultiplier={1.2}
              style={{ fontVariant: ["tabular-nums"] }}
            >
              {detail}
            </Typography.Paragraph>
          ) : null}
          <ConnectionCountdown seconds={remainingSeconds} />
        </View>
      </View>
      {canTryNow ? (
        <InlineAction
          label={t("mobile.workspace.status.tryNow")}
          onPress={() => void reconnectServer(server.id).catch(() => undefined)}
        />
      ) : null}
    </View>
  );
}

const STATUS_MAX_WIDTH = 164;
const STATUS_MIN_WIDTH = 96;
const HEADER_CHROME_WIDTH = 270;

function headerStatusWidth(windowWidth: number): number {
  if (!isIOS) return STATUS_MAX_WIDTH;
  return Math.max(STATUS_MIN_WIDTH, Math.min(STATUS_MAX_WIDTH, windowWidth - HEADER_CHROME_WIDTH));
}

export function ConnectionHeaderStatus({ server, fill = false }: { server: MobileServer | undefined; fill?: boolean }) {
  const { width: windowWidth } = useWindowDimensions();
  return (
    <View
      className="justify-center"
      style={fill ? { flex: 1, minWidth: 0, height: 44 } : { width: headerStatusWidth(windowWidth), height: 44 }}
    >
      <ConnectionStatusReveal
        value={server && !server.initialConnectionPending && !showsOnline(server) ? server : null}
      >
        {(displayed) => <StatusText server={displayed} />}
      </ConnectionStatusReveal>
    </View>
  );
}
