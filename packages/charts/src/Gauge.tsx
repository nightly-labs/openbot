import { useText } from "@openbot/ui/text";
import { createMemo, For, Show } from "solid-js";
import { formatValue as defaultFormatValue } from "./chart-format";
import { createIntro, createSpring, type SpringPhysics } from "./chart-motion";
import { ariaFlag, ChartDataTable, ChartSkeleton, ChartTooltip, plotStyle } from "./chart-parts";
import { createElementSize } from "./chart-size";
import type { ChartRow, ChartValueFormat } from "./chart-types";
import { RadialCenter } from "./radial-center";
import {
  angleFraction,
  arcBounds,
  arcPath,
  clamp01,
  degreesToRadians,
  fitArc,
  outwardTransform,
  type Point,
  pointerAngle,
  polar,
} from "./radial-geometry";
import { createRadialHover, createRadialTooltip, formatShare, type RadialTooltipTarget } from "./radial-hover";
import "./radial-charts.css";

export type GaugeTone = "success" | "warning" | "danger";

export type GaugeThreshold = Readonly<{ value: number; tone: GaugeTone; label?: string }>;

export type GaugeThresholdDisplay = "band" | "fill" | "both";

export type GaugeArcStyle = "notches" | "solid";

export type GaugeProps = Readonly<{
  value: number;
  min?: number;
  max?: number;
  title: string;
  label?: string;
  thresholds?: readonly GaugeThreshold[];
  thresholdDisplay?: GaugeThresholdDisplay;
  arcStyle?: GaugeArcStyle;
  notches?: number;
  spacing?: number;
  startAngle?: number;
  endAngle?: number;
  range?: boolean;
  height?: number;
  animate?: boolean;
  loading?: boolean;
  formatValue?: ChartValueFormat;
}>;

type GaugeZone = Readonly<{ key: string; from: number; to: number; color: string }>;

type GaugeFrame = Readonly<{
  width: number;
  height: number;
  cx: number;
  cy: number;
  radius: number;
  outer: number;
  inner: number;
  open: boolean;
}>;

type GaugeMark = Readonly<{ key: string; d: string; color: string; opacity: number }>;

type GaugePart = Readonly<{ label: string; amount: number; share: number; from: number; to: number; color?: string }>;

const USED_PART = 0;
const REMAINING_PART = 1;
const HIT_SLACK = 6;

const DEFAULT_HEIGHT = 240;
const DEFAULT_NOTCHES = 40;
const DEFAULT_SPACING = 25;
const CENTER_ROOM = 0.3;
const PADDING = 8;
const RANGE_ROOM = 22;
const BAND_WIDTH = 0.034;
const BAND_GAP = 0.05;
const NOTCH_DEPTH = 1 / 3;
const SOLID_DEPTH = 0.083;
const BAND_PAD = 0.012;
const OPEN_BOTTOM = 0.5;
const CENTER_DROP = 0.08;
const CENTER_LIFT = 0.24;
const CENTER_WIDTH = 1.3;
const RANGE_OFFSET = 6;
const FILL_DELAY = 120;
const PERCENT = 100;
const FILL_SPRING: SpringPhysics = { stiffness: 49, damping: 14 };
const TONE_COLORS: Readonly<Record<GaugeTone, string>> = {
  success: "var(--openbot-success)",
  warning: "var(--openbot-warning)",
  danger: "var(--openbot-danger)",
};

