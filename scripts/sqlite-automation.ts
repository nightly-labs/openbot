import assert from "node:assert/strict";
import type { RoutineSchedule, WorkflowGraph } from "@openbot/contracts/ipc";
import { AgentRoutineStore } from "../src/backend/agent-routine-store";
import type { AgentStore } from "../src/backend/agent-store";
import { ChannelRoutineStore } from "../src/backend/channel-routine-store";
import { ChannelStore } from "../src/backend/channel-store";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { MessagingStore } from "../src/backend/messaging/messaging-store";
import type { OpenBotDatabase } from "../src/backend/openbot-database";
import { RoutineFlowStore } from "../src/backend/routine-flows/routine-flow-store";
import { RoutineResultStore } from "../src/backend/routine-results/routine-result-store";
import type { RoutineRecordInput } from "../src/backend/routine-store";
import { WebhookRouteStore } from "../src/backend/webhook-route-store";
import { WorkflowGitHubStore } from "../src/backend/workflows/workflow-github-store";
import { publicStep, WorkflowRunStore } from "../src/backend/workflows/workflow-run-store";
import { WorkflowStore } from "../src/backend/workflows/workflow-store";

const start = new Date("2026-01-01T00:00:00.000Z");
const at = (hours: number) => new Date(start.getTime() + hours * 3_600_000);
const first = start.toISOString();
const schedule: RoutineSchedule = { kind: "interval", amount: 1, unit: "hours", anchorAt: first };
const fields = { name: "Hourly check", instruction: "Prepare a report.", active: true, timezone: "UTC", schedule };

function webhooks(database: OpenBotDatabase, owner: { kind: "agent" | "channel"; id: string }) {
  const routines = owner.kind === "agent" ? new AgentRoutineStore(database) : new ChannelRoutineStore(database);
  const routes = new WebhookRouteStore(database);
  const input: RoutineRecordInput = {
    ...fields,
    trigger: { kind: "webhook", eventType: null, filters: [], secretCiphertext: "fixture" },
  };
  const { id, trigger } = routines.saveRecord(owner.id, undefined, input, start);
  assert(trigger.kind === "webhook");
  assert(routines.listRecords(owner.id).some((item) => item.id === id));
  const routeId = routes.replaceRouteId(trigger.routeId);
  assert(routeId);
  routes.setUrl(routeId, "https://example.invalid/event");
  routes.rotateSecret(owner, id, "rotated");
  assert.equal(routes.find(routeId)?.routineId, id);
  const event = { deliveryId: "incoming", eventType: "check", data: {}, receivedAt: first, occurredAt: first };
  assert.equal(routines.receiveWebhook(owner.id, id, event).kind, "started");
  assert.equal(routines.receiveWebhook(owner.id, id, event).kind, "duplicate");
  routines.saveRecord(owner.id, id, { ...input, active: false }, start);
  assert.equal(routines.receiveWebhook(owner.id, id, { ...event, deliveryId: "paused" }).kind, "ignored");
  assert.equal(routes.listReceipts(owner.kind, id, 10).length, 2);
  const scheduled: RoutineRecordInput = { ...fields, trigger: { kind: "schedule", schedule } };
  routines.saveRecord(owner.id, id, { ...scheduled, active: false }, start);
  assert(routines.saveRecord(owner.id, id, scheduled, start).active);
  assert(routes.pendingRevocations().includes(routeId));
  routes.clearRevocation(routeId);
  routines.delete(owner.id, id);
  assert.equal(routines.getRecord(owner.id, id), null);
}

