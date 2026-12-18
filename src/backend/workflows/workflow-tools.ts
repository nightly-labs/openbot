import { INPUT_LIMITS } from "@openbot/contracts/input-limits";
import {
  canGiveWorkflowAnswer,
  isGitHubRepositoryName,
  isRoutineSchedule,
  isWorkflowGraph,
  lastJsonObject,
  WORKFLOW_ANSWER_FIELD,
  WORKFLOW_BRANCHES,
  WORKFLOW_DISCORD_EVENTS,
  WORKFLOW_GITHUB_EVENTS,
  WORKFLOW_MAX_COORDINATE,
  WORKFLOW_MEDIA_MODELS,
  WORKFLOW_NODE_KINDS,
  WORKFLOW_PORT_TYPES,
  WORKFLOW_PORTS,
  WORKFLOW_SLACK_EVENTS,
  WORKFLOW_STEP_NAME_FIELD,
  WORKFLOW_TELEGRAM_EVENTS,
  type WorkflowAnswerProblem,
  type WorkflowEdge,
  type WorkflowGraph,
  type WorkflowNode,
  type WorkflowNodeKind,
  type WorkflowPoint,
  type WorkflowRunDetail,
  type WorkflowStep,
  type WorkflowStepSettings,
  workflowAnswerProblems,
  workflowAnswerProblemText,
  workflowCatalogSource,
  workflowGitHubTriggerRepositoryFields,
  workflowGraphProblemAt,
  workflowListField,
  workflowLiteralTemplateText,
  workflowMediaKind,
  workflowUnknownFields,
} from "@openbot/contracts/ipc";

import { isOneOf } from "@openbot/contracts/runtime-values";
import { RoutineInputError } from "@openbot/team-client/routine-schedule";
import { Effect } from "effect";
import { z } from "zod";
import { openBotToolFailure, openBotToolResult } from "../agent/routine-tools";
import { ToolOperationFailed, toolStep } from "../agent/tool-operation";
import { githubTriggerRepositories } from "./github-matching";
import {
  memberCanUseWorkflow,
  memberSeesWorkflow,
  type WorkflowMemberAccess,
  workflowChangeNeedsAdmin,
} from "./workflow-access";
import { hasTypedAnswerSource, WORKFLOW_ANSWER_TOOL } from "./workflow-answers";
import { nodeTimezone, runtimeFields } from "./workflow-graph";
import { WorkflowStoreError } from "./workflow-store";
import type { WorkflowsHandle } from "./workflows";

export type WorkflowTools = Pick<
  WorkflowsHandle,
  | "list"
  | "listWithGraphs"
  | "get"
  | "create"
  | "rename"
  | "remove"
  | "saveGraph"
  | "startRun"
  | "runStep"
  | "runs"
  | "run"
  | "stepSettings"
  | "giveAnswer"
>;

const identifier = z.string().min(1).max(INPUT_LIMITS.identifier);
const point = z.object({ x: z.number(), y: z.number() }).strict();
const fieldValue = z.union([z.string(), z.number(), z.boolean(), z.null()]);
const schedule = z.object({ kind: z.string() }).catchall(z.unknown());
const AGENT_NODE_KINDS = WORKFLOW_NODE_KINDS.filter((kind) => kind !== "asset");
const MEDIA_KINDS = ["image", "video"] as const;

const OPS = ["add", "update", "move", "remove", "connect", "disconnect"] as const;
const opSchema = z
  .object({
    op: z.enum(OPS),
    ref: z.string().optional().describe("add: name for later ops"),
    node: z.string().optional().describe("id or ref"),
    kind: z.enum(AGENT_NODE_KINDS).optional(),
    fields: z.object({}).catchall(fieldValue).optional().describe("merged; null removes"),
    schedule: schedule.optional(),
    at: point.optional(),
    from: z.string().optional(),
    to: z.string().optional(),
    branch: z.enum(WORKFLOW_BRANCHES).optional(),
    type: z.enum(WORKFLOW_PORT_TYPES).optional(),
  })
  .strict();
export type WorkflowOp = z.infer<typeof opSchema>;

const listSchema = z.object({}).strict();
const readSchema = z.object({ workflowId: identifier, layout: z.boolean().optional() }).strict();
const editSchema = z
  .object({
    workflowId: identifier.optional(),
    title: z.string().trim().min(1).max(INPUT_LIMITS.workflowTitle).optional(),
    ops: z.array(opSchema).max(INPUT_LIMITS.workflowNodes).optional(),
    tidy: z.boolean().optional(),
  })
  .strict();
const deleteSchema = z.object({ workflowId: identifier }).strict();
const runSchema = z
  .object({
    workflowId: identifier,
    fromNodeId: identifier.optional(),
    only: z.boolean().optional(),
    input: z.string().trim().min(1).max(INPUT_LIMITS.workflowStepInput).optional(),
  })
  .strict();
const runsSchema = z
  .object({ workflowId: identifier, runId: identifier.optional(), limit: z.number().int().min(1).max(5).optional() })
  .strict();

export const WORKFLOW_TOOL_DEFINITIONS = [
  {
    name: "list_workflows",
    description: "List the workflows of this computer: id, title, step count and last run.",
    shape: listSchema.shape,
  },
  {
    name: "read_workflow",
    description:
      "Read a workflow's nodes, edges and triggers. Fields are the ones a run uses. layout adds positions and sizes.",
    shape: readSchema.shape,
  },
  {
    name: "edit_workflow",
    description:
      "Create a workflow, a canvas of steps (no workflowId, title required), or change one: rename, and apply ops in order to nodes and edges. A trigger is optional: without one, run_workflow runs all steps. One agent's scheduled task is a routine.",
    shape: editSchema.shape,
  },
  {
    name: "delete_workflow",
    description: "Delete a workflow, its runs and versions. Stops its open steps.",
    shape: deleteSchema.shape,
  },
  {
    name: "run_workflow",
    description:
      "Run a workflow, from one node with the newest answers before it, or only that node. Triggers output input.",
    shape: runSchema.shape,
  },
  {
    name: "read_workflow_runs",
    description:
      "Read the newest runs of a workflow, or one run, with the kind, label, status and output of each step.",
    shape: runsSchema.shape,
  },
] as const;

