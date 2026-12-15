import { type Accessor, createSignal, onSettled } from "solid-js";

export const NARROW_WINDOW_QUERY = "(max-width: 720px)";

export type NarrowPane = "conversation" | "workspace";

export function createNarrowWindow(): Accessor<boolean> {
  const query = window.matchMedia?.(NARROW_WINDOW_QUERY);
  const [narrow, setNarrow] = createSignal(query?.matches ?? false);
  onSettled(() => {
    const change = (event: MediaQueryListEvent) => setNarrow(event.matches);
    query?.addEventListener("change", change);
    return () => query?.removeEventListener("change", change);
  });
  return narrow;
}
