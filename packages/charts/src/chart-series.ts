import { createMemo, createSignal } from "solid-js";
import { seriesColor } from "./chart-parts";
import type { ChartSeries } from "./chart-types";

export type ShownSeries = Readonly<{ key: string; label: string; color: string; index: number }>;

export type SeriesState = ReturnType<typeof createSeriesState>;

export function createSeriesState(series: () => readonly ChartSeries[]) {
  const [hidden, setHidden] = createSignal<readonly string[]>([]);
  const [focused, setFocused] = createSignal<string | null>(null);

  const all = createMemo((): ShownSeries[] =>
    series().map((entry, index) => ({ key: entry.key, label: entry.label, color: seriesColor(entry, index), index })),
  );
  const visible = createMemo(() => all().filter((entry) => !hidden().includes(entry.key)));
  const isHidden = (key: string) => hidden().includes(key);

  const toggle = (key: string) => {
    if (isHidden(key)) {
      setHidden(hidden().filter((item) => item !== key));
      return;
    }
    if (visible().length <= 1) return;
    setHidden([...hidden(), key]);
  };

  return {
    all,
    visible,
    isHidden,
    toggle,
    focus: (key: string | null) => setFocused(key),
    isDimmed: (key: string) => {
      const current = focused();
      return current !== null && current !== key && !isHidden(current);
    },
  };
}
