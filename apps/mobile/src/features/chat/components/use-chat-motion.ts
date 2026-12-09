import type { AnchoredEndSpaceConfig, LegendListRef } from "@legendapp/list/react-native";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Keyboard, type LayoutChangeEvent, type NativeScrollEvent } from "react-native";
import { useKeyboardHandler } from "react-native-keyboard-controller";
import {
  cancelAnimation,
  Easing,
  ReduceMotion,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { useReducedMotion } from "@/shared/lib/motion";
import { isAndroid } from "@/shared/lib/platform";
import { chatContentIsVisible } from "../model/chat-layout";

export const CHAT_ROW_GAP = 10;
const FOCUS_GAP = 12;
const FOCUS_PLACE_ATTEMPTS = 6;
const FOCUS_PLACE_TOLERANCE = 1;

function afterLayout(): Promise<void> {
  return new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
}
const ANDROID_PLACE_FRAMES = 2;
const ANDROID_PLACE_TIMEOUT_MS = 250;
const OPENING_FOLLOW_MS = 600;
const LANDED_DISTANCE = 2;
const LANDING_FALLBACK_MS = 1000;
const SEND_SETTLE_FALLBACK_MS = 1000;
const ARRIVAL_MEASURE_FRAMES = 30;
// Older rows synced in above the opened tail shift the list by estimated sizes first and then by the real ones,
// which leaves it short of the end. If the reader is still at the end and has not scrolled, put it back there
// once the content height stops changing.
const KEEP_END_SETTLE_MS = 120;
const KEEP_END_LIMIT_MS = 2000;
const KEEP_END_TRIES = 3;

type AnchorReadyInfo = Parameters<NonNullable<AnchoredEndSpaceConfig["onReady"]>>[0];

export function useChatMotion(
  header: number,
  keyboardOffset: number,
  ready: boolean,
  hasRows: boolean,
  lastUserId: string | null,
  requiredInputId: string | null = null,
  holdOpening = false,
  catchingUp = false,
) {
  const listRef = useRef<LegendListRef>(null);
  const reducedMotion = useReducedMotion();
  const keyboardHeight = useSharedValue(0);
  const keyboardProgress = useSharedValue(0);
  const keyboardDismissed = useSharedValue(false);
  useKeyboardHandler(
    {
      onStart: (event) => {
        "worklet";
        if (event.height > 0) {
          cancelAnimation(keyboardHeight);
          cancelAnimation(keyboardProgress);
          keyboardDismissed.set(false);
        } else {
          keyboardDismissed.set(true);
          const timing = {
            duration: Math.max(0, event.duration),
            easing: Easing.out(Easing.cubic),
            reduceMotion: ReduceMotion.System,
          };
          keyboardHeight.set(withTiming(0, timing));
          keyboardProgress.set(withTiming(0, timing));
        }
      },
      onMove: (event) => {
        "worklet";
        if (keyboardDismissed.get()) return;
        keyboardHeight.set(event.progress === 0 ? 0 : event.height);
        keyboardProgress.set(event.progress);
      },
      onInteractive: (event) => {
        "worklet";
        if (keyboardDismissed.get()) return;
        keyboardHeight.set(event.progress === 0 ? 0 : event.height);
        keyboardProgress.set(event.progress);
      },
      onEnd: (event) => {
        "worklet";
        if (event.height <= 0 || event.progress === 0) {
          keyboardDismissed.set(true);
          keyboardHeight.set(0);
          keyboardProgress.set(0);
        } else if (!keyboardDismissed.get()) {
          keyboardHeight.set(event.height);
          keyboardProgress.set(event.progress);
        }
      },
    },
    [keyboardHeight, keyboardProgress, keyboardDismissed],
  );
  useEffect(() => {
    const subscription = Keyboard.addListener("keyboardDidHide", () => {
      keyboardDismissed.set(true);
      keyboardHeight.set(0);
      keyboardProgress.set(0);
    });
    return () => subscription.remove();
  }, [keyboardHeight, keyboardProgress, keyboardDismissed]);
  const composerStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -Math.max(0, keyboardHeight.get() - keyboardOffset) }],
  }));
  const composerHeight = useSharedValue(0);
  const viewport = useSharedValue(0);
  const content = useSharedValue(0);
  const scrollOffset = useSharedValue(0);
  const dragging = useSharedValue(false);
  const atEnd = useSharedValue(false);
  const lowestOffset = useSharedValue(0);
  const scrolledUp = useSharedValue(false);
  const firstOffset = useSharedValue(0);
  const firstOpacity = useSharedValue(1);
  const responseOpacity = useSharedValue(1);
  const revealed = useSharedValue(false);
  const endSpace = useSharedValue(0);
  const [atLatest, setAtLatest] = useState(false);
  const [atScrollEnd, setAtScrollEnd] = useState(false);
  const [sendLanding, setSendLanding] = useState(false);
  const landingSend = useRef(0);
  const landedSend = useRef(0);
  const atScrollEndNow = useRef(false);
  const atLatestNow = useRef(false);
  const [userScrolled, setUserScrolled] = useState(false);
  const [historyVisible, setHistoryVisible] = useState(false);
  const [responseVisible, setResponseVisible] = useState(true);
  const [sendSettling, setSendSettling] = useState(false);
  const pending = useRef<{ baseline: string | null; first: boolean; fromLatest: boolean } | null>(null);
  const followLatest = useRef(true);
  const [keyboardLiftBehavior, setKeyboardLiftBehavior] = useState<"whenAtEnd" | "never">("whenAtEnd");
  const [latestGeneration, setLatestGeneration] = useState(0);
  const lastRequiredInputId = useRef(requiredInputId);
  const requiredInputFrame = useRef<number | null>(null);
  const sendScrollFrame = useRef<number | null>(null);
  const arrivalFrame = useRef<number | null>(null);
  const arrivalScroll = useRef<Promise<void> | null>(null);
  const measurements = useRef({ viewport: 0, content: 0, composer: 0 });
  const [placedWithRows, setPlacedWithRows] = useState<boolean | null>(null);
  const listPlaced = !hasRows || placedWithRows === true;
  const shown = useRef(false);
  const [openingFollow, setOpeningFollow] = useState(!holdOpening);
  const [pinnedToLatest, setPinnedToLatest] = useState(false);
  const heldOpening = useRef(holdOpening);
  const current = useRef({ lastUserId });
  current.current = { lastUserId };

  const finishFirstMessage = useCallback(() => setResponseVisible(true), []);
  const updateAtLatest = useCallback((visible: boolean) => {
    atLatestNow.current = visible;
    setAtLatest(visible);
  }, []);
  const reveal = useCallback(() => {
    if (shown.current) return;
    shown.current = true;
    revealed.set(true);
    setHistoryVisible(true);
  }, [revealed]);
  const onListReady = useCallback((withRows: boolean) => setPlacedWithRows(withRows), []);
  const onEndSpaceChange = useCallback((size: number) => endSpace.set(size), [endSpace]);
  const updateAtScrollEnd = useCallback((atEnd: boolean) => {
    atScrollEndNow.current = atEnd;
    setAtScrollEnd(atEnd);
    if (atEnd && landedSend.current === landingSend.current) setSendLanding(false);
  }, []);

  useLayoutEffect(() => {
    if (holdOpening) heldOpening.current = true;
    if (shown.current || !listPlaced || !ready || holdOpening) return;
    const held = heldOpening.current;
    heldOpening.current = false;
    if (held) {
      void (listRef.current?.scrollToEnd({ animated: false }) ?? Promise.resolve()).then(reveal, reveal);
      return;
    }
    if (!hasRows) {
      reveal();
      return;
    }
    const started = Date.now();
    const landed = () => {
      const state = listRef.current?.getState();
      return !state || state.distanceFromEnd <= LANDED_DISTANCE || Date.now() - started >= LANDING_FALLBACK_MS;
    };
    if (landed()) {
      reveal();
      return;
    }
    let frame = requestAnimationFrame(function land() {
      if (shown.current) return;
      if (landed()) reveal();
      else frame = requestAnimationFrame(land);
    });
    return () => cancelAnimationFrame(frame);
  }, [listPlaced, ready, holdOpening, hasRows, reveal]);
  useEffect(() => {
    if (!sendSettling) return;
    const timer = setTimeout(() => setSendSettling(false), SEND_SETTLE_FALLBACK_MS);
    return () => clearTimeout(timer);
  }, [sendSettling]);
  useEffect(() => {
    if (!isAndroid || shown.current || !hasRows || placedWithRows === true || !ready || holdOpening) return;
    const started = Date.now();
    let measuredFrames = 0;
    let frame = requestAnimationFrame(function place() {
      const list = listRef.current;
      const state = list?.getState();
      const last = state ? state.data.length - 1 : -1;
      if (state && last >= 0 && state.sizeAtIndex(last) > 0) measuredFrames += 1;
      if (list && (measuredFrames > ANDROID_PLACE_FRAMES || Date.now() - started >= ANDROID_PLACE_TIMEOUT_MS)) {
        void list.scrollToEnd({ animated: false }).then(() => setPlacedWithRows(true));
        return;
      }
      frame = requestAnimationFrame(place);
    });
    return () => cancelAnimationFrame(frame);
  }, [hasRows, placedWithRows, ready, holdOpening]);
  useEffect(() => {
    if (!openingFollow || !ready || catchingUp) return;
    const timer = setTimeout(() => setOpeningFollow(false), OPENING_FOLLOW_MS);
    return () => clearTimeout(timer);
  }, [openingFollow, ready, catchingUp]);
  useLayoutEffect(() => {
    if (requiredInputId !== lastRequiredInputId.current && requiredInputId && followLatest.current && shown.current) {
      if (requiredInputFrame.current !== null) cancelAnimationFrame(requiredInputFrame.current);
      requiredInputFrame.current = requestAnimationFrame(() => {
        requiredInputFrame.current = null;
        if (followLatest.current) void listRef.current?.scrollToEnd({ animated: !reducedMotion });
      });
    }
    lastRequiredInputId.current = requiredInputId;
  }, [requiredInputId, reducedMotion]);
  useEffect(
    () => () => {
      if (requiredInputFrame.current !== null) cancelAnimationFrame(requiredInputFrame.current);
      if (sendScrollFrame.current !== null) cancelAnimationFrame(sendScrollFrame.current);
      if (arrivalFrame.current !== null) cancelAnimationFrame(arrivalFrame.current);
    },
    [],
  );

  const onViewportLayout = useCallback(
    (event: Pick<LayoutChangeEvent, "nativeEvent">) => {
      measurements.current.viewport = event.nativeEvent.layout.height;
      viewport.set(event.nativeEvent.layout.height);
    },
    [viewport],
  );
  const onContentSizeChange = useCallback(
    (_width: number, height: number) => {
      measurements.current.content = height;
      content.set(height);
    },
    [content],
  );
  const onComposerLayout = useCallback(
    (event: Pick<LayoutChangeEvent, "nativeEvent">) => {
      const height = event.nativeEvent.layout.height + 20;
      measurements.current.composer = height;
      composerHeight.set(height);
    },
    [composerHeight],
  );
  const onAnchorReady = useCallback(
    (info: AnchorReadyInfo, anchorMaxSize?: number) => {
      const send = pending.current;
      const list = listRef.current;
      if (!send || !list || info.anchorKey === undefined || info.anchorKey === send.baseline) return;
      pending.current = null;
      setSendSettling(false);
      reveal();
      const animated = !send.first && send.fromLatest && !reducedMotion;
      const landing = landingSend.current;
      const landed = () => {
        landedSend.current = landing;
        if (atScrollEndNow.current && landingSend.current === landing) setSendLanding(false);
      };
      if (sendScrollFrame.current !== null) cancelAnimationFrame(sendScrollFrame.current);
      if (animated) {
        sendScrollFrame.current = requestAnimationFrame(() => {
          sendScrollFrame.current = requestAnimationFrame(() => {
            sendScrollFrame.current = null;
            void listRef.current?.scrollToEnd({ animated: true }).then(landed);
          });
        });
      } else {
        sendScrollFrame.current = null;
        void list.scrollToEnd({ animated: false }).then(landed);
      }
      if (!send.first || info.anchorIndex === undefined) return;
      const m = measurements.current;
      const lift = Math.max(0, keyboardHeight.get() - keyboardOffset);
      const rowHeight = list.getState().sizeAtIndex(info.anchorIndex);
      const userHeight = Math.max(0, Math.min(rowHeight, anchorMaxSize ?? rowHeight) - CHAT_ROW_GAP);
      firstOffset.set(Math.max(0, m.viewport - lift - m.composer - header - userHeight));
      firstOpacity.set(withTiming(1, { duration: 200, reduceMotion: ReduceMotion.System }));
      firstOffset.set(
        withSpring(0, { duration: 400, dampingRatio: 1, reduceMotion: ReduceMotion.System }, (finished) => {
          if (!finished) return;
          responseOpacity.set(withTiming(1, { duration: 350, reduceMotion: ReduceMotion.System }));
          scheduleOnRN(finishFirstMessage);
        }),
      );
    },
    [
      finishFirstMessage,
      firstOffset,
      firstOpacity,
      header,
      keyboardHeight,
      keyboardOffset,
      reducedMotion,
      responseOpacity,
      reveal,
    ],
  );

  useAnimatedReaction(
    () =>
      revealed.get() &&
      chatContentIsVisible(
        content.get(),
        viewport.get(),
        scrollOffset.get(),
        composerHeight.get() + Math.max(0, keyboardHeight.get() - keyboardOffset),
      ),
    (visible, previous) => {
      if (visible !== previous) scheduleOnRN(updateAtLatest, visible);
    },
  );
  useAnimatedReaction(
    () =>
      revealed.get() &&
      chatContentIsVisible(
        content.get(),
        viewport.get(),
        scrollOffset.get(),
        Math.max(endSpace.get(), composerHeight.get() + Math.max(0, keyboardHeight.get() - keyboardOffset)),
      ),
    (atEnd, previous) => {
      if (atEnd !== previous) scheduleOnRN(updateAtScrollEnd, atEnd);
    },
  );
  useAnimatedReaction(
    () => scrollOffset.get(),
    (y) => {
      if (!revealed.get() || scrolledUp.get()) return;
      lowestOffset.set(Math.max(lowestOffset.get(), y));
      if (y >= lowestOffset.get() - 24) return;
      scrolledUp.set(true);
      scheduleOnRN(setUserScrolled, true);
    },
  );
  const historyStyle = useAnimatedStyle(() => ({
    opacity: withTiming(revealed.get() ? 1 : 0, { duration: 150, reduceMotion: ReduceMotion.System }),
  }));
  const firstMessageStyle = useAnimatedStyle(() => ({
    opacity: firstOpacity.get(),
    transform: [{ translateY: firstOffset.get() }],
  }));
  const responseStyle = useAnimatedStyle(() => ({ opacity: responseOpacity.get() }));

  const beginSend = useCallback(() => {
    setOpeningFollow(false);
    setPinnedToLatest(false);
    followLatest.current = true;
    setKeyboardLiftBehavior("whenAtEnd");
    const baseline = current.current.lastUserId;
    const first = baseline === null;
    pending.current = { baseline, first, fromLatest: atLatestNow.current };
    setSendSettling(true);
    landingSend.current += 1;
    setSendLanding(true);
    if (first) {
      firstOpacity.set(0);
      responseOpacity.set(0);
      setResponseVisible(false);
    }
  }, [firstOpacity, responseOpacity]);
  const cancelSend = useCallback(() => {
    pending.current = null;
    setSendSettling(false);
    setSendLanding(false);
    if (sendScrollFrame.current !== null) cancelAnimationFrame(sendScrollFrame.current);
    sendScrollFrame.current = null;
    cancelAnimation(firstOffset);
    firstOffset.set(0);
    firstOpacity.set(1);
    responseOpacity.set(1);
    setResponseVisible(true);
  }, [firstOffset, firstOpacity, responseOpacity]);
  const leaveLatest = useCallback(() => {
    setUserScrolled(true);
    setPinnedToLatest(false);
    followLatest.current = false;
    setKeyboardLiftBehavior("never");
  }, []);
  const followFrom = useCallback(
    (scrollY: number) => {
      const m = measurements.current;
      followLatest.current = chatContentIsVisible(
        m.content,
        m.viewport,
        scrollY,
        m.composer + Math.max(0, keyboardHeight.get() - keyboardOffset),
      );
      setKeyboardLiftBehavior(followLatest.current ? "whenAtEnd" : "never");
    },
    [keyboardHeight, keyboardOffset],
  );
  const drags = useRef(0);
  const placedAt = useRef(false);
  const keepEnd = useRef<{ until: number; frame: number | null; tries: number } | null>(null);
  const holdingOpening = useRef(holdOpening);
  holdingOpening.current = holdOpening;
  const stopKeepEnd = useCallback(() => {
    const keep = keepEnd.current;
    if (keep?.frame != null) cancelAnimationFrame(keep.frame);
    keepEnd.current = null;
  }, []);
  useEffect(() => stopKeepEnd, [stopKeepEnd]);
  const keepEndAfterPrepend = useCallback(
    (added: number) => {
      const active = keepEnd.current !== null;
      const eligible =
        active ||
        (shown.current &&
          drags.current === 0 &&
          !placedAt.current &&
          !holdingOpening.current &&
          followLatest.current &&
          !pending.current &&
          (atScrollEndNow.current || atLatestNow.current));
      if (!eligible) return;
      const startDrags = drags.current;
      const now = Date.now();
      if (keepEnd.current) {
        keepEnd.current.until = now + KEEP_END_LIMIT_MS;
        return;
      }
      const keep: { until: number; frame: number | null; tries: number } = {
        until: now + KEEP_END_LIMIT_MS,
        frame: null,
        tries: 0,
      };
      keepEnd.current = keep;
      let lastContent = -1;
      let stableSince = now;
      const watch = () => {
        keep.frame = requestAnimationFrame(function settle() {
          keep.frame = null;
          if (keepEnd.current !== keep) return;
          if (drags.current !== startDrags || pending.current || !followLatest.current || placedAt.current) {
            keepEnd.current = null;
            return;
          }
          const t = Date.now();
          const height = measurements.current.content;
          if (height !== lastContent) {
            lastContent = height;
            stableSince = t;
          }
          if (t - stableSince < KEEP_END_SETTLE_MS && t < keep.until) {
            keep.frame = requestAnimationFrame(settle);
            return;
          }
          const list = listRef.current;
          if (!list) {
            keepEnd.current = null;
            return;
          }
          keep.tries += 1;
          const before = list.getState().distanceFromEnd;
          void list
            .scrollToEnd({ animated: false })
            .then(afterLayout)
            .then(() => {
              if (keepEnd.current !== keep) return;
              const state = listRef.current?.getState();
              const distance = state?.distanceFromEnd ?? 0;
              if (distance > LANDED_DISTANCE && keep.tries < KEEP_END_TRIES && Date.now() < keep.until) {
                lastContent = -1;
                watch();
                return;
              }
              keepEnd.current = null;
              if (drags.current !== startDrags) return;
              // The shift itself read as scrolling up; the reader never moved.
              scrolledUp.set(false);
              lowestOffset.set(scrollOffset.get());
              setUserScrolled(false);
            });
        });
      };
      watch();
    },
    [lowestOffset, scrollOffset, scrolledUp],
  );
  const onScrollBeginDrag = useCallback(() => {
    drags.current += 1;
    stopKeepEnd();
    dragging.set(true);
    setOpeningFollow(false);
    leaveLatest();
    reveal();
    cancelSend();
  }, [leaveLatest, reveal, cancelSend, dragging, stopKeepEnd]);
  const openAt = useCallback(
    async (index: number, unread = false): Promise<void> => {
      placedAt.current = true;
      stopKeepEnd();
      if (unread) followLatest.current = false;
      else leaveLatest();
      const startDrags = drags.current;
      let shown: number | null = null;
      try {
        for (let attempt = 0; attempt < FOCUS_PLACE_ATTEMPTS; attempt += 1) {
          const list = listRef.current;
          if (!list || drags.current !== startDrags) break;
          await list.scrollToIndex({ index, viewOffset: header + FOCUS_GAP, animated: false });
          await afterLayout();
          const state = listRef.current?.getState();
          if (!state) break;
          const next = state.positionAtIndex(index) - state.scroll;
          if (shown !== null && Math.abs(next - shown) <= FOCUS_PLACE_TOLERANCE) break;
          shown = next;
        }
      } catch {}
      reveal();
      const state = unread && drags.current === startDrags ? listRef.current?.getState() : undefined;
      if (state) followFrom(state.scroll);
    },
    [leaveLatest, header, reveal, followFrom, stopKeepEnd],
  );
  const returnToLatest = useCallback((pin = false) => {
    followLatest.current = true;
    setPinnedToLatest(pin);
    setKeyboardLiftBehavior("whenAtEnd");
    setLatestGeneration((generation) => generation + 1);
  }, []);
  const onScrollEndDrag = useCallback(
    (event: { nativeEvent: Pick<NativeScrollEvent, "contentOffset"> }) => {
      dragging.set(false);
      followFrom(event.nativeEvent.contentOffset.y);
    },
    [followFrom, dragging],
  );
  const scrollToLatest = useCallback(() => {
    followLatest.current = true;
    setKeyboardLiftBehavior("whenAtEnd");
    void listRef.current?.scrollToEnd({ animated: !reducedMotion });
  }, [reducedMotion]);
  const pinToLatest = useCallback(() => {
    setPinnedToLatest(true);
    scrollToLatest();
  }, [scrollToLatest]);
  const followArrival = useCallback(
    (firstNewId: string, afterOwnMessage: boolean) => {
      if (arrivalFrame.current !== null) return;
      const following = atLatestNow.current || arrivalScroll.current !== null;
      if (!shown.current || pending.current || !followLatest.current || !following) return;
      const startDrags = drags.current;
      let frames = 0;
      arrivalFrame.current = requestAnimationFrame(function place() {
        arrivalFrame.current = null;
        const list = listRef.current;
        const state = list?.getState();
        if (!list || !state || pending.current || !followLatest.current || drags.current !== startDrags) return;
        const index = state.indexByKey(firstNewId);
        if (index === undefined) return;
        const arrivedSizes = state.data
          .slice(index)
          .map((_row, offset): number | undefined => state.sizeAtIndex(index + offset));
        const measured = arrivedSizes.every((size) => size !== undefined);
        frames += 1;
        if (!measured && frames < ARRIVAL_MEASURE_FRAMES) {
          arrivalFrame.current = requestAnimationFrame(place);
          return;
        }
        const arrived = measured
          ? arrivedSizes.reduce<number>((total, size) => total + (size ?? 0), 0)
          : Number.POSITIVE_INFINITY;
        const m = measurements.current;
        const room = m.viewport - header - m.composer - Math.max(0, keyboardHeight.get() - keyboardOffset);
        const animated = !reducedMotion;
        if (arrived <= room) {
          const scroll = list.scrollToEnd({ animated });
          arrivalScroll.current = scroll;
          const settle = () => {
            if (arrivalScroll.current === scroll) arrivalScroll.current = null;
          };
          void scroll.then(settle, settle);
        } else if (!afterOwnMessage) void list.scrollToIndex({ index, viewOffset: header + FOCUS_GAP, animated });
      });
    },
    [header, keyboardHeight, keyboardOffset, reducedMotion],
  );

  return useMemo(
    () => ({
      listRef,
      listPlaced,
      startsAtEnd: !holdOpening,
      atLatest,
      atBottom: atScrollEnd || (sendLanding && atLatest),
      userScrolled,
      historyVisible,
      responseVisible,
      sendSettling,
      composerHeight,
      composerStyle,
      keyboardHeight,
      keyboardProgress,
      keyboardLiftBehavior,
      followsEnd:
        (requiredInputId !== null && keyboardLiftBehavior === "whenAtEnd") ||
        (openingFollow && !holdOpening) ||
        pinnedToLatest,
      scrollOffset,
      dragging,
      atEnd,
      historyStyle,
      firstMessageStyle,
      responseStyle,
      onListReady,
      onEndSpaceChange,
      onAnchorReady,
      onViewportLayout,
      onContentSizeChange,
      onComposerLayout,
      onScrollBeginDrag,
      onScrollEndDrag,
      beginSend,
      cancelSend,
      scrollToLatest,
      pinToLatest,
      followArrival,
      keepEndAfterPrepend,
      openAt,
      returnToLatest,
      latestGeneration,
    }),
    [
      listPlaced,
      holdOpening,
      atLatest,
      atScrollEnd,
      sendLanding,
      userScrolled,
      historyVisible,
      responseVisible,
      sendSettling,
      composerHeight,
      composerStyle,
      keyboardHeight,
      keyboardProgress,
      keyboardLiftBehavior,
      requiredInputId,
      openingFollow,
      pinnedToLatest,
      scrollOffset,
      dragging,
      atEnd,
      historyStyle,
      firstMessageStyle,
      responseStyle,
      onListReady,
      onEndSpaceChange,
      onAnchorReady,
      onViewportLayout,
      onContentSizeChange,
      onComposerLayout,
      onScrollBeginDrag,
      onScrollEndDrag,
      beginSend,
      cancelSend,
      scrollToLatest,
      pinToLatest,
      followArrival,
      keepEndAfterPrepend,
      openAt,
      returnToLatest,
      latestGeneration,
    ],
  );
}

export type ChatMotion = ReturnType<typeof useChatMotion>;
