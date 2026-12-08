import type { OwnerTransfer } from "@openbot/contracts/owner-transfer";
import { normalizeEmailAddress } from "@openbot/contracts/validation";
import { runTeamEffect } from "@openbot/team-client";
import { useQuery } from "@tanstack/react-query";
import { useLocalSearchParams } from "expo-router";
import { Typography } from "heroui-native";
import { useState } from "react";
import { Keyboard, View } from "react-native";
import { showFailureAlert } from "@/features/analytics/failure-reports";
import { confirmOwner } from "@/features/app-lock/model/app-lock";
import { useQueryScope } from "@/features/auth/context/mobile-session-context";
import { ServerUnavailableView } from "@/features/servers/components/server-unavailable-view";
import { useOwnerHostedServerIds } from "@/features/servers/model/server-settings-access";
import { useServerUnavailableCause } from "@/features/servers/model/server-unavailable-cause";
import { useLockedMutation } from "@/features/servers/model/use-locked-action";
import {
  SettingsContent,
  SettingsNote,
  SettingsRow,
  SettingsSection,
} from "@/features/settings/components/settings-content";
import { useMobileWorkspace } from "@/features/workspace/context/mobile-workspace-context";
import { queryKeys } from "@/features/workspace/model/query-keys";
import type { MobileServer } from "@/features/workspace/model/workspace-types";
import { SaveError } from "@/shared/components/save-error";
import { SheetFormField } from "@/shared/components/sheet-form-field";
import { SheetSaveAction } from "@/shared/components/sheet-save-action";
import { RetryLine } from "@/shared/components/states/state-views";
import { showConfirmSheet } from "@/shared/lib/state-feedback";
import { currentText, useText } from "@/shared/lib/text";

const EMAIL_PLACEHOLDER = "name@example.com";
const EXPIRY_FORMAT = { dateStyle: "medium", timeStyle: "short" } as const;

export function ServerOwnerTransferScreen() {
  const { t } = useText();
  const { serverId } = useLocalSearchParams<{ serverId: string }>();
  const { servers, canTransferOwnership } = useMobileWorkspace();
  const server = servers.find((candidate) => candidate.id === serverId);
  const hostedServerIds = useOwnerHostedServerIds(server);
  const unavailable = useServerUnavailableCause(serverId, (checks) => checks.canTransferOwnership(serverId), "owner");
  const hosted = server?.hosted === true || Boolean(server && hostedServerIds?.has(server.id));
  if (server && !hosted && unavailable)
    return (
      <SettingsContent>
        <ServerUnavailableView serverId={server.id} cause={unavailable} />
      </SettingsContent>
    );
  const note = !server
    ? "mobile.server.unavailable"
    : hosted
      ? "mobile.server.ownerTransfer.hosted"
      : canTransferOwnership(server.id)
        ? null
        : "mobile.server.ownerTransfer.unavailable";
  if (!server || note)
    return (
      <SettingsContent>
        <SettingsNote>{t(note ?? "mobile.server.unavailable")}</SettingsNote>
      </SettingsContent>
    );
  return <OwnerTransferForm server={server} />;
}

