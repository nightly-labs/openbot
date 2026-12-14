import { createReadStream } from "node:fs";
import { createInterface } from "node:readline";
import { AGENT_PROVIDERS } from "@openbot/contracts/agent-providers";
import { Option, Schema } from "effect";

const count = Schema.Int.check(Schema.isGreaterThanOrEqualTo(0));
const metric = Schema.Struct({
  provider: Schema.Literals(AGENT_PROVIDERS),
  platform: Schema.Literals(["darwin", "linux", "win32"]),
  status: Schema.Literals(["completed", "interrupted", "failed"]),
  elapsedMs: Schema.NullOr(count),
  turnMs: count,
  toolMs: count,
  commandMs: count,
  commands: count,
  timedCommands: count,
  stepsLimited: Schema.Boolean,
  modelRequests: Schema.NullOr(count),
  cachedInput: Schema.NullOr(count),
  uncachedInput: Schema.NullOr(count),
  cacheCreation: Schema.NullOr(count),
  costUsd: Schema.NullOr(Schema.Finite.check(Schema.isGreaterThanOrEqualTo(0))),
  costSource: Schema.NullOr(Schema.Literals(["reported", "provider-rate", "estimate", "mixed"])),
});

export type TurnMetric = typeof metric.Type;
const decode = Schema.decodeUnknownOption(Schema.fromJsonString(metric));

export function readTurnMetric(line: string): TurnMetric | null {
  const match = /^\S+ INFO \[provider-turn\] Turn (.+)$/u.exec(line);
  return match?.[1] ? Option.getOrNull(decode(match[1])) : null;
}

function measurement() {
  return { turns: 0, total: 0 };
}

function add(target: ReturnType<typeof measurement>, value: number | null): void {
  if (value === null) return;
  target.turns += 1;
  target.total += value;
}

function group({ provider, platform, status }: TurnMetric) {
  return {
    provider,
    platform,
    status,
    turns: 0,
    turnsWithLimitedSteps: 0,
    elapsedMs: measurement(),
    turnMs: 0,
    toolMs: 0,
    commandMs: 0,
    commands: 0,
    timedCommands: 0,
    modelRequests: measurement(),
    cachedInput: measurement(),
    uncachedInput: measurement(),
    cacheCreation: measurement(),
    costUsd: { reported: measurement(), "provider-rate": measurement(), estimate: measurement(), mixed: measurement() },
  };
}

export async function providerTurnReport(paths: string[]) {
  const groups = new Map<string, ReturnType<typeof group>>();
  for (const path of paths) {
    const lines = createInterface({ input: createReadStream(path), crlfDelay: Number.POSITIVE_INFINITY });
    for await (const line of lines) {
      const turn = readTurnMetric(line);
      if (!turn) continue;
      const key = `${turn.provider}/${turn.platform}/${turn.status}`;
      const entry = groups.get(key) ?? group(turn);
      groups.set(key, entry);
      entry.turns += 1;
      if (turn.stepsLimited) entry.turnsWithLimitedSteps += 1;
      for (const field of ["turnMs", "toolMs", "commandMs", "commands", "timedCommands"] as const)
        entry[field] += turn[field];
      for (const field of ["elapsedMs", "modelRequests", "cachedInput", "uncachedInput", "cacheCreation"] as const)
        add(entry[field], turn[field]);
      if (turn.costSource) add(entry.costUsd[turn.costSource], turn.costUsd);
    }
  }
  return [...groups.values()];
}

if (import.meta.main) {
  const paths = process.argv.slice(2);
  if (!paths.length) throw new Error("Specify one or more OpenBot provider log files.");
  process.stdout.write(`${JSON.stringify(await providerTurnReport(paths), null, 2)}\n`);
}
