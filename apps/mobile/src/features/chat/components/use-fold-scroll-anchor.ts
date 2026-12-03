import type { LegendListRef } from "@legendapp/list/react-native";
import { type RefObject, useEffect } from "react";
import { Dimensions, Platform, type ScaledSize } from "react-native";

const IPHONE = Platform.OS === "ios" && !Platform.isPad;
const ANDROID = Platform.OS === "android";
const SETTLE_FRAMES = 12;

function shortSide(size: ScaledSize): number {
  return Math.min(size.width, size.height);
}

type Anchor = { kind: "end" } | { kind: "row"; index: number; offset: number };

function anchorOf(list: LegendListRef): Anchor | null {
  const state = list.getState();
  if (state.data.length === 0) return null;
  if (state.isAtEnd) return { kind: "end" };
  for (let index = Math.max(0, state.start); index <= state.end && index < state.data.length; index += 1) {
    const position = state.positionAtIndex(index);
    if (position + state.sizeAtIndex(index) > state.scroll) {
      return { kind: "row", index, offset: position - state.scroll };
    }
  }
  return null;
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
        else void list.scrollToIndex({ index: anchor.index, viewOffset: anchor.offset, animated: false });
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
