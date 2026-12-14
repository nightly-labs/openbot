import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import type {
  BrowserPermissionAnswer,
  BrowserTakeoverRequest,
  BrowserVaultSkipReason,
  RespondToBrowserSecretInput,
} from "@openbot/contracts/ipc";
import { markdownInlinePlainText } from "@openbot/contracts/markdown-preview-text";
import {
  type BrowserPermissionRequestState,
  browserPermissionSite,
} from "@openbot/contracts/team-protocol/browser-permissions-v1";
import type { MobileTextKey } from "@openbot/i18n/mobile";
import { GlassView } from "expo-glass-effect";
import { Button, Spinner, Typography } from "heroui-native";
import { useThemeColor } from "heroui-native/hooks";
import ArrowUp from "lucide-react-native/icons/arrow-up";
import Globe from "lucide-react-native/icons/globe";
import KeyRound from "lucide-react-native/icons/key-round";
import MapPin from "lucide-react-native/icons/map-pin";
import X from "lucide-react-native/icons/x";
import { type ReactNode, useState } from "react";
import { Pressable, TextInput, View, type ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { answerBrowserLocation } from "@/features/browser/components/use-browser-location-request";
import type { QuestionPromptController } from "@/features/chat/components/use-question-prompt";
import { InactiveRequestError } from "@/features/workspace/model/pending-approvals";
import { haptics } from "@/shared/lib/haptics";
import { selectionColorProps } from "@/shared/lib/selection-color";
import { useText } from "@/shared/lib/text";

const VAULT_SKIP_TEXT = {
  "agent-script": "mobile.chat.browserSecret.vaultSkip.agentScript",
  "field-kind": "mobile.chat.browserSecret.vaultSkip.fieldKind",
  "login-choice": "mobile.chat.browserSecret.vaultSkip.loginChoice",
  "no-secret": "mobile.chat.browserSecret.vaultSkip.noPassword",
  "vault-unreadable": "mobile.chat.browserSecret.vaultSkip.vaultUnreadable",
} as const satisfies Record<BrowserVaultSkipReason, MobileTextKey>;

function BrowserRequestCard({
  icon,
  title,
  body,
  busy,
  onCancel,
  children,
}: {
  icon: ReactNode;
  title: string;
  body: string;
  busy: boolean;
  onCancel: () => void;
  children: ReactNode;
}) {
  const { t } = useText();
  const muted = useThemeColor("muted");
  const insets = useSafeAreaInsets();
  return (
    <View className="pb-2" style={{ paddingLeft: insets.left + 16, paddingRight: insets.right + 16 }}>
      <View
        className="gap-3 rounded-[26px] bg-control py-3 pr-2 pl-4"
        style={{ borderCurve: "continuous" }}
        accessibilityState={{ busy }}
      >
        <View className="flex-row items-start gap-2">
          <View className="min-w-0 flex-1 gap-0.5 pt-1.5">
            <View className="flex-row items-center gap-2">
              {icon}
              <Typography.Paragraph
                type="body-sm"
                weight="semibold"
                className="min-w-0 flex-1"
                accessibilityRole="header"
              >
                {title}
              </Typography.Paragraph>
            </View>
            <Typography.Paragraph type="body-xs" className="text-muted">
              {body}
            </Typography.Paragraph>
          </View>
          <Button
            isIconOnly
            size="sm"
            variant="ghost"
            accessibilityLabel={t("common.cancel")}
            isDisabled={busy}
            onPress={onCancel}
          >
            <X color={String(muted)} size={18} />
          </Button>
        </View>
        <View className="gap-2 pr-2">{children}</View>
      </View>
    </View>
  );
}

export function BrowserTakeoverCard({
  request,
  respondToTakeover,
  openBrowser,
}: {
  request: BrowserTakeoverRequest;
  respondToTakeover: (decision: "complete" | "cancel") => Promise<void>;
  openBrowser?: () => void;
}) {
  const { t } = useText();
  const muted = useThemeColor("muted");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);
  const finish = async (decision: "complete" | "cancel") => {
    if (pending) return;
    setPending(true);
    setError(false);
    try {
      await respondToTakeover(decision);
      void haptics.notification("success");
    } catch {
      void haptics.notification("error");
      setError(true);
    } finally {
      setPending(false);
    }
  };
  const reload = request.secret?.requiresReload ? ` ${t("mobile.chat.browserSecret.takeoverReload")}` : "";
  const signInBlocked = request.reason === "sign-in-blocked";
  const openServerPage = signInBlocked ? undefined : openBrowser;
  return (
    <BrowserRequestCard
      icon={<Globe color={String(muted)} size={14} />}
      title={t(
        signInBlocked ? "mobile.chat.browserSecret.signInBlockedTitle" : "mobile.chat.browserSecret.takeoverTitle",
      )}
      body={
        signInBlocked
          ? t("mobile.chat.browserSecret.signInBlockedBody")
          : `${t("mobile.chat.browserSecret.takeoverBody")}${reload}`
      }
      busy={pending}
      onCancel={() => void finish("cancel")}
    >
      {signInBlocked ? null : (
        <View className="flex-row gap-2">
          {openServerPage ? (
            <Button
              size="sm"
              className="flex-1 bg-action"
              isDisabled={pending}
              onPress={() => {
                void haptics.impact("soft");
                openServerPage();
              }}
            >
              <Button.Label className="text-action-foreground">{t("mobile.browser.open")}</Button.Label>
            </Button>
          ) : null}
          <Button
            size="sm"
            variant={openServerPage ? "ghost" : "primary"}
            className={openServerPage ? "flex-1" : "flex-1 bg-action"}
            isDisabled={pending}
            onPress={() => void finish("complete")}
          >
            <Button.Label className={openServerPage ? undefined : "text-action-foreground"}>
              {t("mobile.chat.browserSecret.done")}
            </Button.Label>
          </Button>
        </View>
      )}
      {error ? (
        <Typography.Paragraph type="body-xs" className="text-danger-text" accessibilityRole="alert">
          {t("mobile.chat.browserSecret.takeoverFailed")}
        </Typography.Paragraph>
      ) : null}
    </BrowserRequestCard>
  );
}

