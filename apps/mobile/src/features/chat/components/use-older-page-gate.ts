import { useCallback, useMemo, useRef } from "react";
import { Platform } from "react-native";

const STATUS_BAR_SCROLLS_TO_TOP = Platform.OS === "ios";

export function useOlderPageGate<ScrollEvent>(
  conversationKey: string,
  onScrollBeginDrag: () => void,
  onScrollEndDrag: (event: ScrollEvent) => void,
) {
  const fingerScroll = useRef(false);
  const unattendedPageIn = useRef<string | null>(null);
  const heldLoad = useRef<(() => boolean) | null>(null);
  const scrollByFinger = useCallback(() => {
    fingerScroll.current = true;
    unattendedPageIn.current = null;
    const load = heldLoad.current;
    heldLoad.current = null;
    load?.();
  }, []);
  const onFingerScrollBegin = useCallback(() => {
    scrollByFinger();
    onScrollBeginDrag();
  }, [scrollByFinger, onScrollBeginDrag]);
  const onScrollSettle = useCallback(
    (event: ScrollEvent) => {
      fingerScroll.current = false;
      onScrollEndDrag(event);
    },
    [onScrollEndDrag],
  );
  const loadOlderPage = useCallback(
    (load: () => boolean) => {
      if (fingerScroll.current || !STATUS_BAR_SCROLLS_TO_TOP) {
        load();
        return;
      }
      if (unattendedPageIn.current === conversationKey) {
        heldLoad.current = load;
        return;
      }
      if (load()) unattendedPageIn.current = conversationKey;
    },
    [conversationKey],
  );
  return useMemo(
    () => ({ loadOlderPage, onFingerScrollBegin, onMomentumScrollBegin: scrollByFinger, onScrollSettle }),
    [loadOlderPage, onFingerScrollBegin, scrollByFinger, onScrollSettle],
  );
}
