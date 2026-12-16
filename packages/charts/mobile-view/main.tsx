import interLatin from "@fontsource-variable/inter/files/inter-latin-wght-normal.woff2";
import { type ChatChartSpec, parseChatChart } from "@openbot/contracts/chat-chart";
import { isDynamicRecord } from "@openbot/contracts/runtime-values";
import { TRANSLATED_LOCALES, type TranslatedLocale } from "@openbot/i18n";
import { TextProvider } from "@openbot/ui/text";
import { render } from "@solidjs/web";
import { createSignal, Show } from "solid-js";
import { ChatChart } from "../src/ChatChart";
import "@openbot/brand/tokens.css";
import "@openbot/brand/tokens-light.css";
import "@openbot/ui/styles.css";
import "@openbot/ui/styles/chart.css";
import "./mobile-view.css";

type Scheme = "dark" | "light";

interface ChartViewInput {
  source: string;
  title: string;
  height: number;
  narrow: boolean;
  scroll: boolean;
  locale: TranslatedLocale;
  formatLocale: string;
  scheme: Scheme;
}

interface ShownChart {
  spec: ChatChartSpec;
  input: ChartViewInput;
}

declare global {
  interface Window {
    openbotChartView?: { show: (value: unknown) => void; clear: () => void };
    ReactNativeWebView?: { postMessage: (message: string) => void };
  }
}

const MIN_HEIGHT = 48;
const INTER_LATIN_RANGE =
  "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD";
const MAX_HEIGHT = 2_000;

function translatedLocale(value: unknown): TranslatedLocale {
  return TRANSLATED_LOCALES.find((locale) => locale === value) ?? "en";
}

function decodeInput(value: unknown): ChartViewInput | null {
  if (!isDynamicRecord(value)) return null;
  const { source, title, height, narrow, scroll, locale, formatLocale, scheme } = value;
  if (typeof source !== "string" || typeof title !== "string") return null;
  if (typeof height !== "number" || !Number.isFinite(height)) return null;
  return {
    source,
    title,
    height: Math.min(MAX_HEIGHT, Math.max(MIN_HEIGHT, Math.round(height))),
    narrow: narrow === true,
    scroll: scroll === true,
    locale: translatedLocale(locale),
    formatLocale: typeof formatLocale === "string" && formatLocale.length > 0 ? formatLocale : "en",
    scheme: scheme === "light" ? "light" : "dark",
  };
}

const VISIBLE_TOOLTIP = ".openbot-chart-tooltip.is-visible";
const TOUCH_BOUNDARY_EVENTS = ["pointerover", "pointerenter", "pointerleave", "pointerout", "pointercancel"] as const;

function post(message: string): void {
  window.ReactNativeWebView?.postMessage(message);
}

function mouseEvent(type: string, bubbles: boolean, point: { clientX: number; clientY: number }): PointerEvent {
  return new PointerEvent(type, {
    bubbles,
    cancelable: true,
    composed: true,
    clientX: point.clientX,
    clientY: point.clientY,
    pointerId: 1,
    pointerType: "mouse",
    isPrimary: true,
    button: -1,
    buttons: 0,
  });
}

function ancestors(element: Element | null): Element[] {
  const chain: Element[] = [];
  for (let current = element; current; current = current.parentElement) chain.push(current);
  return chain;
}

