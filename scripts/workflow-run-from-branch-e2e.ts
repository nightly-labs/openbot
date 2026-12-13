import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type {
  WorkflowBranch,
  WorkflowEdge,
  WorkflowFields,
  WorkflowGraph,
  WorkflowNode,
  WorkflowStep,
} from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { Effect } from "effect";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { OpenBotDatabase } from "../src/backend/openbot-database";
import { WorkflowGitHubStore } from "../src/backend/workflows/workflow-github-store";
import { WorkflowRunStore } from "../src/backend/workflows/workflow-run-store";
import { WorkflowStore } from "../src/backend/workflows/workflow-store";
import { handleWorkflowTool } from "../src/backend/workflows/workflow-tools";
import { workflowScheduleDueAt } from "../src/backend/workflows/workflow-triggers";
import { createWorkflows, type WorkflowsHandle } from "../src/backend/workflows/workflows";

const OUT = resolve(import.meta.dirname, "../.openbot-build/workflow-run-from-branch-e2e");
const WAIT_MS = 5_000;
const REFUSAL = sourceText("error.workflow.branchNotTaken");

interface Report {
  checks: string[];
  passed: boolean;
  failure?: string;
}

const report: Report = { checks: [], passed: false };
const check = (name: string, ok: boolean, detail?: unknown) => {
  assert.ok(ok, `${name}${detail === undefined ? "" : `: ${JSON.stringify(detail)}`}`);
  report.checks.push(name);
};

const node = (id: string, kind: WorkflowNode["kind"], x: number, y: number, fields: WorkflowFields): WorkflowNode => ({
  id,
  kind,
  at: { x, y },
  fields,
});
const edge = (from: string, to: string, branch?: WorkflowBranch): WorkflowEdge => ({
  id: `${from}>${to}`,
  from,
  to,
  type: "text",
  ...(branch ? { branch } : {}),
});

const REPAIR_LOOP: WorkflowGraph = {
  nodes: [
    node("start", "trigger", 0, 0, { trigger: "manual" }),
    node("qa", "approval", 300, 0, { question: "QA?" }),
    node("build", "approval", 600, 0, { question: "Build?" }),
    node("audit", "approval", 900, 0, { question: "Audit?" }),
    node("gate", "condition", 1200, 0, { rule: "The audit found a problem." }),
    node("done", "output", 1500, 0, { target: "notify" }),
    node("repair", "approval", 1500, 300, { question: "Repair?" }),
  ],
  edges: [
    edge("start", "qa"),
    edge("qa", "build"),
    edge("build", "audit"),
    edge("audit", "gate"),
    edge("gate", "done", "no"),
    edge("gate", "repair", "yes"),
    edge("repair", "qa"),
  ],
  strokes: [],
};

const TWO_STEP_BRANCH: WorkflowGraph = {
  nodes: [
    node("start", "trigger", 0, 0, { trigger: "manual" }),
    node("gate", "condition", 300, 0, { rule: "The draft needs a fix." }),
    node("done", "output", 600, 0, { target: "notify" }),
    node("fix", "approval", 600, 300, { question: "Fix?" }),
    node("check", "approval", 900, 300, { question: "Check?" }),
  ],
  edges: [edge("start", "gate"), edge("gate", "done", "no"), edge("gate", "fix", "yes"), edge("fix", "check")],
  strokes: [],
};

const SKIP_WITH_LATER_STEP: WorkflowGraph = {
  nodes: [
    node("start", "trigger", 0, 0, { trigger: "manual" }),
    node("draft", "approval", 300, 0, { question: "Draft?" }),
    node("gate", "condition", 600, 0, { rule: "The draft needs a fix." }),
    node("fix", "approval", 900, 300, { question: "Fix?" }),
    node("publish", "approval", 1200, 0, { question: "Publish?" }),
  ],
  edges: [
    edge("start", "draft"),
    edge("draft", "gate"),
    edge("gate", "fix", "yes"),
    edge("fix", "publish"),
    edge("draft", "publish"),
  ],
  strokes: [],
};

let conditionAnswer = "no";
const directory = await mkdtemp(join(tmpdir(), "openbot-workflow-run-from-branch-"));
const database = new OpenBotDatabase(directory);
let service: WorkflowsHandle | null = null;

