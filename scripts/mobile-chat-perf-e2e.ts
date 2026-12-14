import { execFile } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import { type DynamicRecord, isDynamicRecord, isNumber, isString } from "@openbot/contracts/runtime-values";
import { createOpenBotLogger } from "@openbot/logging";
import { ControlChannel } from "./mobile-probe-control";

const ROOT = resolve(import.meta.dirname, "..");
const OUT = join(ROOT, ".openbot-build", "mobile-chat-perf");
const MODEL_URL =
  "https://huggingface.co/csukuangfj/sherpa-onnx-nemo-parakeet-tdt-0.6b-v3-int8/resolve/2bda32ec70b097a55adaa07d9a7173915b43cc78/decoder.int8.onnx";
const MEDIA_NAMES = ["perf-small.png", "perf-medium.png", "perf-large.mp4"];

const logger = createOpenBotLogger("mobile-chat-perf-e2e");
const run = promisify(execFile);

function option(name: string): string | null {
  const prefix = `--${name}=`;
  return process.argv.find((arg) => arg.startsWith(prefix))?.slice(prefix.length) || null;
}

const strings = (value: unknown): string[] => (Array.isArray(value) ? value.filter(isString) : []);

function median(values: (number | null)[]): number | null {
  const known = values.filter(isNumber).sort((a, b) => a - b);
  if (known.length === 0) return null;
  return known[Math.floor((known.length - 1) / 2)] ?? null;
}

async function openAll(channel: ControlChannel, serverId: string, agents: string[], channels: string[]) {
  const results: DynamicRecord[] = [];
  for (const [kind, ids] of [
    ["agent", agents],
    ["channel", channels],
  ] as const) {
    for (const id of ids) {
      const result = await channel.call("chat.open", kind, id, serverId);
      logger.info(`open ${kind} ${id}: ${JSON.stringify(result)}`);
      results.push(result);
    }
  }
  await channel.call("chat.home");
  return results;
}

function summarize(opens: DynamicRecord[]) {
  const shown = opens.map((item) => (isNumber(item.shownMs) ? item.shownMs : null));
  const fresh = opens.map((item) => (isNumber(item.freshMs) ? item.freshMs : null));
  return {
    shownMedianMs: median(shown),
    freshMedianMs: median(fresh),
    notShown: shown.filter((value) => value === null).length,
    fromCache: opens.filter((item) => isNumber(item.cachedRows) && item.cachedRows > 0).length,
    count: opens.length,
  };
}

async function main() {
  const port = Number(option("control") ?? "0");
  if (!port) throw new Error("Pass --control=<port> and build the app with EXPO_PUBLIC_OPENBOT_WORKLOAD_CONTROL.");
  const label = option("label") ?? "current";
  const relaunch = option("relaunch");
  const offline = process.argv.includes("--offline");
  mkdirSync(OUT, { recursive: true });
  const channel = await ControlChannel.listen(port);
  logger.info(`Control channel on port ${port}.`);
  const before = channel.bootAt;
  const launchedAt = Date.now();
  if (relaunch) await run("/bin/sh", ["-c", relaunch]);
  await channel.waitListed(relaunch ? before : 0);
  const listedAfterLaunchMs = relaunch ? Date.now() - launchedAt : null;
  const info = await channel.call("info");
  logger.info(`Listed: ${JSON.stringify({ bootToListMs: info.bootToListMs, listedAfterLaunchMs })}`);
  const targets = await channel.call("chat.targets");
  const serverId = isString(targets.serverId) ? targets.serverId : "";
  const listedAgents = strings(targets.agents);
  const agents = option("agents")?.split(",") ?? [
    ...listedAgents.filter((id) => id.startsWith("scale-")).slice(0, 3),
    ...listedAgents.filter((id) => !id.startsWith("scale-")).slice(0, 2),
  ];
  const channels = (option("channels")?.split(",") ?? strings(targets.channels)).slice(0, 3);
  logger.info(`Targets on ${serverId}: agents ${agents.join(", ")}; channels ${channels.join(", ")}`);
  const settleMs = Number(option("settle-ms") ?? "0");
  if (settleMs > 0) await new Promise((done) => setTimeout(done, settleMs));
  const firstOpens = await openAll(channel, serverId, agents, channels);
  const againOpens = process.argv.includes("--once") ? [] : await openAll(channel, serverId, agents, channels);
  const downloads: DynamicRecord[] = [];
  const modelDownloads: DynamicRecord[] = [];
  let stream: DynamicRecord | null = null;
  if (!offline) {
    const mediaAgent = option("media-agent") ?? "scale-001";
    await channel.call("chat.open", "agent", mediaAgent, serverId);
    const listed = await channel.call("chat.attachments", mediaAgent, serverId);
    const items = Array.isArray(listed.items) ? listed.items.filter(isDynamicRecord) : [];
    for (const name of MEDIA_NAMES) {
      const item = items.find((candidate) => candidate.name === name);
      if (!item || !isString(item.id)) {
        logger.warn(`No attachment named ${name}: ${JSON.stringify(await channel.call("chat.messages", mediaAgent))}`);
        continue;
      }
      const result = await channel.call("chat.download", serverId, item.id);
      logger.info(`download ${name}: ${JSON.stringify(result)}`);
      downloads.push(result);
    }
    await channel.call("chat.home");
    for (const mode of option("platform") === "android" ? ["file"] : ["background", "foreground"]) {
      const result = await channel.call("chat.urlDownload", MODEL_URL, mode);
      logger.info(`model file download (${mode}): ${JSON.stringify(result)}`);
      modelDownloads.push(result);
    }
    const streamAgent = option("stream-agent") ?? "scale-002";
    stream = await channel.call("chat.stream", streamAgent, serverId, 300, 50);
    logger.info(`stream: ${JSON.stringify(stream)}`);
    await channel.call("chat.home");
  }
  const finalTargets = await channel.call("chat.targets");
  channel.close();
  const commit = await run("git", ["rev-parse", "--short", "HEAD"], { cwd: ROOT }).catch(() => null);
  const report = {
    label,
    offline,
    createdAt: new Date().toISOString(),
    commit: commit?.stdout.trim() ?? null,
    bootToListMs: info.bootToListMs ?? null,
    onlineAfterBootMs: finalTargets.onlineAfterBootMs ?? null,
    listedAfterLaunchMs,
    first: { summary: summarize(firstOpens), opens: firstOpens },
    again: { summary: summarize(againOpens), opens: againOpens },
    downloads,
    modelDownloads,
    stream,
  };
  const file = join(OUT, `${label}.json`);
  writeFileSync(file, `${JSON.stringify(report, null, 2)}\n`);
  logger.info(`Report: ${file}`);
  const baseline = option("baseline");
  if (baseline) {
    const previous = JSON.parse(readFileSync(baseline, "utf8"));
    const ratio = (was: unknown, now: unknown) =>
      isNumber(was) && isNumber(now) && now > 0 ? `${(was / now).toFixed(1)}x` : "n/a";
    logger.info(
      `first open shown ${ratio(previous.first?.summary?.shownMedianMs, report.first.summary.shownMedianMs)}, fresh ${ratio(previous.first?.summary?.freshMedianMs, report.first.summary.freshMedianMs)}`,
    );
    for (const download of downloads) {
      const was = (previous.downloads ?? []).find(
        (item: DynamicRecord) => isDynamicRecord(item) && item.name === download.name,
      );
      logger.info(`download ${download.name}: ${ratio(was?.ms, download.ms)} faster`);
    }
  }
  process.exit(0);
}

main().catch((error: unknown) => {
  logger.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
