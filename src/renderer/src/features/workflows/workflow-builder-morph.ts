import { contentIn } from "@openbot/ui/morph-pill";
import { EASE_OUT, type Spring, springKeyframes } from "@openbot/ui/spring-motion";
import { mix, prefersReducedMotion } from "@openbot/ui/utils";

interface BoxSize {
  width: number;
  height: number;
}

export interface MorphGoal {
  width: number;
  covers: boolean;
}

const GROW: Spring = { response: 0.3, dampingFraction: 0.9 };
const SHRINK: Spring = { response: 0.26, dampingFraction: 1 };
const FADE_SHARE = 0.35;
const FADE_IN_DELAY = 0.2;
const SETTLE_SHIFT = 8;

const px = (value: number) => `${value}px`;
const ms = (spring: Spring) => spring.response * 1000;

function sizeOf(element: Element): BoxSize {
  const { width, height } = element.getBoundingClientRect();
  return { width, height };
}

function bodyParts(box: HTMLElement) {
  return [...box.querySelectorAll<HTMLElement>(".agent-dock-chat > :not(.wfb-header)")];
}

function headerOf(box: HTMLElement) {
  return box.querySelector<HTMLElement>(".wfb-header");
}

function fadeOut(element: Element, spring: Spring) {
  return element.animate([{ opacity: 1 }, { opacity: 0 }], {
    duration: ms(spring) * FADE_SHARE,
    easing: EASE_OUT,
    fill: "forwards",
  });
}

export function createPanelMorph(onGoal: () => void) {
  let running: Animation[] = [];
  let goal: MorphGoal | undefined;
  let full: BoxSize | undefined;

  const release = (box: HTMLElement) => {
    for (const animation of running) animation.cancel();
    running = [];
    delete box.dataset.morphing;
    box.style.removeProperty("--wfb-morph-width");
    box.style.removeProperty("--wfb-morph-height");
  };

  const settle = (box: HTMLElement) => {
    release(box);
    goal = undefined;
    onGoal();
  };

  const size = (box: HTMLElement, from: BoxSize, to: BoxSize, spring: Spring) => {
    const open = full ?? (to.height >= from.height ? to : from);
    box.dataset.morphing = "";
    box.style.setProperty("--wfb-morph-width", px(open.width));
    box.style.setProperty("--wfb-morph-height", px(open.height));
    const sizing = box.animate(
      springKeyframes(spring, (progress) => ({
        width: px(mix(from.width, to.width, progress)),
        height: px(mix(from.height, to.height, progress)),
      })),
      { duration: ms(spring), easing: "linear", fill: "none" },
    );
    running.push(sizing);
    return sizing;
  };

  const remember = (box: HTMLElement) => {
    if (!box.hasAttribute("data-minimized") && !box.hasAttribute("data-morphing")) full = sizeOf(box);
  };

  return {
    goal: () => goal,

    remember,

    enter(box: HTMLElement) {
      remember(box);
      if (prefersReducedMotion()) return;
      running = [
        box.animate(
          [
            { opacity: 0, translate: `0 ${px(SETTLE_SHIFT)}` },
            { opacity: 1, translate: "0 0" },
          ],
          {
            duration: ms(SHRINK),
            easing: EASE_OUT,
          },
        ),
      ];
    },

    resize(box: HTMLElement, change: () => void) {
      const from = sizeOf(box);
      remember(box);
      release(box);
      change();
      const to = sizeOf(box);
      const opening = !box.hasAttribute("data-minimized");
      if (opening) full = to;
      if (prefersReducedMotion() || (from.width === to.width && from.height === to.height)) {
        settle(box);
        return;
      }
      goal = { width: to.width, covers: opening };
      onGoal();
      const spring = opening ? GROW : SHRINK;
      const sizing = size(box, from, to, spring);
      const header = headerOf(box);
      if (header) contentIn(header, opening ? 0 : ms(spring) * FADE_SHARE * 0.5);
      for (const part of bodyParts(box)) {
        if (opening) contentIn(part, ms(spring) * FADE_IN_DELAY);
        else running.push(fadeOut(part, spring));
      }
      sizing.addEventListener("finish", () => {
        if (running.includes(sizing)) settle(box);
      });
    },

    dispose(box: HTMLElement | undefined) {
      for (const animation of running) animation.cancel();
      running = [];
      goal = undefined;
      if (box) release(box);
    },
  };
}

export type PanelMorph = ReturnType<typeof createPanelMorph>;