function createTouchPin() {
  let pinned: Element | null = null;
  let point = { clientX: 0, clientY: 0 };

  const moveTo = (next: Element | null, at: { clientX: number; clientY: number }) => {
    const before = ancestors(pinned);
    const after = ancestors(next);
    if (pinned && pinned !== next) pinned.dispatchEvent(mouseEvent("pointerout", true, at));
    for (const element of before)
      if (!after.includes(element)) element.dispatchEvent(mouseEvent("pointerleave", false, at));
    if (next && next !== pinned) next.dispatchEvent(mouseEvent("pointerover", true, at));
    for (const element of [...after].reverse())
      if (!before.includes(element)) element.dispatchEvent(mouseEvent("pointerenter", false, at));
    if (next) next.dispatchEvent(mouseEvent("pointermove", true, at));
    pinned = next;
    point = at;
  };

  for (const type of TOUCH_BOUNDARY_EVENTS)
    window.addEventListener(
      type,
      (event) => {
        if (event instanceof PointerEvent && event.pointerType === "touch") event.stopImmediatePropagation();
      },
      { capture: true },
    );
  window.addEventListener(
    "pointerup",
    (event) => {
      if (event.pointerType !== "touch") return;
      const at = { clientX: event.clientX, clientY: event.clientY };
      moveTo(document.elementFromPoint(at.clientX, at.clientY), at);
      post("pinned");
    },
    { capture: true },
  );
  return { clear: () => moveTo(null, point) };
}

function clamp(value: number, low: number, high: number): number {
  return Math.min(Math.max(value, low), Math.max(low, high));
}

function keepTooltipsInside(root: HTMLElement): void {
  const placeInside = () => {
    const width = document.documentElement.clientWidth;
    const height = root.getBoundingClientRect().height;
    for (const tooltip of root.querySelectorAll<HTMLElement>(VISIBLE_TOOLTIP)) {
      const [shiftX = 0, shiftY = 0] = (tooltip.style.translate || "0px 0px").split(" ").map(Number.parseFloat);
      const rect = tooltip.getBoundingClientRect();
      const left = rect.left - shiftX;
      const top = rect.top - shiftY;
      const next = `${clamp(left, 0, width - rect.width) - left}px ${clamp(top, 0, height - rect.height) - top}px`;
      if (tooltip.style.translate !== next) tooltip.style.translate = next;
    }
  };
  let queued = false;
  new MutationObserver(() => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      placeInside();
    });
  }).observe(root, { subtree: true, attributes: true, attributeFilter: ["class", "style"] });
}

function reportHeight(root: HTMLElement): void {
  let last = -1;
  const report = () => {
    const height = Math.ceil(root.getBoundingClientRect().height);
    if (height === last || height <= 0) return;
    last = height;
    post(`height:${height}`);
  };
  new ResizeObserver(() => requestAnimationFrame(report)).observe(root);
}

function ChartView(props: { chart: ShownChart }) {
  const chartFit = () => ({ height: props.chart.input.height, legend: true, narrow: props.chart.input.narrow });
  const scrollAttribute = () => (props.chart.input.scroll ? "" : undefined);
  return (
    <TextProvider locale={props.chart.input.locale} formatLocale={props.chart.input.formatLocale}>
      <div class="chart-view" data-scroll={scrollAttribute()}>
        <ChatChart spec={props.chart.spec} title={props.chart.input.title} fit={chartFit()} />
      </div>
    </TextProvider>
  );
}

async function loadFont(): Promise<void> {
  const face = new FontFace("Inter Variable", `url(${interLatin}) format("woff2")`, {
    weight: "100 900",
    style: "normal",
    display: "block",
    unicodeRange: INTER_LATIN_RANGE,
  });
  document.fonts.add(face);
  await face.load().catch(() => undefined);
}

async function mount(root: HTMLElement): Promise<void> {
  await loadFont();
  const [chart, setChart] = createSignal<ShownChart | null>(null);
  const touchPin = createTouchPin();
  window.openbotChartView = {
    clear: touchPin.clear,
    show: (value) => {
      const input = decodeInput(value);
      const spec = input ? parseChatChart(input.source) : null;
      if (!input || !spec) {
        post("unavailable");
        return;
      }
      document.documentElement.dataset.openbotColorScheme = input.scheme;
      document.documentElement.lang = input.locale;
      setChart({ spec, input });
      requestAnimationFrame(() => post("shown"));
    },
  };
  render(() => <Show when={chart()}>{(shown) => <ChartView chart={shown()} />}</Show>, root);
  reportHeight(root);
  keepTooltipsInside(root);
  post("ready");
}

const root = document.getElementById("chart");
if (root) void mount(root);
