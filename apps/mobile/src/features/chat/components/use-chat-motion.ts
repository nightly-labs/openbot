import { useKeyboardScrollToEnd } from "@legendapp/list/keyboard";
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
import { perfMarks } from "@/features/screen-metrics/perf-marks";
import { clearChartTooltips } from "@/shared/components/chart-view";
import { useReducedMotion } from "@/shared/lib/motion";
import { chatContentIsVisible } from "../model/chat-layout";

export const CHAT_ROW_GAP = 10;
const FOCUS_GAP = 12;
const FOCUS_PLACE_ATTEMPTS = 6;
const FOCUS_PLACE_TOLERANCE = 1;

function keyboardObstruction(dismissed: boolean, height: number, keyboardOffset: number): number {
  "worklet";
  return dismissed ? 0 : Math.max(0, height - keyboardOffset);
}

function afterLayout(): Promise<void> {
  return new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
}
const OPEN_PLACE_FRAMES = 2;
const OPEN_PLACE_TIMEOUT_MS = 350;
const OPENING_FOLLOW_MS = 600;
const LANDED_DISTANCE = 2;
const LEAVE_END_DELAY_MS = 250;
const AT_END_SLACK = 16;
const LANDING_FALLBACK_MS = 1000;
const SEND_SETTLE_FALLBACK_MS = 1000;
const ARRIVAL_MEASURE_FRAMES = 30;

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
  const keyboardFreeze = useSharedValue(false);
  const sendClosesKeyboard = useRef(false);
  const { scrollMessageToEnd } = useKeyboardScrollToEnd({ freeze: keyboardFreeze, listRef });
  const releaseSendFreeze = useCallback(() => {
    if (!sendClosesKeyboard.current) return;
    sendClosesKeyboard.current = false;
    keyboardFreeze.set(false);
  }, [keyboardFreeze]);
  useKeyboardHandler(
    {
      onStart: (event) => {
        "worklet";
        if (event.height > 0) {
          cancelAnimation(keyboardHeight);
          cancelAnimation(keyboardProgress);
          keyboardDismissed.set(false);
          if (keyboardFreeze.get()) scheduleOnRN(releaseSendFreeze);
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
    [keyboardHeight, keyboardProgress, keyboardDismissed, keyboardFreeze, releaseSendFreeze],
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
  const [pendingSend, setPendingSend] = useState(false);
  const pendingSendRef = useRef(false);
  const sendBaselineId = useRef<string | null>(null);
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
  const leaveLatestTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const leaveEndTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const updateAtLatest = useCallback((visible: boolean) => {
    if (leaveLatestTimer.current !== null) clearTimeout(leaveLatestTimer.current);
    leaveLatestTimer.current = null;
    if (visible) {
      atLatestNow.current = true;
      setAtLatest(true);
      return;
    }
    leaveLatestTimer.current = setTimeout(() => {
      leaveLatestTimer.current = null;
      atLatestNow.current = false;
      setAtLatest(false);
    }, LEAVE_END_DELAY_MS);
  }, []);
  const reveal = useCallback(() => {
    if (shown.current) return;
    shown.current = true;
    revealed.set(true);
    setHistoryVisible(true);
  }, [revealed]);
  const onListReady = useCallback((withRows: boolean) => {
    perfMarks.stage(withRows ? "list-ready" : "list-empty");
    setPlacedWithRows(withRows);
  }, []);
  useEffect(() => {
    if (!hasRows) {
      if (placedWithRows !== null) setPlacedWithRows(null);
      return;
    }
    if (placedWithRows === false) setPlacedWithRows(null);
  }, [hasRows, placedWithRows]);
  useEffect(() => perfMarks.stage("mounted"), []);
  useEffect(() => {
    if (ready) perfMarks.stage("ready");
  }, [ready]);
  useEffect(() => {
    if (hasRows) perfMarks.stage("has-rows");
  }, [hasRows]);
  const onEndSpaceChange = useCallback((size: number) => endSpace.set(size), [endSpace]);
  const updateAtScrollEnd = useCallback((atEnd: boolean) => {
    if (leaveEndTimer.current !== null) clearTimeout(leaveEndTimer.current);
    leaveEndTimer.current = null;
    if (!atEnd) {
      leaveEndTimer.current = setTimeout(() => {
        leaveEndTimer.current = null;
        atScrollEndNow.current = false;
        setAtScrollEnd(false);
      }, LEAVE_END_DELAY_MS);
      return;
    }
    atScrollEndNow.current = true;
    setAtScrollEnd(true);
    if (landedSend.current === landingSend.current) setSendLanding(false);
  }, []);
  useEffect(
    () => () => {
      if (leaveLatestTimer.current !== null) clearTimeout(leaveLatestTimer.current);
      if (leaveEndTimer.current !== null) clearTimeout(leaveEndTimer.current);
    },
    [],
  );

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
    perfMarks.stage("landing");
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
    if (historyVisible && hasRows) perfMarks.historyShown();
  }, [historyVisible, hasRows]);
  useEffect(() => {
    if (!sendSettling) return;
    const timer = setTimeout(() => {
      setSendSettling(false);
      releaseSendFreeze();
    }, SEND_SETTLE_FALLBACK_MS);
    return () => clearTimeout(timer);
  }, [sendSettling, releaseSendFreeze]);
  useEffect(() => {
    if (shown.current || !hasRows || placedWithRows === true || !ready || holdOpening) return;
    const started = Date.now();
    let measuredFrames = 0;
    let frame = requestAnimationFrame(function place() {
      const list = listRef.current;
      const state = list?.getState();
      const last = state ? state.data.length - 1 : -1;
      if (state && last >= 0 && state.sizeAtIndex(last) > 0) measuredFrames += 1;
      if (list && (measuredFrames > OPEN_PLACE_FRAMES || Date.now() - started >= OPEN_PLACE_TIMEOUT_MS)) {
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

  useLayoutEffect(() => {
    if (!pendingSend) return;
    const baseline = sendBaselineId.current;
    if (!baseline || lastUserId === null || lastUserId === baseline) return;
    let inner: number | null = null;
    const frame = requestAnimationFrame(() => {
      inner = requestAnimationFrame(() => {
        pendingSendRef.current = false;
        setPendingSend(false);
      });
    });
    return () => {
      cancelAnimationFrame(frame);
      if (inner !== null) cancelAnimationFrame(inner);
    };
  }, [lastUserId, pendingSend]);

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
      const maintainedEnd = pendingSendRef.current;
      pendingSendRef.current = false;
      setPendingSend(false);
      setSendSettling(false);
      reveal();
      const skipEndScroll = maintainedEnd && !send.first && send.fromLatest;
      const animated = !skipEndScroll && !send.first && send.fromLatest && !reducedMotion;
      const landing = landingSend.current;
      const landed = () => {
        landedSend.current = landing;
        if (atScrollEndNow.current && landingSend.current === landing) setSendLanding(false);
      };
      if (sendScrollFrame.current !== null) cancelAnimationFrame(sendScrollFrame.current);
      const scrollToEnd = (scrollAnimated: boolean) => {
        const closesKeyboard = sendClosesKeyboard.current;
        sendClosesKeyboard.current = false;
        return closesKeyboard
          ? scrollMessageToEnd({ animated: scrollAnimated, closeKeyboard: true })
          : (listRef.current?.scrollToEnd({ animated: scrollAnimated }) ?? Promise.resolve());
      };
      if (skipEndScroll) {
        sendScrollFrame.current = null;
        landed();
      } else if (animated) {
        sendScrollFrame.current = requestAnimationFrame(() => {
          sendScrollFrame.current = requestAnimationFrame(() => {
            sendScrollFrame.current = null;
            void scrollToEnd(true).then(landed);
          });
        });
      } else {
        sendScrollFrame.current = null;
        void scrollToEnd(false).then(landed);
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
      scrollMessageToEnd,
    ],
  );

  useAnimatedReaction(
    () =>
      revealed.get() &&
      chatContentIsVisible(
        content.get(),
        viewport.get(),
        scrollOffset.get(),
        composerHeight.get() + keyboardObstruction(keyboardDismissed.get(), keyboardHeight.get(), keyboardOffset),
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
        Math.max(
          endSpace.get(),
          composerHeight.get() + keyboardObstruction(keyboardDismissed.get(), keyboardHeight.get(), keyboardOffset),
        ),
        AT_END_SLACK,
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
    sendBaselineId.current = baseline;
    pending.current = { baseline, first, fromLatest: atLatestNow.current };
    if (!first) {
      pendingSendRef.current = true;
      setPendingSend(true);
    }
    setSendSettling(true);
    landingSend.current += 1;
    setSendLanding(true);
    if (first) {
      firstOpacity.set(0);
      responseOpacity.set(0);
      setResponseVisible(false);
    }
  }, [firstOpacity, responseOpacity]);
  const beginSendClosingKeyboard = useCallback(() => {
    beginSend();
    if (keyboardHeight.get() <= keyboardOffset || keyboardDismissed.get()) return;
    sendClosesKeyboard.current = true;
    keyboardFreeze.set(true);
  }, [beginSend, keyboardHeight, keyboardOffset, keyboardDismissed, keyboardFreeze]);
  const cancelSend = useCallback(() => {
    pending.current = null;
    releaseSendFreeze();
    pendingSendRef.current = false;
    setPendingSend(false);
    setSendSettling(false);
    setSendLanding(false);
    if (sendScrollFrame.current !== null) cancelAnimationFrame(sendScrollFrame.current);
    sendScrollFrame.current = null;
    cancelAnimation(firstOffset);
    firstOffset.set(0);
    firstOpacity.set(1);
    responseOpacity.set(1);
    setResponseVisible(true);
  }, [firstOffset, firstOpacity, responseOpacity, releaseSendFreeze]);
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
  const onScrollBeginDrag = useCallback(() => {
    clearChartTooltips();
    drags.current += 1;
    dragging.set(true);
    setOpeningFollow(false);
    leaveLatest();
    reveal();
    cancelSend();
  }, [leaveLatest, reveal, cancelSend, dragging]);
  const openAt = useCallback(
    async (index: number, unread = false): Promise<void> => {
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
    [leaveLatest, header, reveal, followFrom],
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
      pendingSend,
      composerHeight,
      composerStyle,
      keyboardHeight,
      keyboardProgress,
      keyboardFreeze,
      keyboardLiftBehavior,
      followsEnd:
        (requiredInputId !== null && keyboardLiftBehavior === "whenAtEnd") ||
        (openingFollow && !holdOpening) ||
        pinnedToLatest ||
        (pendingSend && keyboardLiftBehavior === "whenAtEnd"),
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
      beginSendClosingKeyboard,
      cancelSend,
      scrollToLatest,
      pinToLatest,
      followArrival,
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
      pendingSend,
      composerHeight,
      composerStyle,
      keyboardHeight,
      keyboardProgress,
      keyboardFreeze,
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
      beginSendClosingKeyboard,
      cancelSend,
      scrollToLatest,
      pinToLatest,
      followArrival,
      openAt,
      returnToLatest,
      latestGeneration,
    ],
  );
}

export type ChatMotion = ReturnType<typeof useChatMotion>;
