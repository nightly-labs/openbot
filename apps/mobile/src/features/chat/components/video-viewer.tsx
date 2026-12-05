import { type GlassColorScheme, GlassView } from "expo-glass-effect";
import { Image } from "expo-image";
import { StatusBar } from "expo-status-bar";
import { useVideoPlayer, type VideoPlayer, type VideoSize, type VideoThumbnail, VideoView } from "expo-video";
import { Spinner, Typography } from "heroui-native";
import { useThemeColor } from "heroui-native/hooks";
import Check from "lucide-react-native/icons/check";
import Download from "lucide-react-native/icons/download";
import Pause from "lucide-react-native/icons/pause";
import Play from "lucide-react-native/icons/play";
import RotateCcw from "lucide-react-native/icons/rotate-ccw";
import RotateCw from "lucide-react-native/icons/rotate-cw";
import Share from "lucide-react-native/icons/share";
import VideoOff from "lucide-react-native/icons/video-off";
import Volume1 from "lucide-react-native/icons/volume-1";
import Volume2 from "lucide-react-native/icons/volume-2";
import VolumeX from "lucide-react-native/icons/volume-x";
import X from "lucide-react-native/icons/x";
import ZoomOut from "lucide-react-native/icons/zoom-out";
import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import {
  AccessibilityInfo,
  Modal,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
  type ViewStyle,
} from "react-native";
import { Gesture, GestureDetector, GestureHandlerRootView } from "react-native-gesture-handler";
import Animated, {
  type AnimatedRef,
  type CSSTransitionProperties,
  cancelAnimation,
  cubicBezier,
  measure,
  type SharedValue,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withDecay,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { SafeAreaProvider, useSafeAreaInsets } from "react-native-safe-area-context";
import { scheduleOnRN, scheduleOnUI } from "react-native-worklets";
import { ScopedTheme } from "uniwind";
import { haptics } from "@/shared/lib/haptics";
import { useReducedMotion } from "@/shared/lib/motion";
import { useText } from "@/shared/lib/text";
import { useLiquidGlass } from "@/shared/lib/use-liquid-glass";
import { clamp } from "@/shared/lib/worklet-math";
import type { ImageDimensions } from "../model/image-dimensions";
import {
  dragFade,
  dragScale,
  fitWithin,
  focalTranslation,
  lerp,
  lerpRect,
  panBound,
  type Rect,
  rubberBandClamp,
  shouldDismiss,
} from "../model/image-viewer-geometry";
import { ChatGlassButton, ChatGlassIconButton, ChatGlassLabel } from "./chat-glass-icon-button";
import { restoreMediaPlaybackAudio } from "./media-playback-audio";
import { useVideoProgress, VideoSeekBar } from "./video-seek-bar";
import { VideoVolumeSlider } from "./video-volume-slider";

const OPEN_SPRING = { damping: 30, stiffness: 260, mass: 1 } as const;
const CLOSE_SPRING = { damping: 32, stiffness: 300, mass: 1, overshootClamping: true } as const;
const SETTLE_SPRING = { damping: 34, stiffness: 320, mass: 1 } as const;
const MAX_SCALE = 5;
const DOUBLE_TAP_SCALE = 2.5;
const ZOOMED = 1.01;
const ARRIVED = 0.85;
const CHROME_HIDE_MS = 3_000;
const END_SLACK = 0.25;
const SKIP_SECONDS = 5;
const PLAY_SIZE = 72;
const SKIP_SIZE = 56;
const SIDE_WIDTH = 56;
const BAR_HEIGHT = 48;
const VOLUME_SLIDER_HEIGHT = 136;
const EXPAND: CSSTransitionProperties = {
  transitionProperty: ["height", "opacity"],
  transitionDuration: 220,
  transitionTimingFunction: cubicBezier(0.23, 1, 0.32, 1),
};
const SPEEDS = [1, 1.5, 2, 0.5] as const;
const UNKNOWN_SIZE = { width: 16, height: 9 } as const;
const PHASE_OPENING = 0;
const PHASE_OPEN = 1;
const PHASE_CLOSING = 2;
const MODE_NONE = 0;
const MODE_PAN = 1;
const MODE_DISMISS = 2;

type Speed = (typeof SPEEDS)[number];

interface VideoViewerProps {
  uri: string;
  name: string;
  size: ImageDimensions | null;
  poster: VideoThumbnail | null;
  origin: AnimatedRef | null;
  originRadius: number;
  hiddenSource: SharedValue<boolean>;
  busy: boolean;
  onShare: () => void;
  onSave: () => Promise<boolean>;
  onDismissed: () => void;
}

export function VideoViewer(props: VideoViewerProps) {
  const presented = useSharedValue(false);
  const backPresses = useSharedValue(0);
  return (
    <Modal
      visible
      transparent
      animationType="none"
      statusBarTranslucent
      navigationBarTranslucent
      onShow={() => presented.set(true)}
      onRequestClose={() => backPresses.set(backPresses.get() + 1)}
    >
      <GestureHandlerRootView style={{ flex: 1 }}>
        <SafeAreaProvider>
          <ScopedTheme theme="dark">
            <VideoViewerContent {...props} presented={presented} backPresses={backPresses} />
          </ScopedTheme>
        </SafeAreaProvider>
      </GestureHandlerRootView>
    </Modal>
  );
}

interface PlaybackState {
  playing: boolean;
  loading: boolean;
  failed: boolean;
  muted: boolean;
  volumeLevel: number;
  duration: number;
  size: VideoSize | null;
}

function samePlayback(a: PlaybackState, b: PlaybackState) {
  return (
    a.playing === b.playing &&
    a.loading === b.loading &&
    a.failed === b.failed &&
    a.muted === b.muted &&
    a.volumeLevel === b.volumeLevel &&
    a.duration === b.duration &&
    a.size === b.size
  );
}

function volumeLevel(volume: number) {
  if (volume <= 0) return 0;
  return volume < 0.5 ? 1 : 2;
}

function knownSize(size: VideoSize | null | undefined) {
  return size && size.width > 0 && size.height > 0 ? size : null;
}

function usePlaybackState(player: VideoPlayer) {
  const [state, setState] = useState<PlaybackState>(() => ({
    playing: player.playing,
    loading: player.status === "loading",
    failed: player.status === "error",
    muted: player.muted,
    volumeLevel: volumeLevel(player.volume),
    duration: player.duration,
    size: knownSize(player.videoTrack?.size),
  }));
  useEffect(() => {
    const update = (next: Partial<PlaybackState>) =>
      setState((current) => {
        const merged = { ...current, ...next };
        return samePlayback(current, merged) ? current : merged;
      });
    const subscriptions = [
      player.addListener("playingChange", ({ isPlaying }) => update({ playing: isPlaying })),
      player.addListener("statusChange", ({ status }) =>
        update({ loading: status === "loading", failed: status === "error" }),
      ),
      player.addListener("mutedChange", ({ muted }) => update({ muted })),
      player.addListener("volumeChange", ({ volume }) => update({ volumeLevel: volumeLevel(volume) })),
      player.addListener("sourceLoad", ({ duration, availableVideoTracks }) => {
        const size = knownSize(availableVideoTracks[0]?.size);
        update(size ? { duration, size } : { duration });
      }),
      player.addListener("videoTrackChange", ({ videoTrack }) => {
        const size = knownSize(videoTrack?.size);
        if (size) update({ size });
      }),
    ];
    return () => {
      for (const subscription of subscriptions) subscription.remove();
    };
  }, [player]);
  return state;
}

function useScreenReader() {
  const [enabled, setEnabled] = useState(false);
  useEffect(() => {
    let active = true;
    void AccessibilityInfo.isScreenReaderEnabled().then((value) => {
      if (active) setEnabled(value);
    });
    const subscription = AccessibilityInfo.addEventListener("screenReaderChanged", setEnabled);
    return () => {
      active = false;
      subscription.remove();
    };
  }, []);
  return enabled;
}

function VideoViewerContent({
  presented,
  backPresses,
  uri,
  name,
  size,
  poster,
  origin: originRef,
  originRadius,
  hiddenSource,
  busy,
  onShare,
  onSave,
  onDismissed,
}: VideoViewerProps & { presented: SharedValue<boolean>; backPresses: SharedValue<number> }) {
  const window = useWindowDimensions();
  const [stage, setStage] = useState<{ width: number; height: number } | null>(null);
  const W = stage?.width ?? window.width;
  const H = stage?.height ?? window.height;
  const insets = useSafeAreaInsets();
  const text = useText();
  const { t, format } = text;
  const reduced = useReducedMotion();
  const liquidGlassAvailable = useLiquidGlass();
  const screenReader = useScreenReader();
  const [foreground, fallbackBackground] = useThemeColor(["foreground", "default"]);
  const [saved, setSaved] = useState(false);
  const [arrived, setArrived] = useState(false);
  const [chromeShown, setChromeShown] = useState(true);
  const [scrubbing, setScrubbing] = useState(false);
  const [lastActivity, setLastActivity] = useState(() => Date.now());
  const [zoomed, setZoomed] = useState(false);
  const [volumeOpen, setVolumeOpen] = useState(false);
  const [adjustingVolume, setAdjustingVolume] = useState(false);
  const [speed, setSpeed] = useState<Speed>(1);
  const [firstFrame, setFirstFrame] = useState(false);
  const player = useVideoPlayer(uri, (created) => {
    created.loop = false;
    restoreMediaPlaybackAudio();
    created.play();
  });
  const playback = usePlaybackState(player);
  const progress = useVideoProgress(player);
  const chromeVisible = arrived && (chromeShown || screenReader);
  const fit = fitWithin(size ?? playback.size ?? UNKNOWN_SIZE, {
    x: 0,
    y: 0,
    width: Math.max(W, 1),
    height: Math.max(H, 1),
  });

  const openness = useSharedValue(0);
  const phase = useSharedValue(PHASE_OPENING);
  const started = useSharedValue(false);
  const origin = useSharedValue<Rect | null>(null);
  const scale = useSharedValue(1);
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);
  const startScale = useSharedValue(1);
  const startX = useSharedValue(0);
  const startY = useSharedValue(0);
  const focalOffsetX = useSharedValue(0);
  const focalOffsetY = useSharedValue(0);
  const lastFocalX = useSharedValue(0);
  const lastFocalY = useSharedValue(0);
  const pinching = useSharedValue(false);
  const dragX = useSharedValue(0);
  const dragY = useSharedValue(0);
  const shrink = useSharedValue(1);
  const fade = useSharedValue(1);
  const gestureMode = useSharedValue(MODE_NONE);
  const stageKey = useSharedValue("");

  useEffect(() => () => hiddenSource.set(false), [hiddenSource]);

  useEffect(() => {
    if (!arrived || !chromeShown || !playback.playing || scrubbing || adjustingVolume || screenReader) return;
    const timer = setTimeout(
      () => {
        setChromeShown(false);
        setVolumeOpen(false);
      },
      Math.max(0, lastActivity + CHROME_HIDE_MS - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [arrived, chromeShown, playback.playing, scrubbing, adjustingVolume, screenReader, lastActivity]);

  useEffect(() => {
    if (arrived && !playback.playing) setChromeShown(true);
  }, [arrived, playback.playing]);

  useAnimatedReaction(
    () => `${W}x${H}`,
    (next) => {
      const previous = stageKey.get();
      stageKey.set(next);
      if (previous !== "" && previous !== next) resetZoom();
    },
  );

  useAnimatedReaction(
    () => scale.get() > ZOOMED,
    (next, previous) => {
      if (next !== previous) scheduleOnRN(setZoomed, next);
    },
  );

  useAnimatedReaction(
    () => openness.get() > ARRIVED && phase.get() !== PHASE_CLOSING,
    (next, previous) => {
      if (next !== previous) scheduleOnRN(setArrived, next);
    },
  );

  function keepChrome() {
    setLastActivity(Date.now());
  }

  function hideChrome() {
    setChromeShown(false);
    setVolumeOpen(false);
  }

  function toggleChrome() {
    keepChrome();
    if (volumeOpen) setVolumeOpen(false);
    else if (chromeShown) hideChrome();
    else setChromeShown(true);
  }

  function togglePlay() {
    keepChrome();
    if (player.playing) {
      player.pause();
      return;
    }
    if (player.duration > 0 && player.currentTime >= player.duration - END_SLACK) progress.seekTo(0);
    player.playbackRate = speed;
    restoreMediaPlaybackAudio();
    player.play();
  }

  function skip(seconds: number) {
    keepChrome();
    void haptics.selection();
    progress.seekTo(progress.position() + seconds);
  }

  function changeSpeed() {
    keepChrome();
    void haptics.selection();
    const next = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length] ?? 1;
    setSpeed(next);
    if (player.playing) player.playbackRate = next;
  }

  function toggleMute() {
    keepChrome();
    void haptics.selection();
    if (player.muted || player.volume > 0) {
      player.muted = !player.muted;
      return;
    }
    player.volume = 1;
  }

  function changeVolume(next: number) {
    const value = clamp(next, 0, 1);
    player.volume = value;
    if (player.muted && value > 0) player.muted = false;
  }

  function pauseForClose() {
    player.pause();
  }

  function measureOrigin() {
    "worklet";
    const measured = originRef ? measure(originRef) : null;
    if (
      !measured ||
      measured.pageY + measured.height <= 0 ||
      measured.pageY >= H ||
      measured.pageX + measured.width <= 0 ||
      measured.pageX >= W
    ) {
      origin.set(null);
      return;
    }
    origin.set({ x: measured.pageX, y: measured.pageY, width: measured.width, height: measured.height });
  }

  function open() {
    "worklet";
    if (started.get()) return;
    started.set(true);
    measureOrigin();
    hiddenSource.set(true);
    const settled = (finished?: boolean) => {
      "worklet";
      if (finished && phase.get() === PHASE_OPENING) phase.set(PHASE_OPEN);
    };
    openness.set(reduced ? withTiming(1, { duration: 200 }, settled) : withSpring(1, OPEN_SPRING, settled));
  }

  function startClose(velocityX: number, velocityY: number) {
    "worklet";
    if (phase.get() === PHASE_CLOSING) return;
    phase.set(PHASE_CLOSING);
    gestureMode.set(MODE_NONE);
    measureOrigin();
    scheduleOnRN(pauseForClose);
    const done = (finished?: boolean) => {
      "worklet";
      if (!finished) return;
      hiddenSource.set(false);
      scheduleOnRN(onDismissed);
    };
    if (reduced) {
      openness.set(withTiming(0, { duration: 180 }, done));
      return;
    }
    openness.set(withSpring(0, CLOSE_SPRING, done));
    dragX.set(withSpring(0, { ...CLOSE_SPRING, velocity: velocityX }));
    dragY.set(withSpring(0, { ...CLOSE_SPRING, velocity: velocityY }));
    shrink.set(withSpring(1, CLOSE_SPRING));
    scale.set(withSpring(1, CLOSE_SPRING));
    tx.set(withSpring(0, CLOSE_SPRING));
    ty.set(withSpring(0, CLOSE_SPRING));
  }

  function requestClose() {
    scheduleOnUI(startClose, 0, 0);
  }

  useAnimatedReaction(
    () => presented.get(),
    (shown) => {
      if (shown) open();
    },
  );

  useAnimatedReaction(
    () => backPresses.get(),
    (count, previous) => {
      if (previous !== null && count !== previous) startClose(0, 0);
    },
  );

  function resetZoom() {
    "worklet";
    scale.set(withSpring(1, SETTLE_SPRING));
    tx.set(withSpring(0, SETTLE_SPRING));
    ty.set(withSpring(0, SETTLE_SPRING));
  }

  function settleZoom() {
    "worklet";
    const target = clamp(scale.get(), 1, MAX_SCALE);
    if (target <= ZOOMED) {
      resetZoom();
      return;
    }
    const nextX =
      target === scale.get()
        ? tx.get()
        : focalTranslation(lastFocalX.get(), focalOffsetX.get(), startScale.get(), target);
    const nextY =
      target === scale.get()
        ? ty.get()
        : focalTranslation(lastFocalY.get(), focalOffsetY.get(), startScale.get(), target);
    const boundX = panBound(fit.width, target, W);
    const boundY = panBound(fit.height, target, H);
    scale.set(withSpring(target, SETTLE_SPRING));
    tx.set(withSpring(clamp(nextX, -boundX, boundX), SETTLE_SPRING));
    ty.set(withSpring(clamp(nextY, -boundY, boundY), SETTLE_SPRING));
  }

  const pinch = Gesture.Pinch()
    .onStart((event) => {
      if (phase.get() !== PHASE_OPEN || gestureMode.get() === MODE_DISMISS) return;
      pinching.set(true);
      cancelAnimation(scale);
      cancelAnimation(tx);
      cancelAnimation(ty);
      startScale.set(scale.get());
      lastFocalX.set(event.focalX - W / 2);
      lastFocalY.set(event.focalY - H / 2);
      focalOffsetX.set(lastFocalX.get() - tx.get());
      focalOffsetY.set(lastFocalY.get() - ty.get());
      scheduleOnRN(hideChrome);
    })
    .onUpdate((event) => {
      if (!pinching.get()) return;
      const next = rubberBandClamp(startScale.get() * event.scale, 1, MAX_SCALE, MAX_SCALE);
      lastFocalX.set(event.focalX - W / 2);
      lastFocalY.set(event.focalY - H / 2);
      scale.set(next);
      tx.set(focalTranslation(lastFocalX.get(), focalOffsetX.get(), startScale.get(), next));
      ty.set(focalTranslation(lastFocalY.get(), focalOffsetY.get(), startScale.get(), next));
    })
    .onEnd(() => {
      if (!pinching.get()) return;
      pinching.set(false);
      settleZoom();
    });

  const pan = Gesture.Pan()
    .maxPointers(1)
    .minDistance(8)
    .onStart(() => {
      if (phase.get() !== PHASE_OPEN || pinching.get()) {
        gestureMode.set(MODE_NONE);
        return;
      }
      if (scale.get() > ZOOMED) {
        gestureMode.set(MODE_PAN);
        cancelAnimation(tx);
        cancelAnimation(ty);
        startX.set(tx.get());
        startY.set(ty.get());
        return;
      }
      gestureMode.set(MODE_DISMISS);
      scheduleOnRN(hideChrome);
    })
    .onUpdate((event) => {
      const mode = gestureMode.get();
      if (mode === MODE_PAN) {
        const boundX = panBound(fit.width, scale.get(), W);
        const boundY = panBound(fit.height, scale.get(), H);
        tx.set(rubberBandClamp(startX.get() + event.translationX, -boundX, boundX, W));
        ty.set(rubberBandClamp(startY.get() + event.translationY, -boundY, boundY, H));
      } else if (mode === MODE_DISMISS) {
        dragX.set(event.translationX);
        dragY.set(event.translationY);
        shrink.set(dragScale(event.translationY, H));
        fade.set(dragFade(event.translationY, H));
      }
    })
    .onEnd((event, success) => {
      const mode = gestureMode.get();
      gestureMode.set(MODE_NONE);
      if (mode === MODE_PAN) {
        const boundX = panBound(fit.width, scale.get(), W);
        const boundY = panBound(fit.height, scale.get(), H);
        if (boundX === 0 || Math.abs(tx.get()) > boundX)
          tx.set(withSpring(clamp(tx.get(), -boundX, boundX), SETTLE_SPRING));
        else tx.set(withDecay({ velocity: event.velocityX, clamp: [-boundX, boundX] }));
        if (boundY === 0 || Math.abs(ty.get()) > boundY)
          ty.set(withSpring(clamp(ty.get(), -boundY, boundY), SETTLE_SPRING));
        else ty.set(withDecay({ velocity: event.velocityY, clamp: [-boundY, boundY] }));
      } else if (mode === MODE_DISMISS) {
        if (success && shouldDismiss(event.translationY, event.velocityY)) {
          startClose(event.velocityX, event.velocityY);
          return;
        }
        dragX.set(withSpring(0, SETTLE_SPRING));
        dragY.set(withSpring(0, SETTLE_SPRING));
        shrink.set(withSpring(1, SETTLE_SPRING));
        fade.set(withTiming(1, { duration: 180 }));
      }
    });

  const doubleTap = Gesture.Tap()
    .numberOfTaps(2)
    .maxDelay(250)
    .maxDistance(24)
    .onEnd((event, success) => {
      if (!success || phase.get() !== PHASE_OPEN) return;
      if (scale.get() > ZOOMED) {
        resetZoom();
        return;
      }
      const focalX = event.x - W / 2;
      const focalY = event.y - H / 2;
      const boundX = panBound(fit.width, DOUBLE_TAP_SCALE, W);
      const boundY = panBound(fit.height, DOUBLE_TAP_SCALE, H);
      scale.set(withSpring(DOUBLE_TAP_SCALE, SETTLE_SPRING));
      tx.set(withSpring(clamp(focalTranslation(focalX, focalX, 1, DOUBLE_TAP_SCALE), -boundX, boundX), SETTLE_SPRING));
      ty.set(withSpring(clamp(focalTranslation(focalY, focalY, 1, DOUBLE_TAP_SCALE), -boundY, boundY), SETTLE_SPRING));
      scheduleOnRN(hideChrome);
    });

  const singleTap = Gesture.Tap()
    .maxDistance(10)
    .onEnd((_event, success) => {
      if (!success || phase.get() !== PHASE_OPEN) return;
      scheduleOnRN(toggleChrome);
    });

  const gesture = Gesture.Race(Gesture.Simultaneous(pinch, pan), Gesture.Exclusive(doubleTap, singleTap));

  const backdropStyle = useAnimatedStyle(() => ({ opacity: clamp(openness.get(), 0, 1) * fade.get() }));
  const frameStyle = useAnimatedStyle(() => {
    const progressValue = openness.get();
    const settled = clamp(progressValue, 0, 1);
    const from = origin.get();
    const flies = from !== null && !reduced;
    const rect = flies ? lerpRect(from, fit, progressValue) : fit;
    const visualScale = scale.get() * shrink.get() * (flies ? 1 : lerp(0.92, 1, settled));
    const corner = flies ? lerp(originRadius, 0, settled) : 0;
    return {
      left: rect.x,
      top: rect.y,
      width: Math.max(rect.width, 1),
      height: Math.max(rect.height, 1),
      borderRadius: Math.max(0, corner) / Math.max(visualScale, 0.01),
      opacity: flies ? 1 : settled,
      transform: [
        { translateX: tx.get() + dragX.get() },
        { translateY: ty.get() + dragY.get() },
        { scale: visualScale },
      ],
    };
  });

  const iconColor = String(foreground);
  const ready = !playback.loading && !playback.failed && playback.duration > 0;
  const shownVolume = playback.muted ? 0 : player.volume;
  const shownLevel = playback.muted ? 0 : playback.volumeLevel;
  const VolumeIcon = shownLevel === 0 ? VolumeX : shownLevel === 1 ? Volume1 : Volume2;
  const speedLabel = t("mobile.chat.video.speedValue", { speed: format.number(speed) });
  const glass = { colorScheme: "dark" as const, fallbackBackground, liquidGlassAvailable };

  return (
    <View
      style={StyleSheet.absoluteFill}
      accessibilityViewIsModal
      onLayout={({ nativeEvent: { layout } }) =>
        setStage((known) =>
          known?.width === layout.width && known.height === layout.height
            ? known
            : { width: layout.width, height: layout.height },
        )
      }
    >
      <StatusBar style="light" hidden={arrived && !chromeVisible} animated />
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, backdropStyle]} className="bg-black" />
      <GestureDetector gesture={gesture}>
        <View
          style={[StyleSheet.absoluteFill, { direction: "ltr" }]}
          collapsable={false}
          accessible
          accessibilityLabel={name}
          accessibilityActions={[{ name: "escape" }, { name: "magicTap" }]}
          onAccessibilityAction={({ nativeEvent }) => {
            if (nativeEvent.actionName === "magicTap") togglePlay();
            else requestClose();
          }}
          onAccessibilityEscape={requestClose}
        >
          <Animated.View pointerEvents="none" style={[{ position: "absolute", overflow: "hidden" }, frameStyle]}>
            <VideoView
              player={player}
              nativeControls={false}
              contentFit="contain"
              surfaceType="textureView"
              allowsPictureInPicture={false}
              accessible={false}
              style={StyleSheet.absoluteFill}
              onFirstFrameRender={() => setFirstFrame(true)}
            />
            {poster && !firstFrame ? (
              <Image
                source={poster}
                contentFit="contain"
                transition={0}
                accessible={false}
                style={StyleSheet.absoluteFill}
              />
            ) : null}
          </Animated.View>
        </View>
      </GestureDetector>
      {playback.failed && arrived ? (
        <View pointerEvents="none" className="items-center justify-center gap-3 p-6" style={StyleSheet.absoluteFill}>
          <VideoOff size={32} color={iconColor} />
          <Typography.Paragraph type="body-sm" align="center" className="text-foreground">
            {t("mobile.chat.video.unplayable")}
          </Typography.Paragraph>
        </View>
      ) : null}
      {playback.loading && arrived ? (
        <View pointerEvents="none" className="items-center justify-center" style={StyleSheet.absoluteFill}>
          <Spinner size="lg" color={iconColor} />
        </View>
      ) : null}
      <View
        pointerEvents="box-none"
        className="flex-row items-center justify-between px-4 pb-2"
        style={{ position: "absolute", top: 0, left: 0, right: 0, paddingTop: insets.top + 8 }}
      >
        <ChatGlassIconButton
          {...glass}
          accessibilityLabel={t("common.close")}
          hidden={!chromeVisible}
          onPress={() => {
            void haptics.impact("soft");
            requestClose();
          }}
        >
          <X size={22} color={iconColor} />
        </ChatGlassIconButton>
        <View pointerEvents="box-none" className="flex-row gap-2">
          {zoomed ? (
            <ChatGlassIconButton
              {...glass}
              accessibilityLabel={t("mobile.chat.video.resetZoom")}
              hidden={!chromeVisible}
              onPress={() => {
                void haptics.selection();
                keepChrome();
                scheduleOnUI(resetZoom);
              }}
            >
              <ZoomOut size={20} color={iconColor} />
            </ChatGlassIconButton>
          ) : null}
          <ChatGlassIconButton
            {...glass}
            accessibilityLabel={t("mobile.chat.video.share", { name })}
            hidden={!chromeVisible}
            disabled={busy}
            onPress={() => {
              void haptics.impact("soft");
              player.pause();
              onShare();
            }}
          >
            <Share size={20} color={iconColor} />
          </ChatGlassIconButton>
          <ChatGlassIconButton
            {...glass}
            accessibilityLabel={saved ? t("mobile.chat.imageViewer.saved") : t("mobile.chat.video.save", { name })}
            hidden={!chromeVisible}
            disabled={busy || saved}
            onPress={() => {
              keepChrome();
              void onSave().then((done) => {
                if (!done) return;
                void haptics.notification("success");
                setSaved(true);
              });
            }}
          >
            {saved ? <Check size={21} color={iconColor} /> : <Download size={20} color={iconColor} />}
          </ChatGlassIconButton>
        </View>
      </View>
      <View
        pointerEvents="box-none"
        className="flex-row items-center justify-center gap-6"
        style={StyleSheet.absoluteFill}
      >
        <ChatGlassButton
          {...glass}
          accessibilityLabel={t("mobile.chat.video.skipBack")}
          hidden={!chromeVisible || playback.failed}
          disabled={!ready}
          width={SKIP_SIZE}
          height={SKIP_SIZE}
          onPress={() => skip(-SKIP_SECONDS)}
        >
          <SkipIcon icon={<RotateCcw size={28} color={iconColor} />} label={format.number(SKIP_SECONDS)} />
        </ChatGlassButton>
        <ChatGlassButton
          {...glass}
          accessibilityLabel={
            playback.playing ? t("mobile.chat.video.pause", { name }) : t("mobile.chat.video.play", { name })
          }
          hidden={!chromeVisible || playback.loading || playback.failed}
          disabled={playback.failed}
          width={PLAY_SIZE}
          height={PLAY_SIZE}
          onPress={() => {
            void haptics.impact("soft");
            togglePlay();
          }}
        >
          {playback.playing ? (
            <Pause size={30} color={iconColor} fill={iconColor} />
          ) : (
            <Play size={30} color={iconColor} fill={iconColor} style={{ marginLeft: 4 }} />
          )}
        </ChatGlassButton>
        <ChatGlassButton
          {...glass}
          accessibilityLabel={t("mobile.chat.video.skipForward")}
          hidden={!chromeVisible || playback.failed}
          disabled={!ready}
          width={SKIP_SIZE}
          height={SKIP_SIZE}
          onPress={() => skip(SKIP_SECONDS)}
        >
          <SkipIcon icon={<RotateCw size={28} color={iconColor} />} label={format.number(SKIP_SECONDS)} />
        </ChatGlassButton>
      </View>
      <View
        pointerEvents="box-none"
        className="flex-row items-center gap-2 px-4"
        style={{ position: "absolute", left: 0, right: 0, bottom: insets.bottom + 8 }}
      >
        <ChatGlassButton
          {...glass}
          accessibilityLabel={t("mobile.chat.video.speed")}
          accessibilityValue={{ text: speedLabel }}
          hidden={!chromeVisible}
          disabled={playback.failed}
          width={SIDE_WIDTH}
          onPress={changeSpeed}
        >
          <Typography.Paragraph type="body-sm" className="font-semibold text-foreground">
            {speedLabel}
          </Typography.Paragraph>
        </ChatGlassButton>
        <View pointerEvents="box-none" className="min-w-0 flex-1">
          <ChatGlassLabel {...glass} interactive hidden={!chromeVisible}>
            <VideoSeekBar
              playback={progress}
              duration={playback.duration}
              disabled={!ready}
              onScrubChange={setScrubbing}
              onActivity={keepChrome}
            />
          </ChatGlassLabel>
        </View>
        <View style={{ width: SIDE_WIDTH, height: BAR_HEIGHT }} />
      </View>
      <View pointerEvents="box-none" style={{ position: "absolute", right: 16, bottom: insets.bottom + 8 }}>
        <VolumeCapsule
          {...glass}
          open={volumeOpen}
          hidden={!chromeVisible}
          level={shownVolume}
          iconColor={iconColor}
          sliderLabel={t("mobile.chat.video.volume")}
          buttonLabel={
            volumeOpen
              ? playback.muted
                ? t("mobile.chat.video.unmute")
                : t("mobile.chat.video.mute")
              : t("mobile.chat.video.volume")
          }
          icon={<VolumeIcon size={20} color={iconColor} />}
          onPress={() => {
            keepChrome();
            if (volumeOpen) {
              toggleMute();
              return;
            }
            void haptics.selection();
            setVolumeOpen(true);
          }}
          onChange={changeVolume}
          onSlideStart={() => setAdjustingVolume(true)}
          onSlideEnd={() => {
            setAdjustingVolume(false);
            keepChrome();
          }}
        />
      </View>
    </View>
  );
}

