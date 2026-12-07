import type { LegendListRef } from "@legendapp/list/react-native";
import { type RefObject, useEffect } from "react";
import { Dimensions, Platform, type ScaledSize } from "react-native";

const IPHONE = Platform.OS === "ios" && !Platform.isPad;
const ANDROID = Platform.OS === "android";
const SETTLE_FRAMES = 12;

function shortSide(size: ScaledSize): number {
  return Math.min(size.width, size.height);
}

type Anchor = { kind: "end" } | { kind: "row"; index: number; position: number; scroll: number };

function anchorOf(list: LegendListRef): Anchor | null {
  const state = list.getState();
  if (state.data.length === 0) return null;
  if (state.isAtEnd) return { kind: "end" };
  const index = Math.max(0, state.start);
  const position = index < state.data.length ? state.positionAtIndex(index) : undefined;
  if (position === undefined) return null;
  return { kind: "row", index, position, scroll: state.scroll };
}

function keptOffset(list: LegendListRef, anchor: Extract<Anchor, { kind: "row" }>): number {
  const position = list.getState().positionAtIndex(anchor.index);
  return anchor.scroll + (position === undefined ? 0 : position - anchor.position);
}

export function useFoldScrollAnchor(listRef: RefObject<LegendListRef | null>): void {
  useEffect(() => {
    if (!IPHONE && !ANDROID) return;
    let width = Dimensions.get("window").width;
    let display = shortSide(Dimensions.get("screen"));
    let frame: number | null = null;
    const subscription = Dimensions.addEventListener("change", (sizes: { window: ScaledSize; screen: ScaledSize }) => {
      const widthChanged = sizes.window.width !== width;
      const displayChanged = shortSide(sizes.screen) !== display;
      width = sizes.window.width;
      display = shortSide(sizes.screen);
      if (IPHONE ? !widthChanged : !displayChanged) return;
      const list = listRef.current;
      const anchor = list ? anchorOf(list) : null;
      if (!list || !anchor) return;
      if (frame !== null) cancelAnimationFrame(frame);
      let frames = 0;
      const keep = () => {
        if (anchor.kind === "end") void list.scrollToEnd({ animated: false });
        else void list.scrollToOffset({ offset: keptOffset(list, anchor), animated: false });
        frames += 1;
        frame = frames < SETTLE_FRAMES ? requestAnimationFrame(keep) : null;
      };
      frame = requestAnimationFrame(keep);
    });
    return () => {
      subscription.remove();
      if (frame !== null) cancelAnimationFrame(frame);
    };
  }, [listRef]);
}