export function Gauge(props: GaugeProps) {
  const { t } = useText();
  const [size, measure] = createElementSize();
  const format = (value: number) => (props.formatValue ?? defaultFormatValue)(value);
  const min = () => props.min ?? 0;
  const max = () => props.max ?? PERCENT;
  const start = () => degreesToRadians(props.startAngle ?? -135);
  const end = () => degreesToRadians(props.endAngle ?? 135);
  const span = () => end() - start();
  const notchStyle = () => (props.arcStyle ?? "notches") === "notches";
  const display = () => props.thresholdDisplay ?? "band";
  const showBand = () => (props.thresholds?.length ?? 0) > 0 && display() !== "fill";
  const colorFill = () => display() !== "band";
  const count = () => Math.max(1, Math.round(props.notches ?? DEFAULT_NOTCHES));

  const toFraction = (value: number) => {
    const extent = max() - min();
    return extent > 0 ? clamp01((value - min()) / extent) : 0;
  };

  const zones = createMemo((): GaugeZone[] => {
    const sorted = [...(props.thresholds ?? [])].sort((left, right) => left.value - right.value);
    return sorted.map((threshold, index) => ({
      key: `${index}`,
      from: toFraction(threshold.value),
      to: toFraction(sorted[index + 1]?.value ?? max()),
      color: TONE_COLORS[threshold.tone],
    }));
  });
  const zoneColor = (fraction: number) =>
    zones().find((zone) => fraction >= zone.from && fraction < zone.to)?.color ??
    (fraction >= 1 ? zones().at(-1)?.color : undefined) ??
    "var(--chart-1)";

  const frame = createMemo((): GaugeFrame => {
    const { width, height } = size();
    const bounds = arcBounds(start(), end(), CENTER_ROOM);
    const rangeRoom = props.range === false ? 0 : RANGE_ROOM;
    const fit = fitArc(Math.max(0, width - PADDING * 2), Math.max(0, height - PADDING * 2 - rangeRoom), bounds, 1);
    const radius = fit.radius;
    const outer = showBand() ? radius * (1 - BAND_WIDTH - BAND_GAP) : radius;
    const depth = notchStyle() ? outer * NOTCH_DEPTH : outer * SOLID_DEPTH;
    return {
      width,
      height,
      cx: fit.cx + PADDING,
      cy: fit.cy + PADDING,
      radius,
      outer,
      inner: outer - depth,
      open: bounds.maxY > OPEN_BOTTOM,
    };
  });

  const ready = () => size().width > 0 && props.loading !== true;
  const intro = createIntro(ready, FILL_DELAY);
  const fraction = () => toFraction(props.value);
  const target = () => {
    if (props.animate !== false && intro()) return 0;
    if (!notchStyle()) return fraction() * PERCENT;
    return (Math.round(fraction() * count()) / count()) * PERCENT;
  };
  const progress = createSpring(target, () => props.animate !== false, FILL_SPRING);

  const notchAngles = createMemo(() => {
    const total = count();
    const gaps = total > 1 ? (span() * Math.min(90, Math.max(0, props.spacing ?? DEFAULT_SPACING))) / PERCENT : 0;
    const notch = (span() - gaps) / total;
    const gap = total > 1 ? gaps / (total - 1) : 0;
    return Array.from({ length: total }, (_, index) => {
      const from = start() + index * (notch + gap);
      return { from, to: from + notch, mid: (index + 0.5) / total };
    });
  });

  const tracks = createMemo((): string[] => {
    const view = frame();
    if (notchStyle()) {
      return notchAngles().map((angle) =>
        arcPath({ inner: view.inner, outer: view.outer, start: angle.from, end: angle.to }),
      );
    }
    const corner = (view.outer - view.inner) / 2;
    return [arcPath({ inner: view.inner, outer: view.outer, start: start(), end: end(), corner })];
  });

  const fills = createMemo((): GaugeMark[] => {
    const view = frame();
    const lit = (progress() / PERCENT) * count();
    if (notchStyle()) {
      return notchAngles().flatMap((angle, index) => {
        const opacity = clamp01(lit - index);
        if (opacity <= 0) return [];
        return [
          {
            key: `${index}`,
            d: arcPath({ inner: view.inner, outer: view.outer, start: angle.from, end: angle.to }),
            color: colorFill() ? zoneColor(angle.mid) : "var(--chart-1)",
            opacity,
          },
        ];
      });
    }
    const reach = clamp01(progress() / PERCENT);
    if (reach <= 0) return [];
    const corner = (view.outer - view.inner) / 2;
    const stops = colorFill()
      ? [0, ...zones().flatMap((zone) => [zone.from, zone.to]), reach].filter((stop) => stop <= reach)
      : [0, reach];
    const edges = [...new Set(stops)].sort((left, right) => left - right);
    return edges.slice(0, -1).flatMap((from, index) => {
      const to = edges[index + 1] ?? reach;
      if (to <= from) return [];
      return [
        {
          key: `${index}`,
          d: arcPath({
            inner: view.inner,
            outer: view.outer,
            start: start() + span() * from,
            end: start() + span() * to,
            corner,
          }),
          color: colorFill() ? zoneColor((from + to) / 2) : "var(--chart-1)",
          opacity: 1,
        },
      ];
    });
  });

  const bands = createMemo((): GaugeMark[] => {
    const view = frame();
    const width = view.radius * BAND_WIDTH;
    return zones().map((zone) => ({
      key: zone.key,
      d: arcPath({
        inner: view.radius - width,
        outer: view.radius,
        start: start() + span() * zone.from,
        end: start() + span() * zone.to,
        pad: BAND_PAD,
        corner: width / 2,
      }),
      color: zone.color,
      opacity: 1,
    }));
  });

  const rangeLabels = createMemo(() => {
    const view = frame();
    const below: Point = { x: 0, y: 1 };
    const middle = (view.inner + view.outer) / 2;
    return [
      { key: "min", angle: start(), text: format(min()) },
      { key: "max", angle: end(), text: format(max()) },
    ].map((entry) => {
      const at = polar(entry.angle, middle);
      return {
        key: entry.key,
        text: entry.text,
        transform: outwardTransform(view.cx + at.x, view.cy + at.y + RANGE_OFFSET, below),
      };
    });
  });

  const animate = () => props.animate !== false;
  const usedColor = () => (colorFill() ? zoneColor(fraction()) : "var(--chart-1)");
  const parts = createMemo((): GaugePart[] => [
    {
      label: props.label ?? t("chart.gauge.value"),
      amount: props.value,
      share: fraction(),
      from: 0,
      to: fraction(),
      color: usedColor(),
    },
    {
      label: t("chart.gauge.remaining"),
      amount: Math.max(0, max() - props.value),
      share: 1 - fraction(),
      from: fraction(),
      to: 1,
    },
  ]);
  const hover = createRadialHover(() => parts().length);
  const activePart = () => {
    const index = hover.active();
    return index === null ? undefined : parts()[index];
  };

  const hitPart = (x: number, y: number): number | null => {
    const view = frame();
    const dx = x - view.cx;
    const dy = y - view.cy;
    const distance = Math.hypot(dx, dy);
    if (distance < view.inner - HIT_SLACK || distance > view.radius + HIT_SLACK) return null;
    const at = angleFraction(pointerAngle(dx, dy), start(), end());
    if (at === null) return null;
    return at < fraction() ? USED_PART : REMAINING_PART;
  };

  const tooltipTarget = (): RadialTooltipTarget | null => {
    const index = hover.own();
    if (index === null) return null;
    const part = parts()[index];
    if (!part) return null;
    const view = frame();
    const tip = polar(start() + span() * ((part.from + part.to) / 2), (view.inner + view.outer) / 2);
    const anchor = hover.pointer() ?? { x: view.cx + tip.x, y: view.cy + tip.y };
    return {
      title: props.title,
      x: anchor.x,
      y: anchor.y,
      rows: [
        { key: "value", label: part.label, ...(part.color ? { color: part.color } : {}), value: format(part.amount) },
        { key: "share", label: t("chart.radial.share"), value: formatShare(part.share) },
        { key: "maximum", label: t("chart.gauge.maximum"), value: format(max()) },
      ],
    };
  };
  const tooltip = createRadialTooltip(tooltipTarget, frame, animate);

  const centerValue = () => {
    const part = activePart();
    return format(part ? part.amount : props.value);
  };
  const centerLabel = () => {
    const part = activePart();
    if (part && hover.active() === REMAINING_PART) return part.label;
    return props.label ?? "";
  };

  const centerY = () => {
    const view = frame();
    return view.open ? view.cy + view.radius * CENTER_DROP : view.cy - view.radius * CENTER_LIFT;
  };

  const tableRows = createMemo((): ChartRow[] => [
    { item: props.label ?? props.title, amount: props.value },
    { item: t("chart.gauge.minimum"), amount: min() },
    { item: t("chart.gauge.maximum"), amount: max() },
    ...(props.thresholds ?? []).map((threshold) => ({
      item: threshold.label ?? t("chart.gauge.threshold"),
      amount: threshold.value,
    })),
  ]);

  return (
    <figure class="openbot-chart openbot-chart-radial" aria-busy={ariaFlag(props.loading === true)}>
      <div
        ref={measure}
        class="openbot-chart-plot"
        style={plotStyle({ height: props.height ?? DEFAULT_HEIGHT })}
        role="img"
        aria-label={`${props.title}: ${format(props.value)}`}
        tabindex="0"
        onPointerMove={(event) => {
          const bounds = event.currentTarget.getBoundingClientRect();
          const x = event.clientX - bounds.left;
          const y = event.clientY - bounds.top;
          hover.point(hitPart(x, y), { x, y });
        }}
        onPointerLeave={() => hover.clear()}
        onBlur={() => hover.clear()}
        onKeyDown={(event) => hover.keyDown(event)}
      >
        <Show when={props.loading !== true} fallback={<ChartSkeleton kind="arc" />}>
          <Show when={frame().inner > 0}>
            <svg class="openbot-chart-svg" width={frame().width} height={frame().height} aria-hidden="true">
              <g transform={`translate(${frame().cx},${frame().cy})`}>
                <Show when={showBand()}>
                  <For each={bands()} keyed={false}>
                    {(band) => <path class="openbot-chart-gauge-zone" d={band().d} fill={band().color} />}
                  </For>
                </Show>
                <g class={["openbot-chart-gauge-part", { "is-faded": hover.active() === USED_PART }]}>
                  <For each={tracks()} keyed={false}>
                    {(track) => <path class="openbot-chart-gauge-track" d={track()} />}
                  </For>
                </g>
                <g class={["openbot-chart-gauge-part", { "is-faded": hover.active() === REMAINING_PART }]}>
                  <For each={fills()} keyed={false}>
                    {(fill) => (
                      <path
                        class="openbot-chart-gauge-fill"
                        d={fill().d}
                        fill={fill().color}
                        opacity={fill().opacity}
                      />
                    )}
                  </For>
                </g>
              </g>
            </svg>
            <div class="openbot-chart-labels" aria-hidden="true">
              <RadialCenter
                x={frame().cx}
                y={centerY()}
                width={frame().inner * CENTER_WIDTH}
                value={centerValue()}
                label={centerLabel()}
                gauge
              />
              <Show when={props.range !== false}>
                <For each={rangeLabels()} keyed={false}>
                  {(label) => (
                    <span class="openbot-chart-radial-label" style={{ transform: label().transform }}>
                      {label().text}
                    </span>
                  )}
                </For>
              </Show>
            </div>
            <ChartTooltip state={tooltip()} />
          </Show>
        </Show>
      </div>
      <ChartDataTable
        data={tableRows()}
        x="item"
        xLabel={props.title}
        series={[{ key: "amount", label: t("chart.gauge.value") }]}
        title={props.title}
        formatValue={format}
      />
    </figure>
  );
}
