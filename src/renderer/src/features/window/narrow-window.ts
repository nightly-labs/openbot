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

export interface OpenedView {
  server: string | undefined;
  page: string;
  pane: string;
  agent: string | undefined;
  channel: string | null;
  member: string | undefined;
}

export function narrowPaneAfter(previous: OpenedView, next: OpenedView): NarrowPane | null {
  if (next.page !== previous.page) return next.page === "agents" ? "workspace" : "conversation";
  if (next.server !== previous.server) return null;
  const agentOpened = previous.agent !== undefined && next.agent !== undefined && next.agent !== previous.agent;
  const channelOpened = next.channel !== null && next.channel !== previous.channel;
  const memberOpened = next.member !== undefined && next.member !== previous.member;
  return next.pane !== previous.pane || agentOpened || channelOpened || memberOpened ? "conversation" : null;
}
