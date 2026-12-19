import {
  type ChatChartCell,
  type ChatChartSpec,
  chatChartReferenceText,
  chatChartRowNote,
} from "@openbot/contracts/chat-chart";
import { ChartArea, ChevronLeft, ChevronRight, IconButton, Table2 } from "@openbot/ui";
import { type ChatChartFit, useChatChartView } from "@openbot/ui/features/conversation/chat-chart-view";
import { useText } from "@openbot/ui/text";
import { Dynamic } from "@solidjs/web";
import { createMemo, createSignal, For, onSettled, Show } from "solid-js";
import { observeOnScreen } from "../../on-screen";

const CHART_TABLE_PAGE_SIZE = 50;

export function DashboardChartToggle(props: { showTable: boolean; onToggle: () => void; inCard?: boolean }) {
  const { t } = useText();
  return (
    <IconButton
      variant="ghost"
      size="icon-xs"
      class={["dashboard-table-toggle", { "dashboard-card-action": props.inCard }]}
      data-comment-ui=""
      label={props.showTable ? t("dashboard.doc.chart") : t("chat.table.data")}
      onClick={props.onToggle}
    >
      <Show when={props.showTable} fallback={<Table2 aria-hidden="true" />}>
        <ChartArea aria-hidden="true" />
      </Show>
    </IconButton>
  );
}

function DashboardChartTable(props: { spec: ChatChartSpec }) {
  const { t, format } = useText();
  const [offset, setOffset] = createSignal(0);
  const count = () => props.spec.rows.length;
  const start = () => (offset() < count() ? offset() : 0);
  const end = () => Math.min(start() + CHART_TABLE_PAGE_SIZE, count());
  const rows = createMemo(() => props.spec.rows.slice(start(), end()));
  const align = createMemo(() =>
    props.spec.columns.map((_, index) =>
      props.spec.rows.every((row) => typeof row[index] !== "string") ? "right" : undefined,
    ),
  );
  const number = (value: number) => format.number(value, { maximumSignificantDigits: 15 });
  const references = createMemo(() => chatChartReferenceText(props.spec, number));
  const label = (cell: ChatChartCell, row: number, column: number) => {
    const value = typeof cell === "number" ? number(cell) : (cell ?? "");
    if (column !== 0) return value;
    const note = chatChartRowNote(props.spec, start() + row, t("chart.forecast.label"));
    return note ? `${value} · ${note}` : value;
  };
  let scroll: HTMLElement | undefined;
  const page = (step: number) => {
    setOffset(start() + step * CHART_TABLE_PAGE_SIZE);
    if (scroll) scroll.scrollTop = 0;
  };
  return (
    <div class="dashboard-chart-table">
      <Show when={references()}>{(text) => <p>{text()}</p>}</Show>
      <section ref={scroll} tabindex="0" aria-label={t("chat.table.data")}>
        <table class="message-data-table" aria-label={props.spec.title}>
          <thead>
            <tr>
              <For each={props.spec.columns}>
                {(column, index) => (
                  <th scope="col" data-align={align()[index()]} dir="auto">
                    {column}
                  </th>
                )}
              </For>
            </tr>
          </thead>
          <tbody>
            <For each={rows()} keyed={false}>
              {(row, rowIndex) => (
                <tr>
                  <For each={row()} keyed={false}>
                    {(cell, column) => (
                      <td data-align={align()[column]} dir="auto">
                        {label(cell(), rowIndex, column)}
                      </td>
                    )}
                  </For>
                </tr>
              )}
            </For>
          </tbody>
        </table>
      </section>
      <Show when={count() > CHART_TABLE_PAGE_SIZE}>
        <div class="dashboard-chart-pages" data-comment-ui="">
          <span aria-live="polite">
            {t("dashboard.table.range", {
              first: format.number(start() + 1),
              last: format.number(end()),
              total: format.number(count()),
            })}
          </span>
          <IconButton
            variant="ghost"
            size="icon-xs"
            label={t("dashboard.table.previous")}
            disabled={start() === 0}
            onClick={() => page(-1)}
          >
            <ChevronLeft aria-hidden="true" />
          </IconButton>
          <IconButton
            variant="ghost"
            size="icon-xs"
            label={t("dashboard.table.next")}
            disabled={end() === count()}
            onClick={() => page(1)}
          >
            <ChevronRight aria-hidden="true" />
          </IconButton>
        </div>
      </Show>
    </div>
  );
}

export function DashboardChart(props: {
  spec: ChatChartSpec | null;
  title: string;
  fit: ChatChartFit;
  showTable: boolean;
  inCard?: boolean;
}) {
  const { t } = useText();
  const view = useChatChartView();
  const [seen, setSeen] = createSignal(typeof IntersectionObserver === "undefined");
  let placeholder: HTMLDivElement | undefined;
  onSettled(() => {
    if (!placeholder) return;
    const stop = observeOnScreen(placeholder, (visible) => {
      if (!visible) return;
      stop();
      setSeen(true);
    });
    return stop;
  });
  const chart = () => {
    const spec = props.spec;
    return spec && view ? { spec, view } : null;
  };
  const scrolls = () => props.inCard && (props.spec?.type === "heatmap" || props.spec?.type === "gantt");
  const table = () => props.showTable && props.spec;
  const chartFit = createMemo(() => ({
    ...props.fit,
    externalTable: (props.spec?.rows.length ?? 0) > CHART_TABLE_PAGE_SIZE,
  }));
  return (
    <div class={["dashboard-chart-view", { "openbot-chart-fit": props.inCard }]} data-table={table() ? "" : undefined}>
      <Show
        when={seen()}
        fallback={<div ref={placeholder} style={{ height: `${props.fit.height}px` }} aria-busy="true" />}
      >
        <Show
          when={chart()}
          fallback={<p class="dashboard-card-unavailable">{t("dashboard.card.chartUnavailable")}</p>}
        >
          {(ready) => {
            const draw = () => (
              <Dynamic component={ready().view} spec={ready().spec} title={props.title} fit={chartFit()} />
            );
            return (
              <Show when={scrolls()} fallback={draw()}>
                <section class="dashboard-card-scroll" tabindex="0" aria-label={props.title}>
                  {draw()}
                </section>
              </Show>
            );
          }}
        </Show>
      </Show>
      <Show when={table()}>{(spec) => <DashboardChartTable spec={spec()} />}</Show>
    </div>
  );
}