const answerToolSchema = z
  .object({
    answer: z
      .union([z.object({}).catchall(z.unknown()), z.string().max(INPUT_LIMITS.workflowStepInput)])
      .describe("the answer fields of the step as one JSON object"),
  })
  .strict();

export const WORKFLOW_ANSWER_TOOL_DEFINITION = {
  name: WORKFLOW_ANSWER_TOOL,
  description:
    "Only in a workflow step that asks for answer fields: give them as one JSON object. OpenBot checks them at once and tells you what to correct; then call it again. The last answer that fits is the result of the step.",
  shape: answerToolSchema.shape,
} as const;

export const handleWorkflowAnswerTool = Effect.fn("WorkflowTools.answer")(function* (
  args: unknown,
  workflows: Pick<WorkflowTools, "giveAnswer"> | null,
  deliveryIds: readonly string[],
) {
  const input = yield* toolStep(() => answerToolSchema.parse(args ?? {}));
  if (!workflows) return yield* new ToolOperationFailed({ cause: new Error("Workflows are unavailable.") });
  const value = typeof input.answer === "string" ? (lastJsonObject(input.answer) ?? input.answer) : input.answer;
  const result = yield* workflows
    .giveAnswer(deliveryIds, value)
    .pipe(Effect.mapError((failure) => new ToolOperationFailed({ cause: failure.cause })));
  switch (result.kind) {
    case "saved":
      return openBotToolResult({
        status: "saved",
        note: "OpenBot keeps this answer as the result of the step. Finish your turn.",
      });
    case "problems":
      return openBotToolFailure(result.text);
    case "free":
      return openBotToolFailure("This workflow step asks for no answer fields. Give your answer as text.");
    case "several":
      return openBotToolFailure(
        "This turn has more than one workflow step. End your reply with one JSON object with the answer fields.",
      );
    case "none":
      return openBotToolFailure(
        "Use this tool only in a workflow step that asks for answer fields. Give your answer as usual.",
      );
  }
});

export const WORKFLOW_TOOL_NAMES: ReadonlySet<string> = new Set(WORKFLOW_TOOL_DEFINITIONS.map((tool) => tool.name));

export const WORKFLOW_CHANGE_TOOL_NAMES: ReadonlySet<string> = new Set([
  "edit_workflow",
  "delete_workflow",
  "run_workflow",
]);

const LABEL_FIELD: Partial<Record<WorkflowNodeKind, string>> = {
  trigger: "trigger",
  agent: "agentId",
  llm: "prompt",
  condition: "rule",
  approval: "question",
  output: "target",
  prompt: "text",
  image: "prompt",
};
const LABEL_CHARS = 40;
const STEP_MODEL_FIELDS = ["provider", "model", "effort"] as const;

const CARD_SIZE: Record<WorkflowNodeKind, { width: number; height: number }> = {
  trigger: { width: 320, height: 210 },
  agent: { width: 350, height: 230 },
  llm: { width: 350, height: 230 },
  condition: { width: 300, height: 200 },
  approval: { width: 300, height: 180 },
  output: { width: 320, height: 170 },
  prompt: { width: 296, height: 151 },
  image: { width: 300, height: 300 },
  asset: { width: 240, height: 240 },
  note: { width: 240, height: 240 },
  shape: { width: 208, height: 128 },
  text: { width: 240, height: 48 },
};
const COLUMN_GAP = 120;
const ROW_GAP = 64;
const ANNOTATION_KINDS: ReadonlySet<WorkflowNodeKind> = new Set(["text", "note", "shape"]);
const OUTPUT_CHARS = 600;

class WorkflowEditRefused extends Error {}

function refuse(message: string): never {
  throw new WorkflowEditRefused(message);
}

function stepNameOf(node: WorkflowNode): string {
  const name = node.fields[WORKFLOW_STEP_NAME_FIELD];
  return typeof name === "string" ? name.trim() : "";
}

function readFields(node: WorkflowNode) {
  const name = stepNameOf(node);
  const fields = name ? { ...runtimeFields(node), [WORKFLOW_STEP_NAME_FIELD]: name } : runtimeFields(node);
  if (node.kind !== "trigger" || node.fields.trigger !== "github") return fields;
  const repositories = githubTriggerRepositories(node).join("\n");
  delete fields.repositories;
  return repositories ? { ...fields, repositories } : fields;
}

function compactGraph(graph: WorkflowGraph, layout: boolean) {
  return {
    nodes: graph.nodes.map((node) => ({
      id: node.id,
      kind: node.kind,
      fields: readFields(node),
      ...(node.schedule ? { schedule: node.schedule } : {}),
      ...(node.locked ? { locked: true } : {}),
      ...(layout ? { at: node.at, size: cardSize(node) } : {}),
    })),
    edges: graph.edges.map((edge) => ({
      from: edge.from,
      to: edge.to,
      ...(edge.type === "text" ? {} : { type: edge.type }),
      ...(edge.branch ? { branch: edge.branch } : {}),
    })),
  };
}

const clampCoordinate = (value: number) => Math.max(-WORKFLOW_MAX_COORDINATE, Math.min(WORKFLOW_MAX_COORDINATE, value));

function cardSize(node: WorkflowNode): { width: number; height: number } {
  const usual = CARD_SIZE[node.kind];
  return { width: node.size?.width ?? usual.width, height: node.size?.height ?? usual.height };
}

