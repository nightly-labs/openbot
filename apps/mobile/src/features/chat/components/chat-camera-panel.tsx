import {
  type CameraControlChange,
  type CameraControlPicker,
  type CameraRange,
  type CameraType,
  CameraView,
  type DocumentDetection,
  type FlashMode,
} from "expo-camera";
import { GlassView } from "expo-glass-effect";
import { Typography } from "heroui-native";
import type { LucideIcon } from "lucide-react-native";
import Check from "lucide-react-native/icons/check";
import ChevronLeft from "lucide-react-native/icons/chevron-left";
import Ellipsis from "lucide-react-native/icons/ellipsis";
import Sun from "lucide-react-native/icons/sun";
import { useEffect, useMemo, useRef, useState } from "react";
import { Alert, Platform, StyleSheet, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  cubicBezier,
  ReduceMotion,
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { type MenuAction, MenuView } from "@/shared/components/menu-view";
import { haptics } from "@/shared/lib/haptics";
import { useReducedMotion } from "@/shared/lib/motion";
import { useText } from "@/shared/lib/text";
import { MIRROR_IN_RTL } from "@/shared/lib/text-direction";
import { saveAutoScan, useCameraPreferences } from "../model/camera-preferences";
import { cropToPreview } from "../model/crop-to-preview";
import { liveDocumentScanAvailable, type ScannedPage, straightenPage } from "../model/document-scanner";
import { CAMERA_DIAL_CUT, CameraDial, exposureScale, zoomScale } from "./camera-dial";
import { CameraDocumentOutline } from "./camera-document-outline";
import { ChatGlassButton } from "./chat-glass-icon-button";
import { useAutoPageCapture } from "./use-auto-page-capture";

const PREVIEW_FADE = 180;
const PREVIEW_EASING = cubicBezier(0.23, 1, 0.32, 1);
const CONTROL = 48;
const SHUTTER = 72;
const SHUTTER_FACE = 58;
const EDGE = 16;
const HANDLE_ZONE = 28;
const DONE_HEIGHT = 36;
const RESIZE_STEP = 64;
const CONTROL_FALLBACK = "rgba(0, 0, 0, 0.55)";
const RESIZE = { duration: 280, dampingRatio: 1, reduceMotion: ReduceMotion.System };

function clampHeight(value: number, min: number, max: number) {
  "worklet";
  return Math.min(max, Math.max(min, value));
}

function CameraControl({
  disabled,
  icon: Icon,
  label,
  liquidGlassAvailable,
  onPress,
}: {
  disabled?: boolean;
  icon: LucideIcon;
  label: string;
  liquidGlassAvailable: boolean;
  onPress: () => void;
}) {
  return (
    <ChatGlassButton
      accessibilityLabel={label}
      colorScheme="dark"
      disabled={disabled}
      fallbackBackground={CONTROL_FALLBACK}
      height={CONTROL}
      width={CONTROL}
      liquidGlassAvailable={liquidGlassAvailable}
      onPress={onPress}
    >
      <Icon color="white" size={22} style={Icon === ChevronLeft ? MIRROR_IN_RTL : undefined} />
    </ChatGlassButton>
  );
}

function ResizeHandle({
  height,
  initialHeight,
  maxHeight,
  minHeight,
  onResizeEnd,
}: {
  height: SharedValue<number>;
  initialHeight: number;
  maxHeight: number;
  minHeight: number;
  onResizeEnd: (height: number) => void;
}) {
  const { t, format } = useText();
  const start = useSharedValue(0);
  const [share, setShare] = useState(initialHeight / maxHeight);

  function settle(value: number) {
    setShare(value / maxHeight);
    onResizeEnd(value);
  }

  function nudge(step: number) {
    const next = clampHeight(height.get() + step, minHeight, maxHeight);
    height.set(withSpring(next, RESIZE));
    void haptics.selection();
    settle(next);
  }

  const pan = Gesture.Pan()
    .activeOffsetY([-3, 3])
    .onBegin(() => {
      start.set(height.get());
    })
    .onUpdate((event) => {
      height.set(clampHeight(start.get() - event.translationY, minHeight, maxHeight));
    })
    .onEnd(() => {
      scheduleOnRN(haptics.selection);
      scheduleOnRN(settle, height.get());
    });

  return (
    <GestureDetector gesture={pan}>
      <View
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={t("mobile.chat.camera.size")}
        accessibilityValue={{ text: format.percent(share, { maximumFractionDigits: 0 }) }}
        accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
        onAccessibilityAction={({ nativeEvent }) => {
          if (nativeEvent.actionName === "increment") nudge(RESIZE_STEP);
          if (nativeEvent.actionName === "decrement") nudge(-RESIZE_STEP);
        }}
        hitSlop={{ top: 8 }}
        style={{ position: "absolute", top: 0, left: 64, right: 64, height: HANDLE_ZONE, alignItems: "center" }}
      >
        <View className="rounded-full bg-white/75" style={{ marginTop: 8, width: 40, height: 5 }} />
      </View>
    </GestureDetector>
  );
}

export function ChatCameraContent({
  initialHeight,
  liquidGlassAvailable,
  maxHeight,
  minHeight,
  onBusyChange,
  onCancel,
  onCaptured,
  onResizeEnd,
  onScan,
  onScanned,
  onScanPagesChange,
  pageRoom,
  previewHeight,
  restoredPages,
}: {
  initialHeight: number;
  liquidGlassAvailable: boolean;
  maxHeight: number;
  minHeight: number;
  onBusyChange: (busy: boolean) => void;
  onCancel: () => void;
  onCaptured: (uri: string) => void;
  onResizeEnd: (height: number) => void;
  onScan?: () => void;
  onScanned: (pages: ScannedPage[]) => void;
  onScanPagesChange: (pages: ScannedPage[]) => void;
  pageRoom: number;
  previewHeight: SharedValue<number>;
  restoredPages: ScannedPage[];
}) {
  const camera = useRef<CameraView>(null);
  const busyRef = useRef(false);
  const mounted = useRef(true);
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);
  const [facing, setFacing] = useState<CameraType>("back");
  const [flash, setFlash] = useState<FlashMode>("off");
  const [zoomFactor, setZoomFactor] = useState(1);
  const [exposureBias, setExposureBias] = useState(0);
  const [dialShowsExposure, setDialShowsExposure] = useState(false);
  const [range, setRange] = useState<CameraRange | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [scanning, setScanning] = useState(restoredPages.length > 0);
  const [pages, setPages] = useState<ScannedPage[]>(restoredPages);
  const [corners, setCorners] = useState<number[][]>([]);
  const pageOutline = useRef<number[][] | undefined>(undefined);
  const previewWidth = useRef(0);
  const autoScan = useCameraPreferences((state) => state.autoScan);
  const reduceMotion = useReducedMotion();
  const { t, format, sourceText } = useText();
  const autoPage = useAutoPageCapture(() => void capture());
  const zoom = useMemo(() => (range ? zoomScale(range) : null), [range]);
  const exposure = useMemo(() => (range ? exposureScale(range) : null), [range]);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  useEffect(() => {
    onScanPagesChange(pages);
  }, [onScanPagesChange, pages]);
  const previewStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: (maxHeight - previewHeight.get()) / 2 }],
  }));
  const controlsStyle = useAnimatedStyle(() => ({ height: previewHeight.get() }));

  async function capture() {
    if (!ready || busyRef.current || !camera.current || (scanning && pages.length >= pageRoom)) return;
    busyRef.current = true;
    setBusy(true);
    onBusyChange(true);
    setError(null);
    try {
      const outline = pageOutline.current;
      const area = { width: previewWidth.current, height: maxHeight, visibleHeight: previewHeight.get() };
      const photo = await camera.current.takePictureAsync({ quality: 1 });
      if (!mounted.current) return;
      if (!photo?.uri) throw new Error(t("mobile.chat.camera.captureFailed"));
      if (scanning) {
        const page = await straightenPage(photo.uri, outline).catch(() => ({
          uri: photo.uri,
          source: photo.uri,
          outline: null,
        }));
        if (!mounted.current) return;
        void haptics.notification("success");
        setPages((current) => [...current, page]);
        return;
      }
      const picture = await cropToPreview(photo.uri, area);
      if (!mounted.current) return;
      busyRef.current = false;
      setBusy(false);
      onBusyChange(false);
      void haptics.notification("success");
      onCaptured(picture);
    } catch (cause) {
      void haptics.notification("error");
      if (mounted.current)
        setError(cause instanceof Error ? sourceText(cause.message) : t("mobile.chat.camera.captureFailed"));
    } finally {
      busyRef.current = false;
      if (mounted.current) setBusy(false);
      onBusyChange(false);
    }
  }

  function switchFacing() {
    void haptics.selection();
    setReady(false);
    setError(null);
    setZoomFactor(1);
    setRange(null);
    setFacing((current) => (current === "back" ? "front" : "back"));
  }

  const menu: MenuAction[] = [];
  if (scanning)
    menu.push({
      id: "pageCapture",
      title: t("mobile.chat.camera.pageCapture"),
      displayInline: true,
      subactions: [
        { id: "autoScan", title: t("mobile.chat.camera.captureAuto"), state: autoScan ? "on" : "off" },
        { id: "manualScan", title: t("mobile.chat.camera.captureManual"), state: autoScan ? "off" : "on" },
      ],
    });
  else if (onScan || liveDocumentScanAvailable)
    menu.push({ id: "scan", title: t("mobile.chat.camera.scan"), image: "doc.viewfinder" });
  if (exposure)
    menu.push({
      id: "exposure",
      title: t("mobile.chat.camera.exposure"),
      image: "sun.max",
      state: dialShowsExposure ? "on" : "off",
    });
  if (facing === "back")
    menu.push({
      id: "flash",
      title: flash === "on" ? t("mobile.chat.camera.flashOff") : t("mobile.chat.camera.flashOn"),
      image: flash === "on" ? "bolt.slash" : "bolt",
    });
  if (!scanning) menu.push({ id: "switch", title: t("mobile.chat.camera.switch"), image: "camera.rotate" });

  const cameraControls = useMemo(() => {
    if (Platform.OS !== "ios") return undefined;
    const pickers: CameraControlPicker[] = [];
    if (liveDocumentScanAvailable) {
      pickers.push({
        id: "mode",
        title: t("mobile.chat.camera.captureMode"),
        symbol: "camera.viewfinder",
        options: [t("mobile.chat.camera.modePhoto"), t("mobile.chat.camera.modeScan")],
        selected: scanning ? 1 : 0,
      });
      pickers.push({
        id: "pageCapture",
        title: t("mobile.chat.camera.pageCapture"),
        symbol: "doc.viewfinder",
        options: [t("mobile.chat.camera.captureAuto"), t("mobile.chat.camera.captureManual")],
        selected: autoScan ? 0 : 1,
      });
    }
    if (facing === "back")
      pickers.push({
        id: "flash",
        title: t("mobile.chat.camera.flash"),
        symbol: "bolt",
        options: [t("mobile.chat.camera.flashModeOff"), t("mobile.chat.camera.flashModeOn")],
        selected: flash === "on" ? 1 : 0,
      });
    return pickers;
  }, [autoScan, facing, flash, scanning, t]);

  const zoomText = (value: number) =>
    t("mobile.chat.camera.zoomFactor", {
      factor: format.number(value, { maximumFractionDigits: value < 10 ? 1 : 0 }),
    });
  const exposureText = (value: number) =>
    format.number(value, { signDisplay: "exceptZero", minimumFractionDigits: 1, maximumFractionDigits: 1 });

  function chooseAutoScan(next: boolean) {
    void haptics.selection();
    autoPage.reset();
    void saveAutoScan(next).catch(() => undefined);
  }

  function detectDocument({ corners: next, quad }: DocumentDetection) {
    setCorners((current) => (current.length === 0 && next.length === 0 ? current : next));
    pageOutline.current = quad.length === 4 ? quad : undefined;
    if (scanning && autoScan) autoPage.track(next, ready && !busyRef.current && pages.length < pageRoom);
  }

  function changeFromCameraControl(change: CameraControlChange) {
    if (change.zoomFactor !== undefined) setZoomFactor(change.zoomFactor);
    if (change.exposureBias !== undefined) setExposureBias(change.exposureBias);
    if (change.pickerId === "mode") {
      if (change.pickerIndex === 1 && !scanning) startScan();
      if (change.pickerIndex === 0 && scanning) leaveScan();
    }
    if (change.pickerId === "pageCapture") chooseAutoScan(change.pickerIndex === 0);
    if (change.pickerId === "flash") setFlash(change.pickerIndex === 1 ? "on" : "off");
  }

  function startScan() {
    void haptics.impact("soft");
    if (!liveDocumentScanAvailable) {
      onScan?.();
      return;
    }
    if (facing !== "back") switchFacing();
    setPages([]);
    setCorners([]);
    pageOutline.current = undefined;
    autoPage.reset();
    setScanning(true);
  }

  function stopScan() {
    setScanning(false);
    setPages([]);
    setCorners([]);
    pageOutline.current = undefined;
    autoPage.reset();
  }

  function leaveScan() {
    void haptics.impact("soft");
    if (pages.length === 0) {
      stopScan();
      return;
    }
    Alert.alert(t("mobile.chat.camera.scanDiscardTitle"), t("mobile.chat.camera.scanDiscardBody"), [
      { text: t("common.cancel"), style: "cancel" },
      { text: t("mobile.chat.camera.scanDiscard"), style: "destructive", onPress: stopScan },
    ]);
  }

  function chooseMenu(id: string) {
    if (busyRef.current) return;
    if (id === "scan") startScan();
    else if (id === "autoScan") chooseAutoScan(true);
    else if (id === "manualScan") chooseAutoScan(false);
    else if (id === "exposure") {
      void haptics.selection();
      setDialShowsExposure((current) => !current);
    } else if (id === "flash") {
      void haptics.selection();
      setFlash((current) => (current === "on" ? "off" : "on"));
    } else if (id === "switch") switchFacing();
  }

  const scanStatus = !autoScan
    ? t("mobile.chat.camera.scan")
    : autoPage.waitingForNextPage
      ? t("mobile.chat.camera.scanNextPage")
      : corners.length === 4
        ? t("mobile.chat.camera.scanHoldStill")
        : t("mobile.chat.camera.scanFindPage");
  const dialDisabled = !ready || busy;

  return (
    <>
      <Animated.View
        onLayout={(event) => {
          previewWidth.current = event.nativeEvent.layout.width;
        }}
        style={[
          {
            position: "absolute",
            left: 0,
            right: 0,
            bottom: 0,
            height: maxHeight,
            opacity: ready ? 1 : 0,
            transitionProperty: "opacity",
            transitionDuration: reduceMotion ? 0 : PREVIEW_FADE,
            transitionTimingFunction: PREVIEW_EASING,
          },
          previewStyle,
        ]}
      >
        <CameraView
          key={facing}
          ref={camera}
          style={StyleSheet.absoluteFill}
          facing={facing}
          flash={facing === "back" ? flash : "off"}
          zoomFactor={zoomFactor}
          exposureBias={exposureBias}
          onCameraRangeChanged={setRange}
          cameraControls={cameraControls}
          onCameraControlChanged={changeFromCameraControl}
          captureButton={ready}
          onCaptureButton={() => void capture()}
          documentDetection={scanning}
          onDocumentDetected={detectDocument}
          mode="picture"
          onCameraReady={() => setReady(true)}
          onMountError={() => {
            setReady(false);
            setError(t("mobile.chat.camera.startFailed"));
          }}
        />
        {scanning ? <CameraDocumentOutline corners={corners} /> : null}
      </Animated.View>
      <Animated.View
        pointerEvents="box-none"
        style={[{ position: "absolute", left: 0, right: 0, bottom: 0 }, controlsStyle]}
      >
        <ResizeHandle
          height={previewHeight}
          initialHeight={initialHeight}
          maxHeight={maxHeight}
          minHeight={minHeight}
          onResizeEnd={onResizeEnd}
        />
        {scanning && !error ? (
          <View
            pointerEvents="none"
            className="absolute items-center justify-center"
            style={{ top: HANDLE_ZONE, left: 96, right: 96, height: DONE_HEIGHT }}
          >
            <View accessibilityLiveRegion="polite" className="rounded-full bg-black/55 px-3 py-1">
              <Typography.Paragraph numberOfLines={1} className="font-sans text-sm font-semibold text-white">
                {scanStatus}
              </Typography.Paragraph>
            </View>
          </View>
        ) : null}
        {scanning ? (
          <View pointerEvents="box-none" className="absolute right-4" style={{ top: HANDLE_ZONE }}>
            <ChatGlassButton
              accessibilityLabel={t("mobile.chat.camera.scanDone")}
              accessibilityValue={{ text: format.number(pages.length) }}
              className="flex-1 flex-row items-center justify-center gap-1"
              colorScheme="dark"
              disabled={busy || pages.length === 0}
              fallbackBackground={CONTROL_FALLBACK}
              height={DONE_HEIGHT}
              width={64}
              liquidGlassAvailable={liquidGlassAvailable}
              onPress={() => {
                void haptics.notification("success");
                onScanned(pages);
              }}
            >
              <Check color="white" size={15} />
              <Typography.Paragraph className="font-sans text-sm font-semibold text-white">
                {format.number(pages.length)}
              </Typography.Paragraph>
            </ChatGlassButton>
          </View>
        ) : null}
        {error ? (
          <View
            className="absolute inset-x-4 rounded-2xl bg-black/70 p-3"
            style={{ top: scanning ? HANDLE_ZONE + DONE_HEIGHT + 8 : HANDLE_ZONE }}
          >
            <Typography.Paragraph accessibilityRole="alert" className="text-white">
              {error}
            </Typography.Paragraph>
          </View>
        ) : null}
        {zoom ? (
          <View
            pointerEvents="box-none"
            className="absolute inset-x-0 items-center"
            style={{ bottom: EDGE + SHUTTER / 2 + CAMERA_DIAL_CUT }}
          >
            {dialShowsExposure && exposure ? (
              <CameraDial
                key={`exposure-${facing}`}
                accessibilityLabel={t("mobile.chat.camera.exposure")}
                describeValue={(value) => t("mobile.chat.camera.exposureValue", { value: exposureText(value) })}
                disabled={dialDisabled}
                formatLabel={(value) => format.number(value, { signDisplay: "exceptZero" })}
                formatValue={exposureText}
                icon={Sun}
                onChange={setExposureBias}
                onPillPress={() => setDialShowsExposure(false)}
                scale={exposure}
                value={exposureBias}
              />
            ) : (
              <CameraDial
                key={`zoom-${facing}`}
                accessibilityLabel={t("mobile.chat.camera.zoom")}
                describeValue={zoomText}
                disabled={dialDisabled}
                formatLabel={zoomText}
                formatValue={zoomText}
                onChange={setZoomFactor}
                onPillPress={exposure ? () => setDialShowsExposure(true) : undefined}
                scale={zoom}
                value={zoomFactor}
              />
            )}
          </View>
        ) : null}
        <View
          pointerEvents="box-none"
          className="absolute inset-x-4 flex-row items-center justify-between"
          style={{ bottom: EDGE }}
        >
          <CameraControl
            icon={ChevronLeft}
            label={scanning ? t("mobile.chat.camera.scanLeave") : t("mobile.chat.camera.close")}
            disabled={busy}
            liquidGlassAvailable={liquidGlassAvailable}
            onPress={() => {
              if (scanning) {
                leaveScan();
                return;
              }
              void haptics.impact("soft");
              onCancel();
            }}
          />
          <ChatGlassButton
            accessibilityLabel={t("mobile.chat.camera.takePhoto")}
            colorScheme="dark"
            disabled={!ready || busy || (scanning && pages.length >= pageRoom)}
            fallbackBackground={CONTROL_FALLBACK}
            height={SHUTTER}
            width={SHUTTER}
            liquidGlassAvailable={liquidGlassAvailable}
            onPress={() => void capture()}
          >
            <View className="rounded-full bg-white" style={{ width: SHUTTER_FACE, height: SHUTTER_FACE }} />
          </ChatGlassButton>
          <MenuView
            actions={menu}
            onPressAction={({ nativeEvent }) => chooseMenu(nativeEvent.event)}
            style={{ width: CONTROL, height: CONTROL }}
          >
            <GlassView
              glassEffectStyle={liquidGlassAvailable ? "regular" : "none"}
              colorScheme="dark"
              isInteractive={liquidGlassAvailable}
              style={{
                width: CONTROL,
                height: CONTROL,
                borderRadius: CONTROL / 2,
                overflow: "hidden",
                backgroundColor: liquidGlassAvailable ? "transparent" : CONTROL_FALLBACK,
              }}
            >
              <View
                accessible
                accessibilityRole="button"
                accessibilityLabel={t("mobile.chat.camera.moreControls")}
                className="flex-1 items-center justify-center"
              >
                <Ellipsis color="white" size={22} />
              </View>
            </GlassView>
          </MenuView>
        </View>
      </Animated.View>
    </>
  );
}
