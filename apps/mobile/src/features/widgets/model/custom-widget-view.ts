import {
  type CustomWidget,
  type CustomWidgetAccent,
  type CustomWidgetLayout,
  customWidgetProgressShare,
} from "@openbot/contracts/custom-widgets";
import type { MobileText } from "@/shared/lib/text";

export interface CustomWidgetColors {
  ink: string;
  inkDark: string;
  fill: string;
  fillDark: string;
}

export interface CustomWidgetBar {
  key: string;
  share: number;
  label: string;
}

export interface CustomWidgetRow {
  key: string;
  label: string;
  value: string;
}

export interface CustomWidgetView extends CustomWidgetColors {
  layout: CustomWidgetLayout;
  value: string;
  caption: string;
  share: number;
  progress: string;
  percent: string;
  bars: CustomWidgetBar[];
  trend: string;
  rows: CustomWidgetRow[];
  text: string;
}

const ACCENT_INK: Record<CustomWidgetAccent, readonly [light: string, dark: string]> = {
  blue: ["#0A5BD3", "#6AABFF"],
  green: ["#1F7A37", "#5AD483"],
  orange: ["#A84E00", "#FFA552"],
  purple: ["#5B3CC4", "#B9A1FF"],
  pink: ["#B02A66", "#FF85B5"],
  teal: ["#0B6E79", "#58D3DD"],
  red: ["#BF2A20", "#FF7A70"],
  gray: ["#4A4A52", "#C9C9D0"],
};

const LIGHT_BASE = "#FFFFFF";
const DARK_BASE = "#141416";
const LIGHT_FILL_SHARE = 0.13;
const DARK_FILL_SHARE = 0.24;

function channels(hex: string): number[] {
  const digits = /^#?([0-9a-f]{6})/i.exec(hex)?.[1] ?? "808080";
  return [0, 2, 4].map((index) => Number.parseInt(digits.slice(index, index + 2), 16));
}

function mix(color: string, base: string, share: number): string {
  const under = channels(base);
  return `#${channels(color)
    .map((value, index) =>
      Math.round(value * share + (under[index] ?? 0) * (1 - share))
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
}

export function customWidgetTextColors(dark: boolean) {
  return dark
    ? { primary: "#FFFFFF", secondary: "#D0D0D6", track: "#FFFFFF26" }
    : { primary: "#141414", secondary: "#4A4A52", track: "#0000001A" };
}

export function customWidgetColors(accent: CustomWidgetAccent): CustomWidgetColors {
  const [ink, inkDark] = ACCENT_INK[accent];
  return {
    ink,
    inkDark,
    fill: mix(ink, LIGHT_BASE, LIGHT_FILL_SHARE),
    fillDark: mix(inkDark, DARK_BASE, DARK_FILL_SHARE),
  };
}

function trendBars(points: readonly number[], labels: readonly string[] | undefined, id: string): CustomWidgetBar[] {
  const top = Math.max(...points, 0);
  return points.map((point, index) => ({
    key: `${id}-${index}`,
    share: top > 0 ? point / top : 0,
    label: labels?.[index] ?? "",
  }));
}

export function customWidgetView(widget: CustomWidget, text: MobileText): CustomWidgetView {
  const { t, format } = text;
  const view: CustomWidgetView = {
    ...customWidgetColors(widget.accent),
    layout: widget.body.layout,
    value: "",
    caption: "",
    share: -1,
    progress: "",
    percent: "",
    bars: [],
    trend: "",
    rows: [],
    text: "",
  };
  const body = widget.body;
  switch (body.layout) {
    case "number": {
      view.value = body.value;
      view.caption = body.caption ?? "";
      if (body.trend) {
        view.bars = trendBars(body.trend.points, body.trend.labels, widget.id);
        view.trend = t("mobile.widget.custom.trend", {
          values: format.list(body.trend.points.map((point) => format.number(point))),
        });
      }
      return view;
    }
    case "progress": {
      const share = customWidgetProgressShare(body);
      view.share = share;
      view.percent = format.percent(share);
      view.progress = t("mobile.widget.custom.progress", {
        value: format.number(body.value),
        max: format.number(body.max),
      });
      view.value = view.percent;
      view.caption = body.caption ?? "";
      return view;
    }
    case "list":
      view.rows = body.items.map((item, index) => ({ key: `${widget.id}-${index}`, ...item }));
      return view;
    case "text":
      view.text = body.text;
      return view;
    case "design":
      return view;
  }
}
