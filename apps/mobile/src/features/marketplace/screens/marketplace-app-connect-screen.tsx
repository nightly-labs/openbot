import { type McpAuthValues, mcpFlowComplete } from "@openbot/contracts/mcp-connect-flows";
import { mcpSignInReturnsToLoopback } from "@openbot/contracts/mcp-sign-in-return";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { usePreventRemove } from "expo-router/react-navigation";
import { Button, Spinner, Typography } from "heroui-native";
import { useThemeColor } from "heroui-native/hooks";
import { useEffect, useState } from "react";
import { Linking, View } from "react-native";
import { useCSSVariable } from "uniwind";
import { useMobileSession } from "@/features/auth/context/mobile-session-context";
import { RELAY_PASTE_PLACEHOLDER } from "@/features/servers/model/use-mcp-sign-in-relay";
import { SettingsNote, SettingsRow, SettingsSection } from "@/features/settings/components/settings-content";
import { useMobileWorkspaceSelector } from "@/features/workspace/context/mobile-workspace-context";
import { SaveError } from "@/shared/components/save-error";
import { SheetFormField } from "@/shared/components/sheet-form-field";
import { SheetSaveAction } from "@/shared/components/sheet-save-action";
import { SheetScrollView } from "@/shared/components/sheet-scroll-view";
import { useText } from "@/shared/lib/text";
import { typeScale } from "@/shared/lib/type-scale";
import { Check, Lock } from "@/shared/ui/icons";
import { ListingIcon } from "../components/marketplace-parts";
import { appListings } from "../model/marketplace-listings";
import { pluginConnectMethod } from "../model/plugin-connect";
import { useMobilePlugins } from "../model/use-mobile-plugins";
import { usePluginConnect } from "../model/use-plugin-connect";

