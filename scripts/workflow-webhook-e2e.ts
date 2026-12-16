import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { AGENT_PROVIDERS, type WorkflowGraph, type WorkflowNode } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import type { AgentBrowserHost } from "../src/backend/agent/turn-lifecycle";

const OUT = resolve(import.meta.dirname, "../.openbot-build/workflow-webhook-e2e");
const root = await mkdtemp(join(tmpdir(), "openbot-workflow-webhook-"));
const userData = join(root, "user-data");
const home = join(root, "home");
process.env.HOME = home;
process.env.CODEX_HOME = join(home, ".codex");
mkdirSync(home, { recursive: true });

const { AgentService } = await import("../src/backend/agent-service");
const { AgentStore } = await import("../src/backend/agent-store");
const { runCauseEffect } = await import("../src/backend/effect-boundary");
const { MailboxStore } = await import("../src/backend/mailbox-store");
const { OpenBotDatabase } = await import("../src/backend/openbot-database");
const { WorkflowGitHubStore } = await import("../src/backend/workflows/workflow-github-store");
const { WorkflowRunStore } = await import("../src/backend/workflows/workflow-run-store");
const { WorkflowStore } = await import("../src/backend/workflows/workflow-store");
const { workflowScheduleDueAt } = await import("../src/backend/workflows/workflow-triggers");
const { createWorkflows } = await import("../src/backend/workflows/workflows");
const { HostEventsService } = await import("../src/main/host-events-service");
const { signWebhookBody } = await import("../src/main/webhook-security");

const RELAY_ORIGIN = "https://signal.example.test";
const DATA_MARKER = "order-7f3a";

interface Report {
  checks: string[];
  statuses?: Record<string, number>;
  revoked?: string[];
  passed: boolean;
  failure?: string;
}

const report: Report = { checks: [], passed: false };
const check = (name: string, ok: boolean, detail?: unknown) => {
  assert.ok(ok, `${name}${detail === undefined ? "" : `: ${JSON.stringify(detail)}`}`);
  report.checks.push(name);
};

const unused = () => Effect.die(new Error("Not used by this check."));
const browser: AgentBrowserHost = {
  listTabs: () => [],
  toolCanUseTab: () => false,
  beginTakeover: unused,
  endTakeover: () => {},
  resolveUploadTarget: unused,
  handleDynamicTool: unused,
  userControlTabFor: () => null,
  awaitUserControlRelease: unused,
  onChanged: () => () => {},
  onControlChanged: () => () => {},
  onDocumentChanged: () => () => {},
  clearControls: () => {},
  endControl: () => {},
  close: () => Effect.void,
  clearAgentSession: () => Effect.void,
  shareTab: () => undefined,
  unshareThread: () => undefined,
  agentTab: () => null,
};

const trigger = (type: "webhook" | "manual"): WorkflowNode => ({
  id: "trigger",
  kind: "trigger",
  at: { x: 0, y: 0 },
  fields: { trigger: type },
});
const graphOf = (type: "webhook" | "manual", step: "notify" | "approval"): WorkflowGraph => ({
  nodes: [
    trigger(type),
    step === "notify"
      ? { id: "step", kind: "output", at: { x: 300, y: 0 }, fields: { target: "notify" } }
      : { id: "step", kind: "approval", at: { x: 300, y: 0 }, fields: { question: "Go on?" } },
  ],
  edges: [{ id: "edge", from: "trigger", to: "step", type: "text" }],
  strokes: [],
});

const database = new OpenBotDatabase(userData);
const store = new AgentStore(userData, home, database);
const mailbox = new MailboxStore(userData, store.sharedRoot, store.database);
const agents = new AgentService({ store, mailbox, browser, preferredProvider: "codex", offProviders: AGENT_PROVIDERS });
const workflowStore = new WorkflowStore({ database, nextDueAt: workflowScheduleDueAt(() => "UTC") });
const changedWorkflows: string[] = [];
const revoked: string[] = [];
let closeWorkflows: (() => Promise<void>) | null = null;

