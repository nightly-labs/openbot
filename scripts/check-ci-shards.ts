import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { createOpenBotLogger } from "@openbot/logging";
import { Schema } from "effect";
import { parse } from "yaml";

const WORKFLOW = resolve(import.meta.dirname, "..", ".github/workflows/ci.yml");
const PASS_ACTION = "./.github/actions/ci-pass";
const BUILD_SHARD: Readonly<Record<string, number>> = { api: 1 };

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
    Schema.Struct({
      matrix: Schema.optionalKey(
        Schema.Struct({ shard: Schema.optionalKey(Schema.Union([Schema.Array(Scalar), Schema.String])) }),
      ),
    }),
  ),
  steps: Schema.optionalKey(Schema.Array(Step)),
});
const Workflow = Schema.Struct({ jobs: Schema.Record(Schema.String, Job) });
type WorkflowStep = typeof Step.Type;

type Placement = { job: string; step: string; shard: number; rest: string | undefined };
type Condition =
  | { state: "none"; rest: string | undefined }
  | { state: "valid"; shard: number }
  | { state: "fixable"; shard: number; rest: string | undefined }
  | { state: "invalid" };

const logger = createOpenBotLogger("check-ci-shards");
const fix = process.argv.includes("--fix");

function usesShard(step: WorkflowStep): boolean {
  return [step.if, step.env, step.with].some(
    (part) => part !== undefined && JSON.stringify(part).includes("matrix.shard"),
  );
}

function label(step: WorkflowStep, index: number): string {
  return step.name ?? step.uses ?? `step ${index + 1}`;
}

function shardCount(shards: ReadonlyArray<typeof Scalar.Type> | string): number {
  if (typeof shards !== "string") return shards.length;
  const list = /'\[([0-9, ]+)\]'/.exec(shards)?.[1];
  if (list === undefined) throw new Error(`Could not read the shard list in ${shards}.`);
  return list.split(",").length;
}

function readCondition(value: WorkflowStep["if"]): Condition {
  if (value === undefined) return { state: "none", rest: undefined };
  const text = String(value).trim();
  const inner = text.startsWith("${{") && text.endsWith("}}") ? text.slice(3, -2).trim() : text;
  if (!text.includes("matrix.shard")) return { state: "none", rest: inner };
  const plain = /^matrix\.shard == (\d+) \|\| matrix\.shard == 0$/.exec(text);
  if (plain) return { state: "valid", shard: Number(plain[1]) };
  const wrapped = /^\$\{\{ \((.*)\) && \(matrix\.shard == (\d+) \|\| matrix\.shard == 0\) \}\}$/.exec(text);
  if (wrapped && !(wrapped[1] ?? "").includes("matrix.shard")) return { state: "valid", shard: Number(wrapped[2]) };
  const oldPlain = /^matrix\.shard == (\d+)$/.exec(text);
  if (oldPlain) return { state: "fixable", shard: Number(oldPlain[1]), rest: undefined };
  const oldWrapped = /^\$\{\{ \((.*)\) && matrix\.shard == (\d+) \}\}$/.exec(text);
  if (oldWrapped && !(oldWrapped[1] ?? "").includes("matrix.shard"))
    return { state: "fixable", shard: Number(oldWrapped[2]), rest: oldWrapped[1] ?? "true" };
  return { state: "invalid" };
}

function shardOf(step: WorkflowStep): number | undefined {
  const condition = readCondition(step.if);
  return condition.state === "valid" || condition.state === "fixable" ? condition.shard : undefined;
}