export function MarketplaceAppConnectScreen() {
  const { t } = useText();
  const [muted] = useThemeColor(["muted"]);
  const actionForeground = String(useCSSVariable("--openbot-action-foreground"));
  const { serverId, slug } = useLocalSearchParams<{ serverId: string; slug: string }>();
  const { session } = useMobileSession();
  const plugins = useMobilePlugins(serverId);
  const listing = session?.apiUrl ? appListings(session.apiUrl, plugins).find((item) => item.id === slug) : undefined;
  const plugin = listing?.kind === "app" && listing.source === "plugin" ? listing.plugin : null;
  const app = plugin?.apps[0] ?? null;
  const canRelay = useMobileWorkspaceSelector((workspace) => workspace.canRelayMcpSignIn(serverId));
  const canReturnToApp = useMobileWorkspaceSelector((workspace) => workspace.canReturnMcpSignInToApp(serverId));
  const startMethod = app ? pluginConnectMethod(app, canRelay) : null;
  const connect = usePluginConnect(serverId, app, startMethod);
  const relaying = connect.state.phase === "waiting" || connect.state.phase === "signIn";
  const method = relaying && app ? pluginConnectMethod(app, true) : startMethod;
  const [values, setValues] = useState<McpAuthValues>({});
  const [address, setAddress] = useState("");
  const phase = connect.state.phase;
  const working = phase === "working" || phase === "waiting";
  usePreventRemove(phase === "working", () => undefined);
  useEffect(() => {
    if (phase === "done") router.back();
  }, [phase]);

  if (!listing || !method || (method.kind !== "key" && method.kind !== "link"))
    return (
      <SheetScrollView
        className="bg-sheet"
        contentContainerClassName="px-4 pt-5"
        contentInsetAdjustmentBehavior="automatic"
      >
        <SettingsNote>{t("mobile.marketplace.listing.notFound")}</SettingsNote>
      </SheetScrollView>
    );

  const ready = method.kind === "link" || mcpFlowComplete(method.flow, values);
  const signingIn = connect.state.phase === "signIn" ? connect.state : null;
  const expectsPaste =
    !canReturnToApp || (app?.server.transport === "http" && mcpSignInReturnsToLoopback(app.server.url));
  const pasteSteps = signingIn ? signingIn.paste && !signingIn.returnsToApp : expectsPaste;
  const step = signingIn ? 1 : 0;

  return (
    <SheetScrollView
      className="bg-sheet"
      contentContainerClassName="gap-6 px-4 pb-safe-offset-5 pt-5"
      contentInsetAdjustmentBehavior="automatic"
      keyboardDismissMode="interactive"
      keyboardShouldPersistTaps="handled"
    >
      <Stack.Screen
        options={{
          title: t("mobile.marketplace.app.connectTitle", { name: listing.name }),
          headerBackButtonDisplayMode: "minimal",
        }}
      />
      {method.kind === "key" ? (
        <SheetSaveAction
          dirty
          canSave={ready}
          pending={phase === "working"}
          label={t("mobile.marketplace.app.connect")}
          pendingLabel={t("mobile.marketplace.app.connecting")}
          onSave={() => void connect.connect(values)}
        />
      ) : null}
      <View className="items-center gap-3 px-4 pt-2">
        <ListingIcon listing={listing} size={72} />
        <View className="items-center gap-1">
          <Typography.Heading type="h3" align="center">
            {listing.name}
          </Typography.Heading>
          <Typography.Paragraph type="body-sm" align="center" className="text-grouped-secondary">
            {method.kind === "key" ? t("mobile.marketplace.app.keyIntro") : method.flow.label}
          </Typography.Paragraph>
        </View>
      </View>
      {method.kind === "key" ? (
        <View className="gap-4">
          {method.flow.fields.map((field) => (
            <SheetFormField
              key={field.id}
              label={field.label}
              hint={field.hint}
              isRequired={!field.optional}
              placeholder={field.placeholder}
              value={values[field.id] ?? ""}
              editable={!working}
              autoCapitalize="none"
              autoCorrect={false}
              secureTextEntry={!field.url}
              inputMode={field.url ? "url" : "text"}
              onChangeText={(value) => setValues((current) => ({ ...current, [field.id]: value }))}
            />
          ))}
          {method.flow.docsUrl ? (
            <SettingsSection>
              <SettingsRow onPress={() => void Linking.openURL(method.flow.docsUrl ?? "").catch(() => undefined)}>
                <Typography.Paragraph>{method.flow.docsLabel ?? t("mobile.marketplace.app.docs")}</Typography.Paragraph>
              </SettingsRow>
            </SettingsSection>
          ) : null}
        </View>
      ) : (
        <View className="gap-4">
          <SettingsSection>
            <ConnectStep
              index={0}
              current={step}
              label={t("mobile.marketplace.app.stepOpen", { name: listing.name })}
            />
            <ConnectStep index={1} current={step} label={t("mobile.marketplace.app.stepAllow")} />
            {pasteSteps ? (
              <>
                <ConnectStep index={2} current={step} label={t("mobile.marketplace.app.stepBlank")} />
                <ConnectStep index={3} current={step} label={t("mobile.marketplace.app.stepCopy")} />
                <ConnectStep index={4} current={step} label={t("mobile.marketplace.app.stepPaste")} />
              </>
            ) : (
              <ConnectStep
                index={2}
                current={step}
                label={t("mobile.marketplace.app.stepReturn", { name: listing.name })}
              />
            )}
          </SettingsSection>
          {signingIn?.paste ? (
            <SheetFormField
              label={t("mobile.marketplace.app.pasteLabel")}
              placeholder={RELAY_PASTE_PLACEHOLDER}
              value={address}
              autoCapitalize="none"
              autoCorrect={false}
              inputMode="url"
              onChangeText={setAddress}
            />
          ) : null}
          {signingIn?.paste ? (
            <Button
              className="bg-action"
              feedbackVariant="scale"
              isDisabled={!address.trim() || connect.pasting}
              onPress={() => void connect.paste(address)}
            >
              {connect.pasting ? <Spinner size="sm" color={actionForeground} /> : null}
              <Button.Label className="text-action-foreground">{t("mobile.marketplace.app.finishSignIn")}</Button.Label>
            </Button>
          ) : null}
          {signingIn?.paste && !signingIn.returnsToApp ? null : signingIn ? (
            <Button variant="secondary" feedbackVariant="scale" onPress={connect.reopen}>
              <Button.Label>{t("mobile.marketplace.app.openAgain")}</Button.Label>
            </Button>
          ) : (
            <Button
              className="bg-action"
              feedbackVariant="scale"
              isDisabled={working}
              onPress={() => void connect.connect(values)}
            >
              {working ? <Spinner size="sm" color={actionForeground} /> : null}
              <Button.Label className="text-action-foreground">
                {working ? t("mobile.marketplace.app.waiting") : t("mobile.marketplace.app.openSignIn")}
              </Button.Label>
            </Button>
          )}
        </View>
      )}
      <SaveError error={connect.error} cause={connect.errorCause} className="px-1" />
      <View className="flex-row items-start justify-center gap-2 px-4">
        <Lock color={String(muted)} size={14} style={{ marginTop: 2 }} />
        <Typography.Paragraph type="body-xs" className="shrink text-grouped-secondary">
          {method.kind === "key" ? t("mobile.marketplace.app.keySecure") : t("mobile.marketplace.app.signInIntro")}
        </Typography.Paragraph>
      </View>
    </SheetScrollView>
  );
}

function ConnectStep({ index, current, label }: { index: number; current: number; label: string }) {
  const [accent, muted, control] = useThemeColor(["accent", "muted", "surface-secondary"]);
  const done = index < current;
  const active = index === current;
  return (
    <SettingsRow
      leading={
        <View
          className="h-7 w-7 items-center justify-center rounded-full"
          style={{ backgroundColor: done || active ? String(accent) : String(control) }}
        >
          {done ? (
            <Check color="#ffffff" size={15} />
          ) : (
            <Typography.Paragraph
              className="font-semibold"
              style={{ ...typeScale.caption, color: active ? "#ffffff" : String(muted) }}
            >
              {index + 1}
            </Typography.Paragraph>
          )}
        </View>
      }
    >
      <Typography.Paragraph className={active ? undefined : "text-grouped-secondary"}>{label}</Typography.Paragraph>
    </SettingsRow>
  );
}