function OwnerTransferForm({ server }: { server: MobileServer }) {
  const { t, format, errorMessage } = useText();
  const { teamDirectory } = useMobileWorkspace();
  const queryScope = useQueryScope();
  const pending = useQuery({
    queryKey: queryKeys.ownerTransfer(queryScope, server.id),
    retry: false,
    gcTime: 0,
    queryFn: () => runTeamEffect(teamDirectory.pendingOwnerTransfer(server.id)),
  });
  const { action, perform } = useLockedMutation({ success: () => void pending.refetch() });
  const [email, setEmail] = useState("");
  const [sendError, setSendError] = useState<{ message: string; cause: unknown } | null>(null);
  const normalizedEmail = normalizeEmailAddress(email);
  const transfer = pending.data ?? null;

  function confirmSend() {
    if (!normalizedEmail || action.isPending) return;
    Keyboard.dismiss();
    showConfirmSheet(
      t("mobile.server.ownerTransfer.confirmTitle", { email: normalizedEmail }),
      t("mobile.server.ownerTransfer.confirmBody", { email: normalizedEmail, server: server.name }),
      [
        { text: t("common.cancel"), style: "cancel" },
        {
          text: t("mobile.server.ownerTransfer.confirm"),
          style: "destructive",
          onPress: () => void send(normalizedEmail),
        },
      ],
    );
  }

  async function send(target: string) {
    if (!(await confirmOwner())) return;
    setSendError(null);
    await perform(async () => {
      try {
        await runTeamEffect(teamDirectory.startOwnerTransfer(server.id, target));
      } catch (cause) {
        const text = currentText();
        setSendError({ message: text.errorMessage(cause, text.t("mobile.server.ownerTransfer.sendFailed")), cause });
        throw cause;
      }
      setEmail("");
    });
  }

  function cancelTransfer() {
    return perform(
      async () => {
        try {
          await runTeamEffect(teamDirectory.cancelOwnerTransfer(server.id));
        } catch (cause) {
          const text = currentText();
          const title = text.t("mobile.server.ownerTransfer.cancelFailed");
          showFailureAlert(cause, "team", title, text.errorMessage(cause, title));
          throw cause;
        }
      },
      { failureSheet: true },
    );
  }

  function confirmCancel(current: OwnerTransfer) {
    showConfirmSheet(
      t("mobile.server.ownerTransfer.cancelTitle"),
      t("mobile.server.ownerTransfer.cancelBody", { email: current.toEmail }),
      [
        { text: t("mobile.server.ownerTransfer.keep"), style: "cancel" },
        {
          text: t("mobile.server.ownerTransfer.cancel"),
          style: "destructive",
          onPress: () => void cancelTransfer(),
        },
      ],
    );
  }

  if (pending.isPending)
    return (
      <SettingsContent>
        <SettingsNote>{t("common.loading")}</SettingsNote>
      </SettingsContent>
    );

  if (transfer)
    return (
      <SettingsContent>
        <SettingsSection
          title={t("mobile.server.ownerTransfer.pending")}
          footer={t("mobile.server.ownerTransfer.pendingNote", { email: transfer.toEmail })}
        >
          <SettingsRow
            disclosure={false}
            supportingText={t("mobile.server.ownerTransfer.expires", {
              date: format.date(transfer.expiresAt, EXPIRY_FORMAT),
            })}
          >
            <Typography.Paragraph numberOfLines={1}>{transfer.toEmail}</Typography.Paragraph>
          </SettingsRow>
          <SettingsRow disclosure={false} disabled={action.isPending} onPress={() => confirmCancel(transfer)}>
            <Typography.Paragraph className="text-danger-text">
              {t("mobile.server.ownerTransfer.cancel")}
            </Typography.Paragraph>
          </SettingsRow>
        </SettingsSection>
      </SettingsContent>
    );

  return (
    <SettingsContent>
      <SheetSaveAction
        dirty={email.trim() !== ""}
        canSave={Boolean(normalizedEmail)}
        pending={action.isPending}
        label={t("mobile.server.ownerTransfer.send")}
        pendingLabel={t("mobile.server.ownerTransfer.sending")}
        onSave={confirmSend}
      />
      <SettingsNote>{t("mobile.server.ownerTransfer.lede")}</SettingsNote>
      <SheetFormField
        label={t("mobile.server.ownerTransfer.email")}
        isRequired
        placeholder={EMAIL_PLACEHOLDER}
        autoCapitalize="none"
        autoCorrect={false}
        inputMode="email"
        returnKeyType="send"
        editable={!action.isPending}
        value={email}
        onChangeText={(value) => {
          setEmail(value);
          if (sendError) setSendError(null);
        }}
        onSubmitEditing={confirmSend}
      />
      <SaveError error={sendError?.message ?? null} cause={sendError?.cause} className="px-4" />
      {pending.isError ? (
        <View className="px-4">
          <RetryLine
            message={errorMessage(pending.error, t("mobile.server.ownerTransfer.loadFailed"))}
            retrying={pending.isFetching}
            onRetry={() => void pending.refetch()}
          />
        </View>
      ) : null}
      <SettingsNote>{t("mobile.server.ownerTransfer.stays")}</SettingsNote>
      <SettingsNote>{t("mobile.server.ownerTransfer.expiry")}</SettingsNote>
    </SettingsContent>
  );
}
