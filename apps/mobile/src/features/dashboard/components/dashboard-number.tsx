import { CHART_THEME_COLORS } from "@openbot/contracts/chat-visual";
import {
  type DashboardChangeDirection,
  type DashboardChangeTone,
  type DashboardNumbersBody,
  type DashboardSparkline,
  type DashboardStatBody,
  type DashboardStatChange,
  type DashboardStatProgress,
  dashboardProgressShare,
  dashboardTrendPoints,
  dashboardTrendReading,
} from "@openbot/contracts/ipc";
import type { MobileTextKey } from "@openbot/i18n/mobile";
import { Typography } from "heroui-native";
import { useId, useMemo, useState } from "react";
import { type GestureResponderEvent, View } from "react-native";
import Svg, { Circle, Defs, Line, LinearGradient, Path, Stop } from "react-native-svg";
import { useCSSVariable, useUniwind } from "uniwind";
import { useText } from "@/shared/lib/text";
import { typeScale } from "@/shared/lib/type-scale";
import { ArrowDown, ArrowUp, Minus } from "@/shared/ui/icons";

const VALUE_STYLE = { ...typeScale.largeTitle, fontVariant: ["tabular-nums" as const] };
const NUMBER_VALUE_STYLE = { ...typeScale.taskHeading, fontVariant: ["tabular-nums" as const] };
const CHANGE_STYLE = { ...typeScale.small, fontVariant: ["tabular-nums" as const] };
export const TREND_HEIGHT = 56;
const TREND_STROKE = 2;
const TREND_DOT_RADIUS = 3.5;
const TREND_DOT_RING = 2;
const TREND_INSET = TREND_DOT_RADIUS + TREND_DOT_RING;
const BAR_HEIGHT = 6;
const RING_SIZE = 56;
const RING_STROKE = 6;
const RING_RADIUS = (RING_SIZE - RING_STROKE) / 2;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;
const CHANGE_ICON_SIZE = 12;
const TREND_FILL_OPACITY = 0.2;
const TRACK_OPACITY = 0.1;

const CHANGE_LABELS = {
  up: "mobile.server.dashboard.up",
  down: "mobile.server.dashboard.down",
  flat: "mobile.server.dashboard.flat",
} as const satisfies Record<DashboardChangeDirection, MobileTextKey>;

const CHANGE_ICONS = { up: ArrowUp, down: ArrowDown, flat: Minus } as const;

function useToneColors(tone: DashboardChangeTone | undefined) {
  const success = String(useCSSVariable("--openbot-success-text"));
  const successSoft = String(useCSSVariable("--openbot-success-soft"));
  const danger = String(useCSSVariable("--openbot-danger-text"));
  const dangerSoft = String(useCSSVariable("--openbot-danger-soft"));
  const neutral = String(useCSSVariable("--openbot-text-grouped-secondary"));
  const neutralSoft = String(useCSSVariable("--openbot-bg-control"));
  const { theme } = useUniwind();
  const palette = CHART_THEME_COLORS[theme === "dark" ? "dark" : "light"];
  switch (tone) {
    case "good":
      return { text: success, soft: successSoft, line: palette["--chart-positive"] };
    case "bad":
      return { text: danger, soft: dangerSoft, line: palette["--chart-negative"] };
    case "neutral":
    case undefined:
      return { text: neutral, soft: neutralSoft, line: palette["--chart-1"] };
  }
}

function progressPercent(progress: DashboardStatProgress): number {
  return Math.round(dashboardProgressShare(progress) * 100);
}

function StatChange({ change, color, background }: { change: DashboardStatChange; color: string; background: string }) {
  const { t } = useText();
  const Icon = CHANGE_ICONS[change.direction];
  return (
    <View
      accessible
      accessibilityLabel={`${t(CHANGE_LABELS[change.direction])} ${change.text}`}
      className="flex-row items-center gap-0.5 self-start rounded-full px-1.5 py-px"
      style={{ backgroundColor: background }}
    >
      <Icon color={color} size={CHANGE_ICON_SIZE} />
      <Typography.Paragraph className="font-medium" style={[CHANGE_STYLE, { color }]} numberOfLines={1}>
        {change.text}
      </Typography.Paragraph>
    </View>
  );
}

function barPath(x: number, y: number, half: number, baseline: number) {
  if (y === baseline) return `M${x - half},${baseline - 0.5}H${x + half}v1H${x - half}Z`;
  return `M${x - half},${baseline}V${y}H${x + half}V${baseline}Z`;
}

