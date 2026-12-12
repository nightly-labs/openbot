import { For, Show } from "solid-js";
import { clamp01 } from "./radial-geometry";
import "./radial-charts.css";

export type LegendListItem = Readonly<{
  key: string;
  label: string;
  color: string;
  value: string;
  share?: string;
  progress?: number;
}>;

const ROW_WITH_TRACK_HEIGHT = 44;

export function ChartLegendList(props: {
  items: readonly LegendListItem[];
  active: number | null;
  onActive: (index: number | null) => void;
  maxHeight?: number | undefined;
}) {
  const isFaded = (index: number) => props.active !== null && props.active !== index;
  const compact = () => props.maxHeight !== undefined && props.items.length * ROW_WITH_TRACK_HEIGHT > props.maxHeight;
  return (
    <ul
      class={["openbot-chart-radial-legend", { "is-fitted": props.maxHeight !== undefined }]}
      style={props.maxHeight === undefined ? undefined : { "max-height": `${props.maxHeight}px` }}
      aria-hidden="true"
    >
      <For each={props.items} keyed={false}>
        {(item, index) => (
          <li
            class={[
              "openbot-chart-radial-legend-row",
              { "is-active": props.active === index, "is-faded": isFaded(index) },
            ]}
            onPointerEnter={() => props.onActive(index)}
            onPointerLeave={() => props.onActive(null)}
          >
            <span class="openbot-chart-swatch" style={{ background: item().color }} />
            <span class="openbot-chart-radial-legend-label">{item().label}</span>
            <span class="openbot-chart-radial-legend-value">
              {item().value}
              <Show when={item().share}>
                {(share) => <span class="openbot-chart-radial-legend-share">{share()}</span>}
              </Show>
            </span>
            <Show when={!compact() && item().progress !== undefined}>
              <span class="openbot-chart-radial-legend-track">
                <span
                  class="openbot-chart-radial-legend-bar"
                  style={{ width: `${clamp01(item().progress ?? 0) * 100}%`, background: item().color }}
                />
              </span>
            </Show>
          </li>
        )}
      </For>
    </ul>
  );
}
