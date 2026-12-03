import {
  type AgentAccessLevel,
  agentAccessRank,
  graphAgentIds,
  WORKFLOW_GROUP_FIELDS,
  WORKFLOW_STEP_NAME_FIELD,
  type WorkflowGraph,
  workflowNeedsAdmin,
} from "@openbot/contracts/ipc";

export interface WorkflowMemberAccess {
  readonly admin: boolean;
  readonly agentLevel: (agentId: string) => AgentAccessLevel;
}

function placeOutputs(graph: WorkflowGraph): Map<string, string> {
  const places = new Map<string, string>();
  for (const node of graph.nodes) {
    if (node.kind !== "output" || node.fields.target !== "channel") continue;
    places.set(node.id, JSON.stringify([node.fields.connectionId ?? null, node.fields.placeId ?? null]));
  }
  return places;
}

const DISPLAY_FIELD_KEYS: ReadonlySet<string> = new Set([
  ...Object.values(WORKFLOW_GROUP_FIELDS),
  WORKFLOW_STEP_NAME_FIELD,
]);

function adminNodes(graph: WorkflowGraph): Map<string, string> {
  const nodes = new Map<string, string>();
  for (const node of graph.nodes) {
    if (!workflowNeedsAdmin(node)) continue;
    const fields = Object.keys(node.fields)
      .filter((key) => !DISPLAY_FIELD_KEYS.has(key))
      .sort()
      .map((key) => [key, node.fields[key] ?? null]);
    nodes.set(node.id, JSON.stringify([node.kind, fields]));
  }
  return nodes;
}

function changed(before: Map<string, string>, after: Map<string, string>): boolean {
  for (const [nodeId, value] of after) if (before.get(nodeId) !== value) return true;
  return false;
}

export function workflowChangeNeedsAdmin(before: WorkflowGraph, after: WorkflowGraph): boolean {
  return changed(placeOutputs(before), placeOutputs(after)) || changed(adminNodes(before), adminNodes(after));
}

export function memberSeesWorkflow(
  access: WorkflowMemberAccess,
  graph: WorkflowGraph,
  known: ReadonlySet<string>,
): boolean {
  return graphAgentIds(graph).every(
    (agentId) => access.agentLevel(agentId) !== "none" && (access.admin || known.has(agentId)),
  );
}

export function memberCanUseWorkflow(
  access: WorkflowMemberAccess,
  graph: WorkflowGraph,
  level: Exclude<AgentAccessLevel, "none">,
): boolean {
  return graphAgentIds(graph).every((agentId) => agentAccessRank(access.agentLevel(agentId)) >= agentAccessRank(level));
}
