import { WIDGET_ICON_SHAPES } from "@openbot/brand/widget-icons";
import {
  WIDGET_BAR_HEIGHT,
  WIDGET_LABEL_GAP,
  WIDGET_TEXT_STYLES,
  type WidgetDesignFamily,
} from "@openbot/contracts/custom-widget-design";
import { Image } from "expo-image";
import { Typography } from "heroui-native";
import { type ReactNode, useId, useState } from "react";
import { type ImageStyle, Platform, StyleSheet, type TextStyle, View, type ViewStyle } from "react-native";
import Svg, { Circle, Defs, Ellipse, LinearGradient, Path, Rect, Stop } from "react-native-svg";
import {
  type CustomWidgetDesignProps,
  DESIGN_AREA_OPACITY,
  DESIGN_BAR_RADIUS,
  DESIGN_CHART_INSET,
  DESIGN_ICON_STROKE,
  DESIGN_LINE_WIDTH,
  type DesignAlign,
  type DesignAxis,
  type DesignChart,
  type DesignIcon,
  type DesignNode,
  type DesignPaint,
  type DesignProgress,
  type DesignStack,
  designBarRects,
  designChartPoints,
  designPaintIsGradient,
  designRingStroke,
} from "@/features/widgets/model/custom-widget-design";

const CONTENT_MARGIN = 16;
const ROUND = 9999;

const WEIGHTS = {
  regular: "400",
  medium: "500",
  semibold: "600",
  bold: "700",
  heavy: "800",
} as const satisfies Record<string, TextStyle["fontWeight"]>;

const FONT_FAMILIES: Record<string, string | undefined> = {
  monospaced: Platform.select({ ios: "Menlo", default: "monospace" }),
  serif: Platform.select({ ios: "Georgia", default: "serif" }),
};

const ICON_ELEMENTS = { path: Path, rect: Rect, circle: Circle, ellipse: Ellipse };

function flexAlign(align: DesignAlign): "flex-start" | "center" | "flex-end" {
  return align === "center" ? "center" : align === "end" ? "flex-end" : "flex-start";
}

function colorOf(paint: DesignPaint, dark: boolean): string {
  return (dark ? paint.dark : paint.light)[0] ?? (dark ? "#FFFFFF" : "#000000");
}

function flexStyle(node: DesignNode, parent: DesignAxis): ViewStyle {
  if (parent === "h")
    return {
      ...(node.flexH ? { flexGrow: 1, flexShrink: 1, flexBasis: 0, minWidth: 0 } : { flexShrink: 0 }),
      ...(node.flexV ? { alignSelf: "stretch" } : {}),
    };
  return {
    ...(node.flexV ? { flexGrow: 1, flexShrink: 1, flexBasis: 0, minHeight: 0 } : { flexShrink: 0 }),
    ...(node.flexH ? { alignSelf: "stretch" } : {}),
  };
}

function PaintFill({ paint, dark, radius = 0 }: { paint: DesignPaint; dark: boolean; radius?: number }) {
  const id = `paint${useId().replace(/[^a-zA-Z0-9]/gu, "")}`;
  const colors = dark ? paint.dark : paint.light;
  const stops = colors.map((color, index) => ({ color, offset: colors.length > 1 ? index / (colors.length - 1) : 0 }));
  return (
    <Svg style={StyleSheet.absoluteFill} pointerEvents="none">
      <Defs>
        <LinearGradient id={id} x1={paint.from.x} y1={paint.from.y} x2={paint.to.x} y2={paint.to.y}>
          {stops.map((stop) => (
            <Stop key={`${stop.offset}`} offset={stop.offset} stopColor={stop.color} />
          ))}
        </LinearGradient>
      </Defs>
      <Rect x={0} y={0} width="100%" height="100%" rx={radius} ry={radius} fill={`url(#${id})`} />
    </Svg>
  );
}

function IconView({ node, dark }: { node: DesignIcon; dark: boolean }) {
  const color = colorOf(node.color, dark);
  return (
    <Svg
      width={node.size}
      height={node.size}
      viewBox="0 0 20 20"
      fill="none"
      stroke={color}
      strokeWidth={DESIGN_ICON_STROKE}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {WIDGET_ICON_SHAPES[node.name].map(([tag, attributes]) => {
        const Shape = ICON_ELEMENTS[tag];
        const { "stroke-width": strokeWidth, ...geometry } = attributes;
        return (
          <Shape
            key={geometry.d ?? `${tag}-${geometry.x ?? geometry.cx}-${geometry.y ?? geometry.cy}-${geometry.r}`}
            {...geometry}
            strokeWidth={strokeWidth}
          />
        );
      })}
    </Svg>
  );
}

