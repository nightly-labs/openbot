import {
  WORKFLOW_INPUT_FIELD,
  workflowAnswerSources,
  workflowAnswerSpecKey,
  workflowFarTriggerSources,
  workflowNodeAnswerNames,
} from "./ipc-workflow-answers";
import { WORKFLOW_EMAIL_FORMAT } from "./ipc-workflow-email";
import { workflowNodeHasUnknownValue } from "./ipc-workflow-nodes";
import { WORKFLOW_FAR_TRIGGER_FIELDS_FORMAT, WORKFLOW_TRIGGER_FIELDS_FORMAT } from "./ipc-workflow-trigger-fields";
import {
  isWorkflowFormat,
  WORKFLOW_ASSET_CLIP_MEDIA,
  WORKFLOW_ASSET_CLIPS_FORMAT,
  WORKFLOW_BRANCHES,
  WORKFLOW_NODE_KINDS,
  WORKFLOW_PORT_TYPES,
  type WorkflowEdge,
  type WorkflowGraph,
  type WorkflowNode,
  type WorkflowNodeSize,
  type WorkflowStroke,
} from "./ipc-workflows";
import { type DynamicRecord, isDynamicRecord, isOneOf } from "./runtime-values";

export const WORKFLOW_FORMAT = 6;

interface WorkflowFormatRule {
  readonly since: number;
  readonly uses: (graph: WorkflowGraph) => boolean;
}

const NAME_TEMPLATE = /\{\{\s*[A-Za-z_][A-Za-z0-9_]{0,39}\s*\}\}/u;
const OUTPUT_NAME_FIELDS = ["title", "labels", "person"] as const;

function outputUsesNames(node: WorkflowNode): boolean {
  if (node.kind !== "output") return false;
  const message = node.fields.message;
  if (typeof message === "string" && message.trim()) return true;
  return OUTPUT_NAME_FIELDS.some((name) => {
    const value = node.fields[name];
    return typeof value === "string" && NAME_TEMPLATE.test(value);
  });
}

function readsTriggerFields(graph: WorkflowGraph, node: WorkflowNode): boolean {
  const used = workflowNodeAnswerNames(node);
  if (node.kind === "trigger" || used.length === 0) return false;
  const sources = workflowAnswerSources(graph, node.id);
  const declared = new Set(sources.flatMap((source) => (source.builtIn ? [] : source.fields.map(({ name }) => name))));
  const builtIn = new Set(sources.flatMap((source) => (source.builtIn ? source.fields.map(({ name }) => name) : [])));
  return used.some((name) => builtIn.has(name) && !declared.has(name));
}

function readsFarTriggerFields(graph: WorkflowGraph, node: WorkflowNode): boolean {
  const spec = node.fields[WORKFLOW_INPUT_FIELD];
  if (node.kind === "trigger")
    return workflowAnswerSpecKey(node) === WORKFLOW_INPUT_FIELD && typeof spec === "string" && spec.trim().length > 0;
  return workflowFarTriggerSources(graph, node).length > 0;
}

function isClipAsset(node: WorkflowNode): boolean {
  return node.kind === "asset" && isOneOf(WORKFLOW_ASSET_CLIP_MEDIA, node.fields.media);
}

function usesEmail(node: WorkflowNode): boolean {
  if (node.kind === "trigger") return node.fields.trigger === "email";
  return node.kind === "output" && node.fields.target === "email";
}

const WORKFLOW_FORMAT_RULES: readonly WorkflowFormatRule[] = [
  { since: 2, uses: (graph) => graph.nodes.some(outputUsesNames) },
  {
    since: WORKFLOW_TRIGGER_FIELDS_FORMAT,
    uses: (graph) => graph.nodes.some((node) => readsTriggerFields(graph, node)),
  },
  { since: WORKFLOW_ASSET_CLIPS_FORMAT, uses: (graph) => graph.nodes.some(isClipAsset) },
  { since: WORKFLOW_EMAIL_FORMAT, uses: (graph) => graph.nodes.some(usesEmail) },
  {
    since: WORKFLOW_FAR_TRIGGER_FIELDS_FORMAT,
    uses: (graph) => graph.nodes.some((node) => readsFarTriggerFields(graph, node)),
  },
];

