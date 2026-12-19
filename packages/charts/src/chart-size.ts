import { createSignal, onSettled } from "solid-js";
import type { ChartSize } from "./chart-types";

const listeners = new WeakMap<Element, (size: ChartSize) => void>();
const pending = new Map<Element, ChartSize>();
let observer: ResizeObserver | undefined;
let frame = 0;

function applySizes() {
  frame = 0;
  for (const [element, size] of pending) listeners.get(element)?.(size);
  pending.clear();
}

function collectSizes(entries: ResizeObserverEntry[]) {
  for (const { target, contentRect } of entries) {
    pending.set(target, { width: Math.round(contentRect.width), height: Math.round(contentRect.height) });
  }
  if (!frame) frame = requestAnimationFrame(applySizes);
}

export function createElementSize(): [() => ChartSize, (element: HTMLElement) => void] {
  const [size, setSize] = createSignal<ChartSize>({ width: 0, height: 0 });
  let element: HTMLElement | undefined;

  onSettled(() => {
    const target = element;
    if (!target) return;
    observer ??= new ResizeObserver(collectSizes);
    listeners.set(target, (next) => {
      setSize((current) => (current.width === next.width && current.height === next.height ? current : next));
    });
    observer.observe(target);
    return () => {
      observer?.unobserve(target);
      listeners.delete(target);
      pending.delete(target);
      if (frame && !pending.size) {
        cancelAnimationFrame(frame);
        frame = 0;
      }
    };
  });

  return [
    size,
    (next) => {
      element = next;
    },
  ];
}
