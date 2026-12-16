import {
  SIDEBAR_UNASSIGNED_SECTION_ID,
  type SidebarLayoutSnapshot,
  sidebarFolderParents,
  sidebarFolderPath,
  sidebarFolderTreeOrder,
} from "@openbot/contracts/ipc";

export interface RoleFolderGroup<Agent> {
  id: string;
  name: string | null;
  agents: Agent[];
}

function inLayoutOrder<Agent extends { id: string }>(agents: readonly Agent[], agentOrder: readonly string[]): Agent[] {
  const rank = new Map(agentOrder.map((agentId, index) => [agentId, index]));
  const natural = new Map(agents.map((agent, index) => [agent.id, index]));
  const position = (agent: Agent) => rank.get(agent.id) ?? agentOrder.length + (natural.get(agent.id) ?? 0);
  return [...agents].sort((left, right) => position(left) - position(right));
}

export function roleFolderGroups<Agent extends { id: string }>(
  agents: readonly Agent[],
  layout: SidebarLayoutSnapshot | null | undefined,
  unassignedName: string,
): RoleFolderGroup<Agent>[] {
  if (!layout || layout.sections.length === 0)
    return agents.length > 0 ? [{ id: SIDEBAR_UNASSIGNED_SECTION_ID, name: null, agents: [...agents] }] : [];
  const sectionIds = new Set(layout.sections.map((section) => section.id));
  const ordered = new Set(layout.order);
  const parents = sidebarFolderParents(layout);
  const folderOf = (agentId: string) => {
    const assigned = layout.agentAssignments[agentId];
    return assigned && sectionIds.has(assigned) && ordered.has(assigned) ? assigned : SIDEBAR_UNASSIGNED_SECTION_ID;
  };
  const byFolder = new Map<string, Agent[]>();
  for (const agent of inLayoutOrder(agents, layout.agentOrder)) {
    const folderId = folderOf(agent.id);
    byFolder.set(folderId, [...(byFolder.get(folderId) ?? []), agent]);
  }
  const folderIds = sidebarFolderTreeOrder(layout.order, parents).filter(
    (id) => id === SIDEBAR_UNASSIGNED_SECTION_ID || sectionIds.has(id),
  );
  if (!folderIds.includes(SIDEBAR_UNASSIGNED_SECTION_ID)) folderIds.push(SIDEBAR_UNASSIGNED_SECTION_ID);
  return folderIds.flatMap((id) => {
    const folderAgents = byFolder.get(id) ?? [];
    if (folderAgents.length === 0) return [];
    const name =
      id === SIDEBAR_UNASSIGNED_SECTION_ID ? unassignedName : sidebarFolderPath(layout, parents, id).join(" / ");
    return [{ id, name, agents: folderAgents }];
  });
}
