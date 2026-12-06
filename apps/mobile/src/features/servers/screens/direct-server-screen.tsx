import type { UserErrorDetails } from "@openbot/user-errors";
import { router, Stack } from "expo-router";
import { Button, Typography } from "heroui-native";
import { useThemeColor } from "heroui-native/hooks";
import Server from "lucide-react-native/icons/server";
import { useEffect, useState } from "react";
import { Keyboard, ScrollView, View } from "react-native";

import { useMobileSession } from "@/features/auth/context/mobile-session-context";
import {
  clearDirectServerAddress,
  type DirectServerIdentity,
  directSessionInput,
  joinDirectServer,
  normalizeDirectServerAddress,
  readDirectIdentity,
  readDirectServerAddress,
  readDirectServerSession,
  saveDirectServerAddress,
  signInDirectServer,
} from "@/features/servers/model/direct-server";
import { SheetFormField } from "@/shared/components/sheet-form-field";
import { haptics } from "@/shared/lib/haptics";
import { currentText, useText } from "@/shared/lib/text";

export function DirectServerScreen() {
  const { t } = useText();
  const [accentForeground] = useThemeColor(["accent-foreground"]);
  const { connectDirect, signOut, session } = useMobileSession();
  const [addressInput, setAddressInput] = useState("");
  const [savedAddress, setSavedAddress] = useState<string | null>(null);
  const [identity, setIdentity] = useState<DirectServerIdentity | null>(null);
  const [invite, setInvite] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<UserErrorDetails | null>(null);
  const directSession = session?.direct ?? null;

  useEffect(() => {
    let active = true;
    void Promise.all([readDirectServerAddress(), readDirectServerSession()]).then(
      ([address, stored]) => {
        if (!active) return;
        setAddressInput(address ?? "");
        setSavedAddress(address);
        setUsername(stored?.username ?? "");
        if (address)
          void readDirectIdentity(address).then(
            (value) => {
              if (active) setIdentity(value);
            },
            () => undefined,
          );
      },
      () => undefined,
    );
    return () => {
      active = false;
    };
  }, []);

  async function saveAddress(): Promise<void> {
    const address = normalizeDirectServerAddress(addressInput);
    if (!address) {
      setError({ message: currentText().t("error.remote.hostUnreachable"), reference: null });
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const next = await readDirectIdentity(address);
      if (savedAddress && address !== savedAddress) await clearDirectServerAddress();
      await saveDirectServerAddress(address);
      setSavedAddress(address);
      setAddressInput(address);
      setIdentity(next);
    } catch (cause) {
      const text = currentText();
      setError(text.errorDetails(cause, text.t("mobile.server.invite.loadFailed")));
    } finally {
      setBusy(false);
    }
  }

  async function clearAddress(): Promise<void> {
    setBusy(true);
    try {
      await clearDirectServerAddress();
      setSavedAddress(null);
      setIdentity(null);
      setAddressInput("");
      setInvite("");
      setPassword("");
      if (directSession) await signOut();
    } finally {
      setBusy(false);
    }
  }

  async function startServer(
    start: (address: string) => Promise<{
      auth: { sessionToken: string; memberId: string; role: "owner" | "admin" | "member"; username: string };
      identity: DirectServerIdentity;
    }>,
  ): Promise<void> {
    const address = savedAddress;
    if (!address || !username.trim() || !password) {
      setError({ message: t("error.remote.signInAgain"), reference: null });
      return;
    }
    setBusy(true);
    setError(null);
    Keyboard.dismiss();
    try {
      const { auth, identity: serverIdentity } = await start(address);
      await connectDirect(directSessionInput(address, auth, serverIdentity));
      setPassword("");
      void haptics.notification("success");
      router.replace("/connected");
    } catch (cause) {
      const text = currentText();
      setError(text.errorDetails(cause, text.t("mobile.server.invite.joinFailed")));
      void haptics.notification("error");
    } finally {
      setBusy(false);
    }
  }

  const joinDisabled = !savedAddress || !invite.trim() || !username.trim() || !password || busy;
  const signInDisabled = !savedAddress || !username.trim() || !password || busy;

  return (
    <ScrollView
      className="flex-1 bg-background"
      contentContainerClassName="gap-5 px-5 pb-safe-offset-5 pt-5"
      keyboardDismissMode="on-drag"
      keyboardShouldPersistTaps="handled"
    >
      <Stack.Screen options={{ title: t("mobile.server.join.title") }} />
      <View className="items-center gap-2 px-4">
        <View className="mb-2 size-16 items-center justify-center rounded-full bg-accent">
          <Server color={accentForeground} size={32} />
        </View>
        <Typography.Heading type="h3" align="center">
          {identity?.serverName ?? t("mobile.server.join.title")}
        </Typography.Heading>
        <Typography.Paragraph type="body-sm" align="center" className="max-w-80 text-text-secondary">
          {t("mobile.auth.signIn.subtitle")}
        </Typography.Paragraph>
      </View>

      <View className="gap-3">
        <SheetFormField
          autoCapitalize="none"
          autoCorrect={false}
          editable={!busy}
          inputMode="url"
          label={t("mobile.browser.address.field")}
          value={addressInput}
          onChangeText={(value) => {
            setAddressInput(value);
            if (error) setError(null);
          }}
          onSubmitEditing={() => void saveAddress()}
        />
        <View className="flex-row gap-3">
          <Button className="flex-1" isDisabled={busy || !addressInput.trim()} onPress={() => void saveAddress()}>
            <Button.Label className="font-sans font-semibold">{t("common.save")}</Button.Label>
          </Button>
          {savedAddress ? (
            <Button className="flex-1" isDisabled={busy} variant="secondary" onPress={() => void clearAddress()}>
              <Button.Label className="font-sans font-semibold">{t("mobile.browser.address.clear")}</Button.Label>
            </Button>
          ) : null}
        </View>
      </View>

      {savedAddress ? (
        <View className="gap-4">
          <SheetFormField
            autoCapitalize="none"
            autoCorrect={false}
            editable={!busy}
            label={t("mobile.browser.httpSignIn.username")}
            value={username}
            onChangeText={setUsername}
          />
          <SheetFormField
            autoCapitalize="none"
            autoCorrect={false}
            editable={!busy}
            label={t("mobile.browser.httpSignIn.password")}
            secureTextEntry
            value={password}
            onChangeText={setPassword}
          />
          <SheetFormField
            autoCapitalize="none"
            autoCorrect={false}
            editable={!busy}
            label={t("mobile.server.join.inviteLink")}
            value={invite}
            onChangeText={setInvite}
          />
          <Button
            size="lg"
            isDisabled={joinDisabled}
            onPress={() => void startServer((address) => joinDirectServer(address, invite, username.trim(), password))}
          >
            <Button.Label className="font-sans font-semibold">{t("mobile.server.join.submit")}</Button.Label>
          </Button>
          <Button
            size="lg"
            isDisabled={signInDisabled}
            variant="secondary"
            onPress={() => void startServer((address) => signInDirectServer(address, username.trim(), password))}
          >
            <Button.Label className="font-sans font-semibold">
              {t("mobile.server.providers.signInTo", { name: identity?.serverName ?? savedAddress })}
            </Button.Label>
          </Button>
        </View>
      ) : null}

      {error ? (
        <Typography.Paragraph accessibilityRole="alert" className="text-danger-text">
          {error.message}
        </Typography.Paragraph>
      ) : null}
    </ScrollView>
  );
}
