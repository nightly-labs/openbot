import { createContext, type ReactNode, useContext, useEffect, useRef, useState } from "react";
import { Dimensions, type LayoutChangeEvent, Modal } from "react-native";
import { isIOS } from "@/shared/lib/platform";

const SETTLE_FALLBACK_MS = 150;

const InOverlayModal = createContext(false);

export function OverlayModal({
  children,
  onRequestClose,
  transparent = true,
}: {
  children: ReactNode;
  onRequestClose: () => void;
  transparent?: boolean;
}) {
  return (
    <Modal
      visible
      transparent={transparent}
      animationType="none"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onRequestClose}
    >
      <InOverlayModal.Provider value>{children}</InOverlayModal.Provider>
    </Modal>
  );
}

function fillsScreen(event: LayoutChangeEvent): boolean {
  return event.nativeEvent.layout.height >= Dimensions.get("screen").height - 1;
}

export function useSettledOverlay(): { settled: boolean; onLayout: (event: LayoutChangeEvent) => void } {
  const inModal = useContext(InOverlayModal);
  const [settled, setSettled] = useState(!inModal);
  const layouts = useRef(0);
  useEffect(() => {
    if (settled) return;
    const timer = setTimeout(() => setSettled(true), SETTLE_FALLBACK_MS);
    return () => clearTimeout(timer);
  }, [settled]);
  const onLayout = (event: LayoutChangeEvent) => {
    layouts.current += 1;
    if (layouts.current > 1 || fillsScreen(event)) setSettled(true);
  };
  return { settled, onLayout };
}

export const SHEET_GAP = 8;
const SHEET_PADDING_BOTTOM = 18;

export function sheetBottomSpace(bottomInset: number): { marginBottom: number; paddingBottom: number } {
  if (isIOS) return { marginBottom: SHEET_GAP, paddingBottom: Math.max(SHEET_PADDING_BOTTOM, bottomInset - SHEET_GAP) };
  return { marginBottom: Math.max(bottomInset, SHEET_GAP), paddingBottom: SHEET_PADDING_BOTTOM };
}
