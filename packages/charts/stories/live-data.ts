import { createSignal, onCleanup } from "solid-js";
import type { ChartRow } from "../src/chart-types";

export function createCyclingData(variants: readonly (readonly ChartRow[])[], intervalMs: number) {
  const [step, setStep] = createSignal(0);
  const timer = setInterval(() => setStep((current) => (current + 1) % variants.length), intervalMs);
  onCleanup(() => clearInterval(timer));
  return () => variants[step()] ?? [];
}

export function scaleRows(rows: readonly ChartRow[], keys: readonly string[], factor: (index: number) => number) {
  return rows.map((row, index) => {
    const next: Record<string, ChartRow[string]> = { ...row };
    for (const key of keys) {
      const value = row[key];
      if (typeof value === "number") next[key] = Math.round(value * factor(index));
    }
    return next;
  });
}
