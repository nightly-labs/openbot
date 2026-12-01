import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { WORKFLOW_MEDIA_MODELS, type WorkflowGraph, type WorkflowStep } from "@openbot/contracts/ipc";
import { Effect } from "effect";
import { runCauseEffect } from "../src/backend/effect-boundary";
import { OpenBotDatabase } from "../src/backend/openbot-database";
import { WorkflowGitHubStore } from "../src/backend/workflows/workflow-github-store";
import { type StoredWorkflowStep, WorkflowRunStore } from "../src/backend/workflows/workflow-run-store";
import { WorkflowStore } from "../src/backend/workflows/workflow-store";
import { workflowScheduleDueAt } from "../src/backend/workflows/workflow-triggers";
import { createWorkflows, type WorkflowsHandle } from "../src/backend/workflows/workflows";

const OUT = resolve(import.meta.dirname, "../.openbot-build/workflow-step-settings-e2e");
const WAIT_MS = 5_000;
const PHOTO = "0123456789abcdef0123456789abcdef";
const PICTURE = "fedcba9876543210fedcba9876543210";

interface Recorded {
  nodeId: string;
  attempt: number;
  status: string;
  settings: StoredWorkflowStep["settings"];
  sources: StoredWorkflowStep["sources"];
}

interface Report {
  checks: string[];
  prompts: string[];
  pictures: number;
  steps: Record<string, Recorded>;
  passed: boolean;
  failure?: string;
}

const report: Report = { checks: [], prompts: [], pictures: 0, steps: {}, passed: false };
const check = (name: string, ok: boolean, detail?: unknown) => {
  assert.ok(ok, `${name}${detail === undefined ? "" : `: ${JSON.stringify(detail)}`}`);
  report.checks.push(name);
};

function graph(prompt: string): WorkflowGraph {
  return {
    nodes: [
      { id: "brief", kind: "prompt", at: { x: 0, y: 0 }, fields: { text: 'Spring sale 界"\\' } },
      { id: "photo", kind: "asset", at: { x: 0, y: 200 }, fields: { fileId: PHOTO } },
      { id: "tagline", kind: "llm", at: { x: 300, y: 300 }, fields: { prompt: "Write a tagline" } },
      { id: "poster", kind: "image", at: { x: 600, y: 0 }, fields: { media: "image", prompt: "A red bicycle" } },
      {
        id: "title",
        kind: "llm",
        at: { x: 300, y: 0 },
        fields: { provider: "claude", model: "claude-sonnet-5-5", effort: "low", prompt, label: "Title" },
      },
    ],
    edges: [
      { id: "brief>title", from: "brief", to: "title", type: "text" },
      { id: "photo>title", from: "photo", to: "title", type: "file" },
    ],
    strokes: [],
  };
}

function reuseGraph(title: string, titleInput = "brief", system?: string): WorkflowGraph {
  return {
    nodes: [
      { id: "brief", kind: "prompt", at: { x: 0, y: 0 }, fields: { text: "Spring sale" } },
      { id: "other", kind: "prompt", at: { x: 0, y: 200 }, fields: { text: "Summer sale" } },
      { id: "title", kind: "llm", at: { x: 300, y: 0 }, fields: { prompt: title, ...(system ? { system } : {}) } },
      { id: "poster", kind: "image", at: { x: 300, y: 300 }, fields: { media: "image", prompt: "A red bicycle" } },
      { id: "summary", kind: "llm", at: { x: 600, y: 0 }, fields: { prompt: "Sum up the sale" } },
    ],
    edges: [
      { id: "input>title", from: titleInput, to: "title", type: "text" },
      { id: "title>summary", from: "title", to: "summary", type: "text" },
      { id: "poster>summary", from: "poster", to: "summary", type: "image" },
    ],
    strokes: [],
  };
}

