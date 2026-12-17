import { createEffect, createSignal, untrack } from "solid-js";
import type { DashboardPort } from "./dashboard-port";

export function createDashboardCardCount(serverId: () => string | null, calls: () => DashboardPort): () => number {
  const [count, setCount] = createSignal(0);
  createEffect(serverId, (server) => {
    setCount(0);
    if (server === null) return;
    let live = true;
    let request = 0;
    const port = untrack(calls);
    const refresh = (cards: number | null) => {
      const current = ++request;
      setCount(cards ?? 0);
      if (cards !== null) return;
      void port.storage.getDashboard(server).then(
        (snapshot) => {
          if (live && request === current) setCount(snapshot?.cards.length ?? 0);
        },
        () => undefined,
      );
    };
    refresh(null);
    const stop = port.onDashboardChanged(server, refresh);
    return () => {
      live = false;
      stop();
    };
  });
  return count;
}
