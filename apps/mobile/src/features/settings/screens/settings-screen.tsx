import { primaryCreditServer } from "@openbot/contracts/credits";
import { router, useFocusEffect } from "expo-router";
import { Typography } from "heroui-native";
import { useCallback } from "react";
import { mobileUserName } from "@/features/auth/api/mobile-user-name";
import { useMobileSession } from "@/features/auth/context/mobile-session-context";
import { useFollowUpServers } from "@/features/servers/model/use-follow-ups";
import { CreditStar } from "@/features/settings/components/credit-star";
import { SettingsContent, SettingsRow, SettingsSection } from "@/features/settings/components/settings-content";
import { RowIcon } from "@/features/settings/components/settings-row-icon";
import { useBillingState } from "@/features/settings/model/billing";
import { serverCreditHint, useCreditsState } from "@/features/settings/model/credits";
import { shortcutsSupported } from "@/features/shortcuts/shortcuts-native";
import { useSavedCustomWidgets } from "@/features/widgets/model/custom-widget-cache";
import { useMobileWorkspaceSelector } from "@/features/workspace/context/mobile-workspace-context";
import { ProfileAvatar } from "@/shared/components/profile-avatar";
import { useRefreshedMobileFeature } from "@/shared/lib/mobile-features";
import { useText } from "@/shared/lib/text";
import {
  Bell,
  CreditCard,
  Gift,
  Info,
  Languages,
  Layers2,
  LayoutGrid,
  Lock,
  MessageCircleQuestionMark,
  MessagesSquare,
  Mic,
  Palette,
  Shield,
  Sparkles,
  SquareMenu,
  Vibrate,
  WandSparkles,
} from "@/shared/ui/icons";

const CREDITS_FRESH_MS = 30_000;