export function BrowserLocationCard({
  request,
  answer,
}: {
  request: BrowserPermissionRequestState;
  answer: (answer: BrowserPermissionAnswer) => Promise<void>;
}) {
  const { t } = useText();
  const muted = useThemeColor("muted");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<MobileTextKey | null>(null);
  const finish = async (allow: boolean, always = false) => {
    if (pending) return;
    setPending(true);
    setError(null);
    try {
      const result = await answerBrowserLocation(answer, request, allow, always);
      if (result === "unavailable") setError("mobile.browser.location.unavailable");
      void haptics.notification(result === "answered" ? "success" : "warning");
    } catch {
      void haptics.notification("error");
      setError("mobile.browser.location.answerFailed");
    } finally {
      setPending(false);
    }
  };
  return (
    <BrowserRequestCard
      icon={<MapPin color={String(muted)} size={14} />}
      title={t("mobile.browser.location.title", { site: browserPermissionSite(request.origin) })}
      body={t("mobile.browser.location.description")}
      busy={pending}
      onCancel={() => void finish(false)}
    >
      <View className="flex-row gap-2">
        <Button size="sm" variant="ghost" className="flex-1" isDisabled={pending} onPress={() => void finish(false)}>
          <Button.Label>{t("mobile.browser.location.block")}</Button.Label>
        </Button>
        <Button
          size="sm"
          variant="secondary"
          className="flex-1"
          isDisabled={pending}
          onPress={() => void finish(true, true)}
        >
          <Button.Label>{t("mobile.browser.location.allowAlways")}</Button.Label>
        </Button>
        <Button size="sm" className="flex-1 bg-action" isDisabled={pending} onPress={() => void finish(true)}>
          <Button.Label className="text-action-foreground">{t("mobile.browser.location.allow")}</Button.Label>
        </Button>
      </View>
      {error ? (
        <Typography.Paragraph type="body-xs" className="text-danger-text" accessibilityRole="alert">
          {t(error)}
        </Typography.Paragraph>
      ) : null}
    </BrowserRequestCard>
  );
}

