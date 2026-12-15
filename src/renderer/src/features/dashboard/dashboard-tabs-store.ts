import type { DashboardPageTabs } from "@openbot/ui/features/dashboard/DashboardView";
import { createEffect, createMemo, createSignal, untrack } from "solid-js";

const tabsKey = (serverId: string) => `openbot:dashboard-tabs:${serverId}`;

function readTabs(serverId: string): readonly string[] {
  try {
    return (localStorage.getItem(tabsKey(serverId)) ?? "").split("\n").filter((view) => view !== "");
  } catch {
    return [];
  }
}

function writeTabs(serverId: string, views: readonly string[]): void {
  try {
    localStorage.setItem(tabsKey(serverId), views.join("\n"));
  } catch {}
}

export function createDashboardTabs(input: {
  serverId: () => string;
  activeView: () => string;
  knownViews: () => readonly string[];
  select: (view: string) => void;
}): DashboardPageTabs {
  const [stored, setStored] = createSignal<readonly string[]>(readTabs(untrack(input.serverId)));
  const shown = createMemo(() => {
    const known = input.knownViews();
    return stored().filter((view) => known.includes(view));
  });
  const save = (views: readonly string[]) => {
    setStored(views);
    writeTabs(untrack(input.serverId), views);
  };
  let loadedServer = untrack(input.serverId);
  createEffect(
    () => ({
      serverId: input.serverId(),
      view: input.activeView(),
      known: input.knownViews().includes(input.activeView()),
    }),
    ({ serverId, view, known }) => {
      let current = untrack(stored);
      if (serverId !== loadedServer) {
        loadedServer = serverId;
        current = readTabs(serverId);
        setStored(current);
      }
      if (known && !current.includes(view)) save([...current, view]);
    },
  );
  const keep = (views: readonly string[], fallback: string | undefined) => {
    const active = untrack(input.activeView);
    save(views);
    if (!views.includes(active) && fallback !== undefined) input.select(fallback);
  };
  return {
    get ids() {
      return shown();
    },
    onClose: (view) => {
      const views = untrack(shown);
      const index = views.indexOf(view);
      const rest = views.filter((entry) => entry !== view);
      if (rest.length === 0) return;
      keep(rest, rest[index] ?? rest[index - 1]);
    },
    onCloseOthers: (view) => keep([view], view),
    onCloseLeft: (view) => {
      const views = untrack(shown);
      const index = views.indexOf(view);
      if (index >= 0) keep(views.slice(index), view);
    },
    onCloseRight: (view) => {
      const views = untrack(shown);
      const index = views.indexOf(view);
      if (index >= 0) keep(views.slice(0, index + 1), view);
    },
    onMove: (view, index) => {
      const rest = untrack(shown).filter((entry) => entry !== view);
      rest.splice(Math.max(0, Math.min(index, rest.length)), 0, view);
      save(rest);
    },
  };
}
