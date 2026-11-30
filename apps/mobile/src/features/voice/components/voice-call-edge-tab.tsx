import { avatarHeadColor } from "@openbot/brand/bloub-avatar";
import { GlassView } from "expo-glass-effect";
import { Typography } from "heroui-native";
import { useThemeColor } from "heroui-native/hooks";
import ChevronLeft from "lucide-react-native/icons/chevron-left";
import ChevronRight from "lucide-react-native/icons/chevron-right";
import MessageCircle from "lucide-react-native/icons/message-circle";
import Mic from "lucide-react-native/icons/mic";
import MicOff from "lucide-react-native/icons/mic-off";
import X from "lucide-react-native/icons/x";
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Pressable, StyleSheet, useColorScheme, useWindowDimensions, View, type ViewStyle } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  cancelAnimation,
  Easing,
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { scheduleOnRN } from "react-native-worklets";
import { useCSSVariable } from "uniwind";
import { BloubAvatarPreview } from "@/features/agents/components/bloub-avatar";
import { liveVoicePhase } from "@/features/chat/components/composer-voice";
import type { LiveConversation } from "@/features/chat/components/use-live-conversation";
import { voiceAccent, voicePalette } from "@/features/chat/model/voice-palette";
import { useChromeGlass } from "@/shared/lib/chrome-glass";
import { haptics } from "@/shared/lib/haptics";
import { useReducedMotion } from "@/shared/lib/motion";
import { useText } from "@/shared/lib/text";
import { layoutDirection } from "@/shared/lib/text-direction";
import { useLiquidGlass } from "@/shared/lib/use-liquid-glass";
import { clamp } from "@/shared/lib/worklet-math";
import { useVoiceCall, type VoiceCallDisplay } from "../model/voice-call";
import { openVoiceCallChat } from "../model/voice-call-link";
import { loadVoiceCallTabPlace, saveVoiceCallTabPlace, useVoiceCallTabPlace } from "../model/voice-call-tab-place";

const TAB_WIDTH = 52;
const TAB_HEIGHT = 112;
const TAB_TUCK = 12;
const TAB_AVATAR = 30;
const PANEL_MAX_WIDTH = 320;
const PANEL_MARGIN = 12;
const PANEL_RADIUS = 28;
const PANEL_AVATAR = 44;
const PANEL_GUESS_HEIGHT = 136;
const ACTION_HEIGHT = 44;
const CLOSE_SIZE = 36;
const EDGE_TOP = 64;
const EDGE_BOTTOM = 120;
const BAR_WIDTH = 18;
const BARS = [
  { id: "top", weight: 0.55 },
  { id: "upper", weight: 1 },
  { id: "lower", weight: 0.8 },
  { id: "bottom", weight: 0.45 },
] as const;
const OPEN_THRESHOLD = 0.35;
const FLING = 500;
const LONG_PRESS_MS = 350;
const LIFT_SCALE = 0.1;
const DROP_GLIDE = 0.1;
const SPRING = { damping: 28, stiffness: 340, mass: 0.9 } as const;
const FADE = { duration: 160, easing: Easing.out(Easing.quad) } as const;
const BREATH = { duration: 700, easing: Easing.inOut(Easing.quad) } as const;

type EdgeCall = Pick<LiveConversation, "phase" | "muted" | "micOpen" | "level" | "toggleMute" | "end">;

interface ShownCall {
  live: EdgeCall;
  display: VoiceCallDisplay;
  startedAt: number;
}

export function VoiceCallEdgeTab() {
  const reduced = useReducedMotion();
  const startedAt = useVoiceCall((state) => state.request?.startedAt ?? null);
  const display = useVoiceCall((state) => state.display);
  const visible = useVoiceCall((state) =>
    Boolean(
      state.request &&
        state.live?.open &&
        !state.live.exit &&
        state.display &&
        !state.shown.includes(state.request.key),
    ),
  );
  const phase = useVoiceCall((state) => state.live?.phase ?? "starting");
  const muted = useVoiceCall((state) => state.live?.muted ?? false);
  const micOpen = useVoiceCall((state) => state.live?.micOpen ?? false);
  const level = useVoiceCall((state) => state.live?.level ?? null);
  const toggleMute = useVoiceCall((state) => state.live?.toggleMute ?? null);
  const end = useVoiceCall((state) => state.live?.end ?? null);
  const live = useMemo(
    () => (level && toggleMute && end ? { phase, muted, micOpen, level, toggleMute, end } : null),
    [phase, muted, micOpen, level, toggleMute, end],
  );
  const kept = useRef<ShownCall | null>(null);
  if (visible && live && display && startedAt !== null) kept.current = { live, display, startedAt };
  const [mounted, setMounted] = useState(visible);
  if (visible && !mounted) setMounted(true);
  const presence = useSharedValue(0);

  useEffect(() => {
    void loadVoiceCallTabPlace();
  }, []);

  useEffect(() => {
    if (!mounted) return;
    if (visible) {
      presence.set(reduced ? withTiming(1, FADE) : withSpring(1, SPRING));
      return;
    }
    presence.set(
      withTiming(0, FADE, (finished) => {
        if (finished) scheduleOnRN(setMounted, false);
      }),
    );
  }, [mounted, visible, reduced, presence]);

  const shown = kept.current;
  if (!mounted || !shown) return null;
  return (
    <EdgeTab
      live={shown.live}
      display={shown.display}
      startedAt={shown.startedAt}
      visible={visible}
      presence={presence}
      reduced={reduced}
    />
  );
}