export function asksForSecret(request: BrowserTakeoverRequest) {
  return Boolean(request.secret && !request.secret.requiresReload);
}

const BAR_INSET = 16;
const BAR_HEIGHT = 48;

export function BrowserSecretComposer({
  request,
  respond,
  bottomInset,
  liquidGlassAvailable,
  fallbackBackground,
  foreground,
  muted,
  action,
  actionForeground,
}: SecureComposerColors & {
  request: BrowserTakeoverRequest;
  respond: (input: RespondToBrowserSecretInput) => Promise<void>;
}) {
  const { t } = useText();
  const [value, setValue] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<MobileTextKey | null>(null);
  const password = request.secret?.method === "password";
  const digits = request.secret?.digits ?? 6;
  const title = password
    ? t("mobile.chat.browserSecret.password")
    : request.secret?.method === "authenticator"
      ? t("mobile.chat.browserSecret.authenticatorCode")
      : t("mobile.chat.browserSecret.oneTimeCode");
  const vaultSkip = request.vaultSkip
    ? request.vaultSkip === "no-secret" && !password
      ? t("mobile.chat.browserSecret.vaultSkip.noAuthenticatorKey")
      : t(VAULT_SKIP_TEXT[request.vaultSkip])
    : null;
  const ready = !pending && (password ? Boolean(value) : value.length === digits);
  const send = async (decision: "submit" | "cancel" | "takeover") => {
    if (pending) return;
    setPending(true);
    setError(null);
    const identity = { agentId: request.agentId, requestId: request.requestId };
    const input: RespondToBrowserSecretInput =
      decision === "submit" ? { ...identity, decision, secret: value } : { ...identity, decision };
    setValue("");
    try {
      await respond(input);
      void haptics.notification("success");
    } catch (cause) {
      void haptics.notification("error");
      setError(
        cause instanceof InactiveRequestError
          ? "mobile.chat.browserSecret.ended"
          : "mobile.chat.browserSecret.submitFailed",
      );
    } finally {
      if (input.decision === "submit") input.secret = "";
      setPending(false);
    }
  };
  return (
    <View>
      <BrowserRequestCard
        icon={<KeyRound color={String(muted)} size={14} />}
        title={title}
        body={t("mobile.chat.browserSecret.submitOnce", { origin: request.secret?.origin ?? "" })}
        busy={pending}
        onCancel={() => void send("cancel")}
      >
        {vaultSkip ? (
          <Typography.Paragraph type="body-xs" className="text-text-secondary">
            {vaultSkip}
          </Typography.Paragraph>
        ) : null}
        <Button
          size="sm"
          variant="ghost"
          className="self-start px-0"
          isDisabled={pending}
          onPress={() => void send("takeover")}
        >
          <Button.Label className="text-text-secondary">{t("mobile.chat.browserSecret.takeOver")}</Button.Label>
        </Button>
        {error ? (
          <Typography.Paragraph type="body-xs" className="text-danger-text" accessibilityRole="alert">
            {t(error)}
          </Typography.Paragraph>
        ) : null}
      </BrowserRequestCard>
      <SecureComposerBar
        label={title}
        value={value}
        onChangeText={(text) => setValue(password ? text : text.replace(/[^0-9]/gu, "").slice(0, digits))}
        ready={ready}
        pending={pending}
        onSubmit={() => void send("submit")}
        keyboardType={password ? "default" : "number-pad"}
        autoComplete={password ? "off" : "one-time-code"}
        maxLength={password ? 4096 : digits}
        bottomInset={bottomInset}
        liquidGlassAvailable={liquidGlassAvailable}
        fallbackBackground={fallbackBackground}
        foreground={foreground}
        muted={muted}
        action={action}
        actionForeground={actionForeground}
      />
    </View>
  );
}

