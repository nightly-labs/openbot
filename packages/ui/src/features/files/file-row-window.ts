import { createEffect, createSignal, onSettled } from "solid-js";

export const ROW_WINDOW_FROM = 100;
const FIRST_ROWS = 40;
const OVERSCAN_ROWS = 10;

interface RowRange {
  start: number;
  end: number;
  stride: number;
}

const sameRange = (left: RowRange, right: RowRange) =>
  left.start === right.start && left.end === right.end && left.stride === right.stride;

function scrollParent(element: HTMLElement): HTMLElement | undefined {
  for (let node = element.parentElement; node; node = node.parentElement) {
    const { overflowY } = getComputedStyle(node);
    if (overflowY === "auto" || overflowY === "scroll" || overflowY === "overlay") return node;
  }
  return undefined;
}

function rowStride(list: HTMLElement): number | undefined {
  const first = list.firstElementChild;
  if (!first) return undefined;
  const second = first.nextElementSibling;
  const top = first.getBoundingClientRect().top;
  if (second) return second.getBoundingClientRect().top - top;
  return first.getBoundingClientRect().height + (Number.parseFloat(getComputedStyle(list).rowGap) || 0);
}

export function createRowWindow(count: () => number) {
  const [range, setRange] = createSignal<RowRange>({ start: 0, end: FIRST_ROWS, stride: 0 }, { equals: sameRange });
  let list: HTMLElement | undefined;
  let scroller: HTMLElement | undefined;
  let frame: number | undefined;

  function measure(): void {
    frame = undefined;
    if (!list?.isConnected || !scroller) return;
    const total = count();
    const stride = rowStride(list) ?? range().stride;
    if (stride <= 0) {
      setRange({ start: 0, end: FIRST_ROWS, stride: 0 });
      return;
    }
    const view = scroller.getBoundingClientRect();
    const top = view.top - list.getBoundingClientRect().top;
    const start = Math.min(total, Math.max(0, Math.floor(top / stride) - OVERSCAN_ROWS));
    const end = Math.min(total, Math.max(start, Math.ceil((top + view.height) / stride) + OVERSCAN_ROWS));
    setRange({ start, end, stride });
  }

  function schedule(): void {
    frame ??= requestAnimationFrame(measure);
  }

  createEffect(count, () => {
    schedule();
  });

  function watch(element: HTMLElement): (() => void) | undefined {
    scroller = scrollParent(element);
    if (!scroller) {
      setRange({ start: 0, end: Number.POSITIVE_INFINITY, stride: 0 });
      return undefined;
    }
    const target = scroller;
    measure();
    target.addEventListener("scroll", schedule, { passive: true });
    const resized = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(schedule);
    resized?.observe(target);
    if (element.parentElement) resized?.observe(element.parentElement);
    return () => {
      target.removeEventListener("scroll", schedule);
      resized?.disconnect();
    };
  }

  onSettled(() => {
    let stop: (() => void) | undefined;
    let wait: number | undefined;
    const begin = () => {
      wait = undefined;
      if (list?.isConnected) stop = watch(list);
      else if (list) wait = requestAnimationFrame(begin);
    };
    begin();
    return () => {
      if (wait !== undefined) cancelAnimationFrame(wait);
      if (frame !== undefined) cancelAnimationFrame(frame);
      frame = undefined;
      stop?.();
    };
  });

  const start = () => Math.min(range().start, count());
  const end = () => Math.min(range().end, count());

  return {
    attach: (element: HTMLElement) => {
      list = element;
    },
    start,
    end,
    before: () => start() * range().stride,
    after: () => Math.max(0, count() - end()) * range().stride,
  };
}
