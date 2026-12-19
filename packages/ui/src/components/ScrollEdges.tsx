import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, IconButton } from "@openbot/ui";
import type { JSX } from "@solidjs/web";
import { createStore, onSettled, Show, untrack } from "solid-js";
import { useText } from "../text";
import { cx, prefersReducedMotion } from "../utils";

export type ScrollEdgesAxis = "x" | "y";

type ScrollEdgesState = {
  start: boolean;
  end: boolean;
  rtl: boolean;
  short: boolean;
  scrolls: boolean;
};

const EDGE_EPSILON = 1;

const SHORT_AREA = 56;

const STEP = 0.8;

export function ScrollEdges(props: {
  axis: ScrollEdgesAxis;
  label?: string;
  dir?: "ltr" | "rtl";
  class?: string;
  viewClass?: string;
  children: JSX.Element;
}) {
  const { t } = useText();
  const horizontal = untrack(() => props.axis) === "x";
  let view: HTMLElement | undefined;
  const [state, setState] = createStore<ScrollEdgesState>({
    start: false,
    end: false,
    rtl: false,
    short: false,
    scrolls: false,
  });

  const measureEdges = (element: HTMLElement) => {
    const offset = Math.abs(horizontal ? element.scrollLeft : element.scrollTop);
    const range = horizontal ? element.scrollWidth - element.clientWidth : element.scrollHeight - element.clientHeight;
    const style = getComputedStyle(element);
    const rtl = horizontal && style.direction === "rtl";
    const short = (horizontal ? element.clientHeight : element.clientWidth) < SHORT_AREA;
    const crossOverflow = horizontal ? style.overflowY : style.overflowX;
    const crossRange = horizontal
      ? element.scrollHeight - element.clientHeight
      : element.scrollWidth - element.clientWidth;
    const crossScrolls = (crossOverflow === "auto" || crossOverflow === "scroll") && crossRange > EDGE_EPSILON;
    setState((draft) => {
      draft.start = offset > EDGE_EPSILON;
      draft.end = offset < range - EDGE_EPSILON;
      draft.rtl = rtl;
      draft.short = short;
      draft.scrolls = range > EDGE_EPSILON || crossScrolls;
    });
  };

  onSettled(() => {
    const element = view;
    if (!element) return;
    const measure = () => measureEdges(element);
    const unobserve = observeEdgeResize(
      element.firstElementChild ? [element, element.firstElementChild] : [element],
      measure,
    );
    element.addEventListener("scroll", measure, { passive: true });
    return () => {
      unobserve();
      element.removeEventListener("scroll", measure);
    };
  });

  const step = (direction: 1 | -1) => {
    const element = view;
    if (!element) return;
    const distance = direction * STEP * (horizontal ? element.clientWidth : element.clientHeight);
    const behavior = prefersReducedMotion() ? "auto" : "smooth";
    element.scrollBy(horizontal ? { left: (state.rtl ? -1 : 1) * distance, behavior } : { top: distance, behavior });
  };

  const arrow = (direction: 1 | -1) => {
    const left = (direction === -1) !== state.rtl;
    if (!horizontal) return direction === -1 ? "up" : "down";
    return left ? "left" : "right";
  };

  const edge = (direction: 1 | -1) => (
    <div
      class="scroll-edges-edge"
      data-edge={direction === -1 ? "start" : "end"}
      data-visible={(direction === -1 ? state.start : state.end) ? "" : undefined}
    >
      <IconButton
        class="scroll-edges-arrow"
        variant="secondary"
        size={state.short ? "icon-xs" : "icon-sm"}
        label={
          {
            up: t("common.scrollUp"),
            down: t("common.scrollDown"),
            left: t("common.scrollLeft"),
            right: t("common.scrollRight"),
          }[arrow(direction)]
        }
        tabindex="-1"
        onClick={() => step(direction)}
      >
        <Show when={arrow(direction) === "up"}>
          <ChevronUp />
        </Show>
        <Show when={arrow(direction) === "down"}>
          <ChevronDown />
        </Show>
        <Show when={arrow(direction) === "left"}>
          <ChevronLeft />
        </Show>
        <Show when={arrow(direction) === "right"}>
          <ChevronRight />
        </Show>
      </IconButton>
    </div>
  );

  return (
    <div
      class={cx("scroll-edges", props.class)}
      data-axis={props.axis}
      data-start-visible={state.start ? "" : undefined}
      data-end-visible={state.end ? "" : undefined}
      dir={props.dir}
    >
      <section
        class={cx("scroll-edges-view", props.viewClass)}
        aria-label={props.label}
        tabindex={state.scrolls ? 0 : undefined}
        ref={(element) => (view = element)}
      >
        {props.children}
      </section>
      {edge(-1)}
      {edge(1)}
    </div>
  );
}

const edgeMeasures = new Map<Element, () => void>();
let edgeResizeObserver: ResizeObserver | undefined;

function measureResizedEdges(entries: ResizeObserverEntry[]) {
  const measures = new Set<() => void>();
  for (const entry of entries) {
    const measure = edgeMeasures.get(entry.target);
    if (measure) measures.add(measure);
  }
  for (const measure of measures) measure();
}

function observeEdgeResize(elements: Element[], measure: () => void): () => void {
  edgeResizeObserver ??= new ResizeObserver(measureResizedEdges);
  const observer = edgeResizeObserver;
  for (const element of elements) {
    edgeMeasures.set(element, measure);
    observer.observe(element);
  }
  return () => {
    for (const element of elements) {
      edgeMeasures.delete(element);
      observer.unobserve(element);
    }
  };
}
