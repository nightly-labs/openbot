import { createEffect, createMemo, createSignal } from "solid-js";
import { IMAGE_LOAD_RETRY_DELAYS_MS } from "./image-load-retry";

export function createSteadyImageUrl(
  url: () => string | null | undefined,
  onGiveUp?: (url: string) => void,
): () => string | null {
  const [decoded, setDecoded] = createSignal<string | null>(null);
  const shown = createMemo<string | null>((previous = null) => {
    const next = url() ?? null;
    return previous && next && next !== previous && next !== decoded() ? previous : next;
  });
  createEffect(
    () => {
      const next = url() ?? null;
      return next !== shown() ? next : null;
    },
    (next) => {
      if (!next) return;
      let image: HTMLImageElement | undefined;
      let timer: ReturnType<typeof setTimeout> | undefined;
      let done = false;
      const tryDecode = (attempt: number) => {
        const current = new Image();
        image = current;
        current.src = next;
        void current.decode().then(
          () => {
            if (done) return;
            done = true;
            setDecoded(next);
          },
          () => {
            if (done) return;
            const delay = IMAGE_LOAD_RETRY_DELAYS_MS[attempt];
            if (delay !== undefined) {
              timer = setTimeout(() => tryDecode(attempt + 1), delay);
              return;
            }
            done = true;
            onGiveUp?.(next);
            setDecoded(next);
          },
        );
      };
      tryDecode(0);
      return () => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        if (image) image.src = "";
      };
    },
  );
  return shown;
}
