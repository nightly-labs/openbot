import {
  createContext,
  memo,
  type PropsWithChildren,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Text, type TextStyle } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  interpolateColor,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { isAndroid } from "@/shared/lib/platform";
import { createStreamRevealPool, streamRevealWindow } from "../model/stream-reveal-pool";
import { CHAT_TEXT_STYLES, type ChatTextType } from "./chat-text-styles";

const RevealContext = createContext<ReturnType<typeof createStreamRevealPool> | null>(null);
const REVEAL_TIMING = {
  duration: 150,
  easing: Easing.bezier(0.23, 1, 0.32, 1),
  reduceMotion: ReduceMotion.System,
};
const WORD_FADE = !isAndroid;

export function StreamRevealProvider({ children }: PropsWithChildren) {
  const [pool] = useState(() => createStreamRevealPool());
  useEffect(() => () => pool.clear(), [pool]);
  return <RevealContext value={pool}>{children}</RevealContext>;
}

interface TextProps {
  text: string;
  type: ChatTextType;
  style: TextStyle;
}

function FadingWord({ text, type, style, onDone }: TextProps & { onDone: () => void }) {
  const progress = useSharedValue(0);
  const color = String(style.color);
  useEffect(() => {
    progress.set(
      withTiming(1, REVEAL_TIMING, (finished) => {
        if (finished) scheduleOnRN(onDone);
      }),
    );
    return () => cancelAnimation(progress);
  }, [onDone, progress]);
  const revealStyle = useAnimatedStyle(() => ({
    color: interpolateColor(progress.get(), [0, 1], ["transparent", color]),
    textShadowColor: interpolateColor(progress.get(), [0, 0.2, 1], ["transparent", color, "transparent"]),
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 2 * (1 - progress.get()),
  }));
  return <Animated.Text style={[CHAT_TEXT_STYLES[type], style, revealStyle]}>{text}</Animated.Text>;
}

function useRevealSlot(enabled: boolean) {
  const pool = useContext(RevealContext);
  const [phase, setPhase] = useState<"waiting" | "active" | "done">(enabled ? "waiting" : "done");
  const finish = useRef<() => void>(() => {});
  const [onDone] = useState(() => () => {
    finish.current();
    setPhase("done");
  });
  useEffect(() => {
    if (!enabled || !pool) {
      setPhase("done");
      return;
    }
    return pool.add({
      start: (done) => {
        finish.current = done;
        setPhase("active");
      },
      skip: () => setPhase("done"),
    });
  }, [enabled, pool]);
  return { phase: enabled ? phase : "done", onDone };
}

const RevealedWord = memo(function RevealedWord({
  enabled,
  end,
  onSettled,
  ...props
}: TextProps & { enabled: boolean; end: number; onSettled: (end: number) => void }) {
  const { phase, onDone } = useRevealSlot(enabled);
  useEffect(() => {
    if (phase === "done") onSettled(end);
  }, [phase, end, onSettled]);
  if (phase === "done") return props.text;
  if (phase === "waiting")
    return <Text style={[CHAT_TEXT_STYLES[props.type], props.style, { color: "transparent" }]}>{props.text}</Text>;
  return <FadingWord {...props} onDone={onDone} />;
});

export function StreamingBlock({ children, enabled }: PropsWithChildren<{ enabled: boolean }>) {
  const { phase, onDone } = useRevealSlot(enabled);
  const opacity = useSharedValue(enabled ? 0 : 1);
  useEffect(() => {
    if (phase === "active") {
      opacity.set(
        withTiming(1, REVEAL_TIMING, (finished) => {
          if (finished) scheduleOnRN(onDone);
        }),
      );
    } else {
      opacity.set(phase === "done" ? 1 : 0);
    }
    return () => cancelAnimation(opacity);
  }, [phase, opacity, onDone]);
  const style = useAnimatedStyle(() => ({ opacity: opacity.get() }));
  return <Animated.View style={style}>{children}</Animated.View>;
}

export const StreamingTailText = memo(function StreamingTailText({
  body,
  enabled,
  type,
  style,
}: Omit<TextProps, "text"> & { body: string; enabled: boolean }) {
  const fade = enabled && WORD_FADE;
  const [baseline, setBaseline] = useState(fade ? "" : body);
  if ((!fade && baseline !== body) || !body.startsWith(baseline)) setBaseline(body);
  const { prefix, words } = streamRevealWindow(body, baseline, fade);
  const latestBody = useRef(body);
  useLayoutEffect(() => {
    latestBody.current = body;
  }, [body]);
  const settle = useCallback((end: number) => {
    const shown = latestBody.current;
    setBaseline((previous) => (shown.startsWith(previous) && end > previous.length ? shown.slice(0, end) : previous));
  }, []);
  return (
    <>
      {prefix}
      {words.map((word) => (
        <RevealedWord
          key={word.start}
          text={word.text}
          end={word.end}
          onSettled={settle}
          type={type}
          style={style}
          enabled={fade}
        />
      ))}
    </>
  );
});