export function workflowGraphFormat(graph: WorkflowGraph): number {
  return WORKFLOW_FORMAT_RULES.reduce((format, rule) => (rule.uses(graph) ? Math.max(format, rule.since) : format), 1);
}

export function workflowFormatIsNewer(format: unknown): boolean {
  return isWorkflowFormat(format) && format > WORKFLOW_FORMAT;
}

const GRAPH_KEYS = { nodes: true, edges: true, strokes: true } as const satisfies Record<keyof WorkflowGraph, true>;
const NODE_KEYS = {
  id: true,
  kind: true,
  at: true,
  size: true,
  locked: true,
  fields: true,
  schedule: true,
} as const satisfies Record<keyof WorkflowNode, true>;
const SIZE_KEYS = { width: true, height: true, font: true } as const satisfies Record<keyof WorkflowNodeSize, true>;
const EDGE_KEYS = { id: true, from: true, to: true, type: true, branch: true } as const satisfies Record<
  keyof WorkflowEdge,
  true
>;
const STROKE_KEYS = { id: true, brush: true, color: true, width: true, points: true } as const satisfies Record<
  keyof WorkflowStroke,
  true
>;

function hasOnly(value: unknown, keys: Readonly<Record<string, true>>): boolean {
  return !isDynamicRecord(value) || Object.keys(value).every((key) => Object.hasOwn(keys, key));
}

function listHasOnly(value: unknown, keys: Readonly<Record<string, true>>, each?: (item: unknown) => boolean) {
  return !Array.isArray(value) || value.every((item) => hasOnly(item, keys) && (each?.(item) ?? true));
}

export function workflowGraphHasUnknownKey(graph: unknown): boolean {
  if (!isDynamicRecord(graph)) return false;
  return !(
    hasOnly(graph, GRAPH_KEYS) &&
    listHasOnly(graph.nodes, NODE_KEYS, (node) => !isDynamicRecord(node) || hasOnly(node.size, SIZE_KEYS)) &&
    listHasOnly(graph.edges, EDGE_KEYS) &&
    listHasOnly(graph.strokes, STROKE_KEYS)
  );
}

export interface WorkflowGraphPlaceholders {
  readonly nodes: unknown[];
  readonly edges: unknown[];
  readonly placeholders: number;
  readonly newerSettings: boolean;
}

function isKnownWorkflowEdge(edge: unknown, placeholders: ReadonlySet<unknown>): boolean {
  return (
    !isDynamicRecord(edge) ||
    (isOneOf(WORKFLOW_PORT_TYPES, edge.type) &&
      (edge.branch === undefined || isOneOf(WORKFLOW_BRANCHES, edge.branch)) &&
      !placeholders.has(edge.from) &&
      !placeholders.has(edge.to))
  );
}

export function workflowGraphPlaceholders(
  graph: DynamicRecord & { readonly nodes: readonly unknown[]; readonly edges: readonly unknown[] },
  placeholderFields: (node: DynamicRecord) => DynamicRecord = () => ({}),
): WorkflowGraphPlaceholders {
  const placeholders = new Set<unknown>();
  const nodes = graph.nodes.map((node) => {
    if (!isDynamicRecord(node) || isOneOf(WORKFLOW_NODE_KINDS, node.kind)) return node;
    placeholders.add(node.id);
    const { schedule: _schedule, ...rest } = node;
    return { ...rest, kind: "note", locked: true, ...placeholderFields(node) };
  });
  const edges = graph.edges.filter((edge) => isKnownWorkflowEdge(edge, placeholders));
  const newerSettings =
    edges.length < graph.edges.length ||
    workflowGraphHasUnknownKey(graph) ||
    graph.nodes.some(workflowNodeHasUnknownValue);
  return { nodes, edges, placeholders: placeholders.size, newerSettings };
}
