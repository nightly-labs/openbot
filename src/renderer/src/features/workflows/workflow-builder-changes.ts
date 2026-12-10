import {
  WORKFLOW_STEP_NAME_FIELD,
  type WorkflowGraph,
  type WorkflowNode,
  type WorkflowNodeKind,
} from "@openbot/contracts/ipc";
import { customStepName } from "@openbot/ui/features/workflows/workflow-board";

export type BuilderChangeKind = "added" | "changed" | "removed" | "linked";

export interface BuilderChangeItem {
  id: string;
  kind: WorkflowNodeKind;
  name: string | undefined;
  change: BuilderChangeKind;
}

export interface BuilderChange {
  turnId: string;
  before: WorkflowGraph;
  after: WorkflowGraph;
  items: BuilderChangeItem[];
  undone: boolean;
}

const sameValue = (left: unknown, right: unknown) => JSON.stringify(left) === JSON.stringify(right);

function changedIds<T extends { id: string }>(from: readonly T[], to: readonly T[]): Set<string> {
  const before = new Map(from.map((entry) => [entry.id, entry]));
  const after = new Map(to.map((entry) => [entry.id, entry]));
  const ids = new Set<string>();
  for (const id of new Set([...before.keys(), ...after.keys()])) {
    if (!sameValue(before.get(id), after.get(id))) ids.add(id);
  }
  return ids;
}

function patchList<T extends { id: string }>(
  current: readonly T[],
  from: readonly T[],
  to: readonly T[],
  ids: ReadonlySet<string>,
): T[] | null {
  const now = new Map(current.map((entry) => [entry.id, entry]));
  const old = new Map(from.map((entry) => [entry.id, entry]));
  if ([...ids].some((id) => !sameValue(now.get(id), old.get(id)))) return null;
  const target = new Map(to.map((entry) => [entry.id, entry]));
  const kept = current.flatMap((entry) => {
    if (!ids.has(entry.id)) return [entry];
    const next = target.get(entry.id);
    return next ? [next] : [];
  });
  const present = new Set(kept.map((entry) => entry.id));
  return [...kept, ...to.filter((entry) => ids.has(entry.id) && !present.has(entry.id))];
}

export function patchGraph(current: WorkflowGraph, from: WorkflowGraph, to: WorkflowGraph): WorkflowGraph | null {
  const nodes = patchList(current.nodes, from.nodes, to.nodes, changedIds(from.nodes, to.nodes));
  const edges = patchList(current.edges, from.edges, to.edges, changedIds(from.edges, to.edges));
  if (!nodes || !edges) return null;
  const nodeIds = new Set(nodes.map((node) => node.id));
  return { ...current, nodes, edges: edges.filter((edge) => nodeIds.has(edge.from) && nodeIds.has(edge.to)) };
}

export function pickChanges(before: WorkflowGraph, after: WorkflowGraph, ids: ReadonlySet<string>): WorkflowGraph {
  const pick = <T extends { id: string }>(from: readonly T[], to: readonly T[]) =>
    patchList(from, from, to, new Set([...changedIds(from, to)].filter((id) => ids.has(id)))) ?? [...from];
  const nodes = pick(before.nodes, after.nodes);
  const nodeIds = new Set(nodes.map((node) => node.id));
  const edges = pick(before.edges, after.edges).filter((edge) => nodeIds.has(edge.from) && nodeIds.has(edge.to));
  return { ...before, nodes, edges };
}

const stepName = (node: WorkflowNode) => customStepName(node.fields[WORKFLOW_STEP_NAME_FIELD]);

export function graphChangeItems(before: WorkflowGraph, after: WorkflowGraph): BuilderChangeItem[] {
  const old = new Map(before.nodes.map((node) => [node.id, node]));
  const next = new Map(after.nodes.map((node) => [node.id, node]));
  const items: BuilderChangeItem[] = [];
  for (const id of changedIds(before.nodes, after.nodes)) {
    const node = next.get(id) ?? old.get(id);
    if (!node) continue;
    const change: BuilderChangeKind = !old.has(id) ? "added" : !next.has(id) ? "removed" : "changed";
    items.push({ id, kind: node.kind, name: stepName(node), change });
  }
  const listed = new Set(items.map((item) => item.id));
  const edges = [...before.edges, ...after.edges];
  for (const id of changedIds(before.edges, after.edges)) {
    const edge = edges.find((entry) => entry.id === id);
    const node = edge && (next.get(edge.to) ?? next.get(edge.from));
    if (!node || listed.has(node.id)) continue;
    listed.add(node.id);
    items.push({ id: node.id, kind: node.kind, name: stepName(node), change: "linked" });
  }
  return items;
}

export function touchedIds(change: Pick<BuilderChange, "before" | "after">): Set<string> {
  return new Set([
    ...changedIds(change.before.nodes, change.after.nodes),
    ...changedIds(change.before.edges, change.after.edges),
  ]);
}

export function onCanvas(change: Pick<BuilderChange, "undone">, item: BuilderChangeItem): boolean {
  return change.undone ? item.change !== "added" : item.change !== "removed";
}