export function SettingsScreen() {
  const followUps = useFollowUpServers().length > 0;
  const { session } = useMobileSession();
  const text = useText();
  const { t, format } = text;
  const displayName = session ? mobileUserName(session.user) : t("mobile.settings.home.profile");
  const apiUrl = session?.apiUrl ?? "";
  const cloudServersOn = useRefreshedMobileFeature(apiUrl, "cloudServers");
  const billing = useBillingState(cloudServersOn);
  const showsBilling = cloudServersOn && billing.data?.available !== false;
  const planCount = billing.data?.servers.length;
  const credits = useCreditsState();
  const creditHint = serverCreditHint(credits.data, text);
  const { refetch: refetchCredits, dataUpdatedAt: creditsUpdatedAt } = credits;
  const signedIn = session !== null;
  const widgetsSupported = useMobileWorkspaceSelector((workspace) =>
    workspace.servers.some((server) => workspace.canUseCustomWidgets(server.id)),
  );
  const widgetsSaved = useSavedCustomWidgets((state) => Object.keys(state.servers).length > 0);
  useFocusEffect(
    useCallback(() => {
      if (signedIn && Date.now() - creditsUpdatedAt > CREDITS_FRESH_MS) void refetchCredits({ cancelRefetch: false });
    }, [creditsUpdatedAt, refetchCredits, signedIn]),
  );
  return (
    <SettingsContent>
      <SettingsSection>
        <SettingsRow
          onPress={() => router.push("/settings/profile")}
          supportingText={session?.user.email}
          leading={
            <ProfileAvatar
              neutral
              name={displayName}
              imageUrl={session?.user.avatarUrl ? new URL(session.user.avatarUrl, session.apiUrl).toString() : null}
              size={40}
            />
          }
        >
          <Typography.Paragraph>{displayName}</Typography.Paragraph>
        </SettingsRow>
      </SettingsSection>
      {showsBilling || session ? (
        <SettingsSection title={t("mobile.settings.home.account")}>
          {showsBilling ? (
            <SettingsRow
              leading={<RowIcon icon={CreditCard} />}
              onPress={() => router.push("/settings/billing")}
              supportingText={
                planCount === undefined
                  ? undefined
                  : planCount === 0
                    ? t("mobile.settings.billing.noPlans")
                    : t("mobile.settings.billing.planCount", { count: planCount })
              }
            >
              <Typography.Paragraph>{t("mobile.settings.billing.title")}</Typography.Paragraph>
            </SettingsRow>
          ) : null}
          {session && credits.data?.available !== false ? (
            <SettingsRow
              leading={<CreditStar />}
              onPress={() => router.push("/settings/credits")}
              supportingText={creditHint}
              value={
                credits.data?.available && !creditHint
                  ? format.number(primaryCreditServer(credits.data)?.balance ?? credits.data.balance)
                  : undefined
              }
            >
              <Typography.Paragraph>{t("mobile.settings.credits.title")}</Typography.Paragraph>
            </SettingsRow>
          ) : null}
          {session ? (
            <SettingsRow leading={<RowIcon icon={Gift} />} onPress={() => router.push("/settings/invite")}>
              <Typography.Paragraph>{t("mobile.settings.invite.title")}</Typography.Paragraph>
            </SettingsRow>
          ) : null}
        </SettingsSection>
      ) : null}
      <SettingsSection title={t("mobile.settings.home.preferences")}>
        <SettingsRow leading={<RowIcon icon={Palette} />} onPress={() => router.push("/settings/appearance")}>
          <Typography.Paragraph>{t("mobile.settings.appearance.title")}</Typography.Paragraph>
        </SettingsRow>
        <SettingsRow leading={<RowIcon icon={WandSparkles} />} onPress={() => router.push("/settings/animations")}>
          <Typography.Paragraph>{t("mobile.settings.animations.title")}</Typography.Paragraph>
        </SettingsRow>
        <SettingsRow leading={<RowIcon icon={Vibrate} />} onPress={() => router.push("/settings/haptics")}>
          <Typography.Paragraph>{t("mobile.settings.feedback.haptics")}</Typography.Paragraph>
        </SettingsRow>
        <SettingsRow leading={<RowIcon icon={Languages} />} onPress={() => router.push("/settings/language")}>
          <Typography.Paragraph>{t("mobile.settings.language.title")}</Typography.Paragraph>
        </SettingsRow>
      </SettingsSection>
      <SettingsSection>
        <SettingsRow leading={<RowIcon icon={MessagesSquare} />} onPress={() => router.push("/settings/conversations")}>
          <Typography.Paragraph>{t("mobile.settings.conversations.title")}</Typography.Paragraph>
        </SettingsRow>
        <SettingsRow leading={<RowIcon icon={Mic} />} onPress={() => router.push("/settings/voice")}>
          <Typography.Paragraph>{t("mobile.settings.voice.title")}</Typography.Paragraph>
        </SettingsRow>
        {followUps ? (
          <SettingsRow leading={<RowIcon icon={Sparkles} />} onPress={() => router.push("/settings/proactivity")}>
            <Typography.Paragraph>{t("followUps.title")}</Typography.Paragraph>
          </SettingsRow>
        ) : null}
        <SettingsRow leading={<RowIcon icon={Bell} />} onPress={() => router.push("/settings/notifications")}>
          <Typography.Paragraph>{t("mobile.settings.notifications.title")}</Typography.Paragraph>
        </SettingsRow>
        <SettingsRow leading={<RowIcon icon={SquareMenu} />} onPress={() => router.push("/settings/quick-actions")}>
          <Typography.Paragraph>{t("mobile.settings.quickActions.title")}</Typography.Paragraph>
        </SettingsRow>
        {shortcutsSupported ? (
          <SettingsRow leading={<RowIcon icon={Layers2} />} onPress={() => router.push("/settings/shortcuts")}>
            <Typography.Paragraph>{t("mobile.settings.shortcuts.title")}</Typography.Paragraph>
          </SettingsRow>
        ) : null}
        {widgetsSupported || widgetsSaved ? (
          <SettingsRow leading={<RowIcon icon={LayoutGrid} />} onPress={() => router.push("/settings/widgets")}>
            <Typography.Paragraph>{t("mobile.widget.custom.settings.title")}</Typography.Paragraph>
          </SettingsRow>
        ) : null}
      </SettingsSection>
      <SettingsSection>
        <SettingsRow leading={<RowIcon icon={Shield} />} onPress={() => router.push("/settings/privacy")}>
          <Typography.Paragraph>{t("mobile.settings.privacy.title")}</Typography.Paragraph>
        </SettingsRow>
        <SettingsRow leading={<RowIcon icon={Lock} />} onPress={() => router.push("/settings/app-lock")}>
          <Typography.Paragraph>{t("mobile.appLock.title")}</Typography.Paragraph>
        </SettingsRow>
      </SettingsSection>
      <SettingsSection>
        <SettingsRow
          leading={<RowIcon icon={MessageCircleQuestionMark} />}
          onPress={() => router.push("/settings/support")}
          supportingText={t("mobile.settings.home.supportHint")}
        >
          <Typography.Paragraph>{t("mobile.settings.home.support")}</Typography.Paragraph>
        </SettingsRow>
        <SettingsRow leading={<RowIcon icon={Info} />} onPress={() => router.push("/settings/about")}>
          <Typography.Paragraph>{t("mobile.settings.home.about")}</Typography.Paragraph>
        </SettingsRow>
      </SettingsSection>
    </SettingsContent>
  );
}
