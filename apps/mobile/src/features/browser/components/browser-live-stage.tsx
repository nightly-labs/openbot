import type { BrowserViewCursor, BrowserViewInput } from "@openbot/contracts/team-protocol/browser-view-v1";
import { Canvas, FilterMode, Group, Image, MipmapMode, type SkImage } from "@shopify/react-native-skia";
import { type Ref, useCallback, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from "react";
import { type LayoutChangeEvent, StyleSheet, View } from "react-native";
import { Gesture, GestureDetector, type TouchData } from "react-native-gesture-handler";
import Animated, { type SharedValue, useAnimatedStyle, useDerivedValue, useSharedValue } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { haptics } from "@/shared/lib/haptics";
import {
  clampZoom,
  fittedRect,
  fromFraction,
  NO_ZOOM,
  type Point,
  type Rect,
  revealFraction,
  type Size,
  shownRect,
  visibleCenter,
  type Zoom,
  zoomAt,
} from "../model/live-view-geometry";
import {
  createLiveViewGestures,
  type LiveViewButton,
  type LiveViewGestureHost,
  type LiveViewMode,
  type LiveViewPinch,
  pinchedZoom,
} from "../model/live-view-gestures";
import { BrowserCursor } from "./browser-cursor";

const POINTER_MARGIN = 32;
const CENTER: Point = { x: 0.5, y: 0.5 };
const EMPTY_RECT: Rect = { x: 0, y: 0, width: 0, height: 0 };
const SAMPLING = { filter: FilterMode.Linear, mipmap: MipmapMode.None };

export interface BrowserLiveStageHandle {
  recenterPointer(): void;
  pointerPosition(): Point | null;
}

function touch(data: TouchData) {
  "worklet";
  return { id: data.id, x: data.x, y: data.y };
}

export function BrowserLiveStage({
  ref,
  image,
  frame,
  cursor,
  mode,
  drawnSequence,
  send,
  accessibilityLabel,
  typingInsets,
}: {
  ref?: Ref<BrowserLiveStageHandle>;
  image: SharedValue<SkImage | null>;
  frame: Size | null;
  cursor: BrowserViewCursor;
  mode: LiveViewMode;
  drawnSequence: () => number | null;
  send: (input: BrowserViewInput) => void;
  accessibilityLabel: string;
  typingInsets: { left: number; right: number } | null;
}) {
  const [bounds, setBounds] = useState<Size>({ width: 0, height: 0 });
  const overviewWidth = typingInsets
    ? Math.max(0, Math.min(168, (bounds.width - typingInsets.left - typingInsets.right) * 0.28))
    : 0;
  const left = typingInsets ? typingInsets.left + overviewWidth + 12 : 0;
  const right = typingInsets?.right ?? 0;
  const stage = useMemo(
    () => ({ width: Math.max(0, bounds.width - left - right), height: bounds.height }),
    [bounds, left, right],
  );
  const typing = typingInsets !== null;
  const browsing = useRef<{ center: Point; scale: number } | null>(null);
  const previous = useRef<{ stage: Size; frame: Size } | null>(null);
  const fitted = useSharedValue<Rect>(EMPTY_RECT);
  const zoom = useSharedValue<Zoom>(NO_ZOOM);
  const pointer = useSharedValue<Point>(CENTER);
  const pinch = useSharedValue<LiveViewPinch | null>(null);
  const current = useRef({
    stage,
    frame,
    mode,
    zoom: NO_ZOOM,
    pinching: false,
    pointer: CENTER,
    drawnSequence,
    send,
  });
  current.current.stage = stage;
  current.current.frame = frame;
  current.current.mode = mode;
  current.current.drawnSequence = drawnSequence;
  current.current.send = send;

  const setZoom = useCallback(
    (next: Zoom) => {
      current.current.zoom = next;
      if (!current.current.pinching) zoom.value = next;
    },
    [zoom],
  );
  const setPinch = useCallback(
    (start: LiveViewPinch | null) => {
      current.current.pinching = start !== null;
      pinch.value = start;
      if (!start) zoom.value = current.current.zoom;
    },
    [pinch, zoom],
  );
  const setPointer = useCallback(
    (next: Point) => {
      current.current.pointer = next;
      pointer.value = next;
      const { stage: size, frame: page } = current.current;
      if (current.current.mode === "trackpad" && page)
        setZoom(revealFraction(size, page, current.current.zoom, next, POINTER_MARGIN));
    },
    [pointer, setZoom],
  );

  const rect = useMemo(() => fittedRect(stage, frame ?? { width: 0, height: 0 }), [stage, frame]);
  const gestures = useMemo(() => {
    const pointerInput = (
      action: "move" | "down" | "up" | "wheel",
      at: Point,
      button: LiveViewButton,
      clickCount: number,
      deltaX = 0,
      deltaY = 0,
    ): BrowserViewInput => {
      const sequence = current.current.drawnSequence();
      return {
        type: "pointer",
        action,
        x: at.x,
        y: at.y,
        ...(sequence === null ? {} : { sequence }),
        button,
        clickCount: Math.min(3, Math.max(1, clickCount)),
        deltaX,
        deltaY,
        modifiers: 0,
      };
    };
    const host: LiveViewGestureHost = {
      layout: () => {
        const { stage: size, frame: page, zoom: shown } = current.current;
        return page && size.width > 0 && size.height > 0 ? { stage: size, frame: page, zoom: shown } : null;
      },
      mode: () => current.current.mode,
      pointer: () => current.current.pointer,
      setPointer,
      press: (action, at, button, clickCount) => current.current.send(pointerInput(action, at, button, clickCount)),
      wheel: (at, deltaX, deltaY) => current.current.send(pointerInput("wheel", at, "left", 1, deltaX, deltaY)),
      setZoom,
      pinch: setPinch,
      feedback: (kind) => {
        void (kind === "secondary-click" ? haptics.impact("medium") : haptics.selection());
      },
    };
    return createLiveViewGestures(host, {
      later: (milliseconds, callback) => {
        const timer = setTimeout(callback, milliseconds);
        return () => clearTimeout(timer);
      },
      frame: (callback) => {
        const id = requestAnimationFrame(callback);
        return () => cancelAnimationFrame(id);
      },
    });
  }, [setPinch, setPointer, setZoom]);

  useLayoutEffect(() => {
    fitted.value = rect;
    if (!frame) {
      browsing.current = null;
      previous.current = null;
      setZoom(NO_ZOOM);
      return;
    }
    if (!rect.width || !rect.height) return;
    const before = previous.current;
    previous.current = { stage, frame };
    const view = current.current;
    if (typing) {
      if (!browsing.current) {
        browsing.current = {
          center: before ? visibleCenter(before.stage, before.frame, view.zoom) : view.pointer,
          scale: view.zoom.scale,
        };
      }
      const scale = Math.max(browsing.current.scale, frame.width / rect.width);
      setZoom(zoomAt(stage, frame, view.pointer, scale));
    } else if (browsing.current) {
      const { center, scale } = browsing.current;
      browsing.current = null;
      setZoom(zoomAt(stage, frame, center, scale));
    } else if (before && view.zoom.scale > 1) {
      setZoom(zoomAt(stage, frame, visibleCenter(before.stage, before.frame, view.zoom), view.zoom.scale));
    } else {
      setZoom(clampZoom(stage, frame, view.zoom));
    }
    return gestures.cancel;
  }, [fitted, rect, frame, gestures, stage, setZoom, typing]);

  useImperativeHandle(
    ref,
    () => ({
      recenterPointer: () => {
        const { stage: size, frame: page, zoom: shown } = current.current;
        if (!page) return;
        const center = visibleCenter(size, page, shown);
        setPointer(center);
        current.current.send(pointerMove(center, current.current.drawnSequence()));
      },
      pointerPosition: () => {
        const { stage: size, frame: page, zoom: shown, pointer: at } = current.current;
        if (!page) return null;
        const point = fromFraction(at, shownRect(size, page, shown));
        return { x: point.x + left, y: point.y };
      },
    }),
    [setPointer, left],
  );

  const touches = useMemo(() => {
    const { down, move, up, cancel } = gestures;
    return Gesture.Manual()
      .onTouchesDown((event, manager) => {
        "worklet";
        manager.activate();
        scheduleOnRN(down, event.changedTouches.map(touch), Date.now());
      })
      .onTouchesMove((event) => {
        "worklet";
        const started = pinch.value;
        if (started) {
          const first = event.allTouches.find((held) => held.id === started.ids[0]);
          const second = event.allTouches.find((held) => held.id === started.ids[1]);
          if (first && second) zoom.value = pinchedZoom(started, first, second);
        }
        scheduleOnRN(move, event.allTouches.map(touch), Date.now());
      })
      .onTouchesUp((event, manager) => {
        "worklet";
        const lifted = event.changedTouches.map(touch);
        const remaining = event.allTouches.filter((held) => !lifted.some((finger) => finger.id === held.id));
        if (remaining.length === 0) manager.end();
        scheduleOnRN(up, lifted, Date.now());
      })
      .onTouchesCancelled((_event, manager) => {
        "worklet";
        manager.end();
        scheduleOnRN(cancel);
      });
  }, [gestures, pinch, zoom]);

  const transform = useDerivedValue(() => [
    { translateX: zoom.value.x },
    { translateY: zoom.value.y },
    { scale: zoom.value.scale },
  ]);

  const overview = fittedRect({ width: overviewWidth, height: Math.max(0, bounds.height - 16) }, frame ?? EMPTY_RECT);
  const viewportStyle = useAnimatedStyle(() => {
    const fit = fitted.value;
    const { x, y, scale } = zoom.value;
    const width = fit.width * scale;
    const height = fit.height * scale;
    if (!width || !height) return { opacity: 0 };
    return {
      opacity: 1,
      left: Math.max(0, -(fit.x * scale + x) / width) * overview.width,
      top: Math.max(0, -(fit.y * scale + y) / height) * overview.height,
      width: Math.min(1, stage.width / width) * overview.width,
      height: Math.min(1, stage.height / height) * overview.height,
    };
  });

  return (
    <View
      style={StyleSheet.absoluteFill}
      pointerEvents="box-none"
      onLayout={(event: LayoutChangeEvent) => {
        const { width, height } = event.nativeEvent.layout;
        setBounds((previous) =>
          previous.width === width && previous.height === height ? previous : { width, height },
        );
      }}
    >
      {typingInsets && overview.width > 0 ? (
        <View
          pointerEvents="none"
          className="absolute overflow-hidden rounded-xl"
          style={{
            direction: "ltr",
            width: overview.width,
            height: overview.height,
            left: typingInsets.left + overview.x,
            top: 8 + overview.y,
          }}
        >
          <Canvas style={StyleSheet.absoluteFill}>
            <Image
              image={image}
              x={0}
              y={0}
              width={overview.width}
              height={overview.height}
              fit="fill"
              sampling={SAMPLING}
            />
          </Canvas>
          <Animated.View className="absolute rounded border-2 border-white bg-accent/20" style={viewportStyle} />
        </View>
      ) : null}
      <GestureDetector gesture={touches}>
        <View
          collapsable={false}
          style={{ position: "absolute", top: 0, bottom: 0, left, right, direction: "ltr", overflow: "hidden" }}
          accessible
          accessibilityRole="image"
          accessibilityLabel={accessibilityLabel}
        >
          <Canvas style={StyleSheet.absoluteFill}>
            <Group transform={transform}>
              <Image
                image={image}
                x={rect.x}
                y={rect.y}
                width={rect.width}
                height={rect.height}
                fit="fill"
                sampling={SAMPLING}
              />
            </Group>
          </Canvas>
          {frame ? <BrowserCursor cursor={cursor} pointer={pointer} fitted={fitted} zoom={zoom} /> : null}
        </View>
      </GestureDetector>
    </View>
  );
}

function pointerMove(at: Point, sequence: number | null): BrowserViewInput {
  return {
    type: "pointer",
    action: "move",
    x: at.x,
    y: at.y,
    ...(sequence === null ? {} : { sequence }),
    button: "left",
    clickCount: 1,
    deltaX: 0,
    deltaY: 0,
    modifiers: 0,
  };
}
