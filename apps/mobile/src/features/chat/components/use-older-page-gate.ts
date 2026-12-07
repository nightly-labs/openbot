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
  const unattended = useCallback(() => STATUS_BAR_SCROLLS_TO_TOP && !fingerScroll.current, []);
  const continueOlderPages = useCallback(
    (load: () => boolean) => {
      if (unattended() && unattendedPageIn.current === conversationKey) heldLoad.current = load;
      else load();
    },
    [conversationKey, unattended],
  );
  const loadOlderPage = useCallback(
    (load: () => boolean, scrollable: boolean) => {
      if (!unattended() || !scrollable) {
        load();
        return;
      }
      if (unattendedPageIn.current === conversationKey) {
        heldLoad.current = load;
        return;
      }
      if (load()) unattendedPageIn.current = conversationKey;
    },
    [conversationKey, unattended],
  );
  return useMemo(
    () => ({
      continueOlderPages,
      loadOlderPage,
      onFingerScrollBegin,
      onMomentumScrollBegin: scrollByFinger,
      onScrollSettle,
    }),
    [continueOlderPages, loadOlderPage, onFingerScrollBegin, scrollByFinger, onScrollSettle],
  );
}