const directory = await mkdtemp(join(tmpdir(), "openbot-workflow-step-settings-"));
let database = new OpenBotDatabase(directory);
let service: WorkflowsHandle | null = null;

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
        report.prompts.push(request.prompt);
        return request.prompt.includes("FAIL")
          ? Effect.fail({ message: "The model failed." })
          : Effect.succeed(`Title from ${request.model}`);
      },
      chooseTextModel: (request) =>
        Effect.succeed({
          provider: request.provider ?? "codex",
          model: request.model ?? "gpt-5.5",
          effort: request.effort ?? "medium",
        }),
      generateMedia: () =>
        Effect.sync(() => {
          report.pictures += 1;
          return PICTURE;
        }),
      filePath: (attachmentId) => Effect.succeed(join(directory, `${attachmentId}.png`)),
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

const stored = (step: WorkflowStep) => {
  const found = new WorkflowRunStore({ database }).step(step.id);
  if (!found) throw new Error(`Step ${step.id} is missing.`);
  return found;
};

function remember(name: string, step: StoredWorkflowStep): StoredWorkflowStep {
  report.steps[name] = {
    nodeId: step.nodeId,
    attempt: step.attempt,
    status: step.status,
    settings: step.settings,
    sources: step.sources,
  };
  return step;
}

async function ended(step: WorkflowStep): Promise<StoredWorkflowStep> {
  const deadline = Date.now() + WAIT_MS;
  for (;;) {
    const current = stored(step);
    if (current.status !== "running") return current;
    if (Date.now() > deadline) throw new Error(`${step.nodeId} attempt ${step.attempt} did not end.`);
    await new Promise((done) => setImmediate(done));
  }
}

async function runEnded(workflows: WorkflowsHandle, runId: string) {
  const deadline = Date.now() + WAIT_MS;
  for (;;) {
    const detail = await runCauseEffect(workflows.run(runId));
    if (detail.run.status !== "running" && detail.run.status !== "stopping") return detail;
    if (Date.now() > deadline) throw new Error(`The run is still ${detail.run.status}.`);
    await new Promise((done) => setImmediate(done));
  }
}

async function save(workflows: WorkflowsHandle, workflowId: string, revision: number, prompt: string) {
  const saved = await runCauseEffect(workflows.saveGraph({ workflowId, baseRevision: revision, graph: graph(prompt) }));
  if (!saved.ok) throw new Error("The graph did not save.");
  return saved.revision;
}

const stepOf = (steps: readonly WorkflowStep[], nodeId: string) => {
  const step = steps.find((each) => each.nodeId === nodeId);
  if (!step) throw new Error(`No step for ${nodeId}.`);
  return step;
};

const TITLE_SETTINGS = (prompt: string) => ({
  provider: "claude",
  model: "claude-sonnet-5-5",
  effort: "low",
  prompt,
});

