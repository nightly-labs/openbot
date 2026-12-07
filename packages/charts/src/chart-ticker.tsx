import { createEffect, createMemo, createSignal, For, Show } from "solid-js";

const ROLL_LIMIT = 60;

type TickerSegment = Readonly<{ value: string; start: number }>;

function toSegments(values: readonly string[]): TickerSegment[] {
  const segments: TickerSegment[] = [];
  values.forEach((value, index) => {
    if (segments.at(-1)?.value !== value) segments.push({ value, start: index });
  });
  return segments;
}

function activeSegment(segments: readonly TickerSegment[], index: number): number {
  for (let segment = segments.length - 1; segment > 0; segment -= 1) {
    if ((segments[segment]?.start ?? 0) <= index) return segment;
  }
  return 0;
}

function stackTransform(active: number, count: number): string {
  return `translate(-50%, ${(-active * 100) / Math.max(1, count)}%)`;
}

function slotWidth(width: number | undefined): string | undefined {
  return width === undefined ? undefined : `${width}px`;
}

function TickerSlot(props: { segments: readonly TickerSegment[]; index: number }) {
  let stack: HTMLSpanElement | undefined;
  const [width, setWidth] = createSignal<number>();
  const active = () => activeSegment(props.segments, props.index);

  createEffect(
    () => ({ active: active(), segments: props.segments }),
    (current) => {
      const item = stack?.children[current.active];
      if (item) setWidth(Math.ceil(item.getBoundingClientRect().width));
    },
  );

  return (
    <span class="openbot-chart-ticker-slot" style={{ width: slotWidth(width()) }}>
      <span
        ref={stack}
        class="openbot-chart-ticker-stack"
        style={{ transform: stackTransform(active(), props.segments.length) }}
      >
        <For each={props.segments} keyed={false}>
          {(segment) => <span class="openbot-chart-ticker-item">{segment().value}</span>}
        </For>
      </span>
    </span>
  );
}

export function DateTicker(props: { labels: readonly string[]; index: number }) {
  const columns = createMemo(() => {
    const parts = props.labels.map((label) => label.split(" "));
    const count = Math.max(0, ...parts.map((words) => words.length));
    return Array.from({ length: count }, (_, column) => toSegments(parts.map((words) => words[column] ?? "")));
  });
  const rolls = () => props.labels.length <= ROLL_LIMIT;

  return (
    <Show when={rolls()} fallback={props.labels[props.index] ?? ""}>
      <span class="openbot-chart-ticker">
        <For each={columns()} keyed={false}>
          {(segments) => <TickerSlot segments={segments()} index={props.index} />}
        </For>
      </span>
    </Show>
  );
}
