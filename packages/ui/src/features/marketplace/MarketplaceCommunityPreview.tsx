import { isChatChartLanguage, parseChatChart } from "@openbot/contracts/chat-chart";
import type { CommunityKind, CommunityListing, CommunityThemePayload } from "@openbot/contracts/community-marketplace";
import { parseDashboardStats } from "@openbot/contracts/ipc";
import { markdownPreviewSource, markdownPreviewText } from "@openbot/contracts/markdown-preview-text";
import { Blocks, BookOpen, Bot, Gauge, Palette, Send } from "@openbot/ui";
import { useText } from "@openbot/ui/text";
import { Dynamic } from "@solidjs/web";
import { createMemo, For, Match, Show, Switch } from "solid-js";
import { markdownBlocks } from "../conversation/MarkdownMessageText";

const ICONS = { app: Blocks, agent: Bot, skill: BookOpen, dashboard: Gauge, theme: Palette };

export function CommunityIcon(props: { kind: CommunityKind }) {
  return <Dynamic component={ICONS[props.kind]} aria-hidden="true" />;
}

export function ThemePreview(props: { colors: CommunityThemePayload["colors"] }) {
  const { t } = useText();
  const agent = () => t("marketplace.community.preview.agent");
  return (
    <div class="marketplace-preview" aria-hidden="true">
      <div
        class="marketplace-theme"
        style={{
          "--preview-frame": props.colors.frame,
          "--preview-sidebar": props.colors.sidebar,
          "--preview-surface": props.colors.surface,
          "--preview-canvas": props.colors.canvas,
          "--preview-text": props.colors.text,
          "--preview-muted": props.colors.textMuted,
          "--preview-border": props.colors.border,
          "--preview-accent": props.colors.accent,
          "--preview-on-accent": props.colors.accentForeground,
          "--preview-success": props.colors.success,
          "--preview-warning": props.colors.warning,
          "--preview-danger": props.colors.danger,
        }}
      >
        <div class="marketplace-theme-rail">
          <Bot />
          <Blocks />
          <Gauge />
        </div>
        <div class="marketplace-theme-sidebar">
          <strong>{t("marketplace.tab.agents")}</strong>
          <span>
            <i />
            {agent()}
          </span>
          <span>
            <i />
            {t("marketplace.category.research")}
          </span>
          <span>
            <i />
            {t("marketplace.category.design")}
          </span>
        </div>
        <div class="marketplace-theme-chat">
          <strong>{agent()}</strong>
          <span>{t("marketplace.community.preview.question")}</span>
          <span class="marketplace-theme-reply">{t("marketplace.community.preview.reply")}</span>
          <span>{t("marketplace.community.preview.sent")}</span>
          <div class="marketplace-theme-composer">
            <span>{t("composer.placeholder.message", { name: agent() })}</span>
            <Send />
          </div>
        </div>
      </div>
    </div>
  );
}

function chartPreview(text: string, language: string | undefined) {
  const chart = parseChatChart(text, language);
  if (!chart || !["line", "bar", "area"].includes(chart.type)) return;
  const values = chart.rows.slice(0, 100).flatMap((row) => {
    const value = row[1];
    return typeof value === "number" && Number.isFinite(value) ? [value] : [];
  });
  if (values.length < 2) return;
  const low = Math.min(0, ...values);
  const high = Math.max(0, ...values);
  const span = high - low;
  if (!Number.isFinite(span)) return;
  const y = (value: number) => 28 - (span ? ((value - low) / span) * 26 : 13);
  const width = 100 / values.length;
  const points = values.map((value, index) => ({ x: (index + 0.5) * width, y: y(value) }));
  return {
    title: chart.title || chart.columns[1],
    line: points.map((point) => `${point.x},${point.y}`).join(" "),
    bars: chart.type === "bar" ? points : undefined,
    width,
    baseline: y(0),
  };
}

function dashboardContent(markdown: string) {
  const { blocks } = markdownBlocks(markdownPreviewSource(markdown));
  const stats = blocks.find((block) => block.type === "code" && block.lang === "stats");
  const chart = blocks.find((block) => block.type === "code" && isChatChartLanguage(block.lang));
  const heading = blocks.find((block) => block.type === "heading");
  const excerpt = blocks
    .filter((block) => block !== heading && block !== chart && block !== stats)
    .slice(0, 5)
    .map((block) => markdownPreviewText(block.raw))
    .filter(Boolean);
  return {
    title: heading && markdownPreviewText(heading.text),
    stats: stats ? parseDashboardStats(stats.text).slice(0, 3) : [],
    chart: chart && chartPreview(chart.text, chart.lang),
    excerpt,
  };
}

function DashboardPreview(props: { name: string; markdown: string }) {
  const content = createMemo(() => dashboardContent(props.markdown));
  return (
    <div class="marketplace-preview" aria-hidden="true">
      <div class="marketplace-dashboard">
        <strong>
          <Gauge />
          {content().title || props.name}
        </strong>
        <Show when={content().stats.length}>
          <div class="marketplace-dashboard-stats">
            <For each={content().stats}>
              {(tile) => (
                <div>
                  <span>{tile.label}</span>
                  <strong>{tile.value}</strong>
                  <Show when={tile.note}>
                    <span data-tone={tile.tone}>{tile.note}</span>
                  </Show>
                </div>
              )}
            </For>
          </div>
        </Show>
        <Show when={content().chart} keyed>
          {(chart) => (
            <div class="marketplace-dashboard-chart">
              <strong>{chart.title}</strong>
              <svg viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true">
                <Show when={chart.bars} fallback={<polyline points={chart.line} stroke="currentColor" fill="none" />}>
                  {(bars) => (
                    <For each={bars()}>
                      {(point) => (
                        <line
                          x1={point.x}
                          x2={point.x}
                          y1={point.y}
                          y2={chart.baseline}
                          stroke="currentColor"
                          stroke-width={chart.width * 0.7}
                        />
                      )}
                    </For>
                  )}
                </Show>
              </svg>
            </div>
          )}
        </Show>
        <Show when={!content().chart || !content().stats.length}>
          <div class="marketplace-dashboard-excerpt">
            <For each={content().excerpt}>{(line) => <span>{line}</span>}</For>
          </div>
        </Show>
      </div>
    </div>
  );
}

export function CommunityPreview(props: { listing: CommunityListing }) {
  const dashboard = () => props.listing.kind === "dashboard" && props.listing.payload.markdown;
  const theme = () => props.listing.kind === "theme" && props.listing.payload.colors;
  return (
    <Switch>
      <Match when={dashboard()} keyed>
        {(markdown) => <DashboardPreview name={props.listing.name} markdown={markdown} />}
      </Match>
      <Match when={theme()} keyed>
        {(colors) => <ThemePreview colors={colors} />}
      </Match>
    </Switch>
  );
}
