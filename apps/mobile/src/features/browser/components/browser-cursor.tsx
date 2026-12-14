import type { BrowserViewCursor } from "@openbot/contracts/team-protocol/browser-view-v1";
import { View } from "react-native";
import Animated, { type SharedValue, useAnimatedStyle } from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";
import {
  Ban,
  CircleQuestionMark as CircleHelp,
  Crosshair,
  Grab,
  Hand,
  LoaderCircle,
  Move,
  MoveDiagonal,
  MoveDiagonal2,
  MoveHorizontal,
  MoveVertical,
  type OpenBotIcon,
  Plus,
  Pointer,
  TextCursor,
  ZoomIn,
  ZoomOut,
} from "@/shared/ui/icons";
import type { Point, Rect, Zoom } from "../model/live-view-geometry";

const CURSOR_SIZE = 26;
const ARROW_UNITS = 24;
const ICON_UNITS = 20;
const CENTER = { x: 10, y: 10 };
const LENS = { x: 8.6, y: 8.6 };
const INK = "#000000";
const EDGE = "#ffffff";

const GLYPHS: Record<
  Exclude<BrowserViewCursor, "default" | "none" | "progress">,
  { icon: OpenBotIcon; hotspot: Point }
> = {
  pointer: { icon: Pointer, hotspot: { x: 8.5, y: 2 } },
  text: { icon: TextCursor, hotspot: CENTER },
  "vertical-text": { icon: TextCursor, hotspot: CENTER },
  crosshair: { icon: Crosshair, hotspot: CENTER },
  cell: { icon: Plus, hotspot: CENTER },
  wait: { icon: LoaderCircle, hotspot: CENTER },
  help: { icon: CircleHelp, hotspot: CENTER },
  move: { icon: Move, hotspot: CENTER },
  grab: { icon: Hand, hotspot: CENTER },
  grabbing: { icon: Grab, hotspot: CENTER },
  "not-allowed": { icon: Ban, hotspot: CENTER },
  "zoom-in": { icon: ZoomIn, hotspot: LENS },
  "zoom-out": { icon: ZoomOut, hotspot: LENS },
  "ew-resize": { icon: MoveHorizontal, hotspot: CENTER },
  "col-resize": { icon: MoveHorizontal, hotspot: CENTER },
  "ns-resize": { icon: MoveVertical, hotspot: CENTER },
  "row-resize": { icon: MoveVertical, hotspot: CENTER },
  "nesw-resize": { icon: MoveDiagonal, hotspot: CENTER },
  "nwse-resize": { icon: MoveDiagonal2, hotspot: CENTER },
};
const ARROW_HOTSPOT: Point = { x: 5, y: 3 };

function glyph(cursor: BrowserViewCursor) {
  return cursor === "default" || cursor === "none" || cursor === "progress" ? null : GLYPHS[cursor];
}

export function BrowserCursor({
  cursor,
  pointer,
  fitted,
  zoom,
}: {
  cursor: BrowserViewCursor;
  pointer: SharedValue<Point>;
  fitted: SharedValue<Rect>;
  zoom: SharedValue<Zoom>;
}) {
  const shape = glyph(cursor);
  const hotspot = shape?.hotspot ?? ARROW_HOTSPOT;
  const units = shape ? ICON_UNITS : ARROW_UNITS;
  const offsetX = (hotspot.x / units) * CURSOR_SIZE;
  const offsetY = (hotspot.y / units) * CURSOR_SIZE;
  const style = useAnimatedStyle(() => {
    const rect = fitted.value;
    const { scale, x, y } = zoom.value;
    const at = pointer.value;
    return {
      opacity: rect.width > 0 ? 1 : 0,
      transform: [
        { translateX: (rect.x + at.x * rect.width) * scale + x - offsetX },
        { translateY: (rect.y + at.y * rect.height) * scale + y - offsetY },
      ],
    };
  });
  return (
    <Animated.View
      pointerEvents="none"
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      style={[{ position: "absolute", left: 0, top: 0, width: CURSOR_SIZE, height: CURSOR_SIZE }, style]}
    >
      {shape ? <OutlinedIcon icon={shape.icon} /> : <Arrow />}
    </Animated.View>
  );
}

function Arrow() {
  return (
    <Svg width={CURSOR_SIZE} height={CURSOR_SIZE} viewBox={`0 0 ${ARROW_UNITS} ${ARROW_UNITS}`}>
      <Path
        d="M5 3 L5 19.6 L9.3 15.5 L12.1 21.6 L14.9 20.4 L12.2 14.4 L18 14.4 Z"
        fill={INK}
        stroke={EDGE}
        strokeWidth={1.6}
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function OutlinedIcon({ icon: Icon }: { icon: OpenBotIcon }) {
  return (
    <View style={{ width: CURSOR_SIZE, height: CURSOR_SIZE }}>
      <View style={{ position: "absolute", inset: 0 }}>
        <Icon size={CURSOR_SIZE} color={EDGE} strokeWidth={(5 * CURSOR_SIZE) / ARROW_UNITS} />
      </View>
      <View style={{ position: "absolute", inset: 0 }}>
        <Icon size={CURSOR_SIZE} color={INK} strokeWidth={(2 * CURSOR_SIZE) / ARROW_UNITS} />
      </View>
    </View>
  );
}
