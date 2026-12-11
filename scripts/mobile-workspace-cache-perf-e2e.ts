import { execFile } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import { type DynamicRecord, isDynamicRecord, isNumber } from "@openbot/contracts/runtime-values";
import { createOpenBotLogger } from "@openbot/logging";
import { ControlChannel } from "./mobile-probe-control";

const ROOT = resolve(import.meta.dirname, "..");
const OUT = join(ROOT, ".openbot-build", "mobile-workspace-cache-perf");
const WORKLOADS = ["light", "heavy"] as const;
const MODES = ["full", "change"] as const;

const logger = createOpenBotLogger("mobile-workspace-cache-perf-e2e");
const run = promisify(execFile);

function option(name: string): string | null {
  const prefix = `--${name}=`;
  return process.argv.find((arg) => arg.startsWith(prefix))?.slice(prefix.length) || null;
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor((sorted.length - 1) / 2)] ?? 0;
}

function numberAt(record: unknown, ...path: string[]): number {
  let value: unknown = record;
  for (const key of path) value = isDynamicRecord(value) ? value[key] : undefined;
  return isNumber(value) ? value : 0;
}

const delay = (ms: number) => new Promise((done) => setTimeout(done, ms));

async function boot(channel: ControlChannel, relaunch: string | null) {
  const before = channel.bootAt;
  if (relaunch) await run("/bin/sh", ["-c", relaunch]);
  await channel.waitListed(relaunch ? before : 0);
}

interface ColdStart {
  cacheWaitMs: number;
  sessionToListMs: number;
  startToHostsMs: number;
  startToAgentsMs: number;
  startToListMs: number;
  startToPagesMs: number;
  stages: DynamicRecord;
}

async function coldStart(channel: ControlChannel): Promise<ColdStart> {
  await channel.call("cache.stages", "pages");
  const result = await channel.call("cache.stages", "list");
  const stages = isDynamicRecord(result.stages) ? result.stages : {};
  const from = numberAt(stages, "start");
  const since = (name: string) => (name in stages ? Math.round((numberAt(stages, name) - from) * 10) / 10 : -1);
  const between = (from: string, to: string) =>
    from in stages && to in stages ? numberAt(stages, to) - numberAt(stages, from) : 0;
  const cacheWaitMs =
    between("hosts-asked", "hosts-ready") +
    between("heads-asked", "heads-ready") +
    between("pages-asked", "pages-ready");
  return {
    cacheWaitMs: Math.round(cacheWaitMs * 10) / 10,
    sessionToListMs: Math.round(between("session", "list") * 10) / 10,
    startToHostsMs: since("hosts"),
    startToAgentsMs: since("agents"),
    startToListMs: since("list"),
    startToPagesMs: since("pages"),
    stages,
  };
}