function trendShape(values: readonly number[], width: number, bars: boolean) {
  const height = TREND_HEIGHT - 2 * TREND_INSET;
  const band = width / values.length;
  const coords = dashboardTrendPoints(bars ? [...values, 0] : values, width, height);
  const points = coords.slice(0, values.length).map(({ x, y }) => ({
    x: TREND_INSET + x + (bars ? band / 2 : 0),
    y: TREND_INSET + y,
  }));
  const low = Math.min(0, ...values);
  const high = Math.max(0, ...values);
  const baseline =
    TREND_INSET + (coords[values.length]?.y ?? (high === low ? height / 2 : (height * high) / (high - low)));
  if (bars) {
    const half = Math.max(1, band - 2) / 2;
    const path = points.map(({ x, y }) => barPath(x, y, half, baseline)).join("");
    return { points, path, baseline, half };
  }
  const slopes = points.map(({ y }, index) => {
    const left = y - (points[index - 1]?.y ?? y);
    const right = (points[index + 1]?.y ?? y) - y;
    if (index === 0) return right;
    if (index === points.length - 1) return left;
    return left * right > 0 ? (2 * left * right) / (left + right) : 0;
  });
  const path = points
    .map(({ x, y }, index) => {
      const previous = points[index - 1];
      if (!previous) return `M${x},${y}`;
      const step = (x - previous.x) / 3;
      return `C${previous.x + step},${previous.y + (slopes[index - 1] ?? 0) / 3} ${x - step},${y - (slopes[index] ?? 0) / 3} ${x},${y}`;
    })
    .join("");
  return { points, path, baseline, half: 0 };
}

function StatTrend({
  values,
  variant,
  color,
  selected,
  onSelect,
  reading,
  title,
}: {
  values: readonly number[];
  variant: NonNullable<DashboardSparkline["variant"]>;
  color: string;
  selected: number | null;
  onSelect: (index: number | null) => void;
  reading: string;
  title: string;
}) {
  const { t } = useText();
  const fill = `trend${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const surface = String(useCSSVariable("--openbot-bg-grouped"));
  const [width, setWidth] = useState(0);
  const plotWidth = Math.max(width - TREND_INSET * 2, 0);
  const bars = variant === "bar";
  const { points, path, baseline, half } = useMemo(
    () => trendShape(values, plotWidth, bars),
    [values, plotWidth, bars],
  );
  const last = values.length - 1;
  const index = selected ?? last;
  const point = selected === null ? undefined : points[selected];
  const inspect = ({ nativeEvent }: GestureResponderEvent) => {
    if (!plotWidth) return;
    const share = (nativeEvent.locationX - TREND_INSET) / plotWidth;
    const next = bars ? Math.floor(share * values.length) : Math.round(share * last);
    onSelect(Math.max(0, Math.min(last, next)));
  };
  return (
    <View
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={`${title} · ${t("mobile.server.dashboard.trend")}`}
      accessibilityValue={{ min: 1, max: values.length, now: index + 1, text: reading }}
      accessibilityActions={[{ name: "increment" }, { name: "decrement" }, { name: "activate" }]}
      onAccessibilityAction={({ nativeEvent }) => {
        if (nativeEvent.actionName === "increment") onSelect(Math.min(last, index + 1));
        if (nativeEvent.actionName === "decrement") onSelect(Math.max(0, index - 1));
        if (nativeEvent.actionName === "activate") onSelect(null);
      }}
      style={{ height: TREND_HEIGHT }}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      onStartShouldSetResponder={() => true}
      onResponderGrant={inspect}
      onResponderMove={inspect}
      onResponderRelease={() => onSelect(null)}
      onResponderTerminate={() => onSelect(null)}
    >
      {plotWidth > 0 ? (
        <Svg width={width} height={TREND_HEIGHT} pointerEvents="none">
          {variant === "area" ? (
            <>
              <Defs>
                <LinearGradient id={fill} x1="0" x2="0" y1="0" y2="1">
                  <Stop offset="0" stopColor={color} stopOpacity={TREND_FILL_OPACITY} />
                  <Stop offset="1" stopColor={color} stopOpacity={0} />
                </LinearGradient>
              </Defs>
              <Path d={`${path}V${baseline}H${TREND_INSET}Z`} fill={`url(#${fill})`} />
            </>
          ) : null}
          {bars ? (
            <>
              <Path d={path} fill={color} opacity={point ? 0.4 : 1} />
              {point ? <Path d={barPath(point.x, point.y, half, baseline)} fill={color} /> : null}
            </>
          ) : (
            <Path
              d={path}
              fill="none"
              stroke={color}
              strokeWidth={TREND_STROKE}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}
          {point && !bars ? (
            <>
              <Line
                x1={point.x}
                x2={point.x}
                y1={0}
                y2={TREND_HEIGHT}
                stroke={color}
                strokeDasharray="2 2"
                strokeOpacity={0.65}
              />
              <Circle
                cx={point.x}
                cy={point.y}
                r={TREND_DOT_RADIUS}
                fill={color}
                stroke={surface}
                strokeWidth={TREND_DOT_RING}
              />
            </>
          ) : null}
        </Svg>
      ) : null}
    </View>
  );
}

