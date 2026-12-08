import type { VideoPlayer } from "expo-video";
import { Typography } from "heroui-native";
import { useEffect, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  cancelAnimation,
  Easing,
  type SharedValue,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { haptics } from "@/shared/lib/haptics";
import { useText } from "@/shared/lib/text";
import { clamp } from "@/shared/lib/worklet-math";
import { playbackTime } from "../model/playback-time";

const TIME_STEP = 0.1;
const TABULAR = { fontVariant: ["tabular-nums" as const] };
const TRACK_HEIGHT = 4;
const HIT_HEIGHT = 40;
const THUMB_SIZE = 14;
const SCRUB_SEEK_MS = 60;
const SEEK_TOLERANCE = 0.75;
const SEEK_WAIT_MS = 1_500;
const ACCESSIBILITY_STEP = 5;

export interface VideoProgress {
  progress: SharedValue<number>;
  buffered: SharedValue<number>;
  scrubbing: SharedValue<boolean>;
  seekTo: (seconds: number) => void;
  position: () => number;
  beginScrub: () => void;
  scrubTo: (fraction: number) => void;
  endScrub: (fraction: number) => void;
}

export function useVideoProgress(player: VideoPlayer): VideoProgress {
  const progress = useSharedValue(0);
  const buffered = useSharedValue(0);
  const scrubbing = useSharedValue(false);
  const pendingSeek = useRef<{ target: number; until: number } | null>(null);
  const resumeAfterScrub = useRef(false);
  const lastScrubSeek = useRef(0);

  useEffect(() => {
    player.timeUpdateEventInterval = TIME_STEP;
    const subscriptions = [
      player.addListener("timeUpdate", ({ currentTime, bufferedPosition }) => {
        const length = player.duration;
        if (!(length > 0)) return;
        buffered.set(clamp(bufferedPosition / length, 0, 1));
        if (scrubbing.get()) return;
        const pending = pendingSeek.current;
        if (pending) {
          if (Math.abs(currentTime - pending.target) > SEEK_TOLERANCE && Date.now() < pending.until) return;
          pendingSeek.current = null;
        }
        const next = clamp(currentTime / length, 0, 1);
        progress.set(player.playing ? withTiming(next, { duration: TIME_STEP * 1000, easing: Easing.linear }) : next);
      }),
      player.addListener("playToEnd", () => {
        cancelAnimation(progress);
        progress.set(1);
      }),
    ];
    return () => {
      for (const subscription of subscriptions) subscription.remove();
    };
  }, [player, progress, buffered, scrubbing]);

  function seekTo(seconds: number) {
    const length = player.duration;
    if (!(length > 0)) return;
    const target = clamp(seconds, 0, length);
    pendingSeek.current = { target, until: Date.now() + SEEK_WAIT_MS };
    player.currentTime = target;
    cancelAnimation(progress);
    progress.set(target / length);
  }

  function position() {
    const pending = pendingSeek.current;
    return pending && Date.now() < pending.until ? pending.target : player.currentTime;
  }

  function beginScrub() {
    resumeAfterScrub.current = player.playing;
    if (player.playing) player.pause();
    player.scrubbingModeOptions = { scrubbingModeEnabled: true };
  }

  function scrubTo(fraction: number) {
    const now = Date.now();
    if (now - lastScrubSeek.current < SCRUB_SEEK_MS) return;
    lastScrubSeek.current = now;
    player.currentTime = fraction * player.duration;
  }

  function endScrub(fraction: number) {
    player.scrubbingModeOptions = { scrubbingModeEnabled: false };
    seekTo(fraction * player.duration);
    if (resumeAfterScrub.current) player.play();
    resumeAfterScrub.current = false;
  }

  return { progress, buffered, scrubbing, seekTo, position, beginScrub, scrubTo, endScrub };
}

interface VideoSeekBarProps {
  playback: VideoProgress;
  duration: number;
  disabled: boolean;
  onScrubChange: (scrubbing: boolean) => void;
  onActivity: () => void;
}

export function VideoSeekBar({ playback, duration, disabled, onScrubChange, onActivity }: VideoSeekBarProps) {
  const { t, format } = useText();
  const { progress, buffered, scrubbing } = playback;
  const width = useSharedValue(0);
  const [second, setSecond] = useState(0);

  useAnimatedReaction(
    () => Math.floor(progress.get() * duration),
    (next, previous) => {
      if (next !== previous) scheduleOnRN(setSecond, next);
    },
    [duration],
  );

  function startScrub() {
    onScrubChange(true);
    playback.beginScrub();
    void haptics.selection();
  }

  function endScrub(fraction: number) {
    playback.endScrub(fraction);
    onScrubChange(false);
    onActivity();
  }

  function tapSeek(fraction: number) {
    void haptics.selection();
    playback.seekTo(fraction * duration);
    onActivity();
  }

  const pan = Gesture.Pan()
    .enabled(!disabled)
    .maxPointers(1)
    .activeOffsetX([-4, 4])
    .failOffsetY([-16, 16])
    .onStart((event) => {
      const total = width.get();
      cancelAnimation(progress);
      scrubbing.set(true);
      progress.set(total > 0 ? clamp(event.x / total, 0, 1) : 0);
      scheduleOnRN(startScrub);
    })
    .onUpdate((event) => {
      if (!scrubbing.get()) return;
      const total = width.get();
      const fraction = total > 0 ? clamp(event.x / total, 0, 1) : 0;
      progress.set(fraction);
      scheduleOnRN(playback.scrubTo, fraction);
    })
    .onFinalize(() => {
      if (!scrubbing.get()) return;
      scrubbing.set(false);
      scheduleOnRN(endScrub, progress.get());
    });

  const tap = Gesture.Tap()
    .enabled(!disabled)
    .maxDistance(10)
    .onEnd((event, success) => {
      const total = width.get();
      if (!success || total <= 0) return;
      scheduleOnRN(tapSeek, clamp(event.x / total, 0, 1));
    });

  const bufferedStyle = useAnimatedStyle(() => ({ width: buffered.get() * width.get() }));
  const fillStyle = useAnimatedStyle(() => ({ width: progress.get() * width.get() }));
  const thumbStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: progress.get() * width.get() - THUMB_SIZE / 2 },
      { scale: withTiming(scrubbing.get() ? 1.4 : 1, { duration: 120 }) },
    ],
  }));

  const elapsed = Math.min(second, Math.floor(duration));

  return (
    <View className="min-w-0 flex-row items-center gap-2 px-3" style={{ direction: "ltr" }}>
      <Typography.Paragraph type="body-xs" className="font-semibold text-foreground" style={TABULAR}>
        {playbackTime(elapsed, format)}
      </Typography.Paragraph>
      <GestureDetector gesture={Gesture.Race(pan, tap)}>
        <View
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel={t("mobile.chat.video.position")}
          accessibilityValue={{
            text: t("mobile.chat.video.positionValue", {
              elapsed: playbackTime(elapsed, format),
              duration: playbackTime(duration, format),
            }),
          }}
          accessibilityState={{ disabled }}
          accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
          onAccessibilityAction={({ nativeEvent }) => {
            if (disabled) return;
            const direction = nativeEvent.actionName === "increment" ? 1 : -1;
            playback.seekTo(progress.get() * duration + direction * ACCESSIBILITY_STEP);
            onActivity();
          }}
          className="min-w-0 flex-1 justify-center"
          style={{ height: HIT_HEIGHT, opacity: disabled ? 0.45 : 1 }}
          onLayout={(event) => width.set(event.nativeEvent.layout.width)}
        >
          <View
            className="overflow-hidden rounded-full bg-foreground/20"
            style={{ height: TRACK_HEIGHT, borderCurve: "continuous" }}
          >
            <Animated.View style={[styles.bar, bufferedStyle]} className="bg-foreground/30" />
            <Animated.View style={[styles.bar, fillStyle]} className="bg-foreground" />
          </View>
          <Animated.View
            pointerEvents="none"
            className="rounded-full bg-foreground"
            style={[styles.thumb, thumbStyle]}
          />
        </View>
      </GestureDetector>
      <Typography.Paragraph type="body-xs" className="font-semibold text-foreground" style={TABULAR}>
        {playbackTime(duration, format)}
      </Typography.Paragraph>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { position: "absolute", left: 0, top: 0, bottom: 0 },
  thumb: {
    position: "absolute",
    left: 0,
    top: (HIT_HEIGHT - THUMB_SIZE) / 2,
    width: THUMB_SIZE,
    height: THUMB_SIZE,
  },
});