function ChartView({ node, dark, parent }: { node: DesignChart; dark: boolean; parent: DesignAxis }) {
  const [width, setWidth] = useState(0);
  const color = colorOf(node.color, dark);
  const points = designChartPoints(node.shares, width, node.height, DESIGN_CHART_INSET);
  const bars = designBarRects(node.shares, width, node.height, DESIGN_CHART_INSET).map((rect, index) => ({
    ...rect,
    key: node.bars[index]?.key ?? `${rect.x}`,
  }));
  const trace = points.map((point, index) => `${index === 0 ? "M" : "L"}${point.x} ${point.y}`).join(" ");
  const first = points[0];
  const last = points.at(-1);
  const caption = WIDGET_TEXT_STYLES.caption2;
  return (
    <View accessible accessibilityLabel={node.summary} style={{ ...flexStyle(node, parent), gap: WIDGET_LABEL_GAP }}>
      <View style={{ height: node.height }} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
        {width > 0 && first && last ? (
          <Svg width={width} height={node.height}>
            {node.kind === "bar" ? (
              bars.map((bar) => (
                <Rect
                  key={bar.key}
                  x={bar.x}
                  y={bar.y}
                  width={bar.width}
                  height={bar.height}
                  rx={DESIGN_BAR_RADIUS}
                  fill={color}
                />
              ))
            ) : (
              <>
                {node.kind === "area" ? (
                  <Path
                    d={`M${first.x} ${node.height} ${trace.replace("M", "L")} L${last.x} ${node.height} Z`}
                    fill={color}
                    fillOpacity={DESIGN_AREA_OPACITY}
                  />
                ) : null}
                <Path
                  d={trace}
                  fill="none"
                  stroke={color}
                  strokeWidth={DESIGN_LINE_WIDTH}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </>
            )}
          </Svg>
        ) : null}
      </View>
      {node.labels.length > 0 ? (
        <View className="flex-row justify-between">
          {node.labels.map((item) => (
            <Typography
              key={item.key}
              numberOfLines={1}
              maxFontSizeMultiplier={1}
              style={{
                ...(node.kind === "bar" ? { flex: 1, textAlign: "center" } : {}),
                fontSize: caption.size,
                lineHeight: caption.line,
                color,
              }}
            >
              {item.value}
            </Typography>
          ))}
        </View>
      ) : null}
    </View>
  );
}

function ProgressView({ node, dark, parent }: { node: DesignProgress; dark: boolean; parent: DesignAxis }) {
  const color = colorOf(node.color, dark);
  const track = colorOf(node.track, dark);
  const value = { min: 0, max: 100, now: Math.round(node.share * 100) };
  const caption = node.label ? (
    <Typography
      numberOfLines={1}
      maxFontSizeMultiplier={1}
      style={{
        fontSize: WIDGET_TEXT_STYLES.caption.size,
        lineHeight: WIDGET_TEXT_STYLES.caption.line,
        fontWeight: "600",
        color,
      }}
    >
      {node.label}
    </Typography>
  ) : null;
  if (node.shape === "bar")
    return (
      <View
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel={node.summary}
        accessibilityValue={value}
        style={{ ...flexStyle(node, parent), gap: WIDGET_LABEL_GAP }}
      >
        {caption}
        <View
          className="overflow-hidden"
          style={{ height: WIDGET_BAR_HEIGHT, borderRadius: WIDGET_BAR_HEIGHT / 2, backgroundColor: track }}
        >
          <View
            style={{
              width: `${node.share * 100}%`,
              height: WIDGET_BAR_HEIGHT,
              borderRadius: WIDGET_BAR_HEIGHT / 2,
              backgroundColor: color,
            }}
          />
        </View>
      </View>
    );
  const stroke = designRingStroke(node.size);
  const radius = (node.size - stroke) / 2;
  const length = 2 * Math.PI * radius;
  const center = node.size / 2;
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={node.summary}
      accessibilityValue={value}
      className="items-center justify-center"
      style={{ width: node.size, height: node.size }}
    >
      <Svg width={node.size} height={node.size} style={StyleSheet.absoluteFill}>
        <Circle cx={center} cy={center} r={radius} stroke={track} strokeWidth={stroke} fill="none" />
        {node.share > 0 ? (
          <Circle
            cx={center}
            cy={center}
            r={radius}
            stroke={color}
            strokeWidth={stroke}
            strokeLinecap="round"
            fill="none"
            strokeDasharray={`${length * Math.min(0.9999, node.share)} ${length}`}
            transform={`rotate(-90 ${center} ${center})`}
          />
        ) : null}
      </Svg>
      {caption}
    </View>
  );
}

function ZChildren({ node, dark }: { node: DesignStack; dark: boolean }) {
  const flow = node.children.findIndex((child) => !(child.flexH && child.flexV));
  const align = flexAlign(node.align);
  return node.children.map((child, index) =>
    index === flow ? (
      <NodeView key={child.key} node={child} parent="v" dark={dark} />
    ) : (
      <View
        key={child.key}
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, { padding: node.padding, alignItems: align, justifyContent: align }]}
      >
        <NodeView node={child} parent="v" dark={dark} />
      </View>
    ),
  );
}

