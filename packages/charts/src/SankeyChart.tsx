import { useText } from "@openbot/ui/text";
import type { JSX } from "@solidjs/web";
import {
  type SankeyNode as LayoutNodeOf,
  type SankeyGraph,
  sankey,
  sankeyCenter,
  sankeyJustify,
  sankeyLeft,
  sankeyRight,
} from "d3-sankey";
import { createMemo, createSignal, createUniqueId, For, Show } from "solid-js";
import { formatValue as defaultFormatValue } from "./chart-format";
import { createChartHover } from "./chart-hover";
import { createSpring } from "./chart-motion";
import {
  ariaFlag,
  ChartSkeleton,
  ChartTableFallback,
  ChartTooltip,
  plotStyle,
  seriesColor,
  sidePlacement,
  type TooltipRow,
  type TooltipState,
} from "./chart-parts";
import { createElementSize } from "./chart-size";
import type { ChartValueFormat } from "./chart-types";
import "./flow-charts.css";

const DEFAULT_NODE_WIDTH = 16;
const DEFAULT_NODE_PADDING = 24;
const NODE_RADIUS = 4;
const LABEL_OFFSET = 12;
const VALUE_GAP = 16;
const NAME_CHARACTER_WIDTH = 7.5;
const VALUE_CHARACTER_WIDTH = 6.5;
const EDGE_ROOM = 8;
const TOP_ROOM = 12;
const BOTTOM_ROOM = 28;
const PROBE_WIDTH = 1000;
const DURATION_MS = 1100;
const LINK_START = 0.2;
const LINK_SPREAD = 0.8 * 0.4;
const NODE_SPREAD = 0.6 * 0.4;
const LABEL_DELAY = 0.6 * 0.3;
const VALUE_LABEL_DELAY_MS = 60;

const shareFormat = new Intl.NumberFormat(undefined, { style: "percent", maximumFractionDigits: 1 });

export type SankeyNodeData = Readonly<{ id: string; label: string; color?: string }>;

export type SankeyLinkData = Readonly<{ source: string; target: string; value: number }>;

export type SankeyData = Readonly<{ nodes: readonly SankeyNodeData[]; links: readonly SankeyLinkData[] }>;

export type SankeyAlign = "center" | "justify" | "left" | "right";

export type SankeyChartProps = Readonly<{
  data: SankeyData;
  title: string;
  nodeWidth?: number;
  nodePadding?: number;
  align?: SankeyAlign;
  labels?: boolean;
  valueLabels?: boolean;
  valueLabel?: string;
  height?: number;
  aspectRatio?: string;
  animate?: boolean;
  loading?: boolean;
  formatValue?: ChartValueFormat;
}>;

type NodeFields = { id: string; label: string; color: string; order: number };

type LinkFields = { order: number };

type LayoutNode = LayoutNodeOf<NodeFields, LinkFields>;

type FlowNode = Readonly<{
  order: number;
  id: string;
  label: string;
  color: string;
  value: number;
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  leftSide: boolean;
  enterStyle: JSX.CSSProperties;
  labelStyle: JSX.CSSProperties;
  valueStyle: JSX.CSSProperties;
}>;

type FlowLink = Readonly<{
  order: number;
  source: number;
  target: number;
  value: number;
  width: number;
  d: string;
  x0: number;
  x1: number;
  style: JSX.CSSProperties;
}>;

type FlowGraph = Readonly<{ nodes: readonly FlowNode[]; links: readonly FlowLink[] }>;

type Pointer = Readonly<{ x: number; y: number }>;

type Focus = Readonly<{ kind: "node" | "link"; index: number }>;

const ALIGNS = { center: sankeyCenter, justify: sankeyJustify, left: sankeyLeft, right: sankeyRight };

