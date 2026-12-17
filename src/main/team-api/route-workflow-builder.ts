import {
  parseOpenWorkflowBuilderInput,
  parseSendWorkflowBuilderInput,
  parseSetWorkflowBuilderRuntimeInput,
  type WorkflowBuilderSession,
} from "@openbot/contracts/ipc";
import {
  WORKFLOW_BUILDER_CAPABILITY,
  WORKFLOW_BUILDER_ROUTES,
} from "@openbot/contracts/team-protocol/workflow-builder-v1";
import { sourceText } from "@openbot/i18n/source";
import type { TeamApiWorkflowBuilder } from "./dependencies";
import { HttpError } from "./http-error";
import { countSentMessage, type RouteOutcome, type TeamApiRequestContext } from "./request-context";
import { memberSender, readJson, requireAdmin } from "./request-helpers";
import { agentTaskWire } from "./route-agent-tasks";
import { runWorkflowEffect } from "./workflow-visibility";

const WORKFLOW_BUILDER_PATHS = new Set<string>(Object.values(WORKFLOW_BUILDER_ROUTES));

function parse<A>(decode: (value: unknown) => A, body: unknown): A {
  try {
    return decode(body);
  } catch (error) {
    throw new HttpError(400, error instanceof Error ? error.message : "Invalid workflow builder request.");
  }
}

function sessionWire(session: WorkflowBuilderSession, capabilities: ReadonlySet<string>): WorkflowBuilderSession {
  return { ...session, task: session.task ? agentTaskWire(session.task, capabilities) : null };
}

export async function routeWorkflowBuilder(
  context: TeamApiRequestContext,
  builder: TeamApiWorkflowBuilder | undefined,
): Promise<RouteOutcome> {
  const { request, method, url, capabilities, member, json } = context;
  if (method !== "POST" || !WORKFLOW_BUILDER_PATHS.has(url.pathname)) return "unmatched";
  if (!builder || !capabilities.has(WORKFLOW_BUILDER_CAPABILITY))
    throw new HttpError(400, sourceText("error.workflow.serverTooOld"));
  requireAdmin(member);
  const body = await readJson(request);
  if (url.pathname === WORKFLOW_BUILDER_ROUTES.open)
    return json(
      200,
      sessionWire(
        await runWorkflowEffect(builder.openWorkflowBuilder(parse(parseOpenWorkflowBuilderInput, body))),
        capabilities,
      ),
    );
  if (url.pathname === WORKFLOW_BUILDER_ROUTES.runtime)
    return json(
      200,
      sessionWire(
        await runWorkflowEffect(builder.setWorkflowBuilderRuntime(parse(parseSetWorkflowBuilderRuntimeInput, body))),
        capabilities,
      ),
    );
  const input = parse(parseSendWorkflowBuilderInput, body);
  const task = await runWorkflowEffect(builder.sendWorkflowBuilder(input, memberSender(member)));
  return json(200, agentTaskWire(countSentMessage(context, body, task), capabilities));
}
