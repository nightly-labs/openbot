import { OPENBOT_CONTROL_PLANE_ORIGIN } from "@openbot/contracts/invite-links";
import { parseMobileConnectUrl } from "@openbot/contracts/mobile-connect";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { usePreventRemove } from "expo-router/react-navigation";
import { openBrowserAsync } from "expo-web-browser";
import { Button, Typography } from "heroui-native";
import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { showFailureAlert } from "@/features/analytics/failure-reports";
import { mobileAnalytics } from "@/features/analytics/mobile-analytics";
import { redeemMobileConnectUrl } from "@/features/auth/api/mobile-auth";
import { useMobileSession } from "@/features/auth/context/mobile-session-context";
import { SignInScreen } from "@/features/auth/screens/sign-in-screen";
import { BlockingSheet } from "@/shared/components/states/blocking-sheet";
import { haptics } from "@/shared/lib/haptics";
import { useText } from "@/shared/lib/text";
import { Bot, Link2Off, Mail, UserPlus } from "@/shared/ui/icons";
import { forgetIncomingLink, pendingSignInLinkId, readIncomingLink } from "../model/incoming-links";

export function IncomingLinkScreen() {
  const { request } = useLocalSearchParams<{ request?: string }>();
  return <IncomingLinkContent key={request ?? "invalid"} request={request} />;
}

function IncomingLinkContent({ request }: { request?: string }) {
  const { t, errorMessage } = useText();
  const insets = useSafeAreaInsets();
  const { session, connect } = useMobileSession();
  const [link] = useState(() => readIncomingLink(request));
  const [busy, setBusy] = useState(false);
  const [paired, setPaired] = useState(false);
  usePreventRemove(busy, () => {});
  useEffect(() => {
    if (!paired || busy) return;
    const pending = pendingSignInLinkId();
    router.replace(pending ? { pathname: "/incoming-link", params: { request: pending } } : "/connected");
  }, [paired, busy]);
  const opened = useRef(false);
  const signedIn = Boolean(session);
  useEffect(() => {
    if ((link.kind !== "template" && link.kind !== "invite") || !signedIn || opened.current) return;
    opened.current = true;
    router.dismissTo("/connected");
    router.push({ pathname: link.kind === "invite" ? "/add-server" : "/install-agent", params: { request } });
  }, [link.kind, signedIn, request]);
  const locked = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  function close() {
    if (locked.current) return;
    forgetIncomingLink(request);
    if (session) router.dismissTo("/connected");
    else router.replace("/");
  }

  async function pair() {
    if (link.kind !== "pairing" || session || locked.current) return;
    locked.current = true;
    setBusy(true);
    try {
      const url = link.url;
      const next = await mobileAnalytics.operation(
        "mobile_pairing_action",
        { action: "redeem", entry_point: "link" },
        () => redeemMobileConnectUrl(url),
      );
      connect(next);
      forgetIncomingLink(request);
      void haptics.notification("success");
      if (mounted.current) setPaired(true);
    } catch (cause) {
      showFailureAlert(
        cause,
        "auth",
        t("mobile.auth.scanner.connectFailed"),
        errorMessage(cause, t("mobile.link.connectFailed")),
      );
    } finally {
      locked.current = false;
      if (mounted.current) setBusy(false);
    }
  }

  if (link.kind === "invite") {
    if (session) return null;
    return (
      <SignInScreen
        notice={{
          icon: UserPlus,
          title: t("mobile.link.invite.signInTitle"),
          description: t("mobile.link.invite.signInDescription"),
          cancelLabel: t("mobile.link.invite.cancel"),
          onCancel: close,
        }}
      />
    );
  }

  if (link.kind === "template") {
    if (session) return null;
    return (
      <SignInScreen
        notice={{
          icon: Bot,
          title: t("mobile.link.template.signInTitle"),
          description: t("mobile.link.template.signInDescription"),
          cancelLabel: t("common.cancel"),
          onCancel: close,
        }}
      />
    );
  }

  if (link.kind === "email") {
    const url = link.url;
    return (
      <View className="flex-1 bg-background">
        <Stack.Screen options={{ headerShown: false }} />
        <BlockingSheet
          icon={Mail}
          title={t("mobile.link.email.title")}
          message={t("mobile.link.email.description")}
          actionLabel={t("mobile.link.email.browser")}
          onAction={() => {
            void haptics.impact("soft");
            void openBrowserAsync(url).catch((cause: unknown) => {
              showFailureAlert(cause, "other", t("mobile.link.email.openFailed"));
            });
          }}
          secondary={
            <Button
              size="lg"
              variant="ghost"
              className="mt-1.5 rounded-full"
              onPress={() => {
                void haptics.impact("soft");
                close();
              }}
            >
              <Button.Label className="font-sans font-semibold">{t("mobile.link.unavailable.home")}</Button.Label>
            </Button>
          }
          backdrop="canvas"
        />
      </View>
    );
  }

  if (link.kind === "invalid") {
    return (
      <View className="flex-1 bg-background">
        <Stack.Screen options={{ headerShown: false }} />
        <BlockingSheet
          icon={Link2Off}
          title={t("mobile.link.unavailable.title")}
          message={t("mobile.link.unavailable.description")}
          actionLabel={t("mobile.link.unavailable.home")}
          onAction={() => {
            void haptics.impact("soft");
            close();
          }}
          backdrop="canvas"
        />
      </View>
    );
  }

  const pairingService = link.kind === "pairing" && !session ? parseMobileConnectUrl(link.url)?.apiUrl : undefined;
  const accountService = pairingService && pairingService !== OPENBOT_CONTROL_PLANE_ORIGIN ? pairingService : null;

  return (
    <View
      className="flex-1 justify-center gap-5 bg-background py-safe-offset-6"
      style={{ paddingLeft: insets.left + 24, paddingRight: insets.right + 24 }}
    >
      <Stack.Screen options={{ gestureEnabled: !busy, headerShown: false }} />
      <Typography.Heading type="h3">
        {link.kind === "pairing" ? t("mobile.link.pairing.title") : t("mobile.link.plugin.title")}
      </Typography.Heading>
      <Typography.Paragraph>
        {link.kind === "pairing"
          ? session
            ? t("mobile.link.pairing.alreadySignedIn")
            : t("mobile.link.pairing.description")
          : t("mobile.link.plugin.description")}
      </Typography.Paragraph>
      {accountService ? (
        <Typography.Paragraph>
          {t("mobile.link.pairing.accountService", { origin: accountService })}
        </Typography.Paragraph>
      ) : null}
      {link.kind === "pairing" && !session ? (
        <Button isDisabled={busy} onPress={() => void pair()}>
          <Button.Label>{busy ? t("common.connecting") : t("mobile.link.pairing.connect")}</Button.Label>
        </Button>
      ) : null}
      {link.kind === "plugin" ? (
        <Button
          onPress={() => {
            void haptics.impact("soft");
            void openBrowserAsync(link.url).catch((cause: unknown) => {
              showFailureAlert(cause, "other", t("mobile.link.plugin.openFailed"));
            });
          }}
        >
          <Button.Label>{t("mobile.link.plugin.view")}</Button.Label>
        </Button>
      ) : null}
      <Button
        variant="ghost"
        isDisabled={busy}
        onPress={() => {
          void haptics.impact("soft");
          close();
        }}
      >
        <Button.Label>{t("common.close")}</Button.Label>
      </Button>
    </View>
  );
}
