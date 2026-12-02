import {
  EXTENSION_SIGN_IN_PLATFORM_NAMES,
  type ExtensionSignInRequest,
  type ExtensionSignInSnooze,
  isExtensionSignInSnoozedForever,
} from "@openbot/contracts/extension-sign-in";
import type { MobileTextKey } from "@openbot/i18n/mobile";
import { type SkImage, Skia } from "@shopify/react-native-skia";
import { router, useLocalSearchParams } from "expo-router";
import { Button, Spinner, Typography } from "heroui-native";
import { useThemeColor } from "heroui-native/hooks";
import BellOff from "lucide-react-native/icons/bell-off";
import ChevronDown from "lucide-react-native/icons/chevron-down";
import CircleCheck from "lucide-react-native/icons/circle-check";
import CircleX from "lucide-react-native/icons/circle-x";
import Clock from "lucide-react-native/icons/clock";
import ShieldCheck from "lucide-react-native/icons/shield-check";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
  findNodeHandle,
  Pressable,
  useWindowDimensions,
  View,
  type ViewInstance,
} from "react-native";
import { useCSSVariable } from "uniwind";
import {
  answerExtensionSignIn,
  denyExtensionSignIn,
  isExtensionSignInClosed,
  turnOnExtensionSignIn,
} from "@/features/auth/api/extension-sign-in";
import { ResultWaveOverlay, type WaveRun } from "@/features/auth/components/extension-sign-in-wave";
import { useMobileSession } from "@/features/auth/context/mobile-session-context";
import {
  refreshExtensionSignInRequests,
  saveExtensionSignInSnooze,
  snoozeEndText,
  useExtensionSignInRequests,
  useExtensionSignInSheet,
} from "@/features/auth/model/extension-sign-in";
import { MenuView } from "@/shared/components/menu-view";
import { SheetScrollView } from "@/shared/components/sheet-scroll-view";
import { haptics } from "@/shared/lib/haptics";
import { useReducedMotion } from "@/shared/lib/motion";
import { useText } from "@/shared/lib/text";

const WAVE_MS = 1400;
const SHEET_DETENT = 0.85;
const HEADER_HEIGHT = 56;

type Step = "pending" | "checking" | "approved" | "blocked" | "failed" | "expired" | "snoozed";
type ResultStep = "approved" | "blocked" | "failed";

const TITLES: Record<Step, MobileTextKey> = {
  pending: "mobile.auth.extensionSignIn.pendingTitle",
  checking: "mobile.auth.extensionSignIn.pendingTitle",
  approved: "mobile.auth.extensionSignIn.approvedTitle",
  blocked: "mobile.auth.extensionSignIn.blockedTitle",
  failed: "mobile.auth.extensionSignIn.failedTitle",
  expired: "mobile.auth.extensionSignIn.expiredTitle",
  snoozed: "mobile.auth.extensionSignIn.snoozedTitle",
};

const SNOOZE_CHOICES: readonly { id: ExtensionSignInSnooze; label: MobileTextKey }[] = [
  { id: "1h", label: "mobile.auth.extensionSignIn.snooze1h" },
  { id: "8h", label: "mobile.auth.extensionSignIn.snooze8h" },
  { id: "24h", label: "mobile.auth.extensionSignIn.snooze24h" },
  { id: "off", label: "mobile.auth.extensionSignIn.snoozeOff" },
];

function isWaiting(step: Step): step is "pending" | "checking" {
  return step === "pending" || step === "checking";
}

function snapshotView(view: ViewInstance): Promise<SkImage | null> {
  const tag = findNodeHandle(view);
  if (!tag) return Promise.resolve(null);
  return Skia.Image.MakeImageFromViewTag(tag).catch(() => null);
}

function answeredElsewhere(request: ExtensionSignInRequest | null): boolean {
  return request !== null && request.expiresAt > Date.now();
}

function isNeutral(step: Step): boolean {
  return isWaiting(step) || step === "expired" || step === "snoozed";
}

function OutcomeIcon({ step }: { step: Step }) {
  const [success, successSoft, danger, dangerSoft, muted, control] = useCSSVariable([
    "--openbot-success-text",
    "--openbot-success-soft",
    "--openbot-danger-text",
    "--openbot-danger-soft",
    "--openbot-text-muted",
    "--openbot-bg-control",
  ]);
  const neutral = isNeutral(step);
  const good = step === "approved";
  const color = String(neutral ? muted : good ? success : danger);
  const background = String(neutral ? control : good ? successSoft : dangerSoft);
  const Icon =
    step === "expired" ? Clock : step === "snoozed" ? BellOff : neutral ? ShieldCheck : good ? CircleCheck : CircleX;
  return (
    <View className="size-14 items-center justify-center rounded-full" style={{ backgroundColor: background }}>
      <Icon color={color} size={28} strokeWidth={1.8} />
    </View>
  );
}

