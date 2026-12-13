import { adminRoute, fields, identifier, list, nullable, type OptionalRouteCodec, string } from "./admin-wire";
import { agentTaskCodec } from "./agent-tasks-v1";

export const WORKFLOW_BUILDER_CAPABILITY = "workflow-builder-v1";

export const WORKFLOW_BUILDER_ROUTES = {
  open: "/v1/workflow-builder/open",
  send: "/v1/workflow-builder/send",
  runtime: "/v1/workflow-builder/runtime",
} as const;

const workflow = fields({ workflowId: identifier });
const runtime = { provider: string(64), model: string(160), reasoningEffort: string(32) };
const session = fields({ agentId: identifier, ...runtime, task: nullable(agentTaskCodec) });
const send = fields(
  { workflowId: identifier, text: string(100_000) },
  { stepIds: list(identifier, 24), attachmentDraftIds: list(identifier, 10), clientMessageId: identifier },
);

export const WORKFLOW_BUILDER_CODECS: ReadonlyMap<string, OptionalRouteCodec> = new Map([
  [WORKFLOW_BUILDER_ROUTES.open, adminRoute(workflow, session)],
  [WORKFLOW_BUILDER_ROUTES.send, adminRoute(send, agentTaskCodec)],
  [WORKFLOW_BUILDER_ROUTES.runtime, adminRoute(fields({ workflowId: identifier, ...runtime }), session)],
]);
