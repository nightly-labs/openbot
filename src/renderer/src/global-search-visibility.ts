import { createSignal } from "solid-js";

export function createGlobalSearchVisibility() {
  const [source, setSource] = createSignal<"keyboard" | "pointer" | null>(null);
  let opener: HTMLElement | null = null;
  const open = () => source() !== null;

  function show(input: "keyboard" | "pointer"): void {
    if (open()) return;
    opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setSource(input);
  }

  return {
    open,
    opener: () => opener,
    openedByKeyboard: () => source() === "keyboard",
    openFromSidebar: (event: MouseEvent) => show(event.detail === 0 ? "keyboard" : "pointer"),
    setOpen(visible: boolean) {
      if (visible) show("keyboard");
      else setSource(null);
    },
  };
}