function results(database: OpenBotDatabase, agentId: string, routineId: string, runId: string, connectionId: string) {
  const results = new RoutineResultStore(database);
  assert.equal(results.routineOwner(routineId), agentId);
  results.setDestination(
    routineId,
    {
      connectionId,
      platform: "slack",
      connectionName: "Reports",
      placeId: "daily",
      placeName: "Daily",
    },
    first,
  );
  const run = results.runsWithoutDelivery(first).find((candidate) => candidate.runId === runId);
  assert(run);
  results.createDelivery(run, "Report", first);
  assert.equal(results.deliveryOwner(runId), agentId);
  assert.equal(results.nextAttemptAt(), first);
  assert.equal(results.due(first)[0]?.runId, runId);
  assert(results.claim(runId));
  results.retryAt(runId, at(1).toISOString());
  assert.equal(results.due(first).length, 0);
  assert(results.claim(runId, at(1).toISOString()));
  assert(results.interruptSending().includes(agentId));
  assert(results.resend(runId));
  results.end(runId, "failed", "stopped");
  assert(results.resend(runId));
  assert(results.claim(runId));
  results.markSent(runId);
  assert.equal(results.deliveries(routineId)[0]?.status, "sent");
  results.setDestination(routineId, null);
  assert.equal(results.destination(routineId), null);
}

function flows(database: OpenBotDatabase, agentId: string, toAgentId: string, routineId: string, runId: string) {
  const flow = new RoutineFlowStore({ database });
  const link = flow.createLink(agentId, { routineId, fromAgentId: agentId, toAgentId }, first);
  assert.equal(flow.updateLinkInstruction(link.id, "Review").instruction, "Review");
  assert(flow.routineIdsTouching(toAgentId).includes(routineId));
  flow.savePosition(agentId, toAgentId, 20, 40);
  assert.equal(flow.positions(agentId)[0]?.x, 20);
  flow.removePosition(agentId, toAgentId);
  assert.equal(flow.run(runId)?.routineId, routineId);
  assert(flow.endedRunsWithoutOwnerStep(first).some((run) => run.id === runId));
  const step = flow.addStep({ runId, agentId, status: "running", input: "Review" });
  assert(step);
  flow.attachDelivery(step.id, "flow");
  assert.equal(flow.stepForDelivery("flow")?.id, step.id);
  assert(flow.runningSteps().some((entry) => entry.id === step.id));
  assert(flow.settleStep(step.id, "succeeded", "Ready", null));
  assert(flow.runIdsWithPendingHandoff(first).includes(runId));
  assert(flow.addStep({ runId, agentId: toAgentId, status: "succeeded", input: "Ready" }));
  assert(!flow.runIdsWithPendingHandoff(first).includes(runId));
  assert.equal(flow.deleteLink(link.id, (id) => flow.routineOwner(id)).length, 1);
}