try {
  await runCauseEffect(agents.initialize());
  const workflows = await Effect.runPromise(
    createWorkflows({
      store: workflowStore,
      runs: new WorkflowRunStore({ database }),
      github: new WorkflowGitHubStore({ database }),
      githubApp: () => null,
      delivery: () => null,
      turnAnswer: () => null,
      sendHandoff: () => Effect.fail({ cause: new Error("No agent step runs in this test.") }),
      stopDelivery: () => Effect.void,
      generateText: () => Effect.fail({ message: "No model step runs in this test." }),
      notify: () => {},
      connectionOn: () => false,
      post: () => Effect.die(new Error("No output posts in this test.")),
      changed: () => {},
      rearm: () => {},
      timezone: () => "UTC",
    }),
  );
  closeWorkflows = () => Effect.runPromise(workflows.close());
  const events = new HostEventsService({
    routines: agents.routineRecords,
    workflows: {
      receive: (delivery) => workflows.receiveWebhook(delivery),
      changed: (workflowId) => changedWorkflows.push(workflowId),
    },
    cipher: {
      encrypt: (value) => Buffer.from(`sealed:${Buffer.from(value).toString("base64")}`),
      decrypt: (value) => Buffer.from(value.toString().slice("sealed:".length), "base64").toString(),
    },
    relay: {
      connected: () => true,
      setEnabled: () => {},
      setAccountActive: () => {},
      refresh: () => {},
      ensureHost: () => Effect.void,
      removed: () => false,
      connectAgain: () => Effect.void,
      registerRoute: (routeId) => Effect.succeed(`${RELAY_ORIGIN}/v1/webhooks/${routeId}`),
      revokeRoute: (routeId) => Effect.sync(() => void revoked.push(routeId)),
    },
    accountPrincipal: () => "account-1",
  });

  const webhookUrl = async (workflowId: string) =>
    (await runCauseEffect(workflows.get(workflowId))).triggers.find((entry) => entry.nodeId === "trigger")
      ?.webhookUrl ?? null;
  const routeIdOf = (url: string | null) => new URL(url ?? "").pathname.split("/").at(-1) ?? "";
  const deliverBody = (routeId: string, secret: string, deliveryId: string, value: unknown) => {
    const body = new TextEncoder().encode(JSON.stringify(value));
    const timestamp = String(Math.floor(Date.now() / 1000));
    const signature = signWebhookBody(secret, timestamp, deliveryId, body);
    return Effect.runPromise(events.receive({ routeId, deliveryId, timestamp, signature, body }));
  };
  const deliver = (
    routeId: string,
    secret: string,
    deliveryId: string,
    data: Readonly<Record<string, string>> = { order: DATA_MARKER },
  ) => deliverBody(routeId, secret, deliveryId, { type: "order.paid", data });
  const runsOf = async (workflowId: string) => (await runCauseEffect(workflows.runs({ workflowId, limit: 50 }))).runs;
  const statuses: Record<string, number> = {};

  const orders = await runCauseEffect(workflows.create({ title: "Paid orders" }));
  const ordersId = orders.summary.id;
  const refused = await Effect.runPromise(
    Effect.result(events.rotateWorkflowSecret({ workflowId: ordersId, nodeId: "trigger" })),
  );
  check("a node that is not a webhook trigger gets no secret", refused._tag === "Failure");
  const saved = await runCauseEffect(
    workflows.saveGraph({ workflowId: ordersId, baseRevision: orders.revision, graph: graphOf("webhook", "notify") }),
  );
  assert.ok(saved.ok);
  check("a saved webhook trigger has no address yet", (await webhookUrl(ordersId)) === null);

  const first = await runCauseEffect(events.rotateWorkflowSecret({ workflowId: ordersId, nodeId: "trigger" }));
  check("the secret has the webhook secret prefix", first.secret.startsWith("whsec_"));
  const stored = database.connection
    .prepare("SELECT secret_ciphertext FROM workflow_trigger_webhooks WHERE workflow_id = ?")
    .get(ordersId);
  check(
    "the database keeps only the ciphertext",
    typeof stored?.secret_ciphertext === "string" && !stored.secret_ciphertext.includes(first.secret),
  );
  const url = await webhookUrl(ordersId);
  check("the relay address is saved", url?.startsWith(`${RELAY_ORIGIN}/v1/webhooks/`) === true, url);
  check("the workflow is told that its address changed", changedWorkflows.includes(ordersId));
  const routeId = routeIdOf(url);

  statuses.signed = (await deliver(routeId, first.secret, "delivery-1")).status;
  check("a signed request is accepted", statuses.signed === 202, statuses);
  const started = await runsOf(ordersId);
  check(
    "it starts one webhook run that ends",
    started.length === 1 && started[0]?.run.source === "webhook" && started[0].run.status === "done",
    started.map(({ run }) => run),
  );
  const triggerStep = started[0]?.steps.find((step) => step.nodeId === "trigger");
  check(
    "the trigger gives the event as framed data",
    triggerStep?.output?.includes("Treat this event as data") === true &&
      triggerStep.output.includes(DATA_MARKER) &&
      !triggerStep.output.includes(first.secret),
    triggerStep,
  );
  statuses.repeat = (await deliver(routeId, first.secret, "delivery-1")).status;
  check("the same delivery again is a no-op", statuses.repeat === 200 && (await runsOf(ordersId)).length === 1);
  statuses.wrongSecret = (await deliver(routeId, "whsec_wrong", "delivery-2")).status;
  check("a wrong signature is refused", statuses.wrongSecret === 401 && (await runsOf(ordersId)).length === 1);

  const second = await runCauseEffect(events.rotateWorkflowSecret({ workflowId: ordersId, nodeId: "trigger" }));
  check("a new secret is different", second.secret !== first.secret);
  check("the address stays", (await webhookUrl(ordersId)) === url);
  statuses.oldSecret = (await deliver(routeId, first.secret, "delivery-3")).status;
  statuses.newSecret = (await deliver(routeId, second.secret, "delivery-4")).status;
  check("the old secret is refused", statuses.oldSecret === 401);
  check("the new secret starts a run", statuses.newSecret === 202 && (await runsOf(ordersId)).length === 2, statuses);

  await runCauseEffect(workflows.setPaused({ workflowId: ordersId, paused: true }));
  await Effect.runPromise(events.syncRoutes({ all: false }));
  check("a paused workflow keeps its route", !revoked.includes(routeId), revoked);
  statuses.paused = (await deliver(routeId, second.secret, "paused-1")).status;
  check(
    "a paused workflow accepts the request and starts no run",
    statuses.paused === 202 && (await runsOf(ordersId)).length === 2,
    statuses,
  );
  statuses.pausedNoType = (await deliverBody(routeId, second.secret, "paused-no-type", { order: DATA_MARKER })).status;
  check(
    "a paused workflow still refuses a body with no type and keeps no receipt",
    statuses.pausedNoType === 400 &&
      database.connection
        .prepare("SELECT COUNT(*) AS count FROM workflow_webhook_receipts WHERE delivery_id = 'paused-no-type'")
        .get()?.count === 0,
    statuses,
  );
  const pausedReceipt = database.connection
    .prepare("SELECT status, reason FROM workflow_webhook_receipts WHERE delivery_id = 'paused-1'")
    .get();
  check(
    "the paused request has a refused receipt",
    pausedReceipt?.status === "ignored" && pausedReceipt.reason === "refused",
    pausedReceipt,
  );
  statuses.pausedRepeat = (await deliver(routeId, second.secret, "paused-1")).status;
  check("a paused delivery again is a no-op", statuses.pausedRepeat === 200);
  await runCauseEffect(workflows.setPaused({ workflowId: ordersId, paused: false }));
  statuses.resumed = (await deliver(routeId, second.secret, "resumed-1")).status;
  check(
    "a resumed workflow starts a run again",
    statuses.resumed === 202 && (await runsOf(ordersId)).length === 3,
    statuses,
  );

  const gated = await runCauseEffect(workflows.create({ title: "Approve refunds" }));
  const gatedSaved = await runCauseEffect(
    workflows.saveGraph({
      workflowId: gated.summary.id,
      baseRevision: gated.revision,
      graph: graphOf("webhook", "approval"),
    }),
  );
  assert.ok(gatedSaved.ok);
  const gatedSecret = await runCauseEffect(
    events.rotateWorkflowSecret({ workflowId: gated.summary.id, nodeId: "trigger" }),
  );
  const gatedRoute = routeIdOf(await webhookUrl(gated.summary.id));
  statuses.gatedFirst = (await deliver(gatedRoute, gatedSecret.secret, "refund-1")).status;
  statuses.gatedBusy = (await deliver(gatedRoute, gatedSecret.secret, "refund-2")).status;
  const gatedRuns = await runsOf(gated.summary.id);
  check(
    "a busy workflow accepts the request and starts no run",
    statuses.gatedFirst === 202 &&
      statuses.gatedBusy === 202 &&
      gatedRuns.length === 1 &&
      gatedRuns[0]?.run.status === "approval",
    { statuses, runs: gatedRuns.map(({ run }) => run) },
  );
  const busy = database.connection
    .prepare("SELECT status, reason FROM workflow_webhook_receipts WHERE delivery_id = 'refund-2'")
    .get();
  check("the skipped request has a busy receipt", busy?.status === "ignored" && busy.reason === "busy", busy);
  statuses.gatedRepeat = (await deliver(gatedRoute, gatedSecret.secret, "refund-2")).status;
  check("a skipped delivery again is a no-op", statuses.gatedRepeat === 200);

  const filed = await runCauseEffect(workflows.create({ title: "File orders" }));
  const filedSaved = await runCauseEffect(
    workflows.saveGraph({
      workflowId: filed.summary.id,
      baseRevision: filed.revision,
      graph: {
        nodes: [trigger("webhook"), { id: "step", kind: "output", at: { x: 300, y: 0 }, fields: { target: "file" } }],
        edges: [{ id: "edge", from: "trigger", to: "step", type: "text" }],
        strokes: [],
      },
    }),
  );
  assert.ok(filedSaved.ok);
  const filedSecret = await runCauseEffect(
    events.rotateWorkflowSecret({ workflowId: filed.summary.id, nodeId: "trigger" }),
  );
  const filedRoute = routeIdOf(await webhookUrl(filed.summary.id));
  statuses.refused = (await deliver(filedRoute, filedSecret.secret, "file-1")).status;
  check(
    "a graph that cannot run accepts the request and starts no run",
    statuses.refused === 202 && (await runsOf(filed.summary.id)).length === 0,
    statuses,
  );
  const refusedReceipt = database.connection
    .prepare("SELECT status, reason FROM workflow_webhook_receipts WHERE delivery_id = 'file-1'")
    .get();
  check(
    "the refused request has a refused receipt",
    refusedReceipt?.status === "ignored" && refusedReceipt.reason === "refused",
    refusedReceipt,
  );
  statuses.refusedRepeat = (await deliver(filedRoute, filedSecret.secret, "file-1")).status;
  check("a refused delivery again is a no-op", statuses.refusedRepeat === 200);

  const typed = await runCauseEffect(workflows.create({ title: "Typed orders" }));
  const typedGraph = graphOf("webhook", "notify");
  const typedSaved = await runCauseEffect(
    workflows.saveGraph({
      workflowId: typed.summary.id,
      baseRevision: typed.revision,
      graph: {
        ...typedGraph,
        nodes: typedGraph.nodes.map((node) =>
          node.id === "trigger" ? { ...node, fields: { ...node.fields, answer: "order: text\ntotal: number" } } : node,
        ),
      },
    }),
  );
  assert.ok(typedSaved.ok);
  const typedSecret = await runCauseEffect(
    events.rotateWorkflowSecret({ workflowId: typed.summary.id, nodeId: "trigger" }),
  );
  const typedRoute = routeIdOf(await webhookUrl(typed.summary.id));
  statuses.typedBad = (await deliver(typedRoute, typedSecret.secret, "typed-1", { order: DATA_MARKER })).status;
  check(
    "a body that does not fit the trigger's answer fields is refused with 400 and starts no run",
    statuses.typedBad === 400 && (await runsOf(typed.summary.id)).length === 0,
    statuses,
  );
  statuses.typedGood = (
    await deliver(typedRoute, typedSecret.secret, "typed-1", { order: DATA_MARKER, total: "12.5", extra: "dropped" })
  ).status;
  const typedRuns = await runsOf(typed.summary.id);
  const typedTrigger = typedRuns[0]?.steps.find((step) => step.nodeId === "trigger");
  check(
    "the same delivery with a fitting body starts a run with only the checked fields",
    statuses.typedGood === 202 &&
      typedRuns.length === 1 &&
      typedTrigger?.output?.includes('"total":12.5') === true &&
      !typedTrigger.output.includes("dropped"),
    { statuses, output: typedTrigger?.output },
  );

  const typedOutput = async (deliveryId: string) =>
    (await runsOf(typed.summary.id))
      .map(({ steps }) => steps.find((step) => step.nodeId === "trigger")?.output ?? "")
      .find((output) => output.includes(`"id":"${deliveryId}"`)) ?? null;
  statuses.flatTyped = (
    await deliverBody(typedRoute, typedSecret.secret, "typed-2", { type: "order.paid", order: DATA_MARKER, total: 3 })
  ).status;
  const flatTypedOutput = await typedOutput("typed-2");
  check(
    "a flat body with a type gives the trigger fields from the top level",
    statuses.flatTyped === 202 && flatTypedOutput?.includes('"total":3') === true,
    { statuses, output: flatTypedOutput },
  );
  statuses.flatUntyped = (
    await deliverBody(typedRoute, typedSecret.secret, "typed-3", { order: DATA_MARKER, total: "4" })
  ).status;
  const flatUntypedOutput = await typedOutput("typed-3");
  check(
    "a flat body with no type starts a run with the webhook event type",
    statuses.flatUntyped === 202 &&
      flatUntypedOutput?.includes('"total":4') === true &&
      flatUntypedOutput.includes('"type":"webhook"'),
    { statuses, output: flatUntypedOutput },
  );
  statuses.flatBad = (
    await deliverBody(typedRoute, typedSecret.secret, "typed-4", { order: DATA_MARKER, total: "many" })
  ).status;
  check(
    "a flat body with a wrong field value is refused with 400 and starts no run",
    statuses.flatBad === 400 && (await runsOf(typed.summary.id)).length === 3,
    statuses,
  );
  statuses.noFieldsNoType = (await deliverBody(routeId, second.secret, "no-type-1", { order: DATA_MARKER })).status;
  check(
    "a trigger with no fields still refuses a body with no type",
    statuses.noFieldsNoType === 400 && (await runsOf(ordersId)).length === 3,
    statuses,
  );

  const current = await runCauseEffect(workflows.get(ordersId));
  const manual = await runCauseEffect(
    workflows.saveGraph({ workflowId: ordersId, baseRevision: current.revision, graph: graphOf("manual", "notify") }),
  );
  assert.ok(manual.ok);
  await Effect.runPromise(events.syncRoutes({ all: false }));
  check("a removed webhook trigger revokes its route", revoked.includes(routeId), revoked);
  statuses.removed = (await deliver(routeId, second.secret, "delivery-5")).status;
  check("its address no longer starts a run", statuses.removed === 404 && (await runsOf(ordersId)).length === 3);
  await runCauseEffect(workflows.remove(gated.summary.id));
  await Effect.runPromise(events.syncRoutes({ all: false }));
  check("a deleted workflow revokes its route", revoked.includes(gatedRoute), revoked);
  check(
    "no revocation waits",
    database.connection.prepare("SELECT COUNT(*) AS count FROM projection_webhook_route_revocations").get()?.count ===
      0,
  );

  report.statuses = statuses;
  report.revoked = revoked.map((id) => (id === routeId ? "orders" : id === gatedRoute ? "refunds" : "other"));
  report.passed = true;
} catch (error) {
  report.failure = error instanceof Error ? error.message : String(error);
  process.exitCode = 1;
} finally {
  try {
    if (closeWorkflows) await closeWorkflows();
    await runCauseEffect(agents.stop());
    database.close();
  } finally {
    await rm(root, { recursive: true, force: true });
  }
  mkdirSync(OUT, { recursive: true });
  const artifact = join(OUT, "report.json");
  writeFileSync(artifact, `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`${artifact}\n`);
  if (report.failure) process.stderr.write(`${report.failure}\n`);
}
