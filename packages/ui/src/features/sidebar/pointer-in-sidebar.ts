import { type Accessor, createSignal, onSettled } from "solid-js";

export function createPointerInSidebar(card: () => HTMLElement | undefined): Accessor<boolean> {
  const [pointerInSidebar, setPointerInSidebar] = createSignal(false);
  onSettled(() => {
    const track = (event: PointerEvent) => {
      const element = card();
      const area = element?.closest(".sidebar") ?? element;
      setPointerInSidebar(event.target instanceof Node && area?.contains(event.target) === true);
    };
    const forget = () => setPointerInSidebar(false);
    const leaveWindow = (event: PointerEvent) => {
      if (event.relatedTarget === null) forget();
    };
    const forgetWhenHidden = () => {
      if (document.hidden) forget();
    };
    document.addEventListener("pointerover", track);
    document.addEventListener("pointerout", leaveWindow);
    document.addEventListener("pointerleave", forget);
    document.addEventListener("visibilitychange", forgetWhenHidden);
    window.addEventListener("blur", forget);
    return () => {
      document.removeEventListener("pointerover", track);
      document.removeEventListener("pointerout", leaveWindow);
      document.removeEventListener("pointerleave", forget);
      document.removeEventListener("visibilitychange", forgetWhenHidden);
      window.removeEventListener("blur", forget);
    };
  });
  return pointerInSidebar;
}
