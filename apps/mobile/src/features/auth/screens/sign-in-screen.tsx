import { router } from "expo-router";
import { useIsFocused } from "expo-router/react-navigation";
import { Typography } from "heroui-native";
import { useThemeColor } from "heroui-native/hooks";
import type { LucideIcon } from "lucide-react-native";
import X from "lucide-react-native/icons/x";
import { useCallback, useContext, useEffect, useRef, useState } from "react";
import {
  AppState,
  BackHandler,
  Keyboard,
  Pressable,
  ScrollView,
  StyleSheet,
  type TextInputInstance,
  View,
} from "react-native";
import { useReanimatedKeyboardAnimation } from "react-native-keyboard-controller";
import Animated, {
  FadeIn,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { mobileAnalytics } from "@/features/analytics/mobile-analytics";
import { type MobileSession, redeemMobileConnectUrl } from "@/features/auth/api/mobile-auth";
import type { EmailCodeInputHandle } from "@/features/auth/components/email-code-input";
import { QrScanner, type ScannerMode, type ScanStatus } from "@/features/auth/components/qr-scanner";
import { SessionEndedSheet } from "@/features/auth/components/session-ended-sheet";
import {
  PANE_ENTER_DELAY_MS,
  PANE_SIDE_ENTER_DELAY_MS,
  type PaneDirection,
  paneExit,
  SIGN_IN_EASE_MOVE,
} from "@/features/auth/components/sign-in-motion";
import { CodePane, EmailPane, HELP_MOVE, OptionsPane, type PaneMotion } from "@/features/auth/components/sign-in-panes";
import { useMobileSession } from "@/features/auth/context/mobile-session-context";
import { type SignInStep, useEmailSignIn } from "@/features/auth/model/use-email-sign-in";
import { BLOUB_MOVE_MS } from "@/shared/components/bloub-stage/bloub-look";
import { useBloubStage, useBloubStageRequest } from "@/shared/components/bloub-stage/bloub-stage-context";
import {
  BLOUB_PRIORITY,
  type BloubMood,
  type BloubStageRequest,
} from "@/shared/components/bloub-stage/bloub-stage-store";
import { useReducedMotion } from "@/shared/lib/motion";
import { useText } from "@/shared/lib/text";
import { SPLASH_HANDOFF_DEADLINE_MS, SplashContentReadyContext } from "@/shared/lib/use-splash-gate";

const COLUMN_MAX_WIDTH = 420;
const SIDE_MARGIN = 24;
const PANE_GAP = 40;
const COMPACT_HEADER = 146;
const FORM_GAP = 26;
const OPTIONS_HEADER_SHARE = 0.5;
const MIN_OPTIONS_HEADER = 150;
const KEYBOARD_GAP = 24;
const MIN_LIFTED_HEADER = 64;
const EMAIL_FOCUS_MS = 380;
const SAD_MS = 1100;
const DONE_HOLD_MS = 900;
const SCANNER_RELEASE_MS = 400;

export interface SignInNotice {
  icon: LucideIcon;
  title: string;
  description: string;
  cancelLabel: string;
  onCancel: () => void;
}

function SignInNoticeBanner({ notice }: { notice: SignInNotice }) {
  const [foreground, muted] = useThemeColor(["foreground", "muted"]);
  const Icon = notice.icon;
  return (
    <View className="flex-row items-start gap-3 rounded-grouped bg-grouped py-3 pr-2 pl-3">
      <View className="size-9 items-center justify-center rounded-full bg-background">
        <Icon size={18} color={foreground} />
      </View>
      <View accessible accessibilityRole="summary" className="min-w-0 flex-1 gap-0.5 py-0.5">
        <Typography.Paragraph className="font-medium">{notice.title}</Typography.Paragraph>
        <Typography.Paragraph type="body-sm" className="text-grouped-secondary">
          {notice.description}
        </Typography.Paragraph>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={notice.cancelLabel}
        hitSlop={8}
        onPress={notice.onCancel}
        className="size-8 items-center justify-center rounded-full"
        style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
      >
        <X size={18} color={muted} />
      </Pressable>
    </View>
  );
}

type PaneKey = SignInStep | "none";

function enterFrom(from: PaneKey, to: PaneKey): PaneDirection {
  if (from === "email" && to === "code") return "right";
  if (from === "code" && to === "email") return "left";
  return "vertical";
}

function exitTo(from: PaneKey, to: PaneKey): PaneDirection {
  if (from === "email" && to === "code") return "left";
  if (from === "code" && to === "email") return "right";
  return "vertical";
}

interface ScanState {
  mode: ScannerMode;
  status: ScanStatus;
}

export function SignInScreen({ notice }: { notice?: SignInNotice }) {
  const { t } = useText();
  const reportContentReady = useContext(SplashContentReadyContext);
  const insets = useSafeAreaInsets();
  const isFocused = useIsFocused();
  const reduced = useReducedMotion();
  const { connect } = useMobileSession();
  const { lift, look } = useBloubStage();
  const [viewport, setViewport] = useState({ width: 0, height: 0 });

  const [finished, setFinished] = useState<MobileSession | null>(null);
  const connectRef = useRef(connect);
  connectRef.current = connect;
  useEffect(() => {
    if (!finished) return;
    let attached = false;
    const attach = () => {
      if (attached) return;
      attached = true;
      connectRef.current(finished);
    };
    const hold = AppState.currentState !== "active" ? 0 : reduced ? DONE_HOLD_MS / 2 : BLOUB_MOVE_MS + DONE_HOLD_MS;
    const timer = setTimeout(attach, hold);
    return () => {
      clearTimeout(timer);
      attach();
    };
  }, [finished, reduced]);

  const signIn = useEmailSignIn({ connect: setFinished, reduced });
  const { step } = signIn;
  const emailInput = useRef<TextInputInstance>(null);
  const codeInput = useRef<EmailCodeInputHandle>(null);

  const [scan, setScan] = useState<ScanState | null>(null);
  const [scannerMounted, setScannerMounted] = useState(false);
  useEffect(() => {
    if (scan || !scannerMounted) return;
    const timer = setTimeout(() => setScannerMounted(false), SCANNER_RELEASE_MS);
    return () => clearTimeout(timer);
  }, [scan, scannerMounted]);
  const scanBusy = scan?.status === "connecting";
  const openScanner = useCallback(() => {
    Keyboard.dismiss();
    setScan({ mode: "pending", status: "idle" });
    setScannerMounted(true);
  }, []);
  const closeScanner = useCallback(() => {
    setScan((current) => (current?.status === "connecting" ? current : null));
  }, []);
  const onModeChange = useCallback(
    (mode: ScannerMode) => setScan((current) => (current && current.mode !== mode ? { ...current, mode } : current)),
    [],
  );
  const onStatusChange = useCallback(
    (status: ScanStatus) =>
      setScan((current) => (current && current.status !== status ? { ...current, status } : current)),
    [],
  );

  const [sad, setSad] = useState(false);
  useEffect(() => {
    if (signIn.rejection === 0) return;
    setSad(true);
    const timer = setTimeout(() => setSad(false), SAD_MS);
    return () => clearTimeout(timer);
  }, [signIn.rejection]);

  const [optionsHeight, setOptionsHeight] = useState(0);
  const [helpHeight, setHelpHeight] = useState(0);
  const [helpOpen, setHelpOpen] = useState(false);
  const safeWidth = viewport.width - insets.left - insets.right;
  const columnWidth = Math.max(0, Math.min(COLUMN_MAX_WIDTH, safeWidth - 2 * SIDE_MARGIN));
  const columnLeft = insets.left + (safeWidth - columnWidth) / 2;
  const closedHeight = optionsHeight - helpHeight;
  const bottomPad = Math.max(insets.bottom + 8, 24);
  const minOptionsTop = insets.top + MIN_OPTIONS_HEADER + PANE_GAP;
  const maxOptionsTop = Math.round(viewport.height * OPTIONS_HEADER_SHARE) + PANE_GAP;
  const optionsTop = Math.max(minOptionsTop, Math.min(maxOptionsTop, viewport.height - bottomPad - closedHeight));
  const measured = viewport.height > 0 && optionsHeight > 0;
  const optionsBottom = optionsTop - PANE_GAP - (helpOpen ? helpHeight : 0);
  const compactBottom = insets.top + COMPACT_HEADER;
  const formTop = compactBottom + FORM_GAP;
  const helpShift = useSharedValue(0);
  const staticShift = useSharedValue(0);
  useEffect(() => {
    const shift = helpOpen ? helpHeight : 0;
    helpShift.set(reduced ? shift : withTiming(shift, HELP_MOVE));
  }, [helpHeight, helpOpen, helpShift, reduced]);
  useEffect(() => {
    if (step !== "options") setHelpOpen(false);
  }, [step]);

  useEffect(() => {
    if (measured) {
      reportContentReady();
      return;
    }
    const deadline = setTimeout(reportContentReady, SPLASH_HANDOFF_DEADLINE_MS);
    return () => clearTimeout(deadline);
  }, [measured, reportContentReady]);

  const close = {
    icon: "close" as const,
    label: t("mobile.auth.closeScanner"),
    onPress: closeScanner,
    disabled: scanBusy,
  };
  const formMood: BloubMood = signIn.verified
    ? "happy"
    : signIn.sending || signIn.verifying
      ? "think"
      : sad
        ? "sad"
        : "down";
  const request: BloubStageRequest | null = !isFocused
    ? null
    : finished
      ? {
          shape: { kind: "cover" },
          mood: "happy",
          caption: { title: t("mobile.auth.done.title"), text: t("mobile.auth.done.body") },
          loader: true,
        }
      : scan
        ? scan.mode === "camera"
          ? { shape: { kind: "clear" }, mood: scanBusy ? "found" : "frame", back: close }
          : scan.mode === "permission"
            ? { shape: { kind: "header", bottom: compactBottom }, mood: "down", back: close }
            : { shape: { kind: "cover" }, mood: "think", back: close }
        : scannerMounted
          ? // The block covers the camera again before it moves to the header, so the camera never
            { shape: { kind: "cover" }, mood: "idle" }
          : step === "options"
            ? { shape: measured ? { kind: "header", bottom: optionsBottom } : { kind: "cover" }, mood: "idle" }
            : {
                shape: { kind: "header", bottom: compactBottom },
                mood: formMood,
                back: {
                  icon: "back",
                  label: t("common.back"),
                  onPress: signIn.back,
                  disabled: signIn.sending || signIn.verifying || signIn.verified,
                },
              };
  const active = useBloubStageRequest(request, BLOUB_PRIORITY.screen);
  const [revealed, setRevealed] = useState(false);
  useEffect(() => {
    if (active) setRevealed(true);
  }, [active]);

  const emailLength = signIn.email.length;
  const codeLength = signIn.code.length;
  const looking = !finished && !scan;
  useEffect(() => {
    if (!looking || step === "options") look(0, 0);
    else if (step === "email") look(-16 + Math.min(emailLength, 26) * 1.25, 9);
    else look(-22 + Math.min(codeLength, 7) * 6.4, 9);
  }, [codeLength, emailLength, look, looking, step]);

  const target: PaneKey = !revealed || finished || scan || scannerMounted ? "none" : step;
  const [pane, setPane] = useState<{ key: PaneKey; from: PaneDirection }>({ key: "none", from: "vertical" });
  useEffect(() => {
    if (pane.key !== target) setPane({ key: target, from: enterFrom(pane.key, target) });
  }, [pane.key, target]);
  const exit = paneExit(exitTo(pane.key, target), reduced);
  const motion: PaneMotion = {
    from: pane.from,
    startMs: pane.from === "vertical" ? PANE_ENTER_DELAY_MS : PANE_SIDE_ENTER_DELAY_MS,
    reduced,
  };

  useEffect(() => {
    if (pane.key !== "email") return;
    const timer = setTimeout(
      () => emailInput.current?.focus(),
      pane.from === "vertical" && !reduced ? EMAIL_FOCUS_MS : 0,
    );
    return () => clearTimeout(timer);
  }, [pane.from, pane.key, reduced]);
  useEffect(() => {
    if (pane.key === "code" && signIn.challenge && !signIn.needsNewCode) codeInput.current?.focus();
  }, [pane.key, signIn.challenge, signIn.needsNewCode]);

  const [formHeight, setFormHeight] = useState(0);
  const formStep = pane.key === "email" || pane.key === "code";
  const formBottom = useSharedValue(0);
  useEffect(() => {
    const bottom = formStep && formHeight > 0 ? formTop + formHeight : 0;
    formBottom.set(
      reduced || formBottom.get() === 0 ? bottom : withTiming(bottom, { duration: 300, easing: SIGN_IN_EASE_MOVE }),
    );
  }, [formBottom, formHeight, formStep, formTop, reduced]);
  const { height: keyboardHeight } = useReanimatedKeyboardAnimation();
  const viewportHeight = viewport.height;
  const maxLift = Math.max(0, compactBottom - insets.top - MIN_LIFTED_HEADER);
  useAnimatedReaction(
    () => {
      const bottom = formBottom.get();
      if (bottom <= 0) return 0;
      const overlap = bottom + KEYBOARD_GAP - (viewportHeight - Math.abs(keyboardHeight.get()));
      return Math.min(maxLift, Math.max(0, overlap));
    },
    (value) => lift.set(value),
  );
  useEffect(() => () => lift.set(0), [lift]);
  const liftStyle = useAnimatedStyle(() => ({ transform: [{ translateY: -lift.get() }] }));

  const back = useRef(signIn.back);
  back.current = signIn.back;
  const scanning = scan !== null;
  useEffect(() => {
    if (!scanning && step === "options") return;
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      if (scanning) closeScanner();
      else back.current();
      return true;
    });
    return () => subscription.remove();
  }, [closeScanner, scanning, step]);

  const overflow = optionsTop + closedHeight + bottomPad > viewport.height;
  const contentHeight = Math.max(viewport.height, pane.key === "options" ? optionsTop + closedHeight + bottomPad : 0);
  const noticeBanner = notice ? <SignInNoticeBanner notice={notice} /> : null;
  const column = { position: "absolute" as const, left: columnLeft, width: columnWidth };

  return (
    <View
      className="flex-1 bg-background"
      onLayout={({ nativeEvent: { layout } }) => setViewport({ width: layout.width, height: layout.height })}
    >
      {columnWidth > 0 ? (
        <View
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={[column, { top: 0, opacity: 0 }]}
        >
          <OptionsPane
            motion={null}
            notice={noticeBanner}
            helpOpen={false}
            helpShift={staticShift}
            onToggleHelp={() => undefined}
            onScan={() => undefined}
            onEmail={() => undefined}
            onServer={() => undefined}
            onLayout={setOptionsHeight}
            onHelpLayout={setHelpHeight}
            reduced={reduced}
          />
        </View>
      ) : null}
      <ScrollView
        style={StyleSheet.absoluteFill}
        contentContainerStyle={{ height: contentHeight }}
        scrollEnabled={pane.key === "options" && overflow}
        keyboardShouldPersistTaps="handled"
        contentInsetAdjustmentBehavior="never"
        bounces={false}
        showsVerticalScrollIndicator={false}
      >
        {pane.key === "options" ? (
          <Animated.View key="options" exiting={exit} style={[column, { top: optionsTop }]}>
            <OptionsPane
              motion={motion}
              notice={noticeBanner}
              helpOpen={helpOpen}
              helpShift={helpShift}
              onToggleHelp={() => setHelpOpen((open) => !open)}
              onScan={openScanner}
              onEmail={signIn.openEmail}
              onServer={() => {
                Keyboard.dismiss();
                router.push("/direct-server");
              }}
              reduced={reduced}
            />
          </Animated.View>
        ) : null}
        {pane.key === "email" ? (
          <Animated.View key="email" exiting={exit} style={[column, { top: formTop }]}>
            <Animated.View style={liftStyle}>
              <EmailPane
                signIn={signIn}
                motion={motion}
                emailInput={emailInput}
                onScanInstead={openScanner}
                onLayout={setFormHeight}
                reduced={reduced}
              />
            </Animated.View>
          </Animated.View>
        ) : null}
        {pane.key === "code" ? (
          <Animated.View key="code" exiting={exit} style={[column, { top: formTop }]}>
            <Animated.View style={liftStyle}>
              <CodePane
                signIn={signIn}
                motion={motion}
                codeInput={codeInput}
                onLayout={setFormHeight}
                reduced={reduced}
              />
            </Animated.View>
          </Animated.View>
        ) : null}
      </ScrollView>
      {scannerMounted ? (
        <View style={StyleSheet.absoluteFill} pointerEvents={scan ? "box-none" : "none"}>
          <QrScanner
            immersive
            scanEnabled={scan?.mode === "camera" && !finished}
            onModeChange={onModeChange}
            onStatusChange={onStatusChange}
            renderOverlay={(camera) =>
              camera && scan?.mode === "camera" && !finished ? (
                <Animated.View
                  entering={FadeIn.duration(200).delay(reduced ? 0 : 650)}
                  pointerEvents="none"
                  className="absolute items-center"
                  style={{ top: insets.top + 15, left: insets.left + 64, right: insets.right + 64 }}
                >
                  <Typography.Paragraph align="center" className="font-semibold text-white">
                    {t("mobile.auth.scanner.scanDesktop")}
                  </Typography.Paragraph>
                </Animated.View>
              ) : null
            }
            onScan={async (data) => {
              const session = await mobileAnalytics.operation(
                "mobile_pairing_action",
                { action: "redeem", entry_point: "qr" },
                () => redeemMobileConnectUrl(data),
              );
              setFinished(session);
            }}
          />
        </View>
      ) : null}
      {isFocused ? <SessionEndedSheet /> : null}
    </View>
  );
}
