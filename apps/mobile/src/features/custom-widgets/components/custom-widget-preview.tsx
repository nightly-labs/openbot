import {
  WIDGET_CONTENT_MARGIN,
  WIDGET_CORNER_RADIUS,
  WIDGET_FAMILY_SIZES,
  type WidgetDesignFamily,
} from "@openbot/contracts/custom-widget-design";
import type { CustomWidget } from "@openbot/contracts/custom-widgets";
import { Typography } from "heroui-native";
import { type ReactNode, useMemo } from "react";
import { type TextStyle, View } from "react-native";
import { useUniwind } from "uniwind";
import { resolveCustomWidgetDesign } from "@/features/widgets/model/custom-widget-design";
import {
  type CustomWidgetView,
  customWidgetTextColors,
  customWidgetView,
} from "@/features/widgets/model/custom-widget-view";
import { useText } from "@/shared/lib/text";
import { useCustomWidgetPictures } from "../model/use-custom-widget-pictures";
import { CustomWidgetDesignView } from "./custom-widget-design-view";

export type CustomWidgetSize = WidgetDesignFamily;

export const CUSTOM_WIDGET_SIZES: Record<CustomWidgetSize, { width: number; height: number }> = WIDGET_FAMILY_SIZES;

const WIDGET_RADIUS = WIDGET_CORNER_RADIUS;
const CONTENT_MARGIN = WIDGET_CONTENT_MARGIN;
const PROGRESS_HEIGHT = 4;

const TEXT_STYLES = {
  largeTitle: { fontSize: 34, lineHeight: 41 },
  title: { fontSize: 28, lineHeight: 34 },
  title3: { fontSize: 20, lineHeight: 25 },
  headline: { fontSize: 17, lineHeight: 22 },
  body: { fontSize: 17, lineHeight: 22 },
  subheadline: { fontSize: 15, lineHeight: 20 },
  footnote: { fontSize: 13, lineHeight: 18 },
  caption: { fontSize: 12, lineHeight: 16 },
  caption2: { fontSize: 11, lineHeight: 13 },
} as const satisfies Record<string, TextStyle>;

type TextStyleName = keyof typeof TEXT_STYLES;

const TABULAR: TextStyle = { fontVariant: ["tabular-nums"] };

interface BarsShape {
  height: number;
  width: number;
  column: number;
  gap: number;
  labels: boolean;
}

const SMALL_BARS: BarsShape = { height: 26, width: 9, column: 9, gap: 5, labels: false };
const MEDIUM_BARS: BarsShape = { height: 64, width: 12, column: 20, gap: 3, labels: true };
const LARGE_BARS: BarsShape = { height: 150, width: 24, column: 28, gap: 12, labels: true };

function Line({
  children,
  style,
  color,
  lines = 1,
  weight,
}: {
  children: string;
  style: TextStyleName;
  color: string;
  lines?: number;
  weight?: "semibold" | "bold";
}) {
  return (
    <Typography
      numberOfLines={lines}
      maxFontSizeMultiplier={1}
      style={{
        ...TEXT_STYLES[style],
        color,
        fontWeight: weight === "bold" ? "700" : weight === "semibold" ? "600" : "400",
      }}
    >
      {children}
    </Typography>
  );
}

function Big({ value, style, color }: { value: string; style: TextStyleName; color: string }) {
  return (
    <Typography
      numberOfLines={1}
      adjustsFontSizeToFit
      minimumFontScale={0.5}
      maxFontSizeMultiplier={1}
      style={{ ...TEXT_STYLES[style], ...TABULAR, color, fontWeight: "700" }}
    >
      {value}
    </Typography>
  );
}

function Gap({ size }: { size: number }) {
  return <View style={{ height: size }} />;
}

function Push() {
  return <View className="flex-1" />;
}