function crowds(node: WorkflowNode, at: WorkflowPoint, other: WorkflowNode): boolean {
  const size = cardSize(node);
  const near = cardSize(other);
  return (
    at.x < other.at.x + near.width + COLUMN_GAP &&
    other.at.x < at.x + size.width + COLUMN_GAP &&
    at.y < other.at.y + near.height + ROW_GAP &&
    other.at.y < at.y + size.height + ROW_GAP
  );
}

function freePlace(node: WorkflowNode, at: WorkflowPoint, others: readonly WorkflowNode[]): WorkflowPoint {
  let y = at.y;
  for (let block = others.find((other) => crowds(node, { x: at.x, y }, other)); block; ) {
    y = block.at.y + cardSize(block).height + ROW_GAP;
    block = others.find((other) => crowds(node, { x: at.x, y }, other));
  }
  return { x: clampCoordinate(at.x), y: clampCoordinate(y) };
}

function placeNode(
  nodes: readonly WorkflowNode[],
  node: WorkflowNode,
  upstream: WorkflowNode | undefined,
  branch: WorkflowEdge["branch"] | undefined,
): WorkflowPoint {
  const others = nodes.filter((other) => other.id !== node.id);
  if (upstream) {
    const x = upstream.at.x + cardSize(upstream).width + COLUMN_GAP;
    const y = upstream.at.y + (branch === "no" ? cardSize(node).height + ROW_GAP : 0);
    return freePlace(node, { x, y }, others);
  }
  if (others.length === 0) return { x: 0, y: 0 };
  const x = Math.min(...others.map((other) => other.at.x));
  const y = Math.max(...others.map((other) => other.at.y + cardSize(other).height)) + ROW_GAP;
  return freePlace(node, { x, y }, others);
}

function layoutNodes(
  nodes: readonly WorkflowNode[],
  edges: readonly WorkflowEdge[],
  moving: ReadonlySet<string>,
): WorkflowNode[] {
  const flow = nodes.filter((node) => moving.has(node.id));
  if (flow.length === 0) return [...nodes];
  const inner = edges.filter((edge) => moving.has(edge.from) && moving.has(edge.to) && edge.from !== edge.to);
  const inputs = (id: string) => inner.filter((edge) => edge.to === id);
  const layer = new Map<string, number>();
  while (layer.size < flow.length) {
    const open = flow.filter((node) => !layer.has(node.id));
    const ready = open.filter((node) => inputs(node.id).every((edge) => layer.has(edge.from)));
    for (const node of ready.length > 0 ? ready : open.slice(0, 1))
      layer.set(node.id, Math.max(-1, ...inputs(node.id).map((edge) => layer.get(edge.from) ?? -1)) + 1);
  }
  for (const node of flow) {
    if (node.kind === "trigger" || inputs(node.id).length > 0) continue;
    const next = inner.filter((edge) => edge.from === node.id).map((edge) => layer.get(edge.to) ?? 0);
    if (next.length > 0) layer.set(node.id, Math.max(0, Math.min(...next) - 1));
  }

  const columns = Math.max(...layer.values()) + 1;
  const left = Math.min(...flow.map((node) => node.at.x));
  const top = Math.min(...flow.map((node) => node.at.y));
  const xs: number[] = [];
  for (let column = 0, x = left; column < columns; column += 1) {
    xs.push(x);
    const widths = flow.filter((node) => layer.get(node.id) === column).map((node) => cardSize(node).width);
    x += Math.max(0, ...widths) + COLUMN_GAP;
  }

  const order = new Map(nodes.map((node, index) => [node.id, index]));
  const kept = nodes.filter((node) => !moving.has(node.id));
  const done = new Map<string, WorkflowNode>();
  for (let column = 0; column < columns; column += 1) {
    const ranked = flow
      .filter((node) => layer.get(node.id) === column)
      .map((node) => {
        const placed = inputs(node.id).flatMap((edge) => {
          const from = done.get(edge.from);
          return from ? [{ y: from.at.y, branch: edge.branch === "no" ? 1 : 0 }] : [];
        });
        const first = placed.sort((a, b) => a.y - b.y || a.branch - b.branch)[0];
        return { node, y: first?.y ?? top, branch: first?.branch ?? 0 };
      })
      .sort((a, b) => a.y - b.y || a.branch - b.branch || (order.get(a.node.id) ?? 0) - (order.get(b.node.id) ?? 0));
    let below = Number.NEGATIVE_INFINITY;
    for (const { node, y } of ranked) {
      const at = freePlace(node, { x: xs[column] ?? left, y: Math.max(y, below) }, [...kept, ...done.values()]);
      done.set(node.id, { ...node, at });
      below = at.y + cardSize(node).height + ROW_GAP;
    }
  }
  return nodes.map((node) => done.get(node.id) ?? node);
}

function mergeFields(fields: WorkflowNode["fields"], patch: WorkflowOp["fields"]): WorkflowNode["fields"] {
  const next = { ...fields };
  for (const [name, value] of Object.entries(patch ?? {})) {
    if (value === null || value === undefined) delete next[name];
    else next[name] = value;
  }
  return next;
}

function withRepositoryList(
  kind: WorkflowNodeKind,
  fields: WorkflowNode["fields"],
  patch: WorkflowOp["fields"],
  op: number,
): WorkflowNode["fields"] {
  const value = patch?.repositories;
  if (kind !== "trigger" || value === undefined) return fields;
  const repositories = workflowListField(value);
  const wrong = repositories.find((name) => !isGitHubRepositoryName(name));
  if (wrong !== undefined) refuse(`Op ${op}: "${wrong}" is not a repository name (owner/name).`);
  return { ...fields, ...workflowGitHubTriggerRepositoryFields(repositories) };
}

const TRIGGER_EVENTS = new Map<string, readonly string[]>([
  ["github", WORKFLOW_GITHUB_EVENTS],
  ["discord", WORKFLOW_DISCORD_EVENTS],
  ["telegram", WORKFLOW_TELEGRAM_EVENTS],
  ["slack", WORKFLOW_SLACK_EVENTS],
]);

