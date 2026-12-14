import { prefersReducedMotion } from "@openbot/ui/utils";
import { createEffect, onCleanup } from "solid-js";

export function observeContentHeight(element: HTMLElement, measure: (height: number) => void): () => void {
  let frame = 0;
  const schedule = () => {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      if (element.isConnected) measure(element.getBoundingClientRect().height);
    });
  };
  const sizes = new ResizeObserver(schedule);
  const changes = new MutationObserver(schedule);
  sizes.observe(element);
  changes.observe(element, {
    childList: true,
    characterData: true,
    subtree: true,
    attributeFilter: ["style", "data-selected"],
  });
  schedule();
  return () => {
    sizes.disconnect();
    changes.disconnect();
    cancelAnimationFrame(frame);
  };
}

interface SmoothHeightResizeOptions {
  container: () => HTMLElement | undefined;
  content: () => HTMLElement | undefined;
  enabled?: () => boolean;
  skip?: () => boolean;
}

export function createSmoothHeightResize(options: SmoothHeightResizeOptions): void {
  let animation: Animation | undefined;

  const finishAnimation = (current?: Animation) => {
    if (current && animation !== current) return;
    animation = undefined;
    options.container()?.removeAttribute("data-resizing");
  };

  const cancelAnimation = () => {
    animation?.cancel();
    finishAnimation();
  };

  createEffect(
    () => options.enabled?.() !== false,
    (enabled) => {
      if (!enabled) return;
      const container = options.container();
      const content = options.content();
      if (!container || !content) return;
      let previousHeight: number | undefined;
      return observeContentHeight(content, (nextHeight) => {
        const previous = previousHeight;
        previousHeight = nextHeight;
        if (previous === undefined || previous === nextHeight || prefersReducedMotion()) return;
        if (options.skip?.()) {
          cancelAnimation();
          return;
        }

        const animatedHeight = Number.parseFloat(getComputedStyle(container).height);
        const startHeight = animation && Number.isFinite(animatedHeight) ? animatedHeight : previous;
        animation?.cancel();
        container.setAttribute("data-resizing", "true");
        const current = container.animate([{ height: `${startHeight}px` }, { height: `${nextHeight}px` }], {
          duration: resizeDuration(),
          easing: resizeEasing(),
        });
        animation = current;
        void current.finished.then(() => finishAnimation(current)).catch(() => undefined);
      });
    },
  );

  onCleanup(cancelAnimation);
}

function resizeDuration(): number {
  const value = getComputedStyle(document.documentElement).getPropertyValue("--openbot-duration-overlay").trim();
  if (value.endsWith("ms")) return Number.parseFloat(value) || 240;
  if (value.endsWith("s")) return (Number.parseFloat(value) || 0.24) * 1_000;
  return 240;
}

function resizeEasing(): string {
  return (
    getComputedStyle(document.documentElement).getPropertyValue("--openbot-ease-out").trim() ||
    "cubic-bezier(0.23, 1, 0.32, 1)"
  );
}