function SkipIcon({ icon, label }: { icon: ReactNode; label: string }) {
  return (
    <View className="items-center justify-center">
      {icon}
      <View pointerEvents="none" className="absolute inset-0 items-center justify-center">
        <Typography.Paragraph className="font-bold text-foreground" style={{ fontSize: 9, lineHeight: 11 }}>
          {label}
        </Typography.Paragraph>
      </View>
    </View>
  );
}

function VolumeCapsule({
  open,
  hidden,
  level,
  sliderLabel,
  buttonLabel,
  icon,
  iconColor,
  colorScheme,
  fallbackBackground,
  liquidGlassAvailable,
  onPress,
  onChange,
  onSlideStart,
  onSlideEnd,
}: {
  open: boolean;
  hidden: boolean;
  level: number;
  sliderLabel: string;
  buttonLabel: string;
  icon: ReactNode;
  colorScheme: GlassColorScheme;
  fallbackBackground: ViewStyle["backgroundColor"];
  liquidGlassAvailable: boolean;
  onPress: () => void;
  iconColor: string;
  onChange: (value: number) => void;
  onSlideStart: () => void;
  onSlideEnd: () => void;
}) {
  return (
    <Animated.View
      pointerEvents={hidden ? "none" : "box-none"}
      accessibilityElementsHidden={hidden}
      importantForAccessibility={hidden ? "no-hide-descendants" : "auto"}
      style={{
        width: SIDE_WIDTH,
        height: open ? BAR_HEIGHT + VOLUME_SLIDER_HEIGHT : BAR_HEIGHT,
        opacity: hidden ? 0 : 1,
        ...EXPAND,
      }}
    >
      <GlassView
        glassEffectStyle={{
          style: liquidGlassAvailable && !hidden ? "regular" : "none",
          animate: true,
          animationDuration: 0.2,
        }}
        colorScheme={colorScheme}
        isInteractive={false}
        style={{
          flex: 1,
          backgroundColor: liquidGlassAvailable ? "transparent" : fallbackBackground,
          borderCurve: "continuous",
          borderRadius: SIDE_WIDTH / 2,
          overflow: "hidden",
        }}
      >
        <View className="flex-1 justify-end">
          {open ? (
            <View className="items-center justify-center pt-4 pb-1" style={{ height: VOLUME_SLIDER_HEIGHT }}>
              <VideoVolumeSlider
                value={level}
                length={VOLUME_SLIDER_HEIGHT - 20}
                color={iconColor}
                label={sliderLabel}
                onChange={onChange}
                onSlideStart={onSlideStart}
                onSlideEnd={onSlideEnd}
              />
            </View>
          ) : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={buttonLabel}
            accessibilityState={{ expanded: open }}
            hitSlop={4}
            className="items-center justify-center"
            style={({ pressed }) => ({ height: BAR_HEIGHT, opacity: pressed ? 0.55 : 1 })}
            onPress={onPress}
          >
            {icon}
          </Pressable>
        </View>
      </GlassView>
    </Animated.View>
  );
}