async function open() {
  await Effect.runPromise(database.initialize());
  const workflows = await Effect.runPromise(
    createWorkflows({
      store: new WorkflowStore({ database, nextDueAt: workflowScheduleDueAt(() => "UTC") }),
      runs: new WorkflowRunStore({ database }),
      github: new WorkflowGitHubStore({ database }),
      githubApp: () => null,
      delivery: () => null,
      turnAnswer: () => null,
      sendHandoff: () => Effect.fail({ cause: new Error("No agent step runs in this test.") }),
      stopDelivery: () => Effect.void,
      generateText: () => Effect.succeed(conditionAnswer),
      notify: () => {},
      connectionOn: () => false,
      post: () => Effect.die(new Error("No post runs in this test.")),
      changed: () => {},
      rearm: () => {},
      timezone: () => "UTC",
    }),
  );
  service = workflows;
  return workflows;
}

async function close() {
  if (service) await Effect.runPromise(service.close()).catch(() => {});
  service = null;
  database.close();
}

async function waitingOrEnded(workflows: WorkflowsHandle, runId: string): Promise<WorkflowStep | null> {
  const deadline = Date.now() + WAIT_MS;
  for (;;) {
    const detail = await runCauseEffect(workflows.run(runId));
    const step = detail.steps.find((each) => each.status === "approval");
    if (step) return step;
    if (detail.run.status !== "running") return null;
    if (Date.now() > deadline) throw new Error("The run neither waits for a decision nor ends.");
    await new Promise((done) => setImmediate(done));
  }
}

async function approveUntilEnd(workflows: WorkflowsHandle, runId: string): Promise<string[]> {
  const approved: string[] = [];
  for (let step = await waitingOrEnded(workflows, runId); step; step = await waitingOrEnded(workflows, runId)) {
    approved.push(step.nodeId);
    await runCauseEffect(workflows.decide({ stepId: step.id, approved: true }));
  }
  return approved;
}

const stepsOf = async (workflows: WorkflowsHandle, runId: string) =>
  (await runCauseEffect(workflows.run(runId))).steps.map((each) => `${each.nodeId}:${each.status}`);
const runCount = async (workflows: WorkflowsHandle, workflowId: string) =>
  (await runCauseEffect(workflows.runs({ workflowId, limit: 50 }))).runs.length;
const failureText = (error: unknown) => (error instanceof Error ? error.message : JSON.stringify(error));

async function runTool(workflows: WorkflowsHandle, args: unknown, callKey: string) {
  const response = await runCauseEffect(
    handleWorkflowTool("run_workflow", args, workflows, "agent-builder", callKey, new Set<string>(), "UTC", () =>
      Effect.succeed(false),
    ),
  );
  assert.ok(response);
  const item = response.contentItems[0];
  assert.ok(item && item.type === "inputText");
  return { ok: response.success, text: item.text };
}