function changesTriggerEvent(patch: WorkflowOp["fields"]): boolean {
  return patch?.trigger !== undefined || patch?.event !== undefined;
}

function checkTriggerEvent(node: WorkflowNode, op: number): void {
  const { trigger, event } = node.fields;
  const events = node.kind === "trigger" && typeof trigger === "string" ? TRIGGER_EVENTS.get(trigger) : undefined;
  if (!events || isOneOf(events, event)) return;
  const given = event === undefined ? "has no event" : `has event "${String(event)}", which is unknown`;
  refuse(`Op ${op}: the ${trigger} trigger ${given}. Set event to one of: ${events.join(", ")}.`);
}

function checkKnownValues(node: WorkflowNode, op: number, names: ReadonlySet<string>): void {
  const unknown = workflowUnknownFields(node.kind, node.fields).find((field) => names.has(field.name));
  if (!unknown) return;
  refuse(
    `Op ${op}: ${unknown.name} "${String(node.fields[unknown.name])}" is unknown. Set ${unknown.name} to one of: ${unknown.values.join(", ")}.`,
  );
}

function checkAgentStepModel(kind: WorkflowNodeKind, patch: WorkflowOp["fields"], op: number): void {
  if (kind !== "agent") return;
  const given = STEP_MODEL_FIELDS.filter((name) => {
    const value = patch?.[name];
    return value !== undefined && value !== null && value !== "";
  });
  if (given.length > 0)
    refuse(
      `Op ${op}: an agent step runs on its agent's model, so it has no ${given.join(", ")}. For another model, add an llm step.`,
    );
}

function checkedSchedule(value: WorkflowOp["schedule"]) {
  if (value === undefined) return undefined;
  if (!isRoutineSchedule(value)) refuse("The schedule is not a valid routine schedule.");
  return value;
}

function withSchedule(
  node: WorkflowNode,
  scheduled: ReturnType<typeof checkedSchedule>,
  scheduleTimezone: string | undefined,
): WorkflowNode {
  if (node.kind !== "trigger") return node;
  const triggerFields =
    scheduled && node.fields.trigger === "manual" ? { ...node.fields, trigger: "schedule" } : node.fields;
  const schedule =
    scheduled ?? node.schedule ?? (triggerFields.trigger === "schedule" ? { kind: "daily", time: "09:00" } : undefined);
  const scheduleChanged = schedule !== undefined && (scheduled !== undefined || node.schedule === undefined);
  const fields =
    scheduleChanged && scheduleTimezone && !nodeTimezone({ ...node, fields: triggerFields })
      ? { ...triggerFields, timezone: scheduleTimezone }
      : triggerFields;
  return { ...node, fields, ...(schedule ? { schedule } : {}) };
}

function newNodeFields(kind: WorkflowNodeKind): WorkflowNode["fields"] {
  if (kind === "trigger") return { trigger: "manual" };
  if (kind === "output") return { target: "notify" };
  return {};
}

function checkMedia(node: WorkflowNode, op: number): void {
  if (node.kind !== "image") return;
  const { media, model } = node.fields;
  if (media !== undefined && !isOneOf(MEDIA_KINDS, media))
    refuse(`Op ${op}: media "${String(media)}" is unknown. Set media to one of: ${MEDIA_KINDS.join(", ")}.`);
  if (model === undefined || model === "") return;
  if (typeof model === "string" && workflowCatalogSource(model)) return;
  const kind = workflowMediaKind(node.fields);
  const known = WORKFLOW_MEDIA_MODELS.filter((item) => item.kinds.includes(kind)).map((item) => item.id);
  if (typeof model === "string" && known.includes(model)) return;
  refuse(
    `Op ${op}: model "${String(model)}" cannot make ${kind}. Leave out model, or set one of: ${known.join(", ")}.`,
  );
}

function edgeId(from: string, to: string, type: string, branch: string | undefined): string {
  return `${from}${branch ? `.${branch}` : ""}>${to}:${type}`;
}

