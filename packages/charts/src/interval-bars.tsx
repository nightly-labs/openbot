import { createMemo, For, Show } from "solid-js";

export type BarInterval = Readonly<{
  from: number;
  to: number;
  color?: string;
  endLabel?: string;
  whiskers?: Readonly<{ low: number; median: number; high: number }>;
}>;

type IntervalFrame = Readonly<{
  horizontal: boolean;
  bandwidth: number;
  centers: readonly number[];
  value: (amount: number) => number;
}>;

export function intervalValues(intervals: readonly BarInterval[]): number[] {
  return intervals.flatMap(({ from, to, whiskers }) => (whiskers ? [whiskers.low, whiskers.high] : [from, to]));
}

export function IntervalBars(props: {
  intervals: readonly BarInterval[];
  frame: IntervalFrame;
  maxWidth: number;
  active: number;
  reveal: boolean;
}) {
  const marks = createMemo(() => {
    const { centers, bandwidth, value } = props.frame;
    const width = Math.min(bandwidth, props.maxWidth);
    const cap = width * 0.28;
    return props.intervals.map(({ from, to, color, whiskers }, index) => {
      const center = centers[index] ?? 0;
      const left = center - width / 2;
      const start = value(from);
      const end = value(to);
      const height = Math.abs(start - end);
      const previous = props.intervals[index - 1];
      const join =
        previous &&
        !whiskers &&
        (Math.abs(value(previous.to) - start) < 0.5 || Math.abs(value(previous.to) - end) < 0.5)
          ? `M${(centers[index - 1] ?? 0) + width / 2},${value(previous.to)}H${left}`
          : "";
      const stems = whiskers
        ? [
            `M${center - cap},${value(whiskers.low)}h${cap * 2}M${center},${value(whiskers.low)}V${start}`,
            `M${center - cap},${value(whiskers.high)}h${cap * 2}M${center},${value(whiskers.high)}V${end}`,
          ].join("")
        : "";
      const median = whiskers ? `M${left},${value(whiskers.median)}h${width}` : "";
      return { left, width, top: Math.min(start, end), height, color: color ?? "var(--chart-1)", join, stems, median };
    });
  });
  return (
    <g transform={props.frame.horizontal ? "matrix(0 1 1 0 0 0)" : undefined}>
      <g class={{ "openbot-chart-reveal": props.reveal }}>
        <For each={marks()} keyed={false}>
          {(mark, index) => (
            <g class={["openbot-chart-bar", { "is-dimmed": props.active >= 0 && props.active !== index }]}>
              <Show when={mark().join}>
                <path d={mark().join} class="openbot-chart-reference-line" />
              </Show>
              <Show when={mark().stems}>
                <path d={mark().stems} stroke={mark().color} stroke-width="1.5" />
              </Show>
              <rect
                x={mark().left}
                y={mark().top}
                width={mark().width}
                height={Math.max(1, mark().height)}
                rx={Math.min(4, mark().width / 5, mark().height / 3)}
                fill={mark().color}
                fill-opacity={mark().median ? 0.24 : 1}
                stroke={mark().median ? mark().color : "none"}
              />
              <Show when={mark().median}>
                <path d={mark().median} stroke="var(--chart-foreground)" stroke-width="2" />
              </Show>
            </g>
          )}
        </For>
      </g>
    </g>
  );
}