try {
  const workflows = await open();
  const created = await runCauseEffect(workflows.create({ title: "Repair loop" }));
  const workflowId = created.summary.id;
  const saved = await runCauseEffect(
    workflows.saveGraph({ workflowId, baseRevision: created.revision, graph: REPAIR_LOOP }),
  );
  check("the repair loop saves", saved.ok, saved);

  const full = (await runCauseEffect(workflows.startRun({ workflowId, requestId: "full-1" }))).run;
  const fullApproved = await approveUntilEnd(workflows, full.id);
  const fullSteps = await stepsOf(workflows, full.id);
  check(
    "a full run ends with the repair step skipped when the condition says no",
    fullApproved.join() === "qa,build,audit" && fullSteps.includes("repair:skipped"),
    { fullApproved, fullSteps },
  );

  const before = await runCount(workflows, workflowId);
  const refused = await runCauseEffect(
    workflows.startRun({ workflowId, requestId: "from-repair-1", fromNodeId: "repair" }),
  ).then(
    () => null,
    (error: unknown) => failureText(error),
  );
  check(
    "a run from the skipped repair step is refused with the reason and what to do",
    refused?.includes(REFUSAL) === true,
    refused,
  );
  check("the refused run is not stored", (await runCount(workflows, workflowId)) === before);

  const tool = await runTool(workflows, { workflowId, fromNodeId: "repair" }, "tool-from-repair");
  check(
    "run_workflow with fromNodeId of the skipped step gives the same refusal",
    !tool.ok && tool.text.includes(REFUSAL),
    tool,
  );
  check("the refused tool call stores no run", (await runCount(workflows, workflowId)) === before);

  conditionAnswer = "yes";
  const fromGate = (
    await runCauseEffect(workflows.startRun({ workflowId, requestId: "from-gate-1", fromNodeId: "gate" }))
  ).run;
  const repairWaits = await waitingOrEnded(workflows, fromGate.id);
  check(
    "a run from the condition asks the condition again and starts the repair step on its new answer",
    repairWaits?.nodeId === "repair",
    { step: repairWaits, steps: await stepsOf(workflows, fromGate.id) },
  );
  await runCauseEffect(workflows.stopRun(fromGate.id));

  const fromRepair = (
    await runCauseEffect(workflows.startRun({ workflowId, requestId: "from-repair-2", fromNodeId: "repair" }))
  ).run;
  const repairAgain = await waitingOrEnded(workflows, fromRepair.id);
  check(
    "a run from the repair step starts it at once when the last condition answer chose its branch",
    repairAgain?.nodeId === "repair" && !(await stepsOf(workflows, fromRepair.id)).includes("qa:approval"),
    { step: repairAgain, steps: await stepsOf(workflows, fromRepair.id) },
  );
  await runCauseEffect(workflows.stopRun(fromRepair.id));

  conditionAnswer = "no";
  const chain = await runCauseEffect(workflows.create({ title: "Two steps on a branch" }));
  const chainId = chain.summary.id;
  const chainSaved = await runCauseEffect(
    workflows.saveGraph({ workflowId: chainId, baseRevision: chain.revision, graph: TWO_STEP_BRANCH }),
  );
  check("the two-step branch saves", chainSaved.ok, chainSaved);
  const chainFull = (await runCauseEffect(workflows.startRun({ workflowId: chainId, requestId: "chain-1" }))).run;
  await approveUntilEnd(workflows, chainFull.id);
  const chainSteps = await stepsOf(workflows, chainFull.id);
  check(
    "a full run skips both steps on the branch that the condition did not take",
    chainSteps.includes("fix:skipped") && chainSteps.includes("check:skipped"),
    chainSteps,
  );
  const chainBefore = await runCount(workflows, chainId);
  const secondStep = await runCauseEffect(
    workflows.startRun({ workflowId: chainId, requestId: "from-check-1", fromNodeId: "check" }),
  ).then(
    () => null,
    (error: unknown) => failureText(error),
  );
  check(
    "a run from the second step on that branch is refused with the same reason, and no run is stored",
    secondStep?.includes(REFUSAL) === true && (await runCount(workflows, chainId)) === chainBefore,
    secondStep,
  );

  const later = await runCauseEffect(workflows.create({ title: "Skip with a later step" }));
  const laterId = later.summary.id;
  const laterSaved = await runCauseEffect(
    workflows.saveGraph({ workflowId: laterId, baseRevision: later.revision, graph: SKIP_WITH_LATER_STEP }),
  );
  check("the graph with a later step saves", laterSaved.ok, laterSaved);
  const laterFull = (await runCauseEffect(workflows.startRun({ workflowId: laterId, requestId: "later-1" }))).run;
  const laterApproved = await approveUntilEnd(workflows, laterFull.id);
  check(
    "a full run skips the fix step and still runs the later step that also reads the draft",
    laterApproved.join() === "draft,publish" && (await stepsOf(workflows, laterFull.id)).includes("fix:skipped"),
    { laterApproved, steps: await stepsOf(workflows, laterFull.id) },
  );
  const fromFix = (
    await runCauseEffect(workflows.startRun({ workflowId: laterId, requestId: "from-fix-1", fromNodeId: "fix" }))
  ).run;
  const laterWaits = await waitingOrEnded(workflows, fromFix.id);
  check(
    "a run from the skipped fix step is not refused when a later step still runs",
    laterWaits?.nodeId === "publish",
    { step: laterWaits, steps: await stepsOf(workflows, fromFix.id) },
  );
  await runCauseEffect(workflows.stopRun(fromFix.id));

  report.passed = true;
} catch (error) {
  report.failure = error instanceof Error ? (error.stack ?? error.message) : String(error);
} finally {
  await close();
  await rm(directory, { recursive: true, force: true });
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`${report.passed ? "passed" : "FAILED"}: ${report.checks.length} checks; ${OUT}/report.json\n`);
  if (report.failure) process.stderr.write(`${report.failure}\n`);
  process.exitCode = report.passed ? 0 : 1;
}