interface SecureComposerColors {
  bottomInset: number;
  liquidGlassAvailable: boolean;
  fallbackBackground: ViewStyle["backgroundColor"];
  foreground: ViewStyle["backgroundColor"];
  muted: ViewStyle["backgroundColor"];
  action: ViewStyle["backgroundColor"];
  actionForeground: ViewStyle["backgroundColor"];
}

function SecureComposerBar({
  label,
  placeholder,
  value,
  onChangeText,
  ready,
  pending,
  onSubmit,
  keyboardType,
  autoComplete,
  maxLength,
  submitOnly,
  bottomInset,
  liquidGlassAvailable,
  fallbackBackground,
  foreground,
  muted,
  action,
  actionForeground,
}: SecureComposerColors & {
  label: string;
  placeholder?: string | undefined;
  value: string;
  onChangeText?: ((text: string) => void) | undefined;
  ready: boolean;
  pending: boolean;
  onSubmit: () => void;
  keyboardType: "default" | "number-pad";
  autoComplete: "off" | "one-time-code";
  maxLength: number;
  submitOnly?: boolean | undefined;
}) {
  const { t } = useText();
  const insets = useSafeAreaInsets();
  return (
    <View
      style={{
        paddingLeft: insets.left + BAR_INSET,
        paddingRight: insets.right + BAR_INSET,
        paddingTop: 8,
        paddingBottom: Math.max(bottomInset, 10),
      }}
    >
      <GlassView
        glassEffectStyle={liquidGlassAvailable ? "regular" : "none"}
        style={{
          backgroundColor: liquidGlassAvailable ? "transparent" : fallbackBackground,
          borderCurve: "continuous",
          borderRadius: BAR_HEIGHT / 2,
          height: BAR_HEIGHT,
          overflow: "hidden",
          flexDirection: "row",
          alignItems: "center",
          paddingLeft: submitOnly ? 8 : 16,
          paddingRight: 4,
          justifyContent: submitOnly ? "flex-end" : undefined,
        }}
      >
        {submitOnly ? (
          <Typography type="body-sm" className="min-w-0 flex-1 text-text-secondary" numberOfLines={1}>
            {placeholder ?? label}
          </Typography>
        ) : (
          <TextInput
            nativeID="chat-composer-input"
            accessibilityLabel={label}
            placeholder={placeholder ?? label}
            placeholderTextColor={String(muted)}
            {...selectionColorProps(foreground)}
            className="min-w-0 flex-1 font-sans text-foreground"
            style={{ fontSize: 16 }}
            secureTextEntry
            autoCorrect={false}
            autoCapitalize="none"
            keyboardType={keyboardType}
            autoComplete={autoComplete}
            maxLength={maxLength}
            value={value}
            editable={!pending}
            returnKeyType="send"
            onSubmitEditing={() => {
              if (ready) onSubmit();
            }}
            onChangeText={onChangeText}
          />
        )}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("mobile.chat.browserSecret.submit")}
          accessibilityState={{ disabled: !ready, busy: pending }}
          disabled={!ready}
          className="size-10 items-center justify-center rounded-full"
          style={{ backgroundColor: ready ? action : "transparent" }}
          onPress={onSubmit}
        >
          {pending ? (
            <Spinner size="sm" color={String(foreground)} />
          ) : (
            <ArrowUp color={String(ready ? actionForeground : muted)} size={21} />
          )}
        </Pressable>
      </GlassView>
    </View>
  );
}

export function QuestionSecretComposer({
  controller,
  ...colors
}: SecureComposerColors & { controller: QuestionPromptController }) {
  const { t } = useText();
  const label = markdownInlinePlainText(controller.question?.question ?? "");
  const value = controller.draft;
  const ready = !controller.disabled && Boolean(value.trim());
  return (
    <SecureComposerBar
      submitOnly
      label={label}
      placeholder={t("mobile.chat.question.secretSendHint")}
      value={value}
      ready={ready}
      pending={controller.pending}
      onSubmit={() => {
        if (ready) controller.answer([value.trim()]);
      }}
      keyboardType="default"
      autoComplete="off"
      maxLength={INPUT_LIMITS.promptAnswerText}
      {...colors}
    />
  );
}