function Bars({ view, ink, muted, shape }: { view: CustomWidgetView; ink: string; muted: string; shape: BarsShape }) {
  return (
    <View accessible accessibilityLabel={view.trend} className="flex-row items-end" style={{ gap: shape.gap }}>
      {view.bars.map((bar, index) => (
        <View key={bar.key} className="items-center" style={{ width: shape.column, gap: 3 }}>
          <View className="justify-end" style={{ height: shape.height }}>
            <View
              style={{
                width: shape.width,
                height: Math.max(3, Math.round(bar.share * shape.height)),
                borderRadius: 3,
                backgroundColor: ink,
                opacity: index === view.bars.length - 1 ? 1 : 0.5,
              }}
            />
          </View>
          {shape.labels && bar.label ? (
            <Typography
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.7}
              maxFontSizeMultiplier={1}
              style={{ ...TEXT_STYLES.caption2, color: muted }}
            >
              {bar.label}
            </Typography>
          ) : null}
        </View>
      ))}
    </View>
  );
}

function Progress({ view, ink, track }: { view: CustomWidgetView; ink: string; track: string }) {
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={view.progress}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(view.share * 100) }}
      className="overflow-hidden rounded-full"
      style={{ height: PROGRESS_HEIGHT, backgroundColor: track }}
    >
      <View style={{ width: `${Math.round(view.share * 100)}%`, height: PROGRESS_HEIGHT, backgroundColor: ink }} />
    </View>
  );
}

function WidgetBody({
  view,
  name,
  updated,
  size,
  dark,
}: {
  view: CustomWidgetView;
  name: string;
  updated: string;
  size: CustomWidgetSize;
  dark: boolean;
}): ReactNode {
  const ink = dark ? view.inkDark : view.ink;
  const { primary, secondary, track } = customWidgetTextColors(dark);
  const small = size === "small";
  const large = size === "large" || size === "extraLarge";
  const title = (
    <Line style={small ? "subheadline" : "headline"} color={primary} weight="semibold">
      {name}
    </Line>
  );
  const footer = (
    <Line style="caption2" color={secondary}>
      {updated}
    </Line>
  );
  const trend = view.bars.length > 0;

  if (view.layout === "number") {
    if (small)
      return (
        <>
          {title}
          <Big value={view.value} style="largeTitle" color={ink} />
          {!trend && view.caption ? (
            <Line style="caption" color={secondary} lines={2}>
              {view.caption}
            </Line>
          ) : null}
          <Push />
          {trend ? <Bars view={view} ink={ink} muted={secondary} shape={SMALL_BARS} /> : null}
          {trend ? <Gap size={6} /> : null}
          {footer}
        </>
      );
    if (!large)
      return (
        <View className="flex-1 flex-row" style={{ gap: 12 }}>
          <View className="min-w-0 flex-1" style={{ gap: 2 }}>
            {title}
            <Big value={view.value} style="title" color={ink} />
            {view.caption ? (
              <Line style="footnote" color={secondary} lines={trend ? 2 : 3}>
                {view.caption}
              </Line>
            ) : null}
            <Push />
            {footer}
          </View>
          {trend ? (
            <View className="justify-end">
              <Bars view={view} ink={ink} muted={secondary} shape={MEDIUM_BARS} />
            </View>
          ) : null}
        </View>
      );
    return (
      <>
        {title}
        <Big value={view.value} style="largeTitle" color={ink} />
        {view.caption ? (
          <Line style="body" color={secondary} lines={3}>
            {view.caption}
          </Line>
        ) : null}
        <Push />
        {trend ? <Bars view={view} ink={ink} muted={secondary} shape={LARGE_BARS} /> : null}
        <Gap size={12} />
        {footer}
      </>
    );
  }

  if (view.layout === "progress") {
    const amount = (
      <Line style={small ? "footnote" : "subheadline"} color={secondary}>
        {view.progress}
      </Line>
    );
    return (
      <>
        {title}
        <Gap size={4} />
        {small ? (
          <>
            <Big value={view.percent} style="title" color={ink} />
            {amount}
          </>
        ) : (
          <View className="flex-row items-end" style={{ gap: 8 }}>
            <Big value={view.percent} style={large ? "largeTitle" : "title"} color={ink} />
            <View style={{ paddingBottom: 4 }}>{amount}</View>
          </View>
        )}
        <Push />
        <Progress view={view} ink={ink} track={track} />
        {view.caption && !small ? (
          <View style={{ paddingTop: 6 }}>
            <Line style={large ? "body" : "footnote"} color={secondary} lines={large ? 4 : 1}>
              {view.caption}
            </Line>
          </View>
        ) : null}
        <Gap size={8} />
        {footer}
      </>
    );
  }

  if (view.layout === "list") {
    const style: TextStyleName = large ? "body" : "footnote";
    return (
      <>
        {title}
        <Gap size={4} />
        <View style={{ gap: large ? 14 : 4 }}>
          {view.rows.slice(0, small ? 3 : 4).map((row) => (
            <View key={row.key} className="flex-row items-center" style={{ gap: 8 }}>
              <View className="min-w-0 flex-1">
                <Line style={style} color={secondary}>
                  {row.label}
                </Line>
              </View>
              <Typography
                numberOfLines={1}
                maxFontSizeMultiplier={1}
                style={{ ...TEXT_STYLES[style], ...TABULAR, color: ink, fontWeight: "600" }}
              >
                {row.value}
              </Typography>
            </View>
          ))}
        </View>
        <Push />
        {footer}
      </>
    );
  }

  return (
    <>
      {title}
      <Gap size={small ? 4 : 6} />
      <Line style={large ? "title3" : small ? "subheadline" : "body"} color={primary} lines={large ? 9 : small ? 4 : 3}>
        {view.text}
      </Line>
      <Push />
      {footer}
    </>
  );
}