function SnoozeMenu({ disabled, onSnooze }: { disabled: boolean; onSnooze: (snooze: ExtensionSignInSnooze) => void }) {
  const { t } = useText();
  const foreground = String(useThemeColor("foreground"));
  return (
    <MenuView
      title={t("mobile.auth.extensionSignIn.snoozeMenuTitle")}
      actions={SNOOZE_CHOICES.map((choice) => ({ id: choice.id, title: t(choice.label) }))}
      onPressAction={({ nativeEvent }) => {
        const choice = SNOOZE_CHOICES.find((item) => item.id === nativeEvent.event);
        if (choice && !disabled) onSnooze(choice.id);
      }}
    >
      <View
        accessible
        accessibilityRole="button"
        accessibilityLabel={t("mobile.auth.extensionSignIn.snooze")}
        accessibilityState={{ disabled }}
        className="min-h-11 flex-row items-center gap-1.5 px-3"
        style={{ opacity: disabled ? 0.5 : 1 }}
      >
        <BellOff color={foreground} size={18} strokeWidth={1.9} />
        <Typography.Paragraph weight="semibold">{t("mobile.auth.extensionSignIn.snooze")}</Typography.Paragraph>
        <ChevronDown color={foreground} size={16} strokeWidth={1.9} />
      </View>
    </MenuView>
  );
}

function NumberTile({
  value,
  checking,
  disabled,
  tileRef,
  onPress,
}: {
  value: number;
  checking: boolean;
  disabled: boolean;
  tileRef: (view: ViewInstance | null) => void;
  onPress: () => void;
}) {
  const { t } = useText();
  return (
    <Pressable
      ref={tileRef}
      accessibilityRole="button"
      accessibilityLabel={t("mobile.auth.extensionSignIn.number", { value: String(value) })}
      accessibilityState={{ disabled, busy: checking }}
      disabled={disabled}
      onPress={onPress}
      className={[
        "h-24 flex-1 items-center justify-center rounded-grouped border bg-grouped active:opacity-70",
        checking ? "border-foreground" : "border-grouped-border",
      ].join(" ")}
    >
      {checking ? (
        <Spinner />
      ) : (
        <Typography className="font-semibold text-4xl" style={{ fontVariant: ["tabular-nums"] }}>
          {value}
        </Typography>
      )}
    </Pressable>
  );
}

function EmphasizedText({ text, part }: { text: string; part: string }) {
  const at = part ? text.indexOf(part) : -1;
  if (at < 0) return text;
  return (
    <>
      {text.slice(0, at)}
      <Typography.Paragraph className="font-semibold text-foreground">{part}</Typography.Paragraph>
      {text.slice(at + part.length)}
    </>
  );
}