function StackView({ node, parent, dark }: { node: DesignStack; parent: DesignAxis; dark: boolean }) {
  const gradient = node.background && designPaintIsGradient(node.background) ? node.background : null;
  const align = flexAlign(node.align);
  const style: ViewStyle = {
    ...flexStyle(node, parent),
    flexDirection: node.axis === "h" ? "row" : "column",
    alignItems: align,
    justifyContent: node.axis === "z" ? align : "flex-start",
    gap: node.axis === "z" ? 0 : node.spacing,
    padding: node.padding,
    borderRadius: node.radius,
    borderCurve: "continuous",
    overflow: node.radius > 0 || node.background ? "hidden" : "visible",
    backgroundColor: node.background && !gradient ? colorOf(node.background, dark) : undefined,
  };
  return (
    <View style={style}>
      {gradient ? <PaintFill paint={gradient} dark={dark} /> : null}
      {node.axis === "z" ? (
        <ZChildren node={node} dark={dark} />
      ) : (
        node.children.map((child) => <NodeView key={child.key} node={child} parent={node.axis} dark={dark} />)
      )}
    </View>
  );
}

function NodeView({ node, parent, dark }: { node: DesignNode; parent: DesignAxis; dark: boolean }): ReactNode {
  switch (node.type) {
    case "stack":
      return <StackView node={node} parent={parent} dark={dark} />;
    case "text":
    case "date": {
      const lines = node.type === "text" && node.lines > 0 ? node.lines : node.type === "date" ? 1 : undefined;
      const align = node.type === "text" ? node.align : null;
      const family = node.type === "text" ? FONT_FAMILIES[node.design] : undefined;
      return (
        <Typography
          numberOfLines={lines}
          maxFontSizeMultiplier={1}
          style={{
            ...flexStyle(node, parent),
            ...(parent === "h" ? { flexShrink: 1 } : {}),
            fontSize: node.size,
            lineHeight: node.line,
            fontWeight: WEIGHTS[node.weight],
            ...(family ? { fontFamily: family } : {}),
            color: colorOf(node.color, dark),
            textAlign: align === "center" ? "center" : align === "end" ? "right" : "left",
          }}
        >
          {node.text}
        </Typography>
      );
    }
    case "icon":
      return (
        <View style={{ width: node.size, height: node.size }}>
          <IconView node={node} dark={dark} />
        </View>
      );
    case "picture": {
      const style: ImageStyle = {
        ...flexStyle(node, parent),
        ...(node.width !== null ? { width: node.width } : {}),
        ...(node.height !== null ? { height: node.height } : {}),
        borderRadius: node.radius,
        overflow: "hidden",
      };
      return node.file ? (
        <Image source={{ uri: node.file }} contentFit={node.fit === "fill" ? "cover" : "contain"} style={style} />
      ) : (
        <View style={{ ...style, backgroundColor: colorOf(node.placeholder, dark) }} />
      );
    }
    case "shape": {
      const gradient = designPaintIsGradient(node.paint);
      const radius = node.shape === "rect" ? node.radius : ROUND;
      return (
        <View
          style={{
            ...flexStyle(node, parent),
            ...(node.width !== null ? { width: node.width } : {}),
            ...(node.height !== null ? { height: node.height } : {}),
            ...(node.shape === "circle" && node.width === null ? { aspectRatio: 1 } : {}),
            borderRadius: radius,
            borderCurve: "continuous",
            overflow: "hidden",
            backgroundColor: gradient ? undefined : colorOf(node.paint, dark),
          }}
        >
          {gradient ? <PaintFill paint={node.paint} dark={dark} /> : null}
        </View>
      );
    }
    case "chart":
      return <ChartView node={node} dark={dark} parent={parent} />;
    case "progress":
      return <ProgressView node={node} dark={dark} parent={parent} />;
    case "spacer":
      if (parent === "z") return null;
      return (
        <View
          style={{
            flexGrow: 1,
            flexShrink: 1,
            flexBasis: 0,
            ...(node.axis === "h" ? { minWidth: node.size } : { minHeight: node.size }),
          }}
        />
      );
  }
}

export function CustomWidgetDesignView({
  design,
  family,
  dark,
}: {
  design: CustomWidgetDesignProps;
  family: WidgetDesignFamily;
  dark: boolean;
}) {
  const gradient = designPaintIsGradient(design.background);
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: colorOf(design.background, dark) }]}>
      {gradient ? <PaintFill paint={design.background} dark={dark} /> : null}
      {design.picture ? (
        <Image source={{ uri: design.picture }} contentFit="cover" style={StyleSheet.absoluteFill} />
      ) : null}
      {design.picture && design.dim > 0 ? (
        <View style={[StyleSheet.absoluteFill, { backgroundColor: "#000000", opacity: design.dim }]} />
      ) : null}
      <View style={{ flex: 1, padding: CONTENT_MARGIN }}>
        <NodeView node={design.families[family].root} parent="v" dark={dark} />
      </View>
    </View>
  );
}
