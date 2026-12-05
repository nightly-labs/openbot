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
  const loadOlderPage = useCallback(
    (load: () => boolean) => {
      if (fingerScroll.current) {
        load();
        return;
      }
      if (unattendedPageIn.current === conversationKey) return;
      if (load()) unattendedPageIn.current = conversationKey;
    },
    [conversationKey],
  );
  return useMemo(
    () => ({ loadOlderPage, onFingerScrollBegin, onMomentumScrollBegin: scrollByFinger, onScrollSettle }),
    [loadOlderPage, onFingerScrollBegin, scrollByFinger, onScrollSettle],
  );
}
