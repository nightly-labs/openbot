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

export function ChartLegendList(props: {
  items: readonly LegendListItem[];
  active: number | null;
  onActive: (index: number | null) => void;
}) {
  const isFaded = (index: number) => props.active !== null && props.active !== index;
  return (
    <ul class="openbot-chart-radial-legend" aria-hidden="true">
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
            <Show when={item().progress !== undefined}>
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