function scheduleChanges(database: OpenBotDatabase, agentId: string, channelId: string) {
  const agents = new AgentRoutineStore(database);
  const channels = new ChannelRoutineStore(database);
  const agent = agents.create({ agentId, ...fields, checkScript: "check.sh" }, start);
  const channel = channels.create({ channelId, ...fields }, start);
  const routineId = agent.id;
  agents.update({ agentId, routineId, active: false, checkScript: null }, start);
  channels.update({ channelId, routineId: channel.id, active: false }, start);
  agents.markPausedByRun(routineId, { scheduledFor: first });
  assert.equal(agents.get(agentId, routineId)?.pausedByRun?.scheduledFor, first);
  assert.equal(channels.nextDueAt(), null);
  agents.update({ agentId, routineId, active: true }, start);
  channels.update({ channelId, routineId: channel.id, active: true }, start);
  assert.equal(agents.nextDueAt(), agent.trigger.nextRunAt);
  assert.equal(agents.nextDueAt(new Set([agentId])), null);
  assert.equal(channels.nextDueAt(), channel.trigger.nextRunAt);
  assert.equal(channels.nextDueAt(new Set([channelId])), null);
  for (const hour of [1, 2, 3]) {
    const now = at(hour);
    const reason = hour === 3 ? null : "Busy";
    const agentDue = agents.due(now)[0];
    const channelDue = channels.due(now)[0];
    assert(agentDue && channelDue);
    const run = agents.recordDue(agentDue.routine, now, reason);
    const queued = channels.recordDue(channelDue.routine, now, reason);
    if (!reason) {
      assert(run && queued);
      assert(agents.skippedBefore(run).complete);
      agents.updateRunStatus(run.id, "cancelled");
      channels.updateRunStatus(queued.id, "cancelled");
    }
  }
  const manual = channels.createRun(channel, null, "test", first);
  assert(channels.pendingRuns().some((run) => run.id === manual.id));
  channels.attachRequest(manual.id, "request");
  assert.equal(channels.runForRequest("request")?.id, manual.id);
  assert(channels.channelsWithOpenRuns().includes(channelId));
  assert(channels.openRuns(channelId).length);
  assert(channels.activeRuns(channelId, channel.id).length);
  channels.updateRunStatus(manual.id, "failed", "Stopped");
  assert.equal(channels.failedRunsForRequests(channelId, ["request"])[0]?.id, manual.id);
  const history = {
    kind: "manual",
    routineName: fields.name,
    instruction: fields.instruction,
    scheduledFor: first,
    createdAt: first,
    updatedAt: first,
    status: "succeeded",
    error: null,
  } as const;
  agents.importRuns(agentId, routineId, [history]);
  channels.importRuns(channelId, channel.id, [history]);
  assert(agents.listRuns(agentId, routineId, 10, true).some((run) => run.missed?.count === 2));
  assert(channels.listRuns(channelId, channel.id, 10, true).some((run) => run.missed?.count === 2));
  assert(channels.listRuns(channelId, channel.id).length);
  assert(agents.listRuns(agentId, routineId).length);
  const once: RoutineSchedule = { kind: "once", date: "2026-01-02", time: "07:00" };
  agents.update({ agentId, routineId, schedule: once, missedPolicy: "skip" }, start);
  channels.update({ channelId, routineId: channel.id, schedule: once, missedPolicy: "skip" }, start);
  agents.skipMissed(at(36));
  channels.skipMissed(at(36));
  assert.equal(agents.get(agentId, routineId)?.active, false);
  assert.equal(channels.get(channelId, channel.id)?.active, false);
  agents.delete(agentId, routineId);
  channels.delete(channelId, channel.id);
}

function routines(database: OpenBotDatabase, agentId: string, otherId: string, connectionId: string) {
  const channels = new ChannelStore(database);
  const channel = channels.create("automation", {
    name: "Automation",
    title: "",
    instructions: "",
    members: [{ agentId }],
    leadAgentId: agentId,
  });
  channels.commit("create-automation", { channel, messages: [], tasks: [], assignments: [] });
  scheduleChanges(database, agentId, channel.id);
  webhooks(database, { kind: "channel", id: channel.id });
  webhooks(database, { kind: "agent", id: agentId });
  const agents = new AgentRoutineStore(database);
  const routine = agents.create({ agentId, ...fields }, start);
  const copy = agents.duplicate(agentId, otherId, at(1)).get(routine.id);
  assert(copy);
  assert.equal(agents.nextDueAt(new Set([agentId])), copy.trigger.nextRunAt);
  assert(agents.pauseForAgentsHiddenBeforeWork([otherId]).includes(copy.id));
  agents.completeTrigger(routine.id, routine.trigger.id);
  const run = agents.createRun(routine, null, "test", first);
  assert(agents.pendingRuns().some((entry) => entry.id === run.id));
  agents.attachDelivery(run.id, "delivery");
  assert.equal(agents.runForDelivery("delivery")?.id, run.id);
  assert(agents.activeRuns(agentId, routine.id).length);
  agents.updateRunStatus(run.id, "succeeded");
  assert.equal(agents.run(run.id)?.status, "succeeded");
  flows(database, agentId, otherId, routine.id, run.id);
  results(database, agentId, routine.id, run.id, connectionId);
}