function EdgeTab({
  live,
  display,
  startedAt,
  visible,
  presence,
  reduced,
}: ShownCall & {
  visible: boolean;
  presence: SharedValue<number>;
  reduced: boolean;
}) {
  const { t } = useText();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const liquidGlass = useLiquidGlass();
  const fallback = useChromeGlass();
  const dark = useColorScheme() === "dark";
  const [foreground, mutedInk, background] = useThemeColor(["foreground", "muted", "background"]);
  const warning = String(useCSSVariable("--openbot-warning-text"));
  const ink = String(foreground);
  const speaker = display.speaker;
  const accent = useMemo(
    () =>
      speaker ? voiceAccent(voicePalette([avatarHeadColor(speaker.seed, speaker.hue, speaker.color)], dark)) : null,
    [speaker, dark],
  );
  const placeSide = useVoiceCallTabPlace((state) => state.side);
  const placeReady = useVoiceCallTabPlace((state) => state.ready);
  const side = placeSide === "right" ? 1 : -1;
  const minY = insets.top + EDGE_TOP;
  const maxY = Math.max(minY, height - insets.bottom - EDGE_BOTTOM - TAB_HEIGHT);
  const panelWidth = Math.min(PANEL_MAX_WIDTH, width - PANEL_MARGIN * 2 - 24);
  const travel = panelWidth + PANEL_MARGIN;
  const panelTop = insets.top + 8;
  const panelBottom = height - insets.bottom - 16;
  const restX = (edge: number) => {
    "worklet";
    return edge === 1 ? width - TAB_WIDTH + TAB_TUCK : -TAB_TUCK;
  };
  const placeY = (fraction: number) => minY + fraction * (maxY - minY);
  const reveal = useSharedValue(0);
  const panelHeight = useSharedValue(PANEL_GUESS_HEIGHT);
  const sideValue = useSharedValue(side);
  const tabX = useSharedValue(restX(side));
  const tabY = useSharedValue(placeY(useVoiceCallTabPlace.getState().y));
  const lift = useSharedValue(0);
  const dragStartX = useSharedValue(0);
  const dragStartY = useSharedValue(0);
  const [expanded, setExpanded] = useState(false);
  const expandedRef = useRef(false);

  useEffect(() => {
    if (!placeReady || lift.get() > 0) return;
    const place = useVoiceCallTabPlace.getState();
    const edge = place.side === "right" ? 1 : -1;
    sideValue.set(edge);
    tabX.set(edge === 1 ? width - TAB_WIDTH + TAB_TUCK : -TAB_TUCK);
    tabY.set(minY + place.y * (maxY - minY));
  }, [placeReady, width, minY, maxY, lift, sideValue, tabX, tabY]);

  const lifted = useCallback(() => {
    void haptics.longPress();
  }, []);

  const dropped = useCallback((edge: number, fraction: number) => {
    saveVoiceCallTabPlace(edge === 1 ? "right" : "left", fraction);
    void haptics.impact("light");
  }, []);

  const settled = useCallback((open: boolean) => {
    if (expandedRef.current === open) return;
    expandedRef.current = open;
    setExpanded(open);
    void haptics.selection();
  }, []);

  const moveTo = useCallback(
    (open: boolean) => {
      reveal.set(reduced ? withTiming(open ? 1 : 0, FADE) : withSpring(open ? 1 : 0, SPRING));
      settled(open);
    },
    [reveal, reduced, settled],
  );

  useEffect(() => {
    if (!visible) moveTo(false);
  }, [visible, moveTo]);

  const settle = (open: boolean, velocity: number) => {
    "worklet";
    reveal.set(reduced ? withTiming(open ? 1 : 0, FADE) : withSpring(open ? 1 : 0, { ...SPRING, velocity }));
    scheduleOnRN(settled, open);
  };

  const glide = (target: number, velocity: number) => {
    "worklet";
    return reduced ? withTiming(target, FADE) : withSpring(target, { ...SPRING, velocity });
  };

  const tabGesture = Gesture.Race(
    Gesture.Pan()
      .activateAfterLongPress(LONG_PRESS_MS)
      .onStart(() => {
        cancelAnimation(tabX);
        cancelAnimation(tabY);
        dragStartX.set(tabX.get());
        dragStartY.set(tabY.get());
        lift.set(glide(1, 0));
        scheduleOnRN(lifted);
      })
      .onUpdate((event) => {
        tabX.set(clamp(dragStartX.get() + event.translationX, -TAB_TUCK, width - TAB_WIDTH + TAB_TUCK));
        tabY.set(clamp(dragStartY.get() + event.translationY, minY, maxY));
      })
      .onEnd((event) => {
        const center = tabX.get() + TAB_WIDTH / 2 + event.velocityX * DROP_GLIDE;
        const edge = center < width / 2 ? -1 : 1;
        const y = clamp(tabY.get() + event.velocityY * DROP_GLIDE, minY, maxY);
        sideValue.set(edge);
        tabX.set(glide(restX(edge), event.velocityX));
        tabY.set(glide(y, event.velocityY));
        scheduleOnRN(dropped, edge, maxY > minY ? (y - minY) / (maxY - minY) : 0.5);
      })
      .onFinalize(() => {
        lift.set(glide(0, 0));
      }),
    Gesture.Pan()
      .activeOffsetX([-10, 10])
      .failOffsetY([-12, 12])
      .onStart(() => {
        cancelAnimation(reveal);
      })
      .onUpdate((event) => {
        reveal.set(clamp((-event.translationX * sideValue.get()) / travel, 0, 1));
      })
      .onEnd((event) => {
        const speed = -event.velocityX * sideValue.get();
        settle(speed > FLING || (speed > -FLING && reveal.get() > OPEN_THRESHOLD), speed / travel);
      }),
    Gesture.Tap()
      .maxDuration(LONG_PRESS_MS)
      .maxDistance(8)
      .onEnd((_event, success) => {
        if (success) settle(true, 0);
      }),
  );

  const panelGesture = Gesture.Pan()
    .activeOffsetX([-12, 12])
    .failOffsetY([-14, 14])
    .onStart(() => {
      cancelAnimation(reveal);
    })
    .onUpdate((event) => {
      reveal.set(clamp(1 - (event.translationX * sideValue.get()) / travel, 0, 1));
    })
    .onEnd((event) => {
      const speed = event.velocityX * sideValue.get();
      settle(!(speed > FLING || (speed > -FLING && reveal.get() < 1 - OPEN_THRESHOLD)), -speed / travel);
    });

  const tabStyle = useAnimatedStyle(() => {
    const raised = lift.get();
    const hidden = Math.max(1 - presence.get(), reveal.get()) * (1 - raised);
    return {
      opacity: reduced ? 1 - hidden : 1 - hidden * 0.4,
      shadowOpacity: 0.22 * raised,
      transform: [
        { translateX: tabX.get() + (reduced ? 0 : hidden * (TAB_WIDTH - TAB_TUCK + 8) * sideValue.get()) },
        { translateY: clamp(tabY.get(), minY, maxY) },
        { scale: 1 + LIFT_SCALE * raised },
      ],
    };
  });

  const panelStyle = useAnimatedStyle(() => {
    const open = reveal.get() * presence.get();
    const height = panelHeight.get();
    const center = clamp(tabY.get(), minY, maxY) + TAB_HEIGHT / 2;
    const top = clamp(center - height / 2, panelTop, Math.max(panelTop, panelBottom - height));
    return {
      opacity: reduced ? open : Math.min(1, open * 1.6),
      transform: [
        { translateY: top },
        { translateX: reduced ? 0 : (1 - open) * travel * sideValue.get() },
        { scale: reduced ? 1 : 0.94 + 0.06 * open },
      ],
    };
  });

  const muted = live.muted;
  const phase = liveVoicePhase(live, t);
  const status = t("mobile.chat.liveVoice.status", { name: display.name, phase });
  const busy = live.phase === "starting" || live.phase === "sending" || live.phase === "thinking";
  const close = () => moveTo(false);
  const glass = (radius: number): ViewStyle => ({
    ...(liquidGlass ? { backgroundColor: "transparent" } : fallback),
    borderCurve: "continuous",
    borderRadius: radius,
    overflow: "hidden",
  });

  return (
    <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, { direction: "ltr" }]}>
      {expanded ? (
        <Pressable accessible={false} importantForAccessibility="no" style={StyleSheet.absoluteFill} onPress={close} />
      ) : null}
      <GestureDetector gesture={tabGesture}>
        <Animated.View
          collapsable={false}
          accessible
          accessibilityRole="button"
          accessibilityLabel={status}
          accessibilityState={{ expanded }}
          accessibilityElementsHidden={expanded}
          importantForAccessibility={expanded ? "no-hide-descendants" : "auto"}
          accessibilityActions={[{ name: "activate" }]}
          onAccessibilityAction={() => moveTo(true)}
          style={[
            {
              position: "absolute",
              top: 0,
              left: 0,
              width: TAB_WIDTH,
              height: TAB_HEIGHT,
              shadowColor: "#000000",
              shadowRadius: 18,
              shadowOffset: { width: 0, height: 8 },
            },
            tabStyle,
          ]}
        >
          <GlassView
            glassEffectStyle={liquidGlass ? "regular" : "none"}
            isInteractive={liquidGlass}
            style={[glass(TAB_WIDTH / 2), { flex: 1 }]}
          >
            <View
              style={{
                flex: 1,
                alignItems: "center",
                justifyContent: "center",
                gap: 12,
                paddingLeft: side === 1 ? 0 : TAB_TUCK,
                paddingRight: side === 1 ? TAB_TUCK : 0,
              }}
            >
              {speaker ? (
                <BloubAvatarPreview
                  agentId={speaker.id}
                  serverId={speaker.serverId}
                  seed={speaker.seed}
                  hue={speaker.hue}
                  color={speaker.color}
                  size={TAB_AVATAR}
                  animateIdle={false}
                />
              ) : null}
              {muted ? (
                <MicOff color={warning} size={15} strokeWidth={2} />
              ) : (
                <LevelBars level={live.level} breathing={busy} reduced={reduced} color={ink} />
              )}
            </View>
          </GlassView>
        </Animated.View>
      </GestureDetector>
      <GestureDetector gesture={panelGesture}>
        <Animated.View
          collapsable={false}
          pointerEvents={expanded ? "auto" : "none"}
          accessibilityViewIsModal={expanded}
          accessibilityElementsHidden={!expanded}
          importantForAccessibility={expanded ? "auto" : "no-hide-descendants"}
          onAccessibilityEscape={close}
          onLayout={(event) => panelHeight.set(event.nativeEvent.layout.height)}
          style={[
            {
              position: "absolute",
              top: 0,
              left: side === 1 ? width - PANEL_MARGIN - panelWidth : PANEL_MARGIN,
              width: panelWidth,
            },
            panelStyle,
          ]}
        >
          <GlassView glassEffectStyle={liquidGlass ? "regular" : "none"} style={glass(PANEL_RADIUS)}>
            <View style={{ padding: 14, gap: 12, direction: layoutDirection() }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t("mobile.chat.liveVoice.open")}
                  accessibilityHint={status}
                  onPress={openVoiceCallChat}
                  style={({ pressed }) => ({
                    flex: 1,
                    minWidth: 0,
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 12,
                    opacity: pressed ? 0.6 : 1,
                  })}
                >
                  {speaker ? (
                    <BloubAvatarPreview
                      agentId={speaker.id}
                      serverId={speaker.serverId}
                      seed={speaker.seed}
                      hue={speaker.hue}
                      color={speaker.color}
                      size={PANEL_AVATAR}
                    />
                  ) : null}
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Typography.Paragraph numberOfLines={1} type="body-sm" style={{ color: ink, fontWeight: "600" }}>
                      {display.name}
                    </Typography.Paragraph>
                    <Typography.Paragraph
                      numberOfLines={1}
                      type="body-xs"
                      accessibilityLiveRegion="polite"
                      style={{ color: muted ? warning : String(mutedInk) }}
                    >
                      {phase} · <Elapsed startedAt={startedAt} running={expanded} />
                    </Typography.Paragraph>
                  </View>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t("common.close")}
                  hitSlop={6}
                  onPress={close}
                  style={({ pressed }) => ({
                    width: CLOSE_SIZE,
                    height: CLOSE_SIZE,
                    borderRadius: CLOSE_SIZE / 2,
                    alignItems: "center",
                    justifyContent: "center",
                    opacity: pressed ? 0.55 : 1,
                  })}
                >
                  {side === 1 ? (
                    <ChevronRight color={String(mutedInk)} size={20} strokeWidth={2} />
                  ) : (
                    <ChevronLeft color={String(mutedInk)} size={20} strokeWidth={2} />
                  )}
                </Pressable>
              </View>
              <View style={{ flexDirection: "row", gap: 8 }}>
                <ActionButton
                  label={t(muted ? "mobile.chat.liveVoice.unmute" : "mobile.chat.liveVoice.mute")}
                  ink={ink}
                  fill={muted ? ink : null}
                  selected={muted}
                  onPress={live.toggleMute}
                >
                  {muted ? (
                    <MicOff color={String(background)} size={18} strokeWidth={1.9} />
                  ) : (
                    <Mic color={ink} size={18} strokeWidth={1.9} />
                  )}
                </ActionButton>
                <ActionButton label={t("mobile.chat.liveVoice.open")} ink={ink} fill={null} onPress={openVoiceCallChat}>
                  <MessageCircle color={ink} size={18} strokeWidth={1.9} />
                  <Typography.Paragraph type="body-sm" style={{ color: ink, fontWeight: "600" }}>
                    {t("common.open")}
                  </Typography.Paragraph>
                </ActionButton>
                <ActionButton
                  label={t("mobile.chat.liveVoice.end")}
                  ink={ink}
                  fill={accent?.fill ?? null}
                  onPress={live.end}
                >
                  <X color={accent?.glyph ?? ink} size={18} strokeWidth={2} />
                </ActionButton>
              </View>
            </View>
          </GlassView>
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