function applyWorkflowOps(
  graph: WorkflowGraph,
  ops: readonly WorkflowOp[],
  agentIds: ReadonlySet<string>,
  tidy: boolean,
  scheduleTimezone: string | undefined,
): { graph: WorkflowGraph; ids: Record<string, string> } {
  let nodes = graph.nodes.map((node) => ({ ...node }));
  let edges = [...graph.edges];
  const ids: Record<string, string> = {};
  const resolve = (ref: string | undefined, op: number) => {
    if (ref === undefined) refuse(`Op ${op}: name the node.`);
    const id = ids[ref] ?? ref;
    const node = nodes.find((item) => item.id === id);
    if (!node) refuse(`Op ${op}: no node ${ref}.`);
    return node;
  };
  const checkAgent = (fields: WorkflowNode["fields"], op: number) => {
    const agentId = fields.agentId;
    if (typeof agentId === "string" && agentId.length > 0 && !agentIds.has(agentId))
      refuse(`Op ${op}: unknown agent ${agentId}.`);
  };
  const replace = (next: WorkflowNode) => {
    nodes = nodes.map((node) => (node.id === next.id ? next : node));
  };
  const placed: { id: string; withFrom: boolean }[] = [];
  const pinned = new Set<string>();
  const eventChanges = new Map<string, number>();
  const valueChanges = new Map<string, { op: number; names: ReadonlySet<string> }>();
  const noteValues = (id: string, op: number, patch: WorkflowOp["fields"]) => {
    if (!patch) return;
    const before = valueChanges.get(id)?.names ?? [];
    valueChanges.set(id, { op, names: new Set([...before, ...Object.keys(patch)]) });
  };

  ops.forEach((op, index) => {
    const n = index + 1;
    switch (op.op) {
      case "add": {
        if (!op.kind) refuse(`Op ${n}: add needs kind.`);
        if (op.ref !== undefined && ids[op.ref] !== undefined) refuse(`Op ${n}: ref ${op.ref} is already used.`);
        checkAgentStepModel(op.kind, op.fields, n);
        const id = `${op.kind}-${crypto.randomUUID()}`;
        const fields = withRepositoryList(op.kind, mergeFields(newNodeFields(op.kind), op.fields), op.fields, n);
        checkAgent(fields, n);
        const scheduled = checkedSchedule(op.schedule);
        if (scheduled && op.kind !== "trigger") refuse(`Op ${n}: only a trigger has a schedule.`);
        const node = withSchedule({ id, kind: op.kind, at: { x: 0, y: 0 }, fields }, scheduled, scheduleTimezone);
        checkMedia(node, n);
        if (changesTriggerEvent(op.fields)) eventChanges.set(id, n);
        noteValues(id, n, op.fields);
        const upstream = op.from === undefined ? undefined : resolve(op.from, n);
        node.at = op.at
          ? { x: clampCoordinate(op.at.x), y: clampCoordinate(op.at.y) }
          : placeNode(nodes, node, upstream, op.branch);
        nodes.push(node);
        if (op.at) pinned.add(id);
        else placed.push({ id, withFrom: upstream !== undefined });
        if (op.ref !== undefined) ids[op.ref] = id;
        if (upstream) edges.push(newEdge(upstream, node, op.type, op.branch, n));
        return;
      }
      case "update": {
        const node = resolve(op.node, n);
        checkAgentStepModel(node.kind, op.fields, n);
        const fields = withRepositoryList(node.kind, mergeFields(node.fields, op.fields), op.fields, n);
        checkAgent(fields, n);
        const scheduled = checkedSchedule(op.schedule);
        if (scheduled && node.kind !== "trigger") refuse(`Op ${n}: only a trigger has a schedule.`);
        const next = withSchedule({ ...node, fields }, scheduled, scheduleTimezone);
        if (op.fields && ("media" in op.fields || "model" in op.fields)) checkMedia(next, n);
        replace(next);
        if (changesTriggerEvent(op.fields)) eventChanges.set(node.id, n);
        noteValues(node.id, n, op.fields);
        return;
      }
      case "move": {
        const node = resolve(op.node, n);
        if (node.locked) refuse(`Op ${n}: node ${node.id} is locked.`);
        if (!op.at) refuse(`Op ${n}: move needs at.`);
        replace({ ...node, at: { x: clampCoordinate(op.at.x), y: clampCoordinate(op.at.y) } });
        pinned.add(node.id);
        return;
      }
      case "remove": {
        const node = resolve(op.node, n);
        if (node.locked) refuse(`Op ${n}: node ${node.id} is locked.`);
        nodes = nodes.filter((item) => item.id !== node.id);
        edges = edges.filter((edge) => edge.from !== node.id && edge.to !== node.id);
        return;
      }
      case "connect": {
        const from = resolve(op.from, n);
        const to = resolve(op.to, n);
        const edge = newEdge(from, to, op.type, op.branch, n);
        if (!edges.some((item) => item.id === edge.id)) edges.push(edge);
        return;
      }
      case "disconnect": {
        const before = edges.length;
        const from = resolve(op.from, n).id;
        const to = resolve(op.to, n).id;
        edges = edges.filter((edge) => edge.from !== from || edge.to !== to);
        if (edges.length === before) refuse(`Op ${n}: no edge from ${op.from} to ${op.to}.`);
        return;
      }
    }
  });
  for (const node of nodes) {
    const op = eventChanges.get(node.id);
    if (op !== undefined) checkTriggerEvent(node, op);
    const changed = valueChanges.get(node.id);
    if (changed !== undefined) checkKnownValues(node, changed.op, changed.names);
  }
  const empty = graph.nodes.every((node) => ANNOTATION_KINDS.has(node.kind));
  if (tidy || empty) {
    const fixed = (node: WorkflowNode) =>
      ANNOTATION_KINDS.has(node.kind) || node.locked === true || pinned.has(node.id);
    const moving = new Set(
      nodes
        .filter((node) => !fixed(node) && (tidy || placed.some((item) => item.id === node.id)))
        .map((node) => node.id),
    );
    nodes = layoutNodes(nodes, edges, moving);
  } else nodes = arrangeInserted(nodes, edges, placed, pinned);
  return { graph: { ...graph, nodes, edges }, ids };
}

function arrangeInserted(
  start: readonly WorkflowNode[],
  edges: readonly WorkflowEdge[],
  placed: readonly { id: string; withFrom: boolean }[],
  pinned: ReadonlySet<string>,
): WorkflowNode[] {
  let nodes = [...start];
  const added = new Set(placed.map((item) => item.id));
  const byId = (id: string) => nodes.find((node) => node.id === id);
  for (const { id, withFrom } of placed) {
    const node = byId(id);
    const source = edges.find((edge) => edge.to === id);
    const upstream = source ? byId(source.from) : undefined;
    if (!node || !upstream) continue;
    const later = edges.filter((edge) => edge.from === id && !added.has(edge.to)).map((edge) => edge.to);
    if (withFrom && later.length === 0) continue;
    const column = upstream.at.x + cardSize(upstream).width + COLUMN_GAP;
    const nearest = Math.min(...later.map((target) => byId(target)?.at.x ?? Number.POSITIVE_INFINITY));
    const shift = column + cardSize(node).width + COLUMN_GAP - nearest;
    if (shift > 0) {
      const moving = new Set<string>();
      const queue = [...later];
      for (let next = queue.shift(); next !== undefined; next = queue.shift()) {
        if (next === id || moving.has(next)) continue;
        moving.add(next);
        queue.push(...edges.filter((edge) => edge.from === next).map((edge) => edge.to));
      }
      nodes = nodes.map((item) =>
        moving.has(item.id) && !item.locked && !pinned.has(item.id)
          ? { ...item, at: { x: clampCoordinate(item.at.x + shift), y: item.at.y } }
          : item,
      );
    }
    const at = placeNode(nodes, node, upstream, source?.branch);
    nodes = nodes.map((item) => (item.id === id ? { ...item, at } : item));
  }
  return nodes;
}

