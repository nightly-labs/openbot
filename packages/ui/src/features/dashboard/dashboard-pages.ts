import type { DashboardPageSummary } from "@openbot/contracts/ipc";

export const DASHBOARD_CARDS_VIEW = ":cards";

export function activeDashboardPageId(
  pages: readonly DashboardPageSummary[],
  hasCards: boolean,
  selected: string | null,
  mainPageId: string | null = null,
): string | null {
  const known = (pageId: string | null) => pageId !== null && pages.some((page) => page.id === pageId);
  if (known(selected)) return selected;
  if (selected === DASHBOARD_CARDS_VIEW && hasCards) return null;
  if (known(mainPageId)) return mainPageId;
  if (hasCards || pages.length === 0) return null;
  return pages[0]?.id ?? null;
}

export function dashboardPageLinkOpener(open: ((pageId: string) => void) | undefined) {
  if (!open) return undefined;
  return (kind: "tab" | "thread" | "dashboard", id: string) => {
    if (kind === "dashboard") open(id);
  };
}
