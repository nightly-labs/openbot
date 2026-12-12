import { type Accessor, createEffect, createMemo, createSignal, untrack } from "solid-js";

const LIBRARY_BATCH = 120;
const LOAD_AHEAD = "0px 0px 1200px 0px";

interface BatchScope {
  key: string;
  generation: number;
}

export function createLibraryBatches(scope: Accessor<string>) {
  const current = createMemo<BatchScope>((previous) => {
    const key = scope();
    return previous?.key === key ? previous : { key, generation: (previous?.generation ?? 0) + 1 };
  });
  const [grown, setGrown] = createSignal({ generation: 0, extra: 0 });
  const limit = () => {
    const batch = grown();
    return LIBRARY_BATCH + (batch.generation === current().generation ? batch.extra : 0);
  };
  const grow = createMemo(() => {
    const { generation } = current();
    return () => {
      if (untrack(current).generation !== generation) return;
      setGrown((previous) => ({
        generation,
        extra: (previous.generation === generation ? previous.extra : 0) + LIBRARY_BATCH,
      }));
    };
  });
  return { limit, grow };
}

export function LibraryMore(props: { drawn: number; onNear: () => void }) {
  const [marker, setMarker] = createSignal<HTMLDivElement>();
  createEffect(
    () => ({ element: marker(), drawn: props.drawn, onNear: props.onNear }),
    ({ element, onNear }) => {
      if (!element) return;
      if (typeof IntersectionObserver === "undefined") {
        onNear();
        return;
      }
      const observer = new IntersectionObserver(
        ([entry]) => {
          if (!entry?.isIntersecting) return;
          observer.disconnect();
          onNear();
        },
        { root: element.closest(".library-page"), rootMargin: LOAD_AHEAD },
      );
      observer.observe(element);
      return () => observer.disconnect();
    },
  );
  return <div ref={setMarker} class="library-more" aria-hidden="true" />;
}