function newEdge(
  from: WorkflowNode,
  to: WorkflowNode,
  type: WorkflowEdge["type"] | undefined,
  branch: WorkflowEdge["branch"] | undefined,
  op: number,
): WorkflowEdge {
  if (from.id === to.id) refuse(`Op ${op}: a node cannot connect to itself.`);
  const port =
    type ?? WORKFLOW_PORTS[from.kind].out.find((candidate) => WORKFLOW_PORTS[to.kind].in.includes(candidate));
  if (!port) refuse(`Op ${op}: ${from.kind} cannot connect to ${to.kind}.`);
  return {
    id: edgeId(from.id, to.id, port, branch),
    from: from.id,
    to: to.id,
    type: port,
    ...(branch ? { branch } : {}),
  };
}

const PROBLEM_TEXT: Record<string, string> = {
  annotation: "text, note and shape nodes cannot connect",
  port: "the nodes have no matching port of this type",
  "condition-branch": "an edge from a condition needs branch yes or no",
  branch: "only an edge from a condition has a branch",
  duplicate: "the edge is there twice",
};

function graphProblem(graph: WorkflowGraph): string | null {
  if (!isWorkflowGraph(graph)) return "The workflow is over a limit or has an invalid node or field.";
  const found = workflowGraphProblemAt(graph);
  if (!found) return null;
  return `Edge ${found.edge.from} -> ${found.edge.to}: ${PROBLEM_TEXT[found.problem] ?? found.problem}.`;
}

const MANUAL_INPUT_HINT =
  'A manual run gives its input as plain text. To test it, use a condition with a rule, like "The input is empty", or use a webhook trigger for typed fields.';

const triggerTypeOf = (node: WorkflowNode) =>
  typeof node.fields.trigger === "string" ? node.fields.trigger : "manual";

const answerSpecOf = (node: WorkflowNode) => {
  const spec = node.fields[WORKFLOW_ANSWER_FIELD];
  return typeof spec === "string" ? spec.trim() : "";
};

function newUnusedTriggerAnswer(before: WorkflowGraph, graph: WorkflowGraph): WorkflowNode | undefined {
  const earlier = new Map(before.nodes.map((node) => [node.id, node]));
  return graph.nodes.find((node) => {
    if (node.kind !== "trigger" || canGiveWorkflowAnswer(node) || !answerSpecOf(node)) return false;
    const previous = earlier.get(node.id);
    return !previous || canGiveWorkflowAnswer(previous) || answerSpecOf(previous) !== answerSpecOf(node);
  });
}

function unusedTriggerAnswerText(node: WorkflowNode): string {
  const type = triggerTypeOf(node);
  const text = `a ${type} trigger has no answer fields. Only agent, llm and webhook trigger steps take an answer.`;
  return type === "manual" ? `${text} ${MANUAL_INPUT_HINT}` : text;
}

function hasManualTriggerBefore(graph: WorkflowGraph, nodeId: string): boolean {
  const nodes = new Map(graph.nodes.map((node) => [node.id, node]));
  const seen = new Set([nodeId]);
  const queue = [nodeId];
  for (const id of queue)
    for (const edge of graph.edges) {
      if (edge.to !== id || edge.type !== "text" || seen.has(edge.from)) continue;
      seen.add(edge.from);
      const node = nodes.get(edge.from);
      if (node?.kind === "trigger" && triggerTypeOf(node) === "manual") return true;
      if (node?.kind === "condition" || node?.kind === "approval") queue.push(node.id);
    }
  return false;
}

function newAnswerProblems(
  before: WorkflowGraph,
  applied: { graph: WorkflowGraph; ids: Record<string, string> },
): { refusal: string | null; notes: string[] } {
  const refOf = (nodeId: string) => Object.entries(applied.ids).find(([, id]) => id === nodeId)?.[0] ?? nodeId;
  const known = new Set(workflowAnswerProblems(before).map((problem) => JSON.stringify(problem)));
  const found = workflowAnswerProblems(applied.graph).filter((problem) => !known.has(JSON.stringify(problem)));
  const named = (problem: WorkflowAnswerProblem) => {
    const text =
      problem.code === "template" && !hasTypedAnswerSource(applied.graph, problem.nodeId)
        ? workflowLiteralTemplateText(problem)
        : workflowAnswerProblemText(problem);
    const hint =
      problem.code === "field" && hasManualTriggerBefore(applied.graph, problem.nodeId) ? ` ${MANUAL_INPUT_HINT}` : "";
    return `Node ${refOf(problem.nodeId)}: ${text}${hint}`;
  };
  const unused = newUnusedTriggerAnswer(before, applied.graph);
  const refused = found.find((problem) => problem.code !== "template");
  return {
    refusal: unused ? `Node ${refOf(unused.id)}: ${unusedTriggerAnswerText(unused)}` : refused ? named(refused) : null,
    notes: found.filter((problem) => problem.code === "template").map(named),
  };
}

function stepLabel(node: WorkflowNode | undefined) {
  if (!node) return {};
  const field = LABEL_FIELD[node.kind];
  const value = field === undefined ? undefined : node.fields[field];
  const text = (stepNameOf(node) || (typeof value === "string" ? value : "")).replace(/\s+/g, " ").trim();
  return text
    ? { kind: node.kind, label: text.length > LABEL_CHARS ? `${text.slice(0, LABEL_CHARS)}…` : text }
    : { kind: node.kind };
}

const cut = (text: string) => (text.length > OUTPUT_CHARS ? `${text.slice(0, OUTPUT_CHARS)}… (cut)` : text);

