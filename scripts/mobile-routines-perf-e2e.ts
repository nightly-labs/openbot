import { execFile } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import { type DynamicRecord, isDynamicRecord, isNumber, isString } from "@openbot/contracts/runtime-values";
import { createOpenBotLogger } from "@openbot/logging";
import { ControlChannel } from "./mobile-probe-control";

const ROOT = resolve(import.meta.dirname, "..");
const OUT = join(ROOT, ".openbot-build", "mobile-routines-perf");
const DEFAULT_LATENCIES = [0, 150, 400];
const DEFAULT_PREFETCH_MS = 700;

const logger = createOpenBotLogger("mobile-routines-perf-e2e");
const run = promisify(execFile);

function option(name: string): string | null {
  const prefix = `--${name}=`;
  return process.argv.find((arg) => arg.startsWith(prefix))?.slice(prefix.length) || null;
}

function median(values: (number | null)[]): number | null {
  const known = values.filter(isNumber).sort((a, b) => a - b);
  if (known.length === 0) return null;
  return known[Math.floor((known.length - 1) / 2)] ?? null;
}

function numberOf(record: DynamicRecord, key: string): number | null {
  const value = record[key];
  return isNumber(value) ? value : null;
}

function summarize(opens: DynamicRecord[]) {
  return {
    shownMedianMs: median(opens.map((item) => numberOf(item, "shownMs"))),
    completeMedianMs: median(opens.map((item) => numberOf(item, "completeMs"))),
    requestsMedian: median(opens.map((item) => numberOf(item, "requests"))),
    blockedMedianMs: median(opens.map((item) => numberOf(item, "blockedMs"))),
    longestFrameMedianMs: median(opens.map((item) => numberOf(item, "longestFrameMs"))),
    failed: opens.filter((item) => item.state !== "complete").length,
    count: opens.length,
  };
}

async function main() {
  const port = Number(option("control") ?? "0");
  if (!port) throw new Error("Pass --control=<port> and build the app with EXPO_PUBLIC_OPENBOT_WORKLOAD_CONTROL.");
  const label = option("label") ?? "current";
  const runs = Number(option("runs") ?? "3");
  const latencies = option("latencies")?.split(",").map(Number) ?? DEFAULT_LATENCIES;
  mkdirSync(OUT, { recursive: true });
  const channel = await ControlChannel.listen(port);
  logger.info(`Control channel on port ${port}.`);
  await channel.waitListed(0);
  const targets = await channel.call("chat.targets");
  const serverId = option("server-id") ?? (isString(targets.serverId) ? targets.serverId : "");
  if (!serverId) throw new Error("The app has no active server.");
  const settleMs = Number(option("settle-ms") ?? "3000");
  if (settleMs > 0) await new Promise((done) => setTimeout(done, settleMs));
  const prefetchMs = Number(option("prefetch-ms") ?? String(DEFAULT_PREFETCH_MS));
  const withPrefetch = process.argv.includes("--prefetch");
  const scenarios: {
    latencyMs: number;
    cold: DynamicRecord[];
    warm: DynamicRecord | null;
    prefetched: DynamicRecord[];
  }[] = [];
  for (const latencyMs of latencies) {
    const cold: DynamicRecord[] = [];
    for (let index = 0; index < runs; index += 1) {
      const result = await channel.call("routines.open", serverId, latencyMs, true);
      logger.info(`cold open, ${latencyMs} ms latency: ${JSON.stringify(result)}`);
      cold.push(result);
    }
    const warm = await channel.call("routines.open", serverId, latencyMs, false);
    logger.info(`warm open, ${latencyMs} ms latency: ${JSON.stringify(warm)}`);
    const prefetched: DynamicRecord[] = [];
    for (let index = 0; withPrefetch && index < runs; index += 1) {
      const result = await channel.call("routines.openAfterPrefetch", serverId, latencyMs, prefetchMs);
      logger.info(
        `open ${prefetchMs} ms after the drawer prefetch, ${latencyMs} ms latency: ${JSON.stringify(result)}`,
      );
      prefetched.push(result);
    }
    scenarios.push({ latencyMs, cold, warm, prefetched });
  }
  await channel.call("routines.home");
  channel.close();
  const commit = await run("git", ["rev-parse", "--short", "HEAD"], { cwd: ROOT }).catch(() => null);
  const report = {
    label,
    platform: option("platform"),
    prefetchMs: withPrefetch ? prefetchMs : null,
    createdAt: new Date().toISOString(),
    commit: commit?.stdout.trim() ?? null,
    serverId,
    scenarios: scenarios.map((scenario) => ({
      latencyMs: scenario.latencyMs,
      summary: summarize(scenario.cold),
      prefetchedSummary: withPrefetch ? summarize(scenario.prefetched) : null,
      cold: scenario.cold,
      warm: scenario.warm,
      prefetched: scenario.prefetched,
    })),
  };
  const file = join(OUT, `${label}.json`);
  writeFileSync(file, `${JSON.stringify(report, null, 2)}\n`);
  logger.info(`Report: ${file}`);
  const baseline = option("baseline");
  if (baseline) {
    const previous = JSON.parse(readFileSync(baseline, "utf8"));
    const ratio = (was: unknown, now: unknown) =>
      isNumber(was) && isNumber(now) && now > 0 ? `${(was / now).toFixed(1)}x` : "n/a";
    for (const scenario of report.scenarios) {
      const was = (Array.isArray(previous.scenarios) ? previous.scenarios : []).find(
        (item: unknown) => isDynamicRecord(item) && item.latencyMs === scenario.latencyMs,
      )?.summary;
      logger.info(
        `${scenario.latencyMs} ms latency: shown ${ratio(was?.shownMedianMs, scenario.summary.shownMedianMs)} faster, complete ${ratio(was?.completeMedianMs, scenario.summary.completeMedianMs)} faster, requests ${was?.requestsMedian ?? "n/a"} -> ${scenario.summary.requestsMedian}`,
      );
      if (scenario.prefetchedSummary)
        logger.info(
          `${scenario.latencyMs} ms latency, opened after the drawer prefetch: shown ${ratio(was?.shownMedianMs, scenario.prefetchedSummary.shownMedianMs)} faster`,
        );
    }
  }
  process.exit(0);
}

main().catch((error: unknown) => {
  logger.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
