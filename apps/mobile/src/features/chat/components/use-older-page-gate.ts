import { useCallback, useMemo, useRef } from "react";

export function useOlderPageGate<ScrollEvent>(
  conversationKey: string,
  onScrollBeginDrag: () => void,
  onScrollEndDrag: (event: ScrollEvent) => void,
) {
  const fingerScroll = useRef(false);
  const unattendedPageIn = useRef<string | null>(null);
  const scrollByFinger = useCallback(() => {
    fingerScroll.current = true;
    unattendedPageIn.current = null;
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
  const admitsOlderPage = useCallback(() => {
    if (fingerScroll.current) return true;
    if (unattendedPageIn.current === conversationKey) return false;
    unattendedPageIn.current = conversationKey;
    return true;
  }, [conversationKey]);
  return useMemo(
    () => ({ admitsOlderPage, onFingerScrollBegin, onMomentumScrollBegin: scrollByFinger, onScrollSettle }),
    [admitsOlderPage, onFingerScrollBegin, scrollByFinger, onScrollSettle],
  );
}