function github(database: OpenBotDatabase, workflowId: string, runId: string, copyId: string, stepId: string) {
  const events = new WorkflowGitHubStore({ database });
  const item = { repository: "fixture/project", number: 7, pullRequest: false, title: "Report" };
  const trigger = { workflowId, nodeId: "github", event: "issue.opened" } as const;
  const deliveryId = "issue";
  events.addOffline([trigger], start, at(1));
  events.addOffline([trigger], at(1), at(2));
  events.addDelivery({
    ...trigger,
    deliveryId,
    item,
    receivedAt: at(3).toISOString(),
    outcome: "waiting",
    runId: null,
    reason: null,
    payload: "{}",
    causedByBot: true,
  });
  assert(events.hasDelivery(workflowId, trigger.nodeId, deliveryId));
  assert(events.itemBusy(workflowId, item));
  assert(events.waitingWorkflows().includes(workflowId));
  const pending = events.waiting(workflowId)[0];
  assert(pending);
  events.endWaiting(pending, { runId });
  events.addRun({ workflowId, runId, nodeId: trigger.nodeId, deliveryId, item, causedByBot: true, startedAt: first });
  assert.equal(events.botRunsSince(item, start), 1);
  assert(events.runOpen(workflowId, item));
  events.copyRun(runId, copyId, at(4).toISOString());
  assert.deepEqual(events.runItem(copyId), item);
  events.startAction(
    {
      workflowId,
      runId,
      stepId,
      actionKey: "reply",
      repository: item.repository,
      number: item.number,
      action: "comment",
      objectKeys: [],
    },
    start,
  );
  assert(events.selfCaused(workflowId, item, null, start));
  events.finishAction("reply", item.number, ["comment-7"], at(1));
  assert.equal(events.action("reply")?.status, "done");
  assert(events.selfCaused(workflowId, item, "comment-7", start));
  events.dropAction("reply");
  assert.equal(events.action("reply"), null);
  assert.equal(events.history(workflowId).deliveries.length, 2);
}

