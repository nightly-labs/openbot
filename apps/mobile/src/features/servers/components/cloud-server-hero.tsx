import { Canvas, LinearGradient, RadialGradient, Rect } from "@shopify/react-native-skia";
import { Image } from "expo-image";
import { HeaderHeightContext } from "expo-router/react-navigation";
import { useContext, useEffect, useState } from "react";
import { useWindowDimensions, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import { useCSSVariable } from "uniwind";
import { useServerPlush } from "@/features/servers/model/server-plush";
import { withAlpha } from "@/features/settings/model/credit-pack-look";
import { ANDROID_BLUR } from "@/shared/components/glass-capsule";
import { useReducedMotion } from "@/shared/lib/motion";
import { isIOS } from "@/shared/lib/platform";

const CONTENT_SPACE = 104;
const SIDE_BLEED = 16;
const TOP_BLEED = 160;
const GLOW_SHARE = 0.62;
const BIG_SIZE = 210;
const SMALL_SIZE = 132;
const GRADIENT_EXTRA = 150;
const FLOAT_MS = 3200;
const FLOAT_EASING = Easing.inOut(Easing.sin);
const FADE_MS = 400;

interface CloudSpec {
  id: string;
  color: string;
  size: number;
  x: number;
  y: number;
  float: number;
  delay: number;
}

function hexColor(value: string): `#${string}` | null {
  return value.startsWith("#") ? `#${value.slice(1)}` : null;
}

function FloatingCloud({ cloud, still }: { cloud: CloudSpec; still: boolean }) {
  const uri = useServerPlush(cloud.id, { shape: "nuage", color: hexColor(cloud.color) }, cloud.size, 1).uri;
  const lift = useSharedValue(0);
  useEffect(() => {
    if (still) {
      lift.value = 0;
      return;
    }
    lift.value = withDelay(
      cloud.delay,
      withRepeat(withTiming(-cloud.float, { duration: FLOAT_MS, easing: FLOAT_EASING }), -1, true),
    );
  }, [cloud.delay, cloud.float, lift, still]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: lift.value }] }));
  return (
    <Animated.View
      style={[
        {
          position: "absolute",
          width: cloud.size,
          height: cloud.size,
          left: "50%",
          top: cloud.y,
          marginLeft: cloud.x - cloud.size / 2,
        },
        style,
      ]}
    >
      {uri ? <Image source={{ uri }} style={{ width: cloud.size, height: cloud.size }} transition={FADE_MS} /> : null}
    </Animated.View>
  );
}

export type CloudBackdropLayer = "all" | "gradient" | "clouds";

export function CloudServerBackdrop({
  space = CONTENT_SPACE,
  layer = "all",
}: {
  space?: number;
  layer?: CloudBackdropLayer;
}) {
  const still = useReducedMotion();
  const headerHeight = useContext(HeaderHeightContext) ?? 0;
  const blue = String(useCSSVariable("--openbot-credit-basic"));
  const white = String(useCSSVariable("--openbot-credit-card-light"));
  const [width, setWidth] = useState(0);
  const { width: windowWidth } = useWindowDimensions();
  const glowRadius = (windowWidth + SIDE_BLEED * 2) * GLOW_SHARE;
  const headerLift = isIOS || ANDROID_BLUR ? headerHeight : 0;
  const lift = headerLift + TOP_BLEED;
  const cloudsCenter = TOP_BLEED + headerLift * 0.45 + 40;
  const height = Math.max(lift + space + GRADIENT_EXTRA, cloudsCenter + glowRadius);
  const bleedEnd = TOP_BLEED / height;
  const clouds: CloudSpec[] = [
    {
      id: "cloud-hero-big",
      color: blue,
      size: BIG_SIZE,
      x: 96,
      y: cloudsCenter - BIG_SIZE / 2,
      float: 6,
      delay: 0,
    },
    {
      id: "cloud-hero-small",
      color: white,
      size: SMALL_SIZE,
      x: 0,
      y: cloudsCenter + 36 - SMALL_SIZE / 2,
      float: 8,
      delay: 900,
    },
  ];
  return (
    <View
      style={space > 0 ? { height: space } : { position: "absolute", top: 0, left: 0, right: 0, height: 0 }}
      pointerEvents="none"
    >
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
        style={{ position: "absolute", top: -lift, left: -SIDE_BLEED, right: -SIDE_BLEED, height }}
      >
        {width > 0 && layer !== "clouds" ? (
          <Canvas style={{ position: "absolute", left: 0, top: 0, width, height }}>
            <Rect x={0} y={0} width={width} height={height}>
              <LinearGradient
                start={{ x: 0, y: 0 }}
                end={{ x: 0, y: height }}
                colors={[withAlpha(blue, 0.34), withAlpha(blue, 0.34), withAlpha(blue, 0.12), withAlpha(blue, 0)]}
                positions={[0, bleedEnd, bleedEnd + (1 - bleedEnd) * 0.55, 1]}
              />
            </Rect>
            <Rect x={0} y={0} width={width} height={height}>
              <RadialGradient
                c={{ x: width / 2 + 60, y: cloudsCenter }}
                r={glowRadius}
                colors={[withAlpha(white, 0.42), withAlpha(blue, 0.26), withAlpha(blue, 0)]}
                positions={[0, 0.45, 1]}
              />
            </Rect>
          </Canvas>
        ) : null}
        {layer === "gradient"
          ? null
          : clouds.map((cloud) => <FloatingCloud key={cloud.id} cloud={cloud} still={still} />)}
      </View>
    </View>
  );
}
