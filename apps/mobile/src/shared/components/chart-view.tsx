import type { ChatChartType } from "@openbot/contracts/chat-chart";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { Platform, View } from "react-native";
import { WebView } from "react-native-webview";
import { useUniwind } from "uniwind";
import { useText } from "@/shared/lib/text";
import { CHART_VIEW_DOCUMENT } from "./chart-view-document.generated";

const PAGE_ADDRESS = "about:blank";
const ANDROID = Platform.OS === "android";
const HEIGHT_MESSAGE = /^height:(\d+)$/u;
const CLEAR_SCRIPT = "window.openbotChartView&&window.openbotChartView.clear();true;";
const SCROLLED_CHART_TYPES: ReadonlySet<ChatChartType> = new Set(["heatmap", "gantt"]);

export function chartScrolls(type: ChatChartType | null): boolean {
  return type !== null && SCROLLED_CHART_TYPES.has(type);
}

const HIDDEN_FRAME = { height: 0, overflow: "hidden" } as const;
const shownCharts = new Map<symbol, () => void>();

export function clearChartTooltips(except?: symbol): void {
  for (const [id, clear] of shownCharts) if (id !== except) clear();
}

type ChartPhase = "loading" | "shown" | "unavailable";

interface ChartViewInput {
  source: string;
  title: string;
  height: number;
  narrow: boolean;
  scroll: boolean;
  locale: string;
  formatLocale: string;
  scheme: "dark" | "light";
}

function showScript(input: ChartViewInput): string {
  return `window.openbotChartView&&window.openbotChartView.show(${JSON.stringify(input)});true;`;
}

export function ChartView({
  source,
  title,
  height,
  scroll,
  unavailable,
}: {
  source: string;
  title: string;
  height: number;
  scroll: boolean;
  unavailable: ReactNode;
}) {
  const { locale } = useText();
  const { theme } = useUniwind();
  const webView = useRef<WebView<object>>(null);
  const [ready, setReady] = useState(false);
  const [phase, setPhase] = useState<ChartPhase>("loading");
  const [contentHeight, setContentHeight] = useState<number | null>(null);
  const [chartId] = useState(() => Symbol("chart"));
  const input = useMemo<ChartViewInput>(
    () => ({
      source,
      title,
      height,
      narrow: false,
      scroll,
      locale,
      formatLocale: locale,
      scheme: theme === "dark" ? "dark" : "light",
    }),
    [source, title, height, scroll, locale, theme],
  );

  useEffect(() => {
    if (ready) webView.current?.injectJavaScript(showScript(input));
  }, [ready, input]);

  useEffect(() => {
    if (!ready) return;
    shownCharts.set(chartId, () => webView.current?.injectJavaScript(CLEAR_SCRIPT));
    return () => {
      shownCharts.delete(chartId);
    };
  }, [ready, chartId]);

  const failed = phase === "unavailable";
  return (
    <View>
      {failed ? unavailable : null}
      <View
        style={failed ? HIDDEN_FRAME : { height: contentHeight ?? height }}
        accessible={!failed}
        accessibilityRole="image"
        accessibilityLabel={title}
        accessibilityElementsHidden={failed}
        importantForAccessibility={failed ? "no-hide-descendants" : "auto"}
      >
        <WebView
          ref={webView}
          source={{ html: CHART_VIEW_DOCUMENT, baseUrl: PAGE_ADDRESS }}
          originWhitelist={["*"]}
          incognito={!ANDROID}
          domStorageEnabled={false}
          thirdPartyCookiesEnabled={false}
          allowsLinkPreview={false}
          allowsBackForwardNavigationGestures={false}
          contentInsetAdjustmentBehavior="never"
          scrollEnabled={false}
          bounces={false}
          overScrollMode="never"
          nestedScrollEnabled={scroll}
          showsHorizontalScrollIndicator={false}
          showsVerticalScrollIndicator={false}
          setBuiltInZoomControls={false}
          textZoom={100}
          onMessage={(event) => {
            const message = event.nativeEvent.data;
            const measured = HEIGHT_MESSAGE.exec(message)?.[1];
            if (measured) setContentHeight(Number(measured));
            else if (message === "ready") setReady(true);
            else if (message === "shown") setPhase("shown");
            else if (message === "pinned") clearChartTooltips(chartId);
            else if (message === "unavailable") setPhase("unavailable");
          }}
          onContentProcessDidTerminate={() => {
            setReady(false);
            setPhase("loading");
            webView.current?.reload();
          }}
          onRenderProcessGone={() => {
            setReady(false);
            setPhase("loading");
            webView.current?.reload();
          }}
          onShouldStartLoadWithRequest={(request) =>
            request.url === PAGE_ADDRESS || request.url.startsWith(`${PAGE_ADDRESS}#`)
          }
          onOpenWindow={() => undefined}
          style={{ flex: 1, backgroundColor: "transparent", opacity: phase === "shown" ? 1 : 0 }}
          containerStyle={{ backgroundColor: "transparent" }}
        />
      </View>
    </View>
  );
}