function place(text: string, placements: readonly Placement[]): string {
  const lines = text.split("\n");
  for (const { job, step, shard, rest } of placements) {
    const start = lines.indexOf(`  ${job}:`);
    let end = start + 1;
    while (end < lines.length && !/^ {2}[a-z0-9-]+:$/.test(lines[end] ?? "")) end += 1;
    const at = lines.findIndex((line, index) => index > start && index < end && line === `      - name: ${step}`);
    if (start === -1 || at === -1) throw new Error(`Could not find "${step}" in ${job}.`);
    let next = at + 1;
    while (next < end && !(lines[next] ?? "").startsWith("      - ")) next += 1;
    const condition = lines.findIndex((line, index) => index > at && index < next && line.startsWith("        if: "));
    const term = `matrix.shard == ${shard} || matrix.shard == 0`;
    if (condition === -1 || rest === undefined) {
      if (condition === -1) lines.splice(at + 1, 0, `        if: ${term}`);
      else lines[condition] = `        if: ${term}`;
      continue;
    }
    lines[condition] = `        if: \${{ (${rest}) && (${term}) }}`;
  }
  return lines.join("\n");
}

const text = readFileSync(WORKFLOW, "utf8");
const workflow = Schema.decodeUnknownSync(Workflow)(parse(text));
const problems: string[] = [];
const placements: Placement[] = [];
let sharded = 0;

for (const [id, job] of Object.entries(workflow.jobs)) {
  const shards = job.strategy?.matrix?.shard;
  if (shards === undefined) continue;
  sharded += 1;
  const steps = job.steps ?? [];
  const first = steps.findIndex(usesShard);
  if (first === -1) {
    problems.push(`${id}: no step uses matrix.shard, so each shard runs every step.`);
    continue;
  }
  const load = new Map(Array.from({ length: shardCount(shards) }, (_, index) => [index + 1, 0]));
  for (const step of steps) {
    const shard = shardOf(step);
    if (shard !== undefined) load.set(shard, (load.get(shard) ?? 0) + 1);
  }
  let blockShard: number | undefined;
  steps.forEach((step, index) => {
    if (index < first || step.uses === PASS_ACTION) return;
    const condition = readCondition(step.if);
    if (condition.state === "invalid") {
      problems.push(
        `${id}: "${label(step, index)}" has a shard condition that this check cannot read. Write it as ` +
          '"matrix.shard == <n> || matrix.shard == 0", or as the expression "(<condition>) && (matrix.shard == <n> || matrix.shard == 0)".',
      );
      return;
    }
    if (condition.state === "fixable") {
      blockShard = condition.shard;
      if (fix && step.name !== undefined)
        placements.push({ job: id, step: step.name, shard: condition.shard, rest: condition.rest });
      else
        problems.push(
          `${id}: "${label(step, index)}" has no "|| matrix.shard == 0", so it does not run on ubuntu-latest. ` +
            'Run "bun run check:ci-shards --fix". See docs/ci-runners.md#speed.',
        );
      return;
    }
    if (condition.state === "valid") {
      blockShard = condition.shard;
      return;
    }
    if (usesShard(step)) return;
    const name = label(step, index);
    if (!fix || step.name === undefined) {
      problems.push(
        `${id}: "${name}" runs in every shard. Run "bun run check:ci-shards --fix", or add ` +
          '"matrix.shard == <n> || matrix.shard == 0" to its if:. See docs/ci-runners.md#speed.',
      );
      return;
    }
    if (blockShard === undefined || step.uses === undefined) {
      blockShard =
        BUILD_SHARD[id] ?? [...load.entries()].reduce((best, entry) => (entry[1] < best[1] ? entry : best))[0];
      load.set(blockShard, (load.get(blockShard) ?? 0) + 1);
    }
    placements.push({ job: id, step: step.name, shard: blockShard, rest: condition.rest });
  });
}

if (placements.length > 0) {
  writeFileSync(WORKFLOW, place(text, placements));
  for (const { job, step, shard } of placements) logger.info(`${job}: "${step}" now runs in shard ${shard}.`);
}
if (problems.length > 0) {
  logger.error(`Sharded CI jobs have steps that run in every shard:\n  ${problems.join("\n  ")}`);
  process.exit(1);
}
logger.info(`Checked ${sharded} sharded CI jobs.`);