export function ExtensionSignInScreen() {
  const { requestId = "" } = useLocalSearchParams<{ requestId?: string }>();
  const { session, handleSessionError } = useMobileSession();
  const { t, format, errorMessage } = useText();
  const requests = useExtensionSignInRequests();
  const listed = requests.data?.requests.find((item) => item.id === requestId) ?? null;
  const reduced = useReducedMotion();
  const [success, danger] = useThemeColor(["success", "danger"]);
  const [request, setRequest] = useState<ExtensionSignInRequest | null>(listed);
  const [step, setStep] = useState<Step>("pending");
  const [picked, setPicked] = useState<number | null>(null);
  const [snoozedUntil, setSnoozedUntil] = useState<number | null>(null);
  const [undoing, setUndoing] = useState(false);
  const [undoError, setUndoError] = useState<string | null>(null);
  const [run, setRun] = useState<WaveRun | null>(null);
  const { height: windowHeight } = useWindowDimensions();
  const bodyRef = useRef<ViewInstance>(null);
  const stepRef = useRef(step);
  stepRef.current = step;
  const tiles = useRef(new Map<number, ViewInstance>());
  const runs = useRef(0);
  const nextSteps = useRef(new Map<number, ResultStep>());

  useEffect(() => {
    useExtensionSignInSheet.setState({ requestId });
    return () => {
      if (useExtensionSignInSheet.getState().requestId === requestId) {
        useExtensionSignInSheet.setState({ requestId: null });
      }
    };
  }, [requestId]);

  const showStep = useCallback(
    (next: Step) => {
      setStep(next);
      AccessibilityInfo.announceForAccessibility(t(TITLES[next]));
    },
    [t],
  );

  const expire = useCallback(() => {
    if (stepRef.current !== "pending") return;
    nextSteps.current.clear();
    setRun(null);
    showStep("expired");
  }, [showStep]);

  useEffect(() => {
    if (listed) {
      setRequest((current) => current ?? listed);
      return;
    }
    if (!requests.data) return;
    if (stepRef.current === "pending" && answeredElsewhere(request)) {
      router.back();
      return;
    }
    expire();
  }, [listed, requests.data, request, expire]);

  useEffect(() => {
    if (step !== "pending" || !request) return;
    const timer = setTimeout(() => void refreshExtensionSignInRequests(), Math.max(0, request.expiresAt - Date.now()));
    return () => clearTimeout(timer);
  }, [step, request]);

  const showWaveResult = useCallback((id: number) => {
    const next = nextSteps.current.get(id);
    nextSteps.current.delete(id);
    if (next) setStep(next);
  }, []);

  const endWave = useCallback((id: number) => {
    setRun((current) => (current?.id === id ? null : current));
  }, []);

  const tileCenter = useCallback((value: number | null) => {
    const body = bodyRef.current;
    const tile = value === null ? undefined : tiles.current.get(value);
    if (!body || !tile) return Promise.resolve(null);
    return new Promise<{ x: number; y: number } | null>((resolve) => {
      tile.measureLayout(
        body,
        (x, y, width, height) => resolve({ x: x + width / 2, y: y + height / 2 }),
        () => resolve(null),
      );
    });
  }, []);

  const settle = useCallback(
    async (next: ResultStep, origin: number | null) => {
      const body = bodyRef.current;
      void haptics.notification(next === "approved" ? "success" : "error");
      AccessibilityInfo.announceForAccessibility(t(TITLES[next]));
      if (reduced || !body) {
        setStep(next);
        return;
      }
      const size = await new Promise<{ width: number; height: number }>((resolve) =>
        body.measure((_x, _y, width, height) => resolve({ width, height })),
      );
      const center = (await tileCenter(origin)) ?? { x: size.width / 2, y: 0 };
      const image = await snapshotView(body);
      if (!image) {
        setStep(next);
        return;
      }
      runs.current += 1;
      nextSteps.current.set(runs.current, next);
      setRun({
        id: runs.current,
        image,
        center,
        width: size.width,
        height: size.height,
        tint: String(next === "approved" ? success : danger),
      });
    },
    [danger, reduced, success, t, tileCenter],
  );

  const startChecking = () => {
    stepRef.current = "checking";
    setStep("checking");
  };

  const failed = (error: unknown, origin: number | null) => {
    if (session) handleSessionError(error, session);
    if (isExtensionSignInClosed(error)) {
      if (answeredElsewhere(request)) {
        router.back();
        return;
      }
      void haptics.notification("warning");
      showStep("expired");
      return;
    }
    void settle("failed", origin);
  };

  const answer = async (value: number) => {
    if (stepRef.current !== "pending" || !session || !request) return;
    void haptics.selection();
    setPicked(value);
    startChecking();
    try {
      const result = await answerExtensionSignIn(session, request.id, value);
      void refreshExtensionSignInRequests();
      void settle(result.status, value);
    } catch (error) {
      failed(error, value);
    }
  };

  const deny = async () => {
    if (stepRef.current !== "pending" || !session || !request) return;
    setPicked(null);
    startChecking();
    try {
      await denyExtensionSignIn(session, request.id, null);
      void refreshExtensionSignInRequests();
      router.back();
    } catch (error) {
      if (isExtensionSignInClosed(error)) {
        router.back();
        return;
      }
      failed(error, null);
    }
  };

  const snooze = async (choice: ExtensionSignInSnooze) => {
    if (stepRef.current !== "pending" || !session || !request) return;
    setPicked(null);
    startChecking();
    try {
      const denial = await denyExtensionSignIn(session, request.id, choice);
      saveExtensionSignInSnooze(denial.snoozedUntil);
      void refreshExtensionSignInRequests();
      setSnoozedUntil(denial.snoozedUntil);
      void haptics.notification("warning");
      showStep("snoozed");
    } catch (error) {
      failed(error, null);
    }
  };

  const undo = async () => {
    if (!session || undoing) return;
    setUndoing(true);
    setUndoError(null);
    try {
      await turnOnExtensionSignIn(session);
      saveExtensionSignInSnooze(null);
      void refreshExtensionSignInRequests();
      router.back();
    } catch (error) {
      handleSessionError(error, session);
      setUndoError(errorMessage(error, t("mobile.settings.profile.extensionSignIn.failed")));
      void haptics.notification("error");
    } finally {
      setUndoing(false);
    }
  };

  const retry = () => {
    nextSteps.current.clear();
    setRun(null);
    setPicked(null);
    if (requests.data && !listed) {
      showStep("expired");
      return;
    }
    stepRef.current = "pending";
    setStep("pending");
    void refreshExtensionSignInRequests();
  };

  const email = session?.user.email ?? "";
  const platform = request ? EXTENSION_SIGN_IN_PLATFORM_NAMES[request.platform] : null;
  const pendingBody = platform
    ? t("mobile.auth.extensionSignIn.pendingBody", { platform, email })
    : t("mobile.auth.extensionSignIn.pendingBodyUnknown", { email });
  const snoozedBody =
    snoozedUntil !== null && !isExtensionSignInSnoozedForever(snoozedUntil)
      ? t("mobile.auth.extensionSignIn.snoozedBody", { time: snoozeEndText(format, snoozedUntil) })
      : t("mobile.auth.extensionSignIn.snoozedBodyOff");
  const bodies: Record<Exclude<Step, "pending" | "checking">, string> = {
    approved: t("mobile.auth.extensionSignIn.approvedBody", { email }),
    blocked: t("mobile.auth.extensionSignIn.blockedBody"),
    failed: t("mobile.auth.extensionSignIn.failedBody"),
    expired: t("mobile.auth.extensionSignIn.expiredBody"),
    snoozed: snoozedBody,
  };
  const waiting = isWaiting(step);
  return (
    <View className="flex-1 bg-sheet">
      <SheetScrollView>
        <View
          ref={bodyRef}
          collapsable={false}
          className="gap-6 bg-sheet px-4 pt-5 pb-safe-offset-40"
          style={{ minHeight: Math.round(windowHeight * SHEET_DETENT - HEADER_HEIGHT) }}
        >
          <View className="items-center gap-3">
            <OutcomeIcon step={step} />
            <Typography.Heading type="h3" align="center">
              {t(TITLES[step])}
            </Typography.Heading>
            <Typography.Paragraph align="center" className="text-text-secondary">
              {isWaiting(step) ? <EmphasizedText text={pendingBody} part={email} /> : bodies[step]}
            </Typography.Paragraph>
          </View>
          {waiting && request ? (
            <View className="gap-3">
              <View className="flex-row gap-3">
                {request.choices.map((value) => (
                  <NumberTile
                    key={value}
                    value={value}
                    checking={step === "checking" && picked === value}
                    disabled={step !== "pending"}
                    tileRef={(view) => {
                      if (view) tiles.current.set(value, view);
                      else tiles.current.delete(value);
                    }}
                    onPress={() => void answer(value)}
                  />
                ))}
              </View>
              <View className="flex-row items-center justify-between">
                <SnoozeMenu disabled={step !== "pending"} onSnooze={(choice) => void snooze(choice)} />
                <Button variant="ghost" isDisabled={step !== "pending"} onPress={() => void deny()}>
                  <Button.Label>{t("mobile.auth.extensionSignIn.deny")}</Button.Label>
                </Button>
              </View>
            </View>
          ) : null}
          {step === "snoozed" ? (
            <View className="gap-2">
              <Button variant="secondary" isDisabled={undoing} onPress={() => void undo()}>
                {undoing ? <Spinner /> : <Button.Label>{t("mobile.auth.extensionSignIn.undo")}</Button.Label>}
              </Button>
              {undoError ? (
                <Typography.Paragraph accessibilityRole="alert" align="center" className="text-danger-text">
                  {undoError}
                </Typography.Paragraph>
              ) : null}
            </View>
          ) : null}
          {step === "failed" ? (
            <Button variant="secondary" onPress={retry}>
              <Button.Label>{t("common.tryAgain")}</Button.Label>
            </Button>
          ) : null}
          {run ? (
            <ResultWaveOverlay key={run.id} run={run} durationMs={WAVE_MS} onReady={showWaveResult} onEnd={endWave} />
          ) : null}
        </View>
      </SheetScrollView>
    </View>
  );
}