function workflowRuns(
  database: OpenBotDatabase,
  workflowId: string,
  graph: WorkflowGraph,
  revision: number,
  agentId: string,
  connectionId: string,
) {
  const runs = new WorkflowRunStore({ database });
  const input = {
    workflowId,
    triggerNodeId: "github",
    source: "github",
    fromNodeId: null,
    scheduledFor: null,
    graph,
    revision,
    payload: null,
    idempotencyKey: "check",
  } as const;
  const { run } = runs.startRun(input, start);
  assert.equal(runs.startRun(input).created, false);
  assert.equal(runs.handoffSource(run.id), "github");
  assert(runs.openRuns().some((entry) => entry.id === run.id));
  assert(!runs.unreadableOpenRunIds().has(run.id));
  const runId = run.id;
  const request = {
    workflowId,
    runId,
    nodeId: "agent",
    kind: "agent",
    requestId: "report",
    agentId,
    status: "running",
    input: "Prepare",
    settings: { agentId },
  } as const;
  const step = runs.addStep(request);
  assert.equal(runs.addStep(request).id, step.id);
  runs.recordUsedSettings(step.id, { agentId });
  runs.attachDelivery(step.id, "first");
  assert(runs.replaceDelivery(step.id, "first", "replacement"));
  runs.attachTurn(step.id, "turn");
  assert.equal(runs.runningAgentStep("replacement")?.id, step.id);
  assert(runs.keepAgentAnswer(step.id, "replacement", "Ready"));
  assert.equal(runs.agentStepsOf(runId, agentId)[0]?.output, "Ready");
  assert(runs.openSteps().some((entry) => entry.id === step.id));
  assert(runs.settleStep(step.id, { status: "failed", error: "Retry" }));
  const retry = runs.addStep({ ...request, requestId: "retry" });
  assert.equal(runs.earlierAttempts(retry, 5)[0]?.id, step.id);
  assert(runs.settleStep(retry.id, { status: "done", output: "Ready" }));
  const approval = runs.addStep({ ...request, requestId: "gate", nodeId: "gate", kind: "approval", agentId: null });
  assert(runs.awaitApproval(approval.id));
  assert(runs.settleStep(approval.id, { status: "done", branch: "yes" }));
  const output = runs.addStep({ ...request, requestId: "send", nodeId: "send", kind: "output", agentId: null });
  runs.addOutput({ stepId: output.id, connectionId, placeId: "daily", text: "Ready" });
  assert(runs.claimOutput(output.id));
  runs.endOutput(output.id, "sent", null);
  assert.equal(runs.output(output.id)?.status, "sent");
  assert(runs.settleStep(output.id, { status: "done" }));
  const solo = runs.addStep({
    ...request,
    requestId: "preview",
    nodeId: "image",
    kind: "image",
    agentId: null,
    runId: null,
    status: "done",
    output: "attachment",
  });
  assert.equal(runs.handoffSource(solo.id), "manual");
  assert.equal(runs.earlierAttempts(solo, 5).length, 0);
  assert(runs.mediaOutputs().some((entry) => entry.attachmentId === "attachment"));
  assert.equal(runs.latestDone(workflowId).get("agent")?.id, retry.id);
  assert.equal(runs.latestSettled(workflowId).get("agent")?.id, retry.id);
  assert(runs.setRunStatus(runId, "done", null));
  assert(runs.reopenRun(runId));
  const copy = runs.startRun({ ...input, idempotencyKey: "copy" }, at(4)).run;
  github(database, workflowId, runId, copy.id, output.id);
  assert(runs.setRunStatus(runId, "done", null));
  assert(runs.setRunStatus(copy.id, "stopped", null));
  const webhook = runs.startRun(
    {
      ...input,
      triggerNodeId: "hook",
      source: "webhook",
      idempotencyKey: "event",
    },
    at(5),
  ).run;
  const receipt = { workflowId, nodeId: "hook", deliveryId: "request", receivedAt: at(5).toISOString() };
  runs.addWebhookReceipt({ ...receipt, status: "started", reason: null, runId: webhook.id });
  assert(runs.hasWebhookReceipt(receipt));
  assert(runs.setRunStatus(webhook.id, "done", null));
  const page = runs.page(workflowId, undefined, 2, publicStep);
  assert(page.nextBefore);
  assert.equal(runs.page(workflowId, page.nextBefore, 2, publicStep).runs[0]?.run.id, runId);
}

