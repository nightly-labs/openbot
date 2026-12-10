import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import {
  type WorkflowGraph,
  type WorkflowStep,
  workflowLoopEdges,
  workflowReadsApproval,
} from "@openbot/contracts/ipc";
import { sourceText } from "@openbot/i18n/source";
import { Effect } from "effect";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { OpenBotDatabase } from "../src/backend/openbot-database";
import { WorkflowGitHubStore } from "../src/backend/workflows/workflow-github-store";
import { WorkflowRunStore } from "../src/backend/workflows/workflow-run-store";
import { WorkflowStore } from "../src/backend/workflows/workflow-store";
import { workflowScheduleDueAt } from "../src/backend/workflows/workflow-triggers";
import { createWorkflows, type WorkflowsHandle } from "../src/backend/workflows/workflows";

const OUT = resolve(import.meta.dirname, "../.openbot-build/workflow-join-e2e");
const WAIT_MS = 5_000;
const BOARD_ERROR = "The job board did not answer. Authorization: Bearer abcdefghijklmnop1234567890";
const SAFE_ERROR = "The job board did not answer. Authorization: [redacted]";
const ANSWERS = "Input 1:\n\nBoard A: 3 jobs\n\nInput 2:\n\nBoard C: 1 job";
const ALL_ANSWERS = "Input 1:\n\nBoard A: 3 jobs\n\nInput 2:\n\nBoard B: 2 jobs\n\nInput 3:\n\nBoard C: 1 job";

interface Report {
  checks: string[];
  inputs: Record<string, string | undefined>;
  outputs: string[];
  joinPrompts: string[];
  passed: boolean;
  failure?: string;
}

const report: Report = { checks: [], inputs: {}, outputs: [], joinPrompts: [], passed: false };
const check = (name: string, ok: boolean, detail?: unknown) => {
  assert.ok(ok, `${name}${detail === undefined ? "" : `: ${JSON.stringify(detail)}`}`);
  report.checks.push(name);
};

const GRAPH: WorkflowGraph = {
  nodes: [
    { id: "a", kind: "prompt", at: { x: 0, y: 0 }, fields: { text: "Board A: 3 jobs" } },
    { id: "b", kind: "llm", at: { x: 0, y: 200 }, fields: { prompt: "Search board B" } },
    { id: "c", kind: "prompt", at: { x: 0, y: 400 }, fields: { text: "Board C: 1 job" } },
    { id: "parse", kind: "llm", at: { x: 150, y: 200 }, fields: { prompt: "Parse board B" } },
    { id: "count", kind: "llm", at: { x: 300, y: 0 }, fields: { prompt: "Count the jobs" } },
    { id: "join", kind: "approval", at: { x: 300, y: 200 }, fields: { question: "Screen these jobs?" } },
    { id: "post", kind: "output", at: { x: 300, y: 600 }, fields: { target: "notify" } },
    { id: "after", kind: "output", at: { x: 600, y: 200 }, fields: { target: "notify" } },
  ],
  edges: [
    ...["count", "join", "post"].flatMap((to) =>
      ["a", "b", "c"].map((from) => ({ id: `${from}>${to}`, from, to, type: "text" as const })),
    ),
    { id: "join>after", from: "join", to: "after", type: "text" },
    { id: "b>parse", from: "b", to: "parse", type: "text" },
    { id: "parse>count", from: "parse", to: "count", type: "text" },
  ],
  strokes: [],
};

const GATE_GRAPH: WorkflowGraph = {
  nodes: [
    { id: "start", kind: "trigger", at: { x: 0, y: 0 }, fields: { trigger: "manual" } },
    { id: "gate", kind: "approval", at: { x: 300, y: 0 }, fields: { question: "Send it?" } },
    { id: "send", kind: "output", at: { x: 600, y: 0 }, fields: { target: "notify" } },
  ],
  edges: [
    { id: "start>gate", from: "start", to: "gate", type: "text" },
    { id: "gate>send", from: "gate", to: "send", type: "text" },
  ],
  strokes: [],
};

const directory = await mkdtemp(join(tmpdir(), "openbot-workflow-join-"));
let database = new OpenBotDatabase(directory);
let service: WorkflowsHandle | null = null;
let generations = 0;