export function SankeyChart(props: SankeyChartProps) {
  const { t } = useText();
  const id = createUniqueId();
  const [size, measure] = createElementSize();
  const hover = createChartHover(() => ({ start: 0, end: props.data.nodes.length - 1 }));
  const [hoveredLink, setHoveredLink] = createSignal<number | null>(null);
  const [pointer, setPointer] = createSignal<Pointer | null>(null);
  const formatValue = (value: number) => (props.formatValue ?? defaultFormatValue)(value);
  const showLabels = () => props.labels !== false;
  const showValues = () => props.valueLabels !== false;

  const graph = createMemo((): FlowGraph => {
    const { width, height } = size();
    if (width <= 0 || height <= 0) return { nodes: [], links: [] };
    const nodeWidth = props.nodeWidth ?? DEFAULT_NODE_WIDTH;
    const align = ALIGNS[props.align ?? "center"];
    const probe = runLayout(props.data, nodeWidth, 1, align, [
      [0, 0],
      [PROBE_WIDTH, PROBE_WIDTH],
    ]);
    const column = (node: LayoutNode) => (node.x0 ?? 0) / Math.max(1, PROBE_WIDTH - nodeWidth);
    const roomFor = (nodes: readonly LayoutNode[]) => {
      if (!showLabels() || nodes.length === 0) return EDGE_ROOM;
      const widest = Math.max(
        ...nodes.map((node) =>
          Math.max(
            node.label.length * NAME_CHARACTER_WIDTH,
            showValues() ? formatValue(node.value ?? 0).length * VALUE_CHARACTER_WIDTH : 0,
          ),
        ),
      );
      return Math.ceil(widest) + LABEL_OFFSET + EDGE_ROOM;
    };
    const left = roomFor(probe.nodes.filter((node) => column(node) < 0.01));
    const right = roomFor(probe.nodes.filter((node) => column(node) > 0.99));
    const bottom = showLabels() && showValues() ? BOTTOM_ROOM : TOP_ROOM;
    const layout = runLayout(props.data, nodeWidth, props.nodePadding ?? DEFAULT_NODE_PADDING, align, [
      [left, TOP_ROOM],
      [Math.max(left + nodeWidth, width - right), Math.max(TOP_ROOM + 1, height - bottom)],
    ]);
    const middle = (left + Math.max(left + nodeWidth, width - right)) / 2;
    const nodeCount = Math.max(1, layout.nodes.length);
    const linkCount = Math.max(1, layout.links.length);
    const nodes = layout.nodes.map((node, index): FlowNode => {
      const x0 = node.x0 ?? 0;
      const x1 = node.x1 ?? 0;
      const leftSide = x0 < middle;
      const delay = (index / nodeCount) * DURATION_MS * NODE_SPREAD;
      const labelDelay = delay + DURATION_MS * LABEL_DELAY;
      const from = leftSide ? 8 + LABEL_OFFSET : -(8 + LABEL_OFFSET);
      return {
        order: node.order,
        id: node.id,
        label: node.label,
        color: node.color,
        value: node.value ?? 0,
        x0,
        x1,
        y0: node.y0 ?? 0,
        y1: node.y1 ?? 0,
        leftSide,
        enterStyle: { "animation-delay": `${delay}ms` },
        labelStyle: { "animation-delay": `${labelDelay}ms`, "--chart-label-from": `${from}px` },
        valueStyle: { "animation-delay": `${labelDelay + VALUE_LABEL_DELAY_MS}ms`, "--chart-label-from": `${from}px` },
      };
    });
    const links = layout.links.flatMap((link, index): FlowLink[] => {
      const source = endpoint(link.source);
      const target = endpoint(link.target);
      if (!source || !target) return [];
      const x0 = source.x1 ?? 0;
      const x1 = target.x0 ?? 0;
      const y0 = link.y0 ?? 0;
      const y1 = link.y1 ?? 0;
      const bend = (x0 + x1) / 2;
      const delay = DURATION_MS * LINK_START + (index / linkCount) * DURATION_MS * LINK_SPREAD;
      return [
        {
          order: link.order,
          source: source.order,
          target: target.order,
          value: link.value,
          width: Math.max(1, link.width ?? 1),
          d: `M${x0},${y0}C${bend},${y0} ${bend},${y1} ${x1},${y1}`,
          x0,
          x1,
          style: { "animation-delay": `${delay}ms` },
        },
      ];
    });
    return { nodes, links };
  });

  const nodeByOrder = createMemo(() => new Map(graph().nodes.map((node) => [node.order, node])));

  const focus = createMemo((): Focus | null => {
    const link = hoveredLink();
    if (link !== null) return { kind: "link", index: link };
    const node = hover.hover.index;
    return node === null ? null : { kind: "node", index: node };
  });
  const isActive = () => focus() !== null;

  const linkHighlighted = (link: FlowLink) => {
    const current = focus();
    if (!current) return false;
    if (current.kind === "link") return current.index === link.order;
    return link.source === current.index || link.target === current.index;
  };

  const nodeConnected = (order: number) => {
    const current = focus();
    if (!current) return true;
    if (current.kind === "link") {
      const link = graph().links.find((entry) => entry.order === current.index);
      return link !== undefined && (link.source === order || link.target === order);
    }
    if (current.index === order) return true;
    return graph().links.some(
      (link) =>
        (link.source === current.index && link.target === order) ||
        (link.target === current.index && link.source === order),
    );
  };

  const anchor = createMemo((): Pointer | null => {
    const current = focus();
    if (!current) return null;
    const own = pointer();
    if (own) return own;
    if (current.kind === "node") {
      const node = nodeByOrder().get(current.index);
      return node ? { x: node.leftSide ? node.x1 : node.x0, y: (node.y0 + node.y1) / 2 } : null;
    }
    return null;
  });
  const shownAnchor = createMemo<Pointer | null>((previous) => anchor() ?? previous ?? null);
  const shownFocus = createMemo<Focus | null>((previous) => focus() ?? previous ?? null);
  const tooltipX = createSpring(() => shownAnchor()?.x ?? 0, isActive);
  const tooltipY = createSpring(() => shownAnchor()?.y ?? 0, isActive);

  const tooltip = createMemo((): TooltipState => {
    const current = shownFocus();
    const valueLabel = props.valueLabel ?? t("chart.flow.value");
    let title = "";
    const rows: TooltipRow[] = [];
    if (current?.kind === "node") {
      const node = nodeByOrder().get(current.index);
      if (node) {
        title = node.label;
        rows.push({ key: "value", label: valueLabel, color: node.color, value: formatValue(node.value) });
      }
    }
    if (current?.kind === "link") {
      const link = graph().links.find((entry) => entry.order === current.index);
      const source = link ? nodeByOrder().get(link.source) : undefined;
      const target = link ? nodeByOrder().get(link.target) : undefined;
      if (link && source && target) {
        title = `${source.label} → ${target.label}`;
        rows.push({ key: "value", label: valueLabel, color: source.color, value: formatValue(link.value) });
        rows.push({
          key: "share",
          label: t("chart.sankey.shareOfSource"),

          value: shareFormat.format(source.value > 0 ? link.value / source.value : 0),
        });
      }
    }
    return {
      visible: isActive(),
      x: tooltipX(),
      y: tooltipY(),
      width: size().width,
      placement: sidePlacement(tooltipX(), size().width),
      title,
      rows,
    };
  });

  const grows = () => props.animate !== false;
  const ready = () => graph().nodes.length > 0;

  const clearAll = () => {
    setHoveredLink(null);
    setPointer(null);
    hover.clear();
  };

  return (
    <figure class="openbot-chart openbot-chart-sankey" aria-busy={ariaFlag(props.loading === true)}>
      <div
        ref={measure}
        class="openbot-chart-plot openbot-chart-sankey-plot"
        style={plotStyle(props)}
        role="img"
        aria-label={props.title}
        tabindex="0"
        onPointerMove={(event) => {
          const bounds = event.currentTarget.getBoundingClientRect();
          setPointer({ x: event.clientX - bounds.left, y: event.clientY - bounds.top });
        }}
        onPointerLeave={clearAll}
        onBlur={clearAll}
        onKeyDown={(event) => {
          setPointer(null);
          setHoveredLink(null);
          hover.onKeyDown(event);
        }}
      >
        <Show when={props.loading !== true} fallback={<ChartSkeleton kind="bars-horizontal" />}>
          <Show when={ready()}>
            <svg class="openbot-chart-svg" width={size().width} height={size().height} aria-hidden="true">
              <defs>
                <For each={graph().links} keyed={false}>
                  {(link) => (
                    <linearGradient
                      id={`${id}-link-${link().order}`}
                      gradientUnits="userSpaceOnUse"
                      x1={link().x0}
                      x2={link().x1}
                      y1="0"
                      y2="0"
                    >
                      <stop offset="0" stop-color={nodeByOrder().get(link().source)?.color} />
                      <stop offset="1" stop-color={nodeByOrder().get(link().target)?.color} />
                    </linearGradient>
                  )}
                </For>
              </defs>
              <g class={["openbot-chart-sankey-links", { "is-focused": isActive() }]}>
                <For each={graph().links} keyed={false}>
                  {(link) => (
                    <path
                      class={[
                        "openbot-chart-sankey-link",
                        { "openbot-chart-sankey-link-intro": grows(), "is-highlighted": linkHighlighted(link()) },
                      ]}
                      d={link().d}
                      stroke={`url(#${id}-link-${link().order})`}
                      stroke-width={link().width}
                      pathLength="1"
                      style={link().style}
                      onPointerEnter={() => {
                        hover.clear();
                        setHoveredLink(link().order);
                      }}
                      onPointerLeave={() => setHoveredLink(null)}
                    />
                  )}
                </For>
              </g>
              <For each={graph().nodes} keyed={false}>
                {(node) => (
                  <g
                    class={["openbot-chart-sankey-node", { "is-faded": !nodeConnected(node().order) }]}
                    onPointerEnter={() => {
                      setHoveredLink(null);
                      hover.select(node().order, null);
                    }}
                    onPointerLeave={() => hover.clear()}
                  >
                    <rect
                      class={["openbot-chart-sankey-bar", { "openbot-chart-sankey-bar-intro": grows() }]}
                      x={node().x0}
                      y={node().y0}
                      width={Math.max(0, node().x1 - node().x0)}
                      height={Math.max(1, node().y1 - node().y0)}
                      rx={NODE_RADIUS}
                      fill={node().color}
                      style={node().enterStyle}
                    />
                    <Show when={showLabels()}>
                      <g
                        transform={`translate(${node().leftSide ? node().x0 - LABEL_OFFSET : node().x1 + LABEL_OFFSET} ${(node().y0 + node().y1) / 2})`}
                      >
                        <text
                          class={["openbot-chart-sankey-name", { "openbot-chart-sankey-label-intro": grows() }]}
                          text-anchor={node().leftSide ? "end" : "start"}
                          dy="0.35em"
                          style={node().labelStyle}
                        >
                          {node().label}
                        </text>
                        <Show when={showValues()}>
                          <text
                            class={["openbot-chart-sankey-amount", { "openbot-chart-sankey-label-intro": grows() }]}
                            text-anchor={node().leftSide ? "end" : "start"}
                            y={VALUE_GAP}
                            dy="0.35em"
                            style={node().valueStyle}
                          >
                            {formatValue(node().value)}
                          </text>
                        </Show>
                      </g>
                    </Show>
                  </g>
                )}
              </For>
            </svg>
            <ChartTooltip state={tooltip()} />
          </Show>
        </Show>
      </div>
      <ChartTableFallback>
        <SankeyDataTable {...props} />
      </ChartTableFallback>
    </figure>
  );
}

