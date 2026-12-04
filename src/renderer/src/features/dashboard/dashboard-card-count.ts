import { createEffect, createSignal, untrack } from "solid-js";
import type { DashboardPort } from "./dashboard-port";

export function createDashboardCardCount(serverId: () => string | null, calls: () => DashboardPort): () => number {
  const [count, setCount] = createSignal(0);
  createEffect(serverId, (server) => {
    setCount(0);
    if (server === null) return;
    let live = true;
    let heard = false;
    const port = untrack(calls);
    const stop = port.onDashboardChanged(server, (cards) => {
      heard = true;
      setCount(cards);
    });
    port.storage.getDashboard(server).then(
      (snapshot) => {
        if (live && !heard) setCount(snapshot?.cards.length ?? 0);
      },
      () => undefined,
    );
    return () => {
      live = false;
      stop();
    };
  });
  return count;
}