export function CustomWidgetPreview({
  widget,
  serverId,
  size = "medium",
  width,
  appearance,
}: {
  widget: CustomWidget;
  serverId?: string;
  size?: CustomWidgetSize;
  width?: number;
  appearance?: "light" | "dark";
}) {
  const text = useText();
  const { t, format } = text;
  const { theme } = useUniwind();
  const dark = (appearance ?? theme) === "dark";
  const picture = useCustomWidgetPictures(serverId, widget);
  const view = useMemo(() => customWidgetView(widget, text), [widget, text]);
  const design = useMemo(
    () =>
      widget.body.layout === "design"
        ? resolveCustomWidgetDesign({ design: widget.body.design, text, now: Date.now(), picture, art: null })
        : null,
    [widget, text, picture],
  );
  const frame = CUSTOM_WIDGET_SIZES[size];
  const scale = width === undefined ? 1 : width / frame.width;
  const updated = t("mobile.widget.updated", {
    time: format.date(new Date(widget.updatedAt), { hour: "2-digit", minute: "2-digit" }),
  });
  return (
    <View
      accessible
      accessibilityLabel={t("mobile.widget.custom.settings.preview", { name: widget.name })}
      style={{ width: frame.width * scale, height: frame.height * scale }}
    >
      <View
        className="overflow-hidden"
        style={{
          position: "absolute",
          left: (frame.width * scale - frame.width) / 2,
          top: (frame.height * scale - frame.height) / 2,
          width: frame.width,
          height: frame.height,
          transform: [{ scale }],
          borderRadius: WIDGET_RADIUS,
          borderCurve: "continuous",
          backgroundColor: dark ? view.fillDark : view.fill,
          padding: design ? 0 : CONTENT_MARGIN,
        }}
      >
        {design ? (
          <CustomWidgetDesignView design={design} family={size} dark={dark} />
        ) : (
          <WidgetBody view={view} name={widget.name} updated={updated} size={size} dark={dark} />
        )}
      </View>
    </View>
  );
}

export function customWidgetPreviewSize(widget: CustomWidget): "small" | "medium" {
  const body = widget.body;
  if (body.layout === "list" || body.layout === "design") return "medium";
  if (body.layout === "number" && body.trend !== undefined) return "medium";
  return "small";
}
