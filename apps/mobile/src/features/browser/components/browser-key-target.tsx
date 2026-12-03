import { requireNativeView, requireOptionalNativeModule } from "expo";
import type { Ref } from "react";
import type { NativeSyntheticEvent, ViewProps } from "react-native";
import type { HardwareKey } from "../model/browser-keys";

export interface BrowserKeyTargetHandle {
  capture(): Promise<void>;
}

interface NativeProps extends ViewProps {
  ref?: Ref<BrowserKeyTargetHandle>;
  enabled: boolean;
  onKey: (event: NativeSyntheticEvent<HardwareKey>) => void;
}

const NativeKeyTarget = requireOptionalNativeModule("OpenBotBrowserKeys")
  ? requireNativeView<NativeProps>("OpenBotBrowserKeys")
  : null;

const HIDDEN = { position: "absolute", left: -100, top: 0, width: 1, height: 1, opacity: 0 } as const;

export function BrowserKeyTarget({
  ref,
  enabled,
  onKey,
}: {
  ref: Ref<BrowserKeyTargetHandle>;
  enabled: boolean;
  onKey: (key: HardwareKey) => void;
}) {
  if (!NativeKeyTarget) return null;
  return (
    <NativeKeyTarget
      ref={ref}
      enabled={enabled}
      onKey={(event) => onKey(event.nativeEvent)}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={HIDDEN}
    />
  );
}
