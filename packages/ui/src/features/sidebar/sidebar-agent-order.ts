import {
  SIDEBAR_UNASSIGNED_SECTION_ID,
  type SidebarLayoutSnapshot,
  sidebarFolderAncestors,
  sidebarFolderParents,
} from "@openbot/contracts/ipc";
import type { SidebarPinnedItem } from "./sidebar-pins";

export function sortByLayoutOrder<T extends { id: string }>(items: readonly T[], agentOrder: readonly string[]): T[] {
  const orderIndex = new Map(agentOrder.map((chatId, index) => [chatId, index]));
  const naturalIndex = new Map(items.map((item, index) => [item.id, index]));
  const position = (item: T) => orderIndex.get(item.id) ?? agentOrder.length + (naturalIndex.get(item.id) ?? 0);
  return [...items].sort((left, right) => position(left) - position(right));
}

export function sidebarSectionResolver(layout: SidebarLayoutSnapshot): (chatId: string) => string {
  const sectionIds = new Set(layout.sections.map((section) => section.id));
  const orderedSectionIds = new Set(layout.order);
  return (chatId) => {
    const assigned = layout.agentAssignments[chatId];
    return assigned && sectionIds.has(assigned) && orderedSectionIds.has(assigned)
      ? assigned
      : SIDEBAR_UNASSIGNED_SECTION_ID;
  };
}

export function sidebarUnreadGroupIds(
  layout: SidebarLayoutSnapshot,
  unreadIds: ReadonlySet<string>,
): ReadonlySet<string> {
  const sectionOf = sidebarSectionResolver(layout);
  return new Set([...unreadIds].filter((chatId) => sectionOf(chatId) === SIDEBAR_UNASSIGNED_SECTION_ID));
}

export function sidebarAgentOrder<T extends { id: string }>(
  agents: readonly T[],
  view: {
    layout: SidebarLayoutSnapshot;
    pinnedItems: readonly SidebarPinnedItem[];
    folderPinnedItems?: readonly SidebarPinnedItem[] | undefined;
    hiddenAgentIds: ReadonlySet<string>;
  },
): T[] {
  const byId = new Map(agents.map((agent) => [agent.id, agent]));
  const pinned: T[] = [];
  const pinnedIds = new Set<string>();
  for (const ref of view.pinnedItems) {
    const agent = ref.kind === "agent" ? byId.get(ref.id) : undefined;
    if (!agent || view.hiddenAgentIds.has(agent.id) || pinnedIds.has(agent.id)) continue;
    pinned.push(agent);
    pinnedIds.add(agent.id);
  }
  const listed = sortByLayoutOrder(
    agents.filter((agent) => !view.hiddenAgentIds.has(agent.id) && !pinnedIds.has(agent.id)),
    view.layout.agentOrder,
  );
  const sectionOf = sidebarSectionResolver(view.layout);
  const customSectionIds = new Set(view.layout.sections.map((section) => section.id));
  const folderPinnedIds = new Set(
    (view.folderPinnedItems ?? []).flatMap((ref) => (ref.kind === "agent" ? [ref.id] : [])),
  );
  const bySection = new Map<string, T[]>();
  for (const agent of listed) {
    const sectionId = sectionOf(agent.id);
    const group = bySection.get(sectionId);
    if (group) group.push(agent);
    else bySection.set(sectionId, [agent]);
  }
  const hidden = sortByLayoutOrder(
    agents.filter((agent) => view.hiddenAgentIds.has(agent.id)),
    view.layout.agentOrder,
  );
  const sectionIds = [...new Set([...view.layout.order, ...bySection.keys()])];
  const sectionAgents = (sectionId: string) => {
    const group = bySection.get(sectionId) ?? [];
    if (!customSectionIds.has(sectionId) || folderPinnedIds.size === 0) return group;
    return [
      ...group.filter((agent) => folderPinnedIds.has(agent.id)),
      ...group.filter((agent) => !folderPinnedIds.has(agent.id)),
    ];
  };
  return [...pinned, ...sectionIds.flatMap(sectionAgents), ...hidden];
}

export function sidebarAgentJumpOrder(
  agents: readonly { id: string }[],
  view: {
    layout: SidebarLayoutSnapshot;
    pinnedItems: readonly SidebarPinnedItem[];
    collapsedSectionIds: readonly string[];
  },
): string[] {
  if (!view.collapsedSectionIds.length || !view.layout.sections.length) return agents.map((agent) => agent.id);
  const collapsed = new Set(view.collapsedSectionIds);
  const parents = sidebarFolderParents(view.layout);
  const sectionOf = sidebarSectionResolver(view.layout);
  const pinned = new Set(view.pinnedItems.flatMap((item) => (item.kind === "agent" ? [item.id] : [])));
  const folderClosed = (sectionId: string) =>
    [sectionId, ...sidebarFolderAncestors(parents, sectionId)].some((id) => collapsed.has(id));
  return agents.flatMap((agent) => (pinned.has(agent.id) || !folderClosed(sectionOf(agent.id)) ? [agent.id] : []));
}