async function main() {
  const port = Number(option("control") ?? "0");
  if (!port)
    throw new Error(
      "Pass --control=<port> and build the app with EXPO_PUBLIC_OPENBOT_WORKLOAD_CONTROL and EXPO_PUBLIC_OPENBOT_WORKLOAD_CONTROL_AT_BOOT=1.",
    );
  const label = option("label") ?? "current";
  const relaunch = option("relaunch");
  const rounds = Number(option("rounds") ?? "7");
  const coldBoots = Number(option("cold-boots") ?? "5");
  const settleMs = Number(option("settle-ms") ?? "4000");
  const startWorkload = option("start-workload") ?? "heavy";
  mkdirSync(OUT, { recursive: true });
  const channel = await ControlChannel.listen(port);
  logger.info(`Control channel on port ${port}.`);

  await boot(channel, relaunch);
  await delay(settleMs);
  logger.info(`Seed: ${JSON.stringify(await channel.call("cache.seedSession", startWorkload))}`);

  const cold: ColdStart[] = [];
  for (let index = 0; index < coldBoots; index += 1) {
    await boot(channel, relaunch);
    const result = await coldStart(channel);
    logger.info(
      `cold start ${index + 1}: cache wait ${result.cacheWaitMs} ms, session to list ${result.sessionToListMs} ms, hosts ${result.startToHostsMs} ms, agents ${result.startToAgentsMs} ms, list ${result.startToListMs} ms, pages ${result.startToPagesMs} ms`,
    );
    cold.push(result);
    await delay(settleMs);
  }

  const breakdowns: Record<string, DynamicRecord> = {};
  for (const workload of WORKLOADS) breakdowns[workload] = await channel.call("cache.breakdown", workload);
  const micro: Record<string, Record<string, DynamicRecord[]>> = {};
  for (const workload of WORKLOADS) {
    await channel.call("cache.clear");
    const kept: Record<string, DynamicRecord[]> = { full: [], change: [], start: [] };
    for (const mode of MODES) {
      for (let index = 0; index < rounds; index += 1) {
        const background = await channel.call("cache.background", workload, mode);
        kept[mode]?.push(background);
        if (mode === "full") kept.start?.push(await channel.call("cache.start"));
      }
    }
    micro[workload] = kept;
    logger.info(
      `${workload}: full write ${median((kept.full ?? []).map((item) => numberAt(item, "write", "ms")))} ms, one chat changed ${median((kept.change ?? []).map((item) => numberAt(item, "write", "ms")))} ms, read ${median((kept.start ?? []).map((item) => numberAt(item, "totalMs")))} ms`,
    );
  }
  channel.close();

  const summaries = {
    coldStart: {
      cacheWaitMs: median(cold.map((item) => item.cacheWaitMs)),
      sessionToListMs: median(cold.map((item) => item.sessionToListMs)),
      startToHostsMs: median(cold.map((item) => item.startToHostsMs)),
      startToAgentsMs: median(cold.map((item) => item.startToAgentsMs)),
      startToListMs: median(cold.map((item) => item.startToListMs)),
      startToPagesMs: median(cold.map((item) => item.startToPagesMs)),
    },
    ...Object.fromEntries(
      Object.entries(micro).map(([name, kept]) => [
        name,
        {
          fullWriteMs: median((kept.full ?? []).map((item) => numberAt(item, "write", "ms"))),
          fullWriteLongestFrameMs: median((kept.full ?? []).map((item) => numberAt(item, "write", "longestFrameMs"))),
          changeWriteMs: median((kept.change ?? []).map((item) => numberAt(item, "write", "ms"))),
          changeWriteLongestFrameMs: median(
            (kept.change ?? []).map((item) => numberAt(item, "write", "longestFrameMs")),
          ),
          readHeadMs: median((kept.start ?? []).map((item) => numberAt(item, "headMs"))),
          readAllMs: median((kept.start ?? []).map((item) => numberAt(item, "totalMs"))),
          readPagesLongestFrameMs: median((kept.start ?? []).map((item) => numberAt(item, "pages", "longestFrameMs"))),
        },
      ]),
    ),
  };
  const commit = await run("git", ["rev-parse", "--short", "HEAD"], { cwd: ROOT }).catch(() => null);
  const report = {
    label,
    platform: option("platform"),
    createdAt: new Date().toISOString(),
    commit: commit?.stdout.trim() ?? null,
    rounds,
    coldBoots,
    summaries,
    cold,
    breakdowns,
    micro,
  };
  const file = join(OUT, `${label}.json`);
  writeFileSync(file, `${JSON.stringify(report, null, 2)}\n`);
  logger.info(`Summary: ${JSON.stringify(summaries)}`);
  logger.info(`Report: ${file}`);
  const baseline = option("baseline");
  if (baseline) {
    const previous = JSON.parse(readFileSync(baseline, "utf8"));
    const ratio = (was: number, now: number) => (now > 0 ? `${(was / now).toFixed(1)}x` : "n/a");
    const compare = (path: string[]) => {
      const was = numberAt(previous.summaries, ...path);
      const now = numberAt(summaries, ...path);
      logger.info(`${path.join(".")}: ${was} -> ${now} ms (${ratio(was, now)})`);
    };
    for (const key of [
      "cacheWaitMs",
      "sessionToListMs",
      "startToHostsMs",
      "startToAgentsMs",
      "startToListMs",
      "startToPagesMs",
    ])
      compare(["coldStart", key]);
    for (const name of WORKLOADS)
      for (const key of ["fullWriteMs", "changeWriteMs", "readHeadMs", "readAllMs"]) compare([name, key]);
  }
  process.exit(0);
}

main().catch((error: unknown) => {
  logger.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