function compactSettings(saved: WorkflowStepSettings | undefined) {
  if (!saved?.settings) return {};
  const settings = Object.fromEntries(
    Object.entries(saved.settings).map(([key, value]) => [key, typeof value === "string" ? cut(value) : value]),
  );
  const inputs = (saved.sources ?? []).map((source) => ({
    from: source.from,
    type: source.type,
    ...(source.stepId ? { stepId: source.stepId } : {}),
  }));
  return { settings, ...(inputs.length > 0 ? { inputs } : {}) };
}

type SavedSettings = ReadonlyMap<string, WorkflowStepSettings>;

function compactStep(step: WorkflowStep, nodes: ReadonlyMap<string, WorkflowNode>, saved: SavedSettings) {
  return {
    stepId: step.id,
    nodeId: step.nodeId,
    ...stepLabel(nodes.get(step.nodeId)),
    status: step.status,
    ...(step.waiting ? { waitsInAgentQueue: true } : {}),
    ...(step.branch ? { branch: step.branch } : {}),
    ...(step.error ? { error: step.error } : {}),
    ...(step.output ? { output: cut(step.output) } : {}),
    ...compactSettings(saved.get(step.id)),
  };
}

function compactRun(detail: WorkflowRunDetail, nodes: ReadonlyMap<string, WorkflowNode>, saved: SavedSettings) {
  return {
    runId: detail.run.id,
    number: detail.run.number,
    status: detail.run.status,
    ...(detail.run.error ? { error: detail.run.error } : {}),
    startedAt: detail.run.startedAt,
    steps: detail.steps.map((step) => compactStep(step, nodes, saved)),
  };
}