function ActionButton({
  label,
  ink,
  fill,
  selected = false,
  onPress,
  children,
}: {
  label: string;
  ink: string;
  fill: string | null;
  selected?: boolean;
  onPress: () => void;
  children: ReactNode;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => ({
        flex: 1,
        height: ACTION_HEIGHT,
        borderRadius: ACTION_HEIGHT / 2,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 6,
        transform: [{ scale: pressed ? 0.96 : 1 }],
      })}
    >
      <View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          { borderRadius: ACTION_HEIGHT / 2, backgroundColor: fill ?? ink, opacity: fill ? 1 : 0.12 },
        ]}
      />
      {children}
    </Pressable>
  );
}

function LevelBars({
  level,
  breathing,
  reduced,
  color,
}: {
  level: SharedValue<number>;
  breathing: boolean;
  reduced: boolean;
  color: string;
}) {
  const breath = useSharedValue(0);
  useEffect(() => {
    if (!breathing || reduced) {
      cancelAnimation(breath);
      breath.set(withTiming(0, FADE));
      return;
    }
    breath.set(withRepeat(withTiming(1, BREATH), -1, true));
    return () => cancelAnimation(breath);
  }, [breathing, reduced, breath]);
  return (
    <View style={{ alignItems: "center", gap: 3 }}>
      {BARS.map((bar) => (
        <LevelBar key={bar.id} weight={bar.weight} level={level} breath={breath} reduced={reduced} color={color} />
      ))}
    </View>
  );
}

function LevelBar({
  weight,
  level,
  breath,
  reduced,
  color,
}: {
  weight: number;
  level: SharedValue<number>;
  breath: SharedValue<number>;
  reduced: boolean;
  color: string;
}) {
  const style = useAnimatedStyle(() => {
    const value = reduced ? 0 : Math.max(level.get(), breath.get() * 0.45);
    return { transform: [{ scaleX: 0.22 + 0.78 * Math.min(1, value * weight * 1.4) }] };
  });
  return <Animated.View style={[{ width: BAR_WIDTH, height: 3, borderRadius: 1.5, backgroundColor: color }, style]} />;
}

function Elapsed({ startedAt, running }: { startedAt: number; running: boolean }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!running) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1_000);
    return () => clearInterval(timer);
  }, [running]);
  return elapsedText(Math.max(0, now - startedAt));
}

function elapsedText(milliseconds: number): string {
  const total = Math.floor(milliseconds / 1_000);
  const hours = Math.floor(total / 3_600);
  const minutes = Math.floor((total % 3_600) / 60);
  const seconds = String(total % 60).padStart(2, "0");
  return hours > 0 ? `${hours}:${String(minutes).padStart(2, "0")}:${seconds}` : `${minutes}:${seconds}`;
}
