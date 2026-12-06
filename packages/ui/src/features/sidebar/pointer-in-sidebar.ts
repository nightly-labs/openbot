import { type Accessor, createSignal, onSettled } from "solid-js";

const RESTING_POINTER_MS = 5_000;

export function createPointerInSidebar(card: () => HTMLElement | undefined): Accessor<boolean> {
  const [pointerInSidebar, setPointerInSidebar] = createSignal(false);
  onSettled(() => {
    let restTimer: ReturnType<typeof setTimeout> | undefined;
    let movedAt = 0;
    const stopRestTimer = () => {
      if (restTimer !== undefined) clearTimeout(restTimer);
      restTimer = undefined;
    };
    const forget = () => {
      stopRestTimer();
      setPointerInSidebar(false);
    };
    const forgetWhenResting = () => {
      const left = RESTING_POINTER_MS - (performance.now() - movedAt);
      if (left > 0) {
        restTimer = setTimeout(forgetWhenResting, left);
        return;
      }
      restTimer = undefined;
      setPointerInSidebar(false);
    };
    const track = (event: PointerEvent) => {
      const element = card();
      const area = element?.closest(".sidebar") ?? element;
      const inside = event.target instanceof Node && area?.contains(event.target) === true;
      if (!inside) {
        forget();
        return;
      }
      movedAt = performance.now();
      setPointerInSidebar(true);
      restTimer ??= setTimeout(forgetWhenResting, RESTING_POINTER_MS);
    };
    const leaveWindow = (event: PointerEvent) => {
      if (event.relatedTarget === null) forget();
    };
    const forgetWhenHidden = () => {
      if (document.hidden) forget();
    };
    document.addEventListener("pointerover", track);
    document.addEventListener("pointermove", track, { passive: true });
    document.addEventListener("pointerout", leaveWindow);
    document.addEventListener("pointerleave", forget);
    document.addEventListener("visibilitychange", forgetWhenHidden);
    window.addEventListener("blur", forget);
    return () => {
      stopRestTimer();
      document.removeEventListener("pointerover", track);
      document.removeEventListener("pointermove", track);
      document.removeEventListener("pointerout", leaveWindow);
      document.removeEventListener("pointerleave", forget);
      document.removeEventListener("visibilitychange", forgetWhenHidden);
      window.removeEventListener("blur", forget);
    };
  });
  return pointerInSidebar;
}
