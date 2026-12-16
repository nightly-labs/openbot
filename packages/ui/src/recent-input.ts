import { type Accessor, createSignal, onSettled } from "solid-js";

export const INPUT_REST_MS = 5_000;

export type RecentInputEvent =
  | "pointerover"
  | "pointermove"
  | "pointerdown"
  | "keydown"
  | "wheel"
  | "scroll"
  | "focusin"
  | "focusout";

export interface RecentInputOptions {
  area: () => Element | null | undefined;
  events: readonly RecentInputEvent[];
  inUseAtStart: boolean;
  inputOutsideAreaStops: boolean;
}

export function createRecentInput(options: RecentInputOptions): Accessor<boolean> {
  const [inUse, setInUse] = createSignal(options.inUseAtStart);
  onSettled(() => {
    let restTimer: ReturnType<typeof setTimeout> | undefined;
    let inputAt = performance.now();
    const stopRestTimer = () => {
      if (restTimer !== undefined) clearTimeout(restTimer);
      restTimer = undefined;
    };
    const stop = () => {
      stopRestTimer();
      setInUse(false);
    };
    const stopWhenResting = () => {
      const left = INPUT_REST_MS - (performance.now() - inputAt);
      if (left > 0) {
        restTimer = setTimeout(stopWhenResting, left);
        return;
      }
      restTimer = undefined;
      setInUse(false);
    };
    const startRestTimer = () => {
      restTimer ??= setTimeout(stopWhenResting, INPUT_REST_MS);
    };
    const track = (event: Event) => {
      const inside = event.target instanceof Node && options.area()?.contains(event.target) === true;
      if (!inside) {
        if (options.inputOutsideAreaStops) stop();
        return;
      }
      inputAt = performance.now();
      setInUse(true);
      startRestTimer();
    };
    const leaveWindow = (event: PointerEvent) => {
      if (event.relatedTarget === null && options.inputOutsideAreaStops) stop();
    };
    const pointerLeft = () => {
      if (options.inputOutsideAreaStops) stop();
    };
    const stopWhenHidden = () => {
      if (document.hidden) stop();
    };
    const listening = { capture: true, passive: true } as const;
    if (options.inUseAtStart) startRestTimer();
    for (const name of options.events) document.addEventListener(name, track, listening);
    document.addEventListener("pointerout", leaveWindow);
    document.addEventListener("pointerleave", pointerLeft);
    document.addEventListener("visibilitychange", stopWhenHidden);
    window.addEventListener("blur", stop);
    return () => {
      stopRestTimer();
      for (const name of options.events) document.removeEventListener(name, track, listening);
      document.removeEventListener("pointerout", leaveWindow);
      document.removeEventListener("pointerleave", pointerLeft);
      document.removeEventListener("visibilitychange", stopWhenHidden);
      window.removeEventListener("blur", stop);
    };
  });
  return inUse;
}
