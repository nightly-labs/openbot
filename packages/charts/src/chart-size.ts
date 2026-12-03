import { createSignal, onSettled } from "solid-js";
import type { ChartSize } from "./chart-types";

export function createElementSize(): [() => ChartSize, (element: HTMLElement) => void] {
  const [size, setSize] = createSignal<ChartSize>({ width: 0, height: 0 });
  let element: HTMLElement | undefined;

  onSettled(() => {
    if (!element) return;
    let frame = 0;
    const observer = new ResizeObserver(([entry]) => {
      if (!entry) return;
      const width = Math.round(entry.contentRect.width);
      const height = Math.round(entry.contentRect.height);
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const current = size();
        if (current.width !== width || current.height !== height) setSize({ width, height });
      });
    });
    observer.observe(element);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  });

  return [
    size,
    (next) => {
      element = next;
    },
  ];
}