function SankeyDataTable(props: SankeyChartProps) {
  const { t } = useText();
  const formatValue = (value: number) => (props.formatValue ?? defaultFormatValue)(value);
  const labels = createMemo(() => new Map(props.data.nodes.map((node) => [node.id, node.label])));
  return (
    <div class="openbot-chart-sr-only">
      <table>
        <caption>{props.title}</caption>
        <thead>
          <tr>
            <th scope="col">{t("chart.sankey.source")}</th>
            <th scope="col">{t("chart.sankey.target")}</th>
            <th scope="col">{props.valueLabel ?? t("chart.flow.value")}</th>
          </tr>
        </thead>
        <tbody>
          <For each={props.data.links} keyed={false}>
            {(link) => (
              <tr>
                <th scope="row">{labels().get(link().source) ?? link().source}</th>
                <td>{labels().get(link().target) ?? link().target}</td>
                <td>{formatValue(link().value)}</td>
              </tr>
            )}
          </For>
        </tbody>
      </table>
    </div>
  );
}

function endpoint(end: number | string | LayoutNode): LayoutNode | null {
  return typeof end === "object" ? end : null;
}

function runLayout(
  data: SankeyData,
  nodeWidth: number,
  nodePadding: number,
  align: (node: LayoutNodeOf<object, object>, depth: number) => number,
  extent: [[number, number], [number, number]],
): SankeyGraph<NodeFields, LinkFields> {
  const known = new Set(data.nodes.map((node) => node.id));
  const input: SankeyGraph<NodeFields, LinkFields> = {
    nodes: data.nodes.map((node, order) => ({
      id: node.id,
      label: node.label,
      color: seriesColor({ key: node.id, label: node.label, color: node.color }, order),
      order,
    })),
    links: data.links.flatMap((link, order) =>
      known.has(link.source) && known.has(link.target) && link.source !== link.target && link.value > 0
        ? [{ source: link.source, target: link.target, value: link.value, order }]
        : [],
    ),
  };
  const generator = sankey<NodeFields, LinkFields>()
    .nodeId((node) => node.id)
    .nodeWidth(nodeWidth)
    .nodePadding(nodePadding)
    .nodeAlign(align)
    .extent(extent);
  try {
    return generator(input);
  } catch {
    return { nodes: [], links: [] };
  }
}