function workflows(database: OpenBotDatabase, agentId: string, connectionId: string) {
  const workflows = new WorkflowStore({ database, nextDueAt: () => at(1).toISOString() });
  const routes = new WebhookRouteStore(database);
  const graph: WorkflowGraph = {
    nodes: [
      { id: "schedule", kind: "trigger", at: { x: 0, y: 0 }, fields: { trigger: "schedule" }, schedule },
      { id: "hook", kind: "trigger", at: { x: 0, y: 200 }, fields: { trigger: "webhook" } },
      {
        id: "github",
        kind: "trigger",
        at: { x: 0, y: 400 },
        fields: { trigger: "github", event: "issue.opened", repository: "fixture/project" },
      },
      { id: "agent", kind: "agent", at: { x: 300, y: 0 }, fields: { agentId } },
      { id: "gate", kind: "approval", at: { x: 600, y: 0 }, fields: { question: "Send?" } },
      { id: "send", kind: "output", at: { x: 900, y: 0 }, fields: { target: "notify" } },
      { id: "image", kind: "image", at: { x: 300, y: 300 }, fields: {} },
    ],
    edges: [{ id: "report", type: "text", from: "schedule", to: "agent" }],
    strokes: [],
  };
  const created = workflows.create({ title: "Daily", graph }, start);
  const id = created.summary.id;
  assert.equal(workflows.rename(id, "Report").title, "Report");
  assert(workflows.workflowsOfAgent(agentId).includes(id));
  assert(workflows.listWithGraphs().some((entry) => entry.summary.id === id));
  assert(workflows.list().some((entry) => entry.id === id));
  assert(workflows.setPaused(id, true).paused);
  assert(!workflows.setPaused(id, false).paused);
  assert.equal(workflows.nextTriggerDueAt(), at(1).toISOString());
  const due = workflows.dueTriggers(at(1)).find((trigger) => trigger.workflowId === id);
  assert(due);
  assert(workflows.advanceTrigger(due, at(2).toISOString()));
  assert(routes.rotateWorkflowSecret(id, "hook", "fixture"));
  assert(routes.hasWorkflowRoute(id, "hook"));
  const route = routes.list().find((entry) => entry.owner.id === id);
  assert(route && routes.replaceRouteId(route.routeId));
  const saved = workflows.saveGraph(id, created.revision, graph, start);
  assert(saved.ok);
  assert(!workflows.saveGraph(id, created.revision, graph).ok);
  const version = workflows.versions(id)[0];
  assert(version && workflows.versionGraph(id, version.id));
  assert(workflows.saveGraph(id, saved.revision, { nodes: [], edges: [], strokes: [] }, at(1)).ok);
  assert(!routes.hasWorkflowRoute(id, "hook"));
  const restored = workflows.restoreVersion(id, version.id, at(2));
  workflows.addRunVersion(id, restored.revision, restored.graph, at(3));
  workflowRuns(database, id, restored.graph, restored.revision, agentId, connectionId);
  assert.throws(
    () =>
      workflows.create({
        title: "Unsupported trigger",
        graph: {
          nodes: [{ id: "hook", kind: "trigger", at: { x: 0, y: 0 }, fields: { trigger: "unknown" } }],
          edges: [],
          strokes: [],
        },
      }),
    { code: "refused" },
  );
  assert(workflows.remove(id));
  assert.equal(workflows.detail(id), null);
}

function siteEvents(database: OpenBotDatabase, agentId: string, threadId: string) {
  const base = { agentId, threadId, turnId: "publish", createdAt: first };
  const details = { siteId: null, title: "Report", hostname: null, url: null };
  const operationId = "report";
  database.recordActiveHostedSiteConversationEvent({
    ...base,
    event: { ...details, operationId, action: "publish", status: "running" },
  });
  assert(database.activeHostedSiteConversationEvents().some((entry) => entry.event.operationId === operationId));
  database.recordPendingHostedSiteTerminalEvent({
    ...base,
    operationId,
    details,
    action: "publish",
    status: "cancelled",
    markerCommandId: `hosted-site-event:${agentId}:${operationId}:cancelled`,
  });
  assert(database.pendingHostedSiteTerminalEvents().some((entry) => entry.operationId === operationId));
  database.deleteActiveHostedSiteConversationEvent(agentId, operationId);
  database.deletePendingHostedSiteTerminalEvent(agentId, operationId, "cancelled");
  assert(!database.activeHostedSiteConversationEvents().some((entry) => entry.event.operationId === operationId));
  assert(!database.pendingHostedSiteTerminalEvents().some((entry) => entry.operationId === operationId));
}

export async function automation(_root: string, database: OpenBotDatabase, store: AgentStore) {
  const create = (name: string) =>
    runCauseEffect(
      store.createAgent({ name, description: "Reports", avatarSeed: name.toLowerCase(), avatarHue: null }),
    );
  const agent = await create("Writer");
  const reviewer = await create("Reviewer");
  const { connectionId } = new MessagingStore(database).ensureConnection("slack", "automation", "Reports");
  routines(database, agent.id, reviewer.id, connectionId);
  workflows(database, agent.id, connectionId);
  siteEvents(database, agent.id, store.ensureThreadIdNow(agent.id));
}
