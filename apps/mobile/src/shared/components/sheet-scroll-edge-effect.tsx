import MaskedView from "@react-native-masked-view/masked-view";
import type { StyleProp, ViewStyle } from "react-native";
import { View } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";

import { ProgressiveSheetBlur } from "@/shared/components/progressive-sheet-blur";
import { useEdgeMaskWidth } from "@/shared/lib/edge-mask-width";
import { isIOS } from "@/shared/lib/platform";

interface SheetScrollEdgeEffectProps {
  style: StyleProp<ViewStyle>;
  edge?: "top" | "bottom";
  surface?: "canvas" | "sheet";
}

export function SheetScrollEdgeEffect({ style, edge = "top", surface = "canvas" }: SheetScrollEdgeEffectProps) {
  const maskWidth = useEdgeMaskWidth();
  if (isIOS) return <ProgressiveSheetBlur style={style} edge={edge} surface={surface} />;

  return (
    <View pointerEvents="none" style={style}>
      <MaskedView
        style={{ flex: 1 }}
        maskElement={
          <Svg height="100%" width={maskWidth}>
            <Defs>
              <LinearGradient
                id="sheet-scroll-edge-mask"
                x1="0"
                x2="0"
                y1={edge === "top" ? "0" : "1"}
                y2={edge === "top" ? "1" : "0"}
              >
                <Stop offset="0" stopColor="#000000" stopOpacity="1" />
                <Stop offset="0.24" stopColor="#000000" stopOpacity={0.85} />
                <Stop offset="0.5" stopColor="#000000" stopOpacity={0.5} />
                <Stop offset="0.72" stopColor="#000000" stopOpacity={0.19} />
                <Stop offset="0.9" stopColor="#000000" stopOpacity={0.028} />
                <Stop offset="1" stopColor="#000000" stopOpacity="0" />
              </LinearGradient>
            </Defs>
            <Rect fill="url(#sheet-scroll-edge-mask)" height="100%" width={maskWidth} />
          </Svg>
        }
      >
        <View className={surface === "sheet" ? "flex-1 bg-sheet" : "flex-1 bg-background"} />
      </MaskedView>
    </View>
  );
}
