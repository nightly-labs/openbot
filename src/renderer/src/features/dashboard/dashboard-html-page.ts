import { createEffect, createSignal, onCleanup } from "solid-js";
import type { DashboardHtmlPages } from "./dashboard-port";

type ShownSource = { html: string; url: string | null };

export function createDashboardHtmlPageSource(
  html: () => string | undefined,
  htmlPages: DashboardHtmlPages | undefined,
): () => string | null | undefined {
  const [shown, setShown] = createSignal<ShownSource | null>(null);
  let held: string | null = null;
  let heldHtml: string | null = null;
  const hold = (next: ShownSource | null) => {
    const previous = held;
    held = next?.url ?? null;
    heldHtml = next?.html ?? null;
    if (previous !== null && previous !== held) htmlPages?.release(previous);
    setShown(next);
  };
  onCleanup(() => hold(null));
  if (htmlPages) {
    createEffect(html, (current) => {
      if (current === undefined) {
        hold(null);
        return;
      }
      if (current === heldHtml) return;
      let cancelled = false;
      htmlPages.add(current).then(
        (url) => {
          if (cancelled) {
            if (url !== null) htmlPages.release(url);
            return;
          }
          hold({ html: current, url });
        },
        () => {
          if (!cancelled) hold({ html: current, url: null });
        },
      );
      return () => {
        cancelled = true;
      };
    });
  }
  return () => {
    if (!htmlPages) return undefined;
    const current = shown();
    if (current === null || current.html !== html()) return null;
    return current.url ?? undefined;
  };
}