try {
  let workflows = await open();
  const created = await runCauseEffect(workflows.create({ title: "Poster" }));
  const workflowId = created.summary.id;
  let revision = await save(workflows, workflowId, created.revision, "Write a title v1");

  const run = (await runCauseEffect(workflows.startRun({ workflowId, requestId: "settings-run-1" }))).run;
  const first = await runEnded(workflows, run.id);
  const brief = remember("run brief", stored(stepOf(first.steps, "brief")));
  const photo = remember("run photo", stored(stepOf(first.steps, "photo")));
  const title = remember("run title", await ended(stepOf(first.steps, "title")));
  check(
    "a run step keeps the settings it ran with, without the label",
    title.status === "done" && JSON.stringify(title.settings) === JSON.stringify(TITLE_SETTINGS("Write a title v1")),
    title.settings,
  );
  check(
    "a run step keeps the step of each text input and the file of each file input",
    JSON.stringify(title.sources) ===
      JSON.stringify([
        { from: "brief", type: "text", stepId: brief.id, attachmentId: null },
        { from: "photo", type: "file", stepId: photo.id, attachmentId: PHOTO },
      ]),
    title.sources,
  );
  check(
    "a source step keeps its own settings and has no inputs",
    JSON.stringify(brief.settings) === JSON.stringify({ text: 'Spring sale 界"\\' }) &&
      JSON.stringify(photo.settings) === JSON.stringify({ fileId: PHOTO }) &&
      brief.sources?.length === 0,
    { brief: brief.settings, photo: photo.settings },
  );

  const tagline = remember("run tagline", await ended(stepOf(first.steps, "tagline")));
  check(
    "a step with no model keeps the provider, model and effort that answered",
    tagline.status === "done" &&
      JSON.stringify(tagline.settings) ===
        JSON.stringify({ prompt: "Write a tagline", provider: "codex", model: "gpt-5.5", effort: "medium" }),
    tagline.settings,
  );
  const poster = remember("run poster", await ended(stepOf(first.steps, "poster")));
  check(
    "an image step with no model keeps the model, aspect and background that made it",
    poster.status === "done" &&
      poster.output === PICTURE &&
      poster.settings?.model === WORKFLOW_MEDIA_MODELS.find((model) => model.kinds.includes("image"))?.id &&
      poster.settings?.aspect === "1:1" &&
      poster.settings?.background === "solid" &&
      poster.settings?.prompt === "A red bicycle",
    poster.settings,
  );

  revision = await save(workflows, workflowId, revision, "Write a title v2");
  const solo = remember(
    "solo title",
    await ended(await runCauseEffect(workflows.runStep({ workflowId, nodeId: "title", requestId: "settings-solo-1" }))),
  );
  check(
    "a single step keeps the edited settings, and the earlier result keeps its own",
    solo.runId === null &&
      solo.settings?.prompt === "Write a title v2" &&
      stored(title).settings?.prompt === "Write a title v1",
    { solo: solo.settings, run: stored(title).settings },
  );
  check(
    "a single step keeps the done source steps that it read",
    JSON.stringify(solo.sources?.map((source) => source.stepId)) === JSON.stringify([brief.id, photo.id]),
    solo.sources,
  );

  revision = await save(workflows, workflowId, revision, "Write a title FAIL");
  const failed = remember(
    "failed title",
    await ended(await runCauseEffect(workflows.runStep({ workflowId, nodeId: "title", requestId: "settings-solo-2" }))),
  );
  check(
    "a failed step keeps the settings that failed",
    failed.status === "failed" && failed.settings?.prompt === "Write a title FAIL",
  );

  revision = await save(workflows, workflowId, revision, "Write a title v4");
  const retried = remember(
    "retried title",
    await ended(await runCauseEffect(workflows.retryStep({ stepId: failed.id, requestId: "settings-retry" }))),
  );
  check(
    "a retry keeps the settings that it really ran with",
    retried.status === "done" &&
      retried.settings?.prompt === "Write a title v4" &&
      report.prompts.at(-1)?.includes("Write a title v4") === true,
    { settings: retried.settings, prompt: report.prompts.at(-1) },
  );

  const from = (
    await runCauseEffect(workflows.startRun({ workflowId, requestId: "settings-run-2", fromNodeId: "title" }))
  ).run;
  const second = await runEnded(workflows, from.id);
  const reused = remember("reused brief", stored(stepOf(second.steps, "brief")));
  const rerun = remember("rerun title", await ended(stepOf(second.steps, "title")));
  check(
    "a reused step keeps the settings of the step that it copies",
    JSON.stringify(reused.settings) === JSON.stringify(brief.settings) &&
      JSON.stringify(reused.sources) === JSON.stringify(brief.sources),
    reused,
  );
  check(
    "a run from a step reads the reused step",
    rerun.settings?.prompt === "Write a title v4" &&
      rerun.sources?.find((source) => source.from === "brief")?.stepId === reused.id,
    rerun.sources,
  );

  const reuse = await runCauseEffect(workflows.create({ title: "Reuse" }));
  const reuseId = reuse.summary.id;
  let reuseRevision = reuse.revision;
  const saveReuse = async (title: string, titleInput?: string, system?: string) => {
    const saved = await runCauseEffect(
      workflows.saveGraph({
        workflowId: reuseId,
        baseRevision: reuseRevision,
        graph: reuseGraph(title, titleInput, system),
      }),
    );
    if (!saved.ok) throw new Error("The graph did not save.");
    reuseRevision = saved.revision;
  };
  const alone = async (nodeId: string, requestId: string) =>
    ended(await runCauseEffect(workflows.runStep({ workflowId: reuseId, nodeId, requestId })));
  const runFrom = async (fromNodeId: string, requestId: string) =>
    runEnded(
      workflows,
      (await runCauseEffect(workflows.startRun({ workflowId: reuseId, requestId, fromNodeId }))).run.id,
    );
  const titleAsked = (since: number, title: string) =>
    report.prompts.slice(since).some((prompt) => prompt.includes(title));

  await saveReuse("Name the sale v1");
  await runEnded(
    workflows,
    (await runCauseEffect(workflows.startRun({ workflowId: reuseId, requestId: "reuse-run-1" }))).run.id,
  );
  remember("alone title v1", await alone("title", "reuse-alone-title-1"));
  remember("alone poster", await alone("poster", "reuse-alone-poster"));
  let pictures = report.pictures;
  let since = report.prompts.length;
  await runFrom("summary", "reuse-from-1");
  check(
    "a run after unedited single steps reuses their answers and makes no picture again",
    !titleAsked(since, "Name the sale") && report.pictures === pictures,
    { prompts: report.prompts.slice(since), pictures: report.pictures },
  );

  await saveReuse("Name the sale v2");
  since = report.prompts.length;
  await runFrom("summary", "reuse-from-2");
  check(
    "a run after an edited single step runs that step again with the edit",
    titleAsked(since, "Name the sale v2") && report.pictures === pictures,
    { prompts: report.prompts.slice(since), pictures: report.pictures },
  );

  await saveReuse("Name the sale FAIL");
  const failing = await runFrom("title", "reuse-from-fail");
  const failedTitle = stepOf(failing.steps, "title");
  check("the title step fails in a run", failedTitle.status === "failed", failedTitle);
  await saveReuse("Name the sale v3");
  remember(
    "retried title v3",
    await ended(await runCauseEffect(workflows.retryStep({ stepId: failedTitle.id, requestId: "reuse-retry" }))),
  );
  await runEnded(workflows, failing.run.id);
  since = report.prompts.length;
  await runFrom("summary", "reuse-from-3");
  check(
    "a run after an unedited retried step reuses its answer",
    !titleAsked(since, "Name the sale") && report.pictures === pictures,
    { prompts: report.prompts.slice(since), pictures: report.pictures },
  );

  await saveReuse("Name the sale v4");
  since = report.prompts.length;
  await runFrom("summary", "reuse-from-4");
  check(
    "a run after an edited retried step runs that step again with the edit",
    titleAsked(since, "Name the sale v4") && report.pictures === pictures,
    { prompts: report.prompts.slice(since), pictures: report.pictures },
  );

  remember("alone title v4", await alone("title", "reuse-alone-title-2"));
  await saveReuse("Name the sale v4", "other");
  since = report.prompts.length;
  await runFrom("summary", "reuse-from-5");
  check(
    "a run after a single step whose input link changed runs that step again",
    titleAsked(since, "Name the sale v4") &&
      report.prompts.slice(since).some((prompt) => prompt.includes("Summer sale")),
    report.prompts.slice(since),
  );

  await saveReuse("Name the sale v4", "other", "Answer in five words");
  remember("alone title with system", await alone("title", "reuse-alone-title-system"));
  await saveReuse("Name the sale v4", "other");
  since = report.prompts.length;
  await runFrom("summary", "reuse-from-cleared");
  check(
    "a run after a single step whose field was cleared runs that step again",
    titleAsked(since, "Name the sale v4"),
    report.prompts.slice(since),
  );

  const unrecorded = await alone("title", "reuse-alone-title-3");
  database.connection
    .prepare("UPDATE workflow_steps SET settings_json = NULL, sources_json = NULL WHERE step_id = ?")
    .run(unrecorded.id);
  await saveReuse("Name the sale v5", "other");
  pictures = report.pictures;
  since = report.prompts.length;
  await runFrom("summary", "reuse-from-6");
  check(
    "a run after a single step from an older release keeps its answer",
    !titleAsked(since, "Name the sale") && report.pictures === pictures,
    { prompts: report.prompts.slice(since), pictures: report.pictures },
  );

  const chainGraph = (title: string): WorkflowGraph => ({
    nodes: [
      { id: "brief", kind: "prompt", at: { x: 0, y: 0 }, fields: { text: "Autumn sale" } },
      { id: "title", kind: "llm", at: { x: 300, y: 0 }, fields: { prompt: title, provider: "claude", model: title } },
      { id: "summary", kind: "llm", at: { x: 600, y: 0 }, fields: { prompt: "Sum up the chain" } },
      { id: "polish", kind: "llm", at: { x: 900, y: 0 }, fields: { prompt: "Polish the chain" } },
    ],
    edges: [
      { id: "brief>title", from: "brief", to: "title", type: "text" },
      { id: "title>summary", from: "title", to: "summary", type: "text" },
      { id: "summary>polish", from: "summary", to: "polish", type: "text" },
    ],
    strokes: [],
  });
  const chain = await runCauseEffect(workflows.create({ title: "Chain" }));
  const chainId = chain.summary.id;
  const firstChain = await runCauseEffect(
    workflows.saveGraph({ workflowId: chainId, baseRevision: chain.revision, graph: chainGraph("chain-title-v1") }),
  );
  if (!firstChain.ok) throw new Error("The graph did not save.");
  await runEnded(
    workflows,
    (await runCauseEffect(workflows.startRun({ workflowId: chainId, requestId: "chain-run-1" }))).run.id,
  );
  const secondChain = await runCauseEffect(
    workflows.saveGraph({
      workflowId: chainId,
      baseRevision: firstChain.revision,
      graph: chainGraph("chain-title-v2"),
    }),
  );
  if (!secondChain.ok) throw new Error("The graph did not save.");
  await ended(
    await runCauseEffect(workflows.runStep({ workflowId: chainId, nodeId: "title", requestId: "chain-alone" })),
  );
  since = report.prompts.length;
  await runEnded(
    workflows,
    (
      await runCauseEffect(
        workflows.startRun({ workflowId: chainId, requestId: "chain-from-polish", fromNodeId: "polish" }),
      )
    ).run.id,
  );
  const chainPrompts = report.prompts.slice(since);
  check(
    "a run after an edited step that ran alone runs the steps that read its old answer again",
    chainPrompts.some((prompt) => prompt.includes("Sum up the chain") && prompt.includes("chain-title-v2")) &&
      !chainPrompts.some((prompt) => prompt.startsWith("chain-title")),
    chainPrompts,
  );
  since = report.prompts.length;
  await runEnded(
    workflows,
    (
      await runCauseEffect(
        workflows.startRun({ workflowId: chainId, requestId: "chain-from-polish-2", fromNodeId: "polish" }),
      )
    ).run.id,
  );
  check(
    "a second run from the same step reuses the answers that read the newest inputs",
    !report.prompts.slice(since).some((prompt) => prompt.includes("Sum up the chain")),
    report.prompts.slice(since),
  );

  await close();
  workflows = await open();
  check(
    "a restart keeps the settings and inputs of every step",
    JSON.stringify(stored(title).settings) === JSON.stringify(report.steps["run title"]?.settings) &&
      JSON.stringify(stored(rerun).sources) === JSON.stringify(report.steps["rerun title"]?.sources),
  );

  database.connection
    .prepare("UPDATE workflow_steps SET settings_json = NULL, sources_json = NULL WHERE step_id = ?")
    .run(title.id);
  const older = stored(title);
  const detail = await runCauseEffect(workflows.run(run.id));
  check(
    "a step from an older release reads as not recorded, and the run still reads",
    older.settings === null && older.sources === null && detail.steps.some((step) => step.id === title.id),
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
