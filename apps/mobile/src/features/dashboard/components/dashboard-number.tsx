import {
  type DashboardChangeDirection,
  type DashboardChangeTone,
  type DashboardNumbersBody,
  type DashboardStatBody,
  type DashboardStatChange,
  type DashboardStatProgress,
  dashboardProgressShare,
  dashboardTrendPoints,
} from "@openbot/contracts/ipc";
import type { MobileTextKey } from "@openbot/i18n/mobile";
import { Typography } from "heroui-native";
import ArrowDown from "lucide-react-native/icons/arrow-down";
import ArrowUp from "lucide-react-native/icons/arrow-up";
import Minus from "lucide-react-native/icons/minus";
import { useId, useState } from "react";
import { View } from "react-native";
import Svg, { Circle, Defs, LinearGradient, Polygon, Polyline, Stop } from "react-native-svg";
import { useCSSVariable } from "uniwind";
import { useText } from "@/shared/lib/text";
import { typeScale } from "@/shared/lib/type-scale";

const VALUE_STYLE = { ...typeScale.largeTitle, fontVariant: ["tabular-nums" as const] };
const NUMBER_VALUE_STYLE = { ...typeScale.taskHeading, fontVariant: ["tabular-nums" as const] };
const CHANGE_STYLE = { ...typeScale.small, fontVariant: ["tabular-nums" as const] };
const TREND_HEIGHT = 56;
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
  const accent = String(useCSSVariable("--openbot-accent"));
  switch (tone) {
    case "good":
      return { text: success, soft: successSoft, line: success };
    case "bad":
      return { text: danger, soft: dangerSoft, line: danger };
    case "neutral":
      return { text: neutral, soft: neutralSoft, line: accent };
    case undefined:
      return { text: neutral, soft: neutralSoft, line: accent };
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

function StatTrend({ values, color }: { values: readonly number[]; color: string }) {
  const { t } = useText();
  const fill = `trend${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const surface = String(useCSSVariable("--openbot-bg-grouped"));
  const [width, setWidth] = useState(0);
  const plotWidth = Math.max(width - TREND_INSET * 2, 0);
  const points = dashboardTrendPoints(values, plotWidth, TREND_HEIGHT - TREND_INSET * 2).map((point) => ({
    x: point.x + TREND_INSET,
    y: point.y + TREND_INSET,
  }));
  const line = points.map((point) => `${point.x.toFixed(2)},${point.y.toFixed(2)}`).join(" ");
  const last = points.at(-1);
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={t("mobile.server.dashboard.trend")}
      style={{ height: TREND_HEIGHT }}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
    >
      {width > 0 ? (
        <Svg width={width} height={TREND_HEIGHT}>
          <Defs>
            <LinearGradient id={fill} x1="0" x2="0" y1="0" y2="1">
              <Stop offset="0" stopColor={color} stopOpacity={TREND_FILL_OPACITY} />
              <Stop offset="1" stopColor={color} stopOpacity={0} />
            </LinearGradient>
          </Defs>
          <Polygon
            points={`${TREND_INSET},${TREND_HEIGHT} ${line} ${width - TREND_INSET},${TREND_HEIGHT}`}
            fill={`url(#${fill})`}
          />
          <Polyline
            points={line}
            fill="none"
            stroke={color}
            strokeWidth={TREND_STROKE}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {last ? (
            <Circle
              cx={last.x}
              cy={last.y}
              r={TREND_DOT_RADIUS}
              fill={color}
              stroke={surface}
              strokeWidth={TREND_DOT_RING}
            />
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
  const colors = useToneColors(stat.change?.tone);
  const ring = stat.progress?.shape === "ring" ? stat.progress : undefined;
  const bar = stat.progress?.shape === "bar" ? stat.progress : undefined;
  return (
    <View className="gap-2">
      <View className="flex-row items-center gap-3">
        {ring ? <StatRing progress={ring} color={colors.line} label={title} /> : null}
        <View className="min-w-0 flex-1 gap-1">
          <Typography.Paragraph className="font-semibold" style={VALUE_STYLE} numberOfLines={1} adjustsFontSizeToFit>
            {stat.value}
          </Typography.Paragraph>
          {stat.change || stat.caption ? (
            <View className="flex-row flex-wrap items-center gap-1.5">
              {stat.change ? <StatChange change={stat.change} color={colors.text} background={colors.soft} /> : null}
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
      {stat.trend ? <StatTrend values={stat.trend} color={colors.line} /> : null}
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
