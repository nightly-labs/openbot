import { CameraView, type CameraViewProps, useCameraPermissions } from "expo-camera";
import { Stack } from "expo-router";
import { useIsFocused } from "expo-router/react-navigation";
import { StatusBar } from "expo-status-bar";
import { Alert, Button, Card, Spinner, Surface, Typography } from "heroui-native";
import { useThemeColor } from "heroui-native/hooks";
import ScanLine from "lucide-react-native/icons/scan-line";
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { AppState, StyleSheet, useWindowDimensions, View } from "react-native";

import Animated, {
  FadeIn,
  FadeOut,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { mobileAnalytics } from "@/features/analytics/mobile-analytics";
import { PermissionNeededView } from "@/shared/components/states/state-views";
import { haptics } from "@/shared/lib/haptics";
import { useReducedMotion } from "@/shared/lib/motion";
import { isAndroid, isIOS } from "@/shared/lib/platform";
import { showPermissionSheet } from "@/shared/lib/state-feedback";
import { useText } from "@/shared/lib/text";
import { ScanAgainButton } from "./scan-again-button";
import { SIGN_IN_EASE_OUT } from "./sign-in-motion";

type ScanState =
  | { status: "idle" }
  | { status: "connecting" }
  | { status: "error"; source: "camera" | "connection"; message: string };

export type ScannerMode = "pending" | "permission" | "camera";
export type ScanStatus = ScanState["status"];
const CAMERA_BACKDROP = "radial-gradient(90% 60% at 50% 46%, #2c2a30 0%, #121114 70%)";
const QR_SCANNER_SETTINGS: CameraViewProps["barcodeScannerSettings"] = { barcodeTypes: ["qr"] };

function ScannerStatus({
  pairing,
  scanState,
  onRetry,
}: {
  pairing: boolean;
  scanState: ScanState;
  onRetry: () => void;
}) {
  const { t } = useText();
  const [foreground, accent] = useThemeColor(["foreground", "accent"]);

  if (scanState.status === "error") {
    return (
      <Card variant="default" className="gap-4 rounded-3xl p-4">
        <Alert status="danger">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>
              {pairing ? t("mobile.auth.scanner.connectFailed") : t("mobile.auth.scanner.codeFailed")}
            </Alert.Title>
            <Alert.Description selectable>{scanState.message}</Alert.Description>
          </Alert.Content>
        </Alert>
        <Button size="md" variant="secondary" onPress={onRetry}>
          <Button.Label>{t("mobile.auth.scanner.scanAgain")}</Button.Label>
        </Button>
      </Card>
    );
  }

  return (
    <Card variant="default" className="rounded-3xl p-4">
      <Card.Body className="flex-row items-center gap-3">
        <Surface variant="tertiary" className="size-11 items-center justify-center rounded-2xl p-0">
          {scanState.status === "connecting" ? (
            <Spinner size="sm" color={accent} />
          ) : (
            <ScanLine size={22} color={foreground} />
          )}
        </Surface>
        <View className="min-w-0 flex-1 gap-0.5">
          <Card.Title className="font-sans text-body font-semibold">
            {scanState.status === "connecting"
              ? pairing
                ? t("mobile.auth.scanner.connecting")
                : t("mobile.auth.scanner.readingInvitation")
              : pairing
                ? t("mobile.auth.scanner.scanDesktop")
                : t("mobile.auth.scanner.scanInvitation")}
          </Card.Title>
          <Card.Description className="font-sans text-caption">
            {scanState.status === "connecting"
              ? pairing
                ? t("mobile.auth.scanner.verifying")
                : t("mobile.auth.scanner.checkingServer")
              : t("mobile.auth.scanner.keepCentered")}
          </Card.Description>
        </View>
      </Card.Body>
    </Card>
  );
}

function ScannerPill({ pairing, scanState, onRetry }: { pairing: boolean; scanState: ScanState; onRetry: () => void }) {
  const { t } = useText();
  const text =
    scanState.status === "error"
      ? scanState.message
      : scanState.status === "connecting"
        ? pairing
          ? t("mobile.auth.scanner.connecting")
          : t("mobile.auth.scanner.readingInvitation")
        : t("mobile.auth.scanner.keepCentered");
  return (
    <View className="items-center gap-3">
      <Animated.View
        key={`${scanState.status}-${text}`}
        entering={FadeIn.duration(220).easing(SIGN_IN_EASE_OUT)}
        exiting={FadeOut.duration(120)}
        accessibilityLiveRegion="polite"
        className="max-w-full flex-row items-center gap-2.5 rounded-full px-4 py-3"
        style={{ backgroundColor: "rgba(20,20,22,0.55)", borderCurve: "continuous" }}
      >
        {scanState.status === "connecting" ? <Spinner size="sm" color="#ffffff" /> : null}
        <Typography.Paragraph type="body-sm" align="center" className="shrink text-white">
          {text}
        </Typography.Paragraph>
      </Animated.View>
      {scanState.status === "error" ? (
        <Animated.View entering={FadeIn.duration(220).delay(80)} exiting={FadeOut.duration(120)}>
          <ScanAgainButton label={t("mobile.auth.scanner.scanAgain")} onPress={onRetry} />
        </Animated.View>
      ) : null}
    </View>
  );
}

function ScannerCamera({
  onBarcodeScanned,
  onCameraReady,
  onMountError,
}: Pick<CameraViewProps, "onBarcodeScanned" | "onCameraReady" | "onMountError">) {
  const opacity = useSharedValue(0);
  const previewStyle = useAnimatedStyle(() => ({ opacity: opacity.get() }));

  return (
    <Animated.View style={[StyleSheet.absoluteFill, previewStyle]}>
      <CameraView
        style={StyleSheet.absoluteFill}
        facing="back"
        barcodeScannerSettings={QR_SCANNER_SETTINGS}
        onBarcodeScanned={onBarcodeScanned}
        onMountError={onMountError}
        onCameraReady={() => {
          opacity.set(onCameraReady ? 1 : withTiming(1, { duration: 200, reduceMotion: ReduceMotion.System }));
          onCameraReady?.();
        }}
      />
    </Animated.View>
  );
}

export function QrScanner({
  onScan,
  pairing = true,
  embedded: inSheet = false,
  immersive = false,
  scanEnabled = true,
  onModeChange,
  onStatusChange,
  renderOverlay,
}: {
  onScan: (data: string) => Promise<void>;
  pairing?: boolean;
  embedded?: boolean;
  immersive?: boolean;
  scanEnabled?: boolean;
  onModeChange?: (mode: ScannerMode) => void;
  onStatusChange?: (status: ScanStatus) => void;
  renderOverlay?: (camera: boolean) => ReactNode;
}) {
  const embedded = inSheet || immersive;
  const { t, errorMessage } = useText();
  const insets = useSafeAreaInsets();
  const sideLeft = inSheet ? 0 : insets.left;
  const sideRight = inSheet ? 0 : insets.right;
  const scanLocked = useRef(false);
  const completed = useRef(false);
  const scanPending = useRef(false);
  useEffect(() => {
    if (!pairing) return;
    const scope = mobileAnalytics.scope();
    scope.track("mobile_pairing_action", { action: "scanner_opened", entry_point: "qr", result: "succeeded" });
    return () => {
      if (!completed.current && !scanPending.current)
        scope.track("mobile_pairing_action", { action: "cancel", entry_point: "qr", result: "cancelled" });
    };
  }, [pairing]);
  const [cameraAttempt, setCameraAttempt] = useState(0);
  const focused = useIsFocused();
  const [foreground, setForeground] = useState(AppState.currentState === "active");
  const [permission, requestPermission, getPermission] = useCameraPermissions();
  const [scanState, setScanState] = useState<ScanState>({ status: "idle" });
  const foregroundColor = useThemeColor("foreground");
  const { width: windowWidth } = useWindowDimensions();
  const reducedMotion = useReducedMotion();
  const connecting = useSharedValue(0);
  const isConnecting = scanState.status === "connecting";
  useEffect(() => {
    connecting.set(
      withTiming(isConnecting ? 1 : 0, {
        duration: 220,
        easing: SIGN_IN_EASE_OUT,
        reduceMotion: ReduceMotion.Never,
      }),
    );
  }, [connecting, isConnecting]);
  const frameStyle = useAnimatedStyle(() => ({
    opacity: 1 - connecting.get(),
    transform: [{ scale: reducedMotion ? 1 : 1 - connecting.get() * 0.04 }],
  }));
  const statusStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: reducedMotion ? 0 : -16 * connecting.get() }],
  }));
  const controlsStyle = useAnimatedStyle(() => ({
    opacity: 1 - connecting.get(),
    transform: [{ translateY: reducedMotion ? 0 : -8 * connecting.get() }],
  }));
  const scannerFrameSize = Math.min(windowWidth - 80, 280);
  const cameraLive = focused && foreground;
  const cameraKey = `${cameraAttempt}-${cameraLive}`;
  const [readyFor, setReadyFor] = useState<string | null>(null);
  if (!cameraLive && readyFor !== null) setReadyFor(null);
  const previewReady = readyFor === cameraKey;
  const mode: ScannerMode = !permission
    ? "pending"
    : !permission.granted
      ? "permission"
      : previewReady
        ? "camera"
        : "pending";
  useEffect(() => {
    onModeChange?.(mode);
  }, [mode, onModeChange]);
  useEffect(() => {
    onStatusChange?.(scanState.status);
  }, [onStatusChange, scanState.status]);
  useEffect(() => {
    let previousState = AppState.currentState;
    const subscription = AppState.addEventListener("change", (state) => {
      const returnedToForeground = state === "active" && previousState !== "active";
      previousState = state;
      setForeground(state === "active");
      if (returnedToForeground && !permission?.granted) void getPermission();
    });

    return () => subscription.remove();
  }, [getPermission, permission?.granted]);

  const permissionHandled = useRef(false);
  const cameraReason = pairing ? t("mobile.auth.camera.pairingReason") : t("mobile.auth.camera.invitationReason");
  const askCamera = useCallback(() => {
    if (!permission || permission.granted) return;
    const reason = cameraReason;
    if (!permission.canAskAgain) {
      showPermissionSheet("camera", reason);
      return;
    }
    const scope = mobileAnalytics.scope();
    void requestPermission()
      .then(
        (response) => response.granted,
        () => false,
      )
      .then((granted) => {
        if (pairing)
          scope.track("mobile_pairing_action", {
            action: "camera_permission",
            entry_point: "qr",
            result: granted ? "succeeded" : "failed",
            ...(granted ? {} : { failure_code: "permission_denied" }),
          });
        if (!granted) showPermissionSheet("camera", reason);
      });
  }, [cameraReason, pairing, permission, requestPermission]);
  useEffect(() => {
    if (!permission || permission.granted || permissionHandled.current) return;
    permissionHandled.current = true;
    askCamera();
  }, [askCamera, permission]);

  async function connect(data: string): Promise<void> {
    if (!scanEnabled || scanLocked.current) return;
    scanLocked.current = true;
    scanPending.current = true;
    setScanState({ status: "connecting" });
    try {
      await onScan(data);
      completed.current = true;
      void haptics.notification("success");
    } catch (error) {
      void haptics.notification("error");
      setScanState({
        status: "error",
        source: "connection",
        message: errorMessage(error, t("mobile.auth.scanner.connectFallback")),
      });
    } finally {
      scanPending.current = false;
    }
  }

  function retry() {
    if (scanState.status === "error" && scanState.source === "camera") {
      setCameraAttempt((attempt) => attempt + 1);
    }
    scanLocked.current = false;
    setScanState({ status: "idle" });
  }

  if (!permission) {
    return (
      <>
        {!embedded ? <Stack.Screen options={{ headerTintColor: foregroundColor }} /> : null}
        <View className="flex-1 items-center justify-center bg-background">{renderOverlay?.(false)}</View>
      </>
    );
  }

  if (!permission.granted) {
    return (
      <>
        {!embedded ? <Stack.Screen options={{ headerTintColor: foregroundColor }} /> : null}
        <View className="flex-1 bg-background" style={{ paddingLeft: sideLeft, paddingRight: sideRight }}>
          <PermissionNeededView
            permission="camera"
            message={cameraReason}
            canAskAgain={permission.canAskAgain}
            onAsk={askCamera}
          />
        </View>
        {renderOverlay?.(false)}
      </>
    );
  }

  return (
    <>
      {!embedded ? (
        <Stack.Screen
          options={{
            headerTransparent: isIOS,
            headerStyle: isAndroid ? { backgroundColor: "#000000" } : undefined,
            headerTintColor: "#ffffff",
          }}
        />
      ) : null}
      {!embedded ? <StatusBar style="light" /> : null}
      <View
        className={immersive ? "flex-1 bg-black" : embedded ? "flex-1 bg-sheet" : "flex-1 bg-black"}
        style={immersive ? { experimental_backgroundImage: CAMERA_BACKDROP } : undefined}
      >
        {cameraLive ? (
          <ScannerCamera
            key={cameraAttempt}
            onCameraReady={() => {
              setReadyFor(cameraKey);
            }}
            onMountError={() => {
              setScanState({ status: "error", source: "camera", message: t("mobile.auth.scanner.cameraFailed") });
              setReadyFor(cameraKey);
            }}
            onBarcodeScanned={({ data }) => void connect(data)}
          />
        ) : null}

        {immersive ? null : (
          <Animated.View
            pointerEvents="none"
            style={frameStyle}
            className="absolute inset-0 items-center justify-center px-10 pb-24"
          >
            <View
              className="rounded-[28px] border-2 border-white"
              style={{ borderCurve: "continuous", height: scannerFrameSize, width: scannerFrameSize }}
            />
          </Animated.View>
        )}

        {immersive ? (
          <View className="absolute items-center" style={{ bottom: "19%", left: sideLeft + 24, right: sideRight + 24 }}>
            {previewReady ? (
              <Animated.View entering={FadeIn.duration(200).delay(reducedMotion ? 0 : 650)}>
                <ScannerPill pairing={pairing} scanState={scanState} onRetry={retry} />
              </Animated.View>
            ) : null}
          </View>
        ) : (
          <Animated.View
            style={[statusStyle, { left: sideLeft + (embedded ? 16 : 20), right: sideRight + (embedded ? 16 : 20) }]}
            className={embedded ? "absolute bottom-4" : "absolute bottom-safe-offset-5"}
          >
            <ScannerStatus pairing={pairing} scanState={scanState} onRetry={retry} />
          </Animated.View>
        )}
        <Animated.View
          pointerEvents={isConnecting ? "none" : "box-none"}
          accessibilityElementsHidden={isConnecting}
          importantForAccessibility={isConnecting ? "no-hide-descendants" : "auto"}
          style={[StyleSheet.absoluteFill, controlsStyle]}
        >
          {renderOverlay?.(true)}
        </Animated.View>
      </View>
    </>
  );
}
