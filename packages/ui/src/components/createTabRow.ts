import { prefersReducedMotion } from "@openbot/ui/utils";
import { createEffect, createStore } from "solid-js";
import { createDragScrollStep } from "./createDragScroll";

const EDGE_ZONE_PX = 40;
const EDGE_SPEED_PX = 14;

export interface TabRowState {
  hidden: string[];
  fadeStart: boolean;
  fadeEnd: boolean;
  frozen: number;
  frozenRow: number;
}

export function createTabRow(options: {
  list: () => HTMLElement | undefined;
  tabs: (list: HTMLElement) => HTMLElement[];
  key: (tab: HTMLElement) => string;
  measured?: () => void;
}) {
  const [row, setRow] = createStore<TabRowState>({
    hidden: [],
    fadeStart: false,
    fadeEnd: false,
    frozen: 0,
    frozenRow: 0,
  });
  let frame = 0;
  const tab = (key: string) => {
    const list = options.list();
    return list ? options.tabs(list).find((element) => options.key(element) === key) : undefined;
  };

  const reveal = (key: string) => {
    const list = options.list();
    const element = tab(key);
    if (!list || !element) return;
    const inset = Number.parseFloat(getComputedStyle(list).paddingInlineStart) || 0;
    const left = element.offsetLeft - inset;
    const right = element.offsetLeft + element.offsetWidth + inset;
    const behavior = prefersReducedMotion() ? "auto" : "smooth";
    if (left < list.scrollLeft) list.scrollTo({ left, behavior });
    else if (right > list.scrollLeft + list.clientWidth) list.scrollTo({ left: right - list.clientWidth, behavior });
  };

  const measureNow = () => {
    frame = 0;
    const list = options.list();
    if (!list) return;
    const start = list.scrollLeft;
    const end = start + list.clientWidth;
    const width = list.scrollWidth;
    const hidden = options
      .tabs(list)
      .filter((element) => element.offsetLeft < start - 1 || element.offsetLeft + element.offsetWidth > end + 1)
      .map(options.key);
    setRow((state) => {
      if (state.hidden.length !== hidden.length || hidden.some((key, i) => key !== state.hidden[i]))
        state.hidden = hidden;
      state.fadeStart = start > 1;
      state.fadeEnd = end < width - 1;
    });
    options.measured?.();
  };
  const measure = () => {
    if (!frame) frame = requestAnimationFrame(measureNow);
  };

  const scrollStep = createDragScrollStep();
  const scrollAtEdge = (x: number, time: number) => {
    const list = options.list();
    if (!list) return false;
    const bounds = list.getBoundingClientRect();
    const speed =
      x < bounds.left + EDGE_ZONE_PX
        ? -(1 - Math.max(0, x - bounds.left) / EDGE_ZONE_PX)
        : x > bounds.right - EDGE_ZONE_PX
          ? 1 - Math.max(0, bounds.right - x) / EDGE_ZONE_PX
          : 0;
    const pixels = scrollStep(speed * EDGE_SPEED_PX, time);
    if (!pixels) return false;
    const before = list.scrollLeft;
    list.scrollLeft += pixels;
    return list.scrollLeft !== before;
  };

  const freeze = (key: string) => {
    const width = tab(key)?.offsetWidth;
    const rowWidth = options.list()?.offsetWidth ?? 0;
    if (width)
      setRow((state) => {
        state.frozen = width;
        state.frozenRow = rowWidth;
      });
  };
  const unfreeze = () => {
    if (row.frozen)
      setRow((state) => {
        state.frozen = 0;
        state.frozenRow = 0;
      });
  };

  createEffect(
    () => row.frozen,
    () => measure(),
  );

  const bind = (list: HTMLElement) => {
    const onWheel = (event: WheelEvent) => {
      if (event.ctrlKey) return;
      if (Math.abs(event.deltaY) <= Math.abs(event.deltaX) || list.scrollWidth <= list.clientWidth) return;
      event.preventDefault();
      list.scrollLeft += event.deltaY;
    };
    const sizes = new ResizeObserver(measure);
    sizes.observe(list);
    list.addEventListener("wheel", onWheel, { passive: false });
    list.addEventListener("scroll", measure, { passive: true });
    list.addEventListener("transitionend", measure);
    return () => {
      sizes.disconnect();
      cancelAnimationFrame(frame);
      frame = 0;
      list.removeEventListener("wheel", onWheel);
      list.removeEventListener("scroll", measure);
      list.removeEventListener("transitionend", measure);
    };
  };

  return { row, tab, reveal, measure, scrollAtEdge, freeze, unfreeze, bind };
}