async function open() {
  database = new OpenBotDatabase(directory);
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
      generateText: (request) => {
        if (request.prompt.includes("Count the jobs")) {
          report.joinPrompts.push(request.prompt);
          return Effect.succeed("Counted");
        }
        if (request.prompt.includes("Parse board B")) return Effect.succeed("Parsed B");
        return ++generations === 1 ? Effect.fail({ message: BOARD_ERROR }) : Effect.succeed("Board B: 2 jobs");
      },
      notify: (notice) => {
        if (notice.kind === "output") report.outputs.push(notice.text);
      },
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

async function waiting(workflows: WorkflowsHandle, runId: string): Promise<WorkflowStep> {
  const deadline = Date.now() + WAIT_MS;
  for (;;) {
    const step = (await runCauseEffect(workflows.run(runId))).steps.find((each) => each.status === "approval");
    if (step) return step;
    if (Date.now() > deadline) throw new Error("No step waits for a decision.");
    await new Promise((done) => setImmediate(done));
  }
}

async function settled(workflows: WorkflowsHandle, runId: string, nodeId: string, attempt: number) {
  const deadline = Date.now() + WAIT_MS;
  for (;;) {
    const step = (await runCauseEffect(workflows.run(runId))).steps.find(
      (each) => each.nodeId === nodeId && each.attempt === attempt,
    );
    if (step && step.status !== "running") return step;
    if (Date.now() > deadline) throw new Error(`${nodeId} attempt ${attempt} did not end.`);
    await new Promise((done) => setImmediate(done));
  }
}

async function ended(workflows: WorkflowsHandle, runId: string): Promise<string> {
  const deadline = Date.now() + WAIT_MS;
  for (;;) {
    const status = (await runCauseEffect(workflows.run(runId))).run.status;
    if (status !== "running" && status !== "approval" && status !== "stopping") return status;
    if (Date.now() > deadline) throw new Error(`The run is still ${status}.`);
    await new Promise((done) => setImmediate(done));
  }
}

const inputOf = (step: WorkflowStep) => new WorkflowRunStore({ database }).step(step.id)?.input;
const attempts = async (workflows: WorkflowsHandle, runId: string) =>
  (await runCauseEffect(workflows.run(runId))).steps.map((each) => `${each.nodeId}:${each.attempt}:${each.status}`);

try {
  let workflows = await open();
  const created = await runCauseEffect(workflows.create({ title: "Job search" }));
  const workflowId = created.summary.id;
  const saved = await runCauseEffect(workflows.saveGraph({ workflowId, baseRevision: created.revision, graph: GRAPH }));
  check("a graph with two joins saves", saved.ok, saved);

  const run = (await runCauseEffect(workflows.startRun({ workflowId, requestId: "join-1" }))).run;
  let step = await waiting(workflows, run.id);
  const steps = (await runCauseEffect(workflows.run(run.id))).steps;
  const failed = steps.find((each) => each.nodeId === "b");
  check(
    "the join starts only after every branch ends",
    step.nodeId === "join" && failed?.status === "failed" && failed.error === BOARD_ERROR,
    await attempts(workflows, run.id),
  );
  report.inputs.firstJoin = inputOf(step);
  const count = await settled(workflows, run.id, "count", 1);
  report.inputs.firstCount = inputOf(count);
  check(
    "a model join keeps the place of the failed branch and of the step after it, with the error redacted",
    count.status === "done" &&
      inputOf(count) ===
        `Input 1:\n\nBoard A: 3 jobs\n\nInput 2:\n\nNo answer: this step failed. Error: ${SAFE_ERROR}\n\nInput 3:\n\nBoard C: 1 job\n\nInput 4:\n\nNo answer: a step before this one failed. Error: ${SAFE_ERROR}` &&
      report.joinPrompts.length === 1 &&
      report.joinPrompts[0]?.includes(`No answer: this step failed. Error: ${SAFE_ERROR}`) === true &&
      !report.joinPrompts[0]?.includes("abcdefghijklmnop"),
    { input: inputOf(count), prompts: report.joinPrompts },
  );
  check("an approval join gets only the answers", inputOf(step) === ANSWERS, inputOf(step));
  check(
    "an output after the branches posts only the answers",
    report.outputs.length === 1 && report.outputs[0] === ANSWERS,
    report.outputs,
  );

  await runCauseEffect(workflows.decide({ stepId: step.id, approved: true }));
  check("a run with a failed branch ends as failed", (await ended(workflows, run.id)) === "failed");
  check(
    "an output after the approval posts only the answers",
    report.outputs.length === 2 && report.outputs[1] === ANSWERS,
    report.outputs,
  );

  if (!failed) throw new Error("The failed branch has no step.");
  await runCauseEffect(workflows.retryStep({ stepId: failed.id, requestId: "join-retry-1" }));
  step = await waiting(workflows, run.id);
  await settled(workflows, run.id, "count", 2);
  report.inputs.secondJoin = inputOf(step);
  check(
    "after a retry, the joins run again with every answer",
    step.nodeId === "join" &&
      step.attempt === 2 &&
      inputOf(step) === ALL_ANSWERS &&
      report.joinPrompts.length === 2 &&
      report.joinPrompts[1]?.includes(`${ALL_ANSWERS}\n\nInput 4:\n\nParsed B`) === true &&
      !report.joinPrompts[1]?.includes("No answer"),
    { input: inputOf(step), prompts: report.joinPrompts },
  );
  const retried = await attempts(workflows, run.id);
  check(
    "a retry runs only the failed branch and the steps after it",
    [
      "a:1:done",
      "c:1:done",
      "b:1:failed",
      "b:2:done",
      "parse:2:done",
      "count:2:done",
      "join:2:approval",
      "post:2:done",
    ].every((each) => retried.includes(each)) &&
      !retried.some((each) => each.startsWith("a:2") || each.startsWith("c:2")),
    retried,
  );

  await close();
  workflows = await open();
  const kept = await attempts(workflows, run.id);
  check("a restart keeps the steps of every branch", kept.join() === retried.join(), { kept, retried });
  step = await waiting(workflows, run.id);
  check("after a restart, the join still waits for its decision", step.nodeId === "join" && step.attempt === 2, step);
  await runCauseEffect(workflows.decide({ stepId: step.id, approved: true }));
  check("the run ends as done", (await ended(workflows, run.id)) === "done");
  check(
    "no branch runs again after the restart",
    generations === 2 && report.joinPrompts.length === 2 && report.outputs.at(-1) === ALL_ANSWERS,
    { generations, prompts: report.joinPrompts.length, outputs: report.outputs },
  );

  const gated = await runCauseEffect(workflows.create({ title: "Approval gate" }));
  const gatedId = gated.summary.id;
  const gateSaved = await runCauseEffect(
    workflows.saveGraph({ workflowId: gatedId, baseRevision: gated.revision, graph: GATE_GRAPH }),
  );
  check("a graph with an approval before an output saves", gateSaved.ok, gateSaved);
  const approvedRun = (await runCauseEffect(workflows.startRun({ workflowId: gatedId, requestId: "gate-1" }, "Case A")))
    .run;
  step = await waiting(workflows, approvedRun.id);
  await runCauseEffect(workflows.decide({ stepId: step.id, approved: true }));
  check(
    "a person's approval sends the output",
    (await ended(workflows, approvedRun.id)) === "done" && report.outputs.at(-1) === "Case A",
    report.outputs,
  );
  const sent = report.outputs.length;
  const waitingRun = (await runCauseEffect(workflows.startRun({ workflowId: gatedId, requestId: "gate-2" }, "Case A")))
    .run;
  await waiting(workflows, waitingRun.id);
  const fromOutput = (
    await runCauseEffect(workflows.startRun({ workflowId: gatedId, requestId: "gate-3", fromNodeId: "send" }))
  ).run;
  step = await waiting(workflows, fromOutput.id);
  const fromSteps = await attempts(workflows, fromOutput.id);
  check(
    "a run from the output asks for the approval again and sends nothing, also after an earlier approval of the same input",
    step.nodeId === "gate" &&
      inputOf(step) === "Case A" &&
      fromSteps.includes("start:1:done") &&
      !fromSteps.some((each) => each.startsWith("send:")) &&
      report.outputs.length === sent,
    { fromSteps, outputs: report.outputs },
  );
  const alone = await runCauseEffect(
    workflows.runStep({ workflowId: gatedId, nodeId: "send", requestId: "gate-alone" }),
  ).then(
    (solo) => ({ refused: false, detail: solo.status }),
    (error: unknown) => ({ refused: true, detail: error instanceof Error ? error.message : String(error) }),
  );
  check(
    "a run of only the output after an approval is refused and sends nothing",
    alone.refused &&
      String(alone.detail).includes(sourceText("error.workflow.afterApproval")) &&
      report.outputs.length === sent,
    alone,
  );
  await runCauseEffect(workflows.decide({ stepId: step.id, approved: true }));
  check(
    "the person's new approval sends the output",
    (await ended(workflows, fromOutput.id)) === "done" && report.outputs.length === sent + 1,
    report.outputs,
  );
  await runCauseEffect(workflows.stopRun(waitingRun.id));
  const loopBack: WorkflowGraph = {
    ...GATE_GRAPH,
    nodes: [...GATE_GRAPH.nodes, { id: "draft", kind: "prompt", at: { x: 150, y: 200 }, fields: { text: "Draft" } }],
    edges: [
      { id: "start>draft", from: "start", to: "draft", type: "text" },
      { id: "draft>gate", from: "draft", to: "gate", type: "text" },
      { id: "gate>send", from: "gate", to: "send", type: "text" },
      { id: "send>draft", from: "send", to: "draft", type: "text" },
    ],
  };
  check(
    "a step before the approval in a loop still runs alone; the step after it does not",
    !workflowReadsApproval(loopBack, "draft") && workflowReadsApproval(loopBack, "send"),
    [...workflowLoopEdges(loopBack.nodes, loopBack.edges)],
  );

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