function StatBar({ progress, color, label }: { progress: DashboardStatProgress; color: string; label: string }) {
  const track = String(useCSSVariable("--openbot-text-primary"));
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: progress.max, now: Math.min(progress.value, progress.max) }}
      className="overflow-hidden rounded-full"
      style={{ height: BAR_HEIGHT }}
    >
      <View className="absolute inset-0" style={{ backgroundColor: track, opacity: TRACK_OPACITY }} />
      <View
        className="h-full rounded-full"
        style={{ width: `${progressPercent(progress)}%`, backgroundColor: color }}
      />
    </View>
  );
}

function StatRing({ progress, color, label }: { progress: DashboardStatProgress; color: string; label: string }) {
  const track = String(useCSSVariable("--openbot-text-primary"));
  const center = RING_SIZE / 2;
  const filled = (RING_LENGTH * progressPercent(progress)) / 100;
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: progress.max, now: Math.min(progress.value, progress.max) }}
    >
      <Svg width={RING_SIZE} height={RING_SIZE}>
        <Circle
          cx={center}
          cy={center}
          r={RING_RADIUS}
          fill="none"
          stroke={track}
          strokeOpacity={TRACK_OPACITY}
          strokeWidth={RING_STROKE}
        />
        <Circle
          cx={center}
          cy={center}
          r={RING_RADIUS}
          fill="none"
          stroke={color}
          strokeWidth={RING_STROKE}
          strokeLinecap="round"
          strokeDasharray={`${filled} ${RING_LENGTH}`}
          transform={`rotate(-90 ${center} ${center})`}
        />
      </Svg>
    </View>
  );
}

export function DashboardStat({ stat, title }: { stat: DashboardStatBody; title: string }) {
  const { format } = useText();
  const [selected, setSelected] = useState<number | null>(null);
  const { value, label, historical } = dashboardTrendReading(stat, selected, format.number);
  const colors = useToneColors(stat.change?.tone);
  const ring = stat.progress?.shape === "ring" ? stat.progress : undefined;
  const bar = stat.progress?.shape === "bar" ? stat.progress : undefined;
  return (
    <View className="gap-2">
      <View className="flex-row items-center gap-3">
        {ring ? <StatRing progress={ring} color={colors.line} label={title} /> : null}
        <View className="min-w-0 flex-1 gap-1">
          <View className="flex-row items-center justify-between gap-2">
            <Typography.Paragraph
              className="shrink font-semibold"
              style={VALUE_STYLE}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {value}
            </Typography.Paragraph>
            {label ? (
              <Typography.Paragraph
                className="max-w-[44%] text-grouped-secondary"
                style={typeScale.caption}
                numberOfLines={1}
              >
                {label}
              </Typography.Paragraph>
            ) : null}
          </View>
          {stat.change || stat.caption ? (
            <View className="flex-row flex-wrap items-center gap-1.5">
              {stat.change ? (
                <View
                  style={{ opacity: historical ? 0 : 1 }}
                  accessibilityElementsHidden={historical}
                  importantForAccessibility={historical ? "no-hide-descendants" : "auto"}
                >
                  <StatChange change={stat.change} color={colors.text} background={colors.soft} />
                </View>
              ) : null}
              {stat.caption ? (
                <Typography.Paragraph className="shrink text-grouped-secondary" style={typeScale.caption}>
                  {stat.caption}
                </Typography.Paragraph>
              ) : null}
            </View>
          ) : null}
        </View>
      </View>
      {bar ? <StatBar progress={bar} color={colors.line} label={title} /> : null}
      {stat.trend ? (
        <StatTrend
          values={stat.trend}
          color={colors.line}
          variant={stat.sparkline?.variant ?? "area"}
          selected={selected}
          onSelect={setSelected}
          title={title}
          reading={label ? `${label}, ${value}` : value}
        />
      ) : null}
    </View>
  );
}

export function DashboardNumbers({ numbers }: { numbers: DashboardNumbersBody }) {
  return (
    <View className="flex-row gap-3">
      {numbers.items.map((item, index) => (
        <View
          key={`${item.label}:${item.value}`}
          accessible
          className={
            index === 0 ? "min-w-0 flex-1 gap-0.5" : "min-w-0 flex-1 gap-0.5 border-grouped-border border-l pl-3"
          }
        >
          <Typography.Paragraph
            className="font-semibold"
            style={NUMBER_VALUE_STYLE}
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            {item.value}
          </Typography.Paragraph>
          <Typography.Paragraph className="text-grouped-secondary" style={typeScale.caption} numberOfLines={1}>
            {item.label}
          </Typography.Paragraph>
        </View>
      ))}
    </View>
  );
}
