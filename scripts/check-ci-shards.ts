import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createOpenBotLogger } from "@openbot/logging";
import { Schema } from "effect";
import { parse } from "yaml";

const WORKFLOW = resolve(import.meta.dirname, "..", ".github/workflows/ci.yml");
const PASS_ACTION = "./.github/actions/ci-pass";

const Scalar = Schema.Union([Schema.String, Schema.Number, Schema.Boolean]);
const Step = Schema.Struct({
  name: Schema.optionalKey(Schema.String),
  uses: Schema.optionalKey(Schema.String),
  if: Schema.optionalKey(Scalar),
  env: Schema.optionalKey(Schema.Record(Schema.String, Scalar)),
  with: Schema.optionalKey(Schema.Record(Schema.String, Scalar)),
});
const Job = Schema.Struct({
  strategy: Schema.optionalKey(
    Schema.Struct({ matrix: Schema.optionalKey(Schema.Struct({ shard: Schema.optionalKey(Schema.Array(Scalar)) })) }),
  ),
  steps: Schema.optionalKey(Schema.Array(Step)),
});
const Workflow = Schema.Struct({ jobs: Schema.Record(Schema.String, Job) });
type WorkflowStep = typeof Step.Type;

const logger = createOpenBotLogger("check-ci-shards");

function usesShard(step: WorkflowStep): boolean {
  return [step.if, step.env, step.with].some(
    (part) => part !== undefined && JSON.stringify(part).includes("matrix.shard"),
  );
}

function label(step: WorkflowStep, index: number): string {
  return step.name ?? step.uses ?? `step ${index + 1}`;
}

const workflow = Schema.decodeUnknownSync(Workflow)(parse(readFileSync(WORKFLOW, "utf8")));
const problems: string[] = [];
let sharded = 0;

for (const [id, job] of Object.entries(workflow.jobs)) {
  if (job.strategy?.matrix?.shard === undefined) continue;
  sharded += 1;
  const steps = job.steps ?? [];
  const first = steps.findIndex(usesShard);
  if (first === -1) {
    problems.push(`${id}: no step uses matrix.shard, so each shard runs every step.`);
    continue;
  }
  steps.forEach((step, index) => {
    if (index < first || usesShard(step) || step.uses === PASS_ACTION) return;
    problems.push(
      `${id}: "${label(step, index)}" runs in every shard. Add "matrix.shard == <n>" to its if:, ` +
        "or end its artifact name in the shard number. See docs/ci-runners.md#speed.",
    );
  });
}

if (problems.length > 0) {
  logger.error(`Sharded CI jobs have steps that run in every shard:\n  ${problems.join("\n  ")}`);
  process.exit(1);
}
logger.info(`Checked ${sharded} sharded CI jobs.`);