export const handleWorkflowTool = Effect.fn("WorkflowTools.handle")(function* (
  tool: string,
  args: unknown,
  workflows: WorkflowTools | null,
  callerId: string,
  callKey: string,
  agentIds: ReadonlySet<string>,
  scheduleTimezone: string | undefined,
  confirmDelete: (title: string) => Effect.Effect<boolean, ToolOperationFailed>,
  member: WorkflowMemberAccess | null = null,
) {
  if (!WORKFLOW_TOOL_NAMES.has(tool)) return null;
  if (!workflows) return yield* new ToolOperationFailed({ cause: new Error("Workflows are unavailable.") });

  const seen = Effect.fn("WorkflowTools.seen")(function* (workflowId: string) {
    const detail = yield* workflows.get(workflowId);
    if (member && (detail.needsNewerApp || !memberSeesWorkflow(member, detail.graph, agentIds)))
      return yield* toolStep(() => refuse(`No workflow ${workflowId}.`));
    return detail;
  });
  const usable = Effect.fn("WorkflowTools.usable")(function* (workflowId: string, level: "chat" | "manage") {
    const detail = yield* seen(workflowId);
    if (member && !memberCanUseWorkflow(member, detail.graph, level))
      return yield* toolStep(() =>
        refuse(
          level === "manage"
            ? "The member who asked does not manage each agent of this workflow, so it cannot change or delete it."
            : "The member who asked cannot chat with each agent of this workflow, so it cannot run it.",
        ),
      );
    return detail;
  });
  const memberChange = (before: WorkflowGraph, after: WorkflowGraph) => {
    if (!member) return null;
    if (!memberCanUseWorkflow(member, before, "manage") || !memberCanUseWorkflow(member, after, "manage"))
      return "The member who asked does not manage each agent of this change, so it cannot make it.";
    if (!member.admin && workflowChangeNeedsAdmin(before, after))
      return "Only an owner or admin can add or change an output to a messaging place or a step that needs an admin. The member who asked is not one.";
    return null;
  };

  const save = Effect.fn("WorkflowTools.save")(function* (
    workflowId: string,
    ops: readonly WorkflowOp[],
    tidy: boolean,
  ) {
    let detail = yield* workflows.get(workflowId);
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const applied = yield* toolStep(() => applyWorkflowOps(detail.graph, ops, agentIds, tidy, scheduleTimezone));
      const answers = newAnswerProblems(detail.graph, applied);
      const problem = graphProblem(applied.graph) ?? answers.refusal ?? memberChange(detail.graph, applied.graph);
      if (problem) return yield* toolStep(() => refuse(problem));
      const result = yield* workflows.saveGraph(
        { workflowId, baseRevision: detail.revision, graph: applied.graph },
        callerId,
      );
      if (result.ok) return { revision: result.revision, ids: applied.ids, notes: answers.notes };
      detail = result.conflict;
    }
    return yield* toolStep(() => refuse("The workflow changed during the edit. Read it and try again."));
  });

  const operation = Effect.gen(function* () {
    if (tool === "list_workflows") {
      yield* toolStep(() => listSchema.parse(args ?? {}));
      const summaries = member
        ? (yield* workflows.listWithGraphs())
            .filter(({ graph, needsNewerApp }) => !needsNewerApp && memberSeesWorkflow(member, graph, agentIds))
            .map(({ summary }) => summary)
        : yield* workflows.list();
      return openBotToolResult(
        summaries.map((summary) => ({
          workflowId: summary.id,
          title: summary.title,
          steps: summary.steps,
          ...(summary.paused ? { paused: true } : {}),
          ...(summary.lastRun ? { lastRun: summary.lastRun } : {}),
        })),
      );
    }
    if (tool === "read_workflow") {
      const input = yield* toolStep(() => readSchema.parse(args));
      const detail = yield* seen(input.workflowId);
      return openBotToolResult({
        title: detail.summary.title,
        revision: detail.revision,
        ...(detail.summary.paused ? { paused: true } : {}),
        ...compactGraph(detail.graph, input.layout === true),
        triggers: detail.triggers.map((trigger) => ({
          nodeId: trigger.nodeId,
          type: trigger.type,
          ...(trigger.nextDueAt ? { nextDueAt: trigger.nextDueAt } : {}),
          ...(trigger.webhookUrl && (member?.admin ?? true) ? { webhookUrl: trigger.webhookUrl } : {}),
        })),
      });
    }
    if (tool === "edit_workflow") {
      const input = yield* toolStep(() => editSchema.parse(args));
      const ops = input.ops ?? [];
      const tidy = input.tidy === true;
      const workflowId = input.workflowId;
      if (workflowId === undefined) {
        if (input.title === undefined) return openBotToolFailure("A new workflow needs a title.");
        const empty: WorkflowGraph = { nodes: [], edges: [], strokes: [] };
        const applied = yield* toolStep(() => applyWorkflowOps(empty, ops, agentIds, tidy, scheduleTimezone));
        const answers = newAnswerProblems(empty, applied);
        const problem = graphProblem(applied.graph) ?? answers.refusal ?? memberChange(empty, applied.graph);
        if (problem) return openBotToolFailure(problem);
        const created = yield* workflows.create({ title: input.title, graph: applied.graph }, callerId);
        return openBotToolResult({
          workflowId: created.summary.id,
          revision: created.revision,
          ...(Object.keys(applied.ids).length > 0 ? { ids: applied.ids } : {}),
          ...(answers.notes.length > 0 ? { notes: answers.notes } : {}),
        });
      }
      yield* usable(workflowId, "manage");
      const saved = ops.length > 0 || tidy ? yield* save(workflowId, ops, tidy) : null;
      if (input.title !== undefined) yield* workflows.rename({ workflowId, title: input.title });
      if (!saved) return openBotToolResult({ workflowId });
      return openBotToolResult({
        workflowId,
        revision: saved.revision,
        ...(Object.keys(saved.ids).length > 0 ? { ids: saved.ids } : {}),
        ...(saved.notes.length > 0 ? { notes: saved.notes } : {}),
      });
    }
    if (tool === "delete_workflow") {
      const input = yield* toolStep(() => deleteSchema.parse(args));
      const detail = yield* usable(input.workflowId, "manage");
      if (!(yield* confirmDelete(detail.summary.title)))
        return openBotToolFailure("The user declined the delete. Do not try again unless they ask.");
      yield* usable(input.workflowId, "manage");
      yield* workflows.remove(input.workflowId);
      return openBotToolResult({ removed: input.workflowId });
    }
    if (tool === "run_workflow") {
      const input = yield* toolStep(() => runSchema.parse(args));
      yield* usable(input.workflowId, "chat");
      if (input.only) {
        if (input.fromNodeId === undefined) return openBotToolFailure("only needs fromNodeId.");
        if (input.input !== undefined) return openBotToolFailure("only takes no input. Leave out input.");
        const step = yield* workflows.runStep({
          workflowId: input.workflowId,
          nodeId: input.fromNodeId,
          requestId: callKey,
        });
        return openBotToolResult({ stepId: step.id, status: step.status });
      }
      if (input.input !== undefined && input.fromNodeId !== undefined) {
        const from = (yield* workflows.get(input.workflowId)).graph.nodes.find((node) => node.id === input.fromNodeId);
        if (from !== undefined && from.kind !== "trigger")
          return openBotToolFailure(
            "input needs a full run or a run from a trigger. Leave out fromNodeId, or leave out input.",
          );
      }
      const detail = yield* workflows.startRun(
        {
          workflowId: input.workflowId,
          requestId: callKey,
          ...(input.fromNodeId === undefined ? {} : { fromNodeId: input.fromNodeId }),
        },
        input.input,
      );
      return openBotToolResult({ runId: detail.run.id, number: detail.run.number, status: detail.run.status });
    }
    const input = yield* toolStep(() => runsSchema.parse(args));
    const nodes = new Map((yield* seen(input.workflowId)).graph.nodes.map((node) => [node.id, node]));
    const memberSees = (step: WorkflowStep) =>
      !member || step.agentId === null || member.agentLevel(step.agentId) !== "none";
    const settingsOf = (steps: readonly WorkflowStep[]) =>
      Effect.forEach(steps, (step) =>
        Effect.map(workflows.stepSettings(step.id), (saved) => [step.id, saved] as const),
      ).pipe(Effect.map((entries): SavedSettings => new Map(entries)));
    if (input.runId !== undefined) {
      const run = yield* workflows.run(input.runId);
      if (run.run.workflowId !== input.workflowId) return openBotToolFailure(`No run ${input.runId} in this workflow.`);
      const detail = { ...run, steps: run.steps.filter(memberSees) };
      return openBotToolResult(compactRun(detail, nodes, yield* settingsOf(detail.steps)));
    }
    const all = yield* workflows.runs({ workflowId: input.workflowId, limit: input.limit ?? 1 });
    const page = {
      runs: all.runs.map((detail) => ({ ...detail, steps: detail.steps.filter(memberSees) })),
      soloSteps: all.soloSteps.filter(memberSees),
    };
    const saved = yield* settingsOf([...page.runs.flatMap((detail) => detail.steps), ...page.soloSteps]);
    return openBotToolResult({
      runs: page.runs.map((detail) => compactRun(detail, nodes, saved)),
      ...(page.soloSteps.length > 0 ? { steps: page.soloSteps.map((step) => compactStep(step, nodes, saved)) } : {}),
    });
  });

  return yield* operation.pipe(
    Effect.catchTag("WorkflowFailed", (failure) =>
      failure.cause instanceof WorkflowStoreError || failure.cause instanceof RoutineInputError
        ? Effect.succeed(openBotToolFailure(failure.cause.message))
        : Effect.fail(new ToolOperationFailed({ cause: failure.cause })),
    ),
    Effect.catchTag("ToolOperationFailed", (failure) =>
      failure.cause instanceof WorkflowEditRefused
        ? Effect.succeed(openBotToolFailure(failure.cause.message))
        : Effect.fail(failure),
    ),
  );
});
