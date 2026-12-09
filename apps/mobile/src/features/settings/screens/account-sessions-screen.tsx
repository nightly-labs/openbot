import type { MobileTextKey } from "@openbot/i18n/mobile";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useFocusEffect } from "expo-router";
import { Typography } from "heroui-native";
import { useCallback, useRef } from "react";
import { View } from "react-native";
import { showFailureAlert } from "@/features/analytics/failure-reports";
import {
  listMobileAccountSessions,
  type MobileAccountSession,
  MobileSessionExpiredError,
  revokeMobileAccountSession,
} from "@/features/auth/api/mobile-auth";
import { useMobileSession, useQueryScope } from "@/features/auth/context/mobile-session-context";
import {
  SettingsContent,
  SettingsNote,
  SettingsRow,
  SettingsSection,
} from "@/features/settings/components/settings-content";
import { queryKeys } from "@/features/workspace/model/query-keys";
import { LoadFailedView, RetryLine } from "@/shared/components/states/state-views";
import { haptics } from "@/shared/lib/haptics";
import { showConfirmSheet } from "@/shared/lib/state-feedback";
import { useText } from "@/shared/lib/text";

const SESSION_KIND_KEYS = {
  desktop: "mobile.settings.sessions.kindDesktop",
  mobile: "mobile.settings.sessions.kindMobile",
} as const satisfies Record<MobileAccountSession["kind"], MobileTextKey>;

const LAST_ACTIVE_FORMAT: Intl.DateTimeFormatOptions = {
  year: "numeric",
  month: "numeric",
  day: "numeric",
  hour: "numeric",
  minute: "numeric",
  second: "numeric",
};

export function AccountSessionsScreen() {
  const { t, format } = useText();
  const { session, handleSessionError } = useMobileSession();
  const queryScope = useQueryScope();
  const revoking = useRef(false);
  const sessions = useQuery({
    queryKey: queryKeys.accountSessions(queryScope),
    enabled: Boolean(session),
    queryFn: async ({ signal }) => {
      if (!session) return [];
      try {
        return await listMobileAccountSessions(session, signal);
      } catch (error) {
        handleSessionError(error, session);
        throw error;
      }
    },
    retry: (count, error) => !(error instanceof MobileSessionExpiredError) && count < 2,
  });
  const revoke = useMutation({
    mutationFn: async (target: MobileAccountSession) => {
      if (!session) throw new MobileSessionExpiredError();
      try {
        await revokeMobileAccountSession(session, target);
      } catch (error) {
        handleSessionError(error, session);
        throw error;
      }
    },
    onSuccess: async () => {
      void haptics.notification("success");
      await sessions.refetch();
    },
    onError: (error) => {
      showFailureAlert(error, "auth", t("mobile.settings.sessions.disconnectFailed"));
    },
    onSettled: () => {
      revoking.current = false;
    },
  });
  const { refetch } = sessions;
  useFocusEffect(
    useCallback(() => {
      void refetch({ cancelRefetch: false });
    }, [refetch]),
  );
  if (sessions.isError && !sessions.data)
    return (
      <SettingsContent>
        <LoadFailedView
          title={t("mobile.settings.sessions.loadFailed")}
          error={sessions.error}
          retrying={sessions.isFetching}
          onRetry={() => void refetch()}
        />
      </SettingsContent>
    );
  return (
    <SettingsContent>
      <SettingsSection title={t("mobile.settings.sessions.title")}>
        <SettingsRow
          disclosure={false}
          disabled={revoke.isPending}
          onPress={() => {
            revoke.reset();
            void sessions.refetch();
          }}
        >
          <Typography.Paragraph>
            {sessions.isFetching ? t("mobile.settings.sessions.loading") : t("mobile.settings.sessions.refresh")}
          </Typography.Paragraph>
        </SettingsRow>
        {sessions.isError ? (
          <View className="px-4 py-2">
            <RetryLine
              message={t("mobile.settings.sessions.loadFailed")}
              retrying={sessions.isFetching}
              onRetry={() => void refetch()}
            />
          </View>
        ) : null}
        {!sessions.isPending && !sessions.isError && sessions.data?.length === 0 ? (
          <SettingsNote>{t("mobile.settings.sessions.empty")}</SettingsNote>
        ) : null}
        {sessions.data?.map((item) => (
          <SettingsRow
            disclosure={false}
            disabled={revoke.isPending}
            key={item.sessionId}
            supportingText={t(
              item.current
                ? "mobile.settings.sessions.rowCurrent"
                : item.kind === "mobile"
                  ? "mobile.settings.sessions.rowRevocable"
                  : "mobile.settings.sessions.row",
              {
                kind: t(item.hostedServer ? "mobile.settings.sessions.kindHostedServer" : SESSION_KIND_KEYS[item.kind]),
                date: format.date(new Date(item.lastActiveAt), LAST_ACTIVE_FORMAT),
              },
            )}
            onPress={
              item.current || item.kind === "desktop"
                ? undefined
                : () =>
                    showConfirmSheet(
                      t("mobile.settings.sessions.disconnectTitle", { name: item.name }),
                      t("mobile.settings.sessions.disconnectBody"),
                      [
                        { text: t("common.cancel"), style: "cancel" },
                        {
                          text: t("mobile.settings.sessions.disconnect"),
                          style: "destructive",
                          onPress: () => {
                            if (revoking.current) return;
                            revoking.current = true;
                            revoke.mutate(item);
                          },
                        },
                      ],
                    )
            }
          >
            <Typography.Paragraph>{item.name}</Typography.Paragraph>
          </SettingsRow>
        ))}
      </SettingsSection>
    </SettingsContent>
  );
}
