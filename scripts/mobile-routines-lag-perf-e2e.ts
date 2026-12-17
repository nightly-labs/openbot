import { execFile } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import { type DynamicRecord, isDynamicRecord, isNumber, isString } from "@openbot/contracts/runtime-values";
import { createOpenBotLogger } from "@openbot/logging";
import { connectToDevApp } from "./dev-automation/cdp-client";
import { readDevInstanceRecords, selectDevInstance } from "./dev-automation/instance-registry";
import { ControlChannel } from "./mobile-probe-control";

const ROOT = resolve(import.meta.dirname, "..");
const OUT = join(ROOT, ".openbot-build", "mobile-routines-lag");
const STARTUP_TIMEOUT_MS = 120_000;
const SCHEDULES = ["daily", "weekdays", "weekly"] as const;

const logger = createOpenBotLogger("mobile-routines-lag-perf-e2e");
const cdpLogger = createOpenBotLogger("mobile-routines-lag-perf-e2e:cdp");
const run = promisify(execFile);

function option(name: string): string | null {
  const prefix = `--${name}=`;
  return process.argv.find((arg) => arg.startsWith(prefix))?.slice(prefix.length) || null;
}

function median(values: (number | null | unknown)[]): number | null {
  const known = values.filter(isNumber).sort((a, b) => a - b);
  if (known.length === 0) return null;
  return known[Math.floor((known.length - 1) / 2)] ?? null;
}

function recordAt(record: unknown, keys: string[]): DynamicRecord | null {
  let value = record;
  for (const key of keys) value = isDynamicRecord(value) ? value[key] : undefined;
  return isDynamicRecord(value) ? value : null;
}

function path(record: unknown, keys: string[]): number | null {
  const value = recordAt(record, keys.slice(0, -1))?.[keys.at(-1) ?? ""];
  return isNumber(value) ? value : null;
}

const INTERVAL_MINUTES = [3, 5, 10, 15];
const INTERVAL_START_MS = 90 * 60_000;

function hostSetupExpression(count: number, active: boolean, frequent: boolean): string {
  const now = new Date();
  const time = (offset: number) => {
    const at = new Date(now.getTime() - (2 + (offset % 3)) * 3_600_000);
    return `${String(at.getHours()).padStart(2, "0")}:${String(at.getMinutes()).padStart(2, "0")}`;
  };
  const anchorAt = new Date(now.getTime() + INTERVAL_START_MS).toISOString();
  const schedules = Array.from({ length: count }, (_, index) => {
    if (frequent)
      return { kind: "interval", amount: INTERVAL_MINUTES[index % INTERVAL_MINUTES.length], unit: "minutes", anchorAt };
    const kind = SCHEDULES[index % SCHEDULES.length];
    if (kind === "weekly") return { kind, weekday: (now.getDay() + 3) % 7, time: time(index) };
    return { kind, time: time(index) };
  });
  return `(async () => {
    const api = window.openbot.agent;
    const agents = await api.listAgents();
    if (agents.length === 0) throw new Error("The dev app has no agents.");
    let removed = 0;
    for (const agent of agents) {
      for (const routine of await api.listRoutines(agent.id)) {
        await api.deleteRoutine({ agentId: agent.id, routineId: routine.id });
        removed += 1;
      }
    }
    const schedules = ${JSON.stringify(schedules)};
    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    for (let index = 0; index < schedules.length; index += 1) {
      const agent = agents[index % agents.length];
      await api.createRoutine({
        agentId: agent.id,
        name: "Perf routine " + (index + 1),
        instruction: "Write a short status note.",
        active: ${active},
        timezone,
        schedule: schedules[index],
      });
    }
    return { agents: agents.length, removed, created: schedules.length };
  })()`;
}

async function setUpHost(count: number, active: boolean, frequent: boolean): Promise<DynamicRecord> {
  const selection = selectDevInstance(readDevInstanceRecords(), { projectRoot: ROOT, service: "app" });
  if (selection.kind !== "selected" || selection.match !== "worktree")
    throw new Error("Start the dev app of this worktree with `bun run dev` first.");
  const desktop = selection.record;
  const session = await connectToDevApp(desktop.remoteDebuggingPort, cdpLogger, {
    expectedRendererPort: desktop.rendererPort,
    ownerPid: desktop.pid,
  });
  try {
    const result = await session.page.evaluate(hostSetupExpression(count, active, frequent));
    if (!isDynamicRecord(result)) throw new Error("The desktop did not change the routines.");
    return result;
  } finally {
    await session.close();
  }
}

async function startApp(channel: ControlChannel, relaunch: string | null): Promise<DynamicRecord> {
  const previousBoot = channel.bootAt;
  if (relaunch) await run("/bin/sh", ["-c", relaunch]);
  await channel.waitListed(relaunch ? previousBoot : 0);
  const deadline = Date.now() + STARTUP_TIMEOUT_MS;
  let info = await channel.call("info");
  while (recordAt(info, ["startup"])?.done !== true && Date.now() < deadline) {
    await new Promise((done) => setTimeout(done, 1_000));
    info = await channel.call("info");
  }
  return info;
}

async function measure(channel: ControlChannel, runs: number, settleMs: number) {
  if (settleMs > 0) await new Promise((done) => setTimeout(done, settleMs));
  const idle: DynamicRecord[] = [];
  for (let index = 0; index < 3; index += 1) idle.push(await channel.call("frames.idle", 5_000));
  logger.info(`idle: ${JSON.stringify(idle)}`);
  const drawer: DynamicRecord[] = [];
  for (let index = 0; index < runs; index += 1) drawer.push(await channel.call("drawer.cycle", 5_000, 1_000, true));
  logger.info(`drawer: ${JSON.stringify(drawer)}`);
  const targets = await channel.call("chat.targets");
  const serverId = isString(targets.serverId) ? targets.serverId : "";
  const schedule: DynamicRecord[] = [];
  for (let index = 0; index < Math.min(runs, 3); index += 1)
    schedule.push(await channel.call("routines.open", serverId, 0, true));
  await channel.call("routines.home");
  logger.info(`schedule: ${JSON.stringify(schedule)}`);
  const agents = Array.isArray(targets.agents) ? targets.agents.filter(isString) : [];
  const chats: DynamicRecord[] = [];
  for (let index = 0; index < runs && agents.length > 0; index += 1)
    chats.push(await channel.call("chat.open", "agent", agents[index % agents.length], serverId));
  await channel.call("chat.home");
  logger.info(`chat open: ${JSON.stringify(chats.map((item) => ({ shownMs: item.shownMs, frames: item.frames })))}`);
  const storm = await channel.call("storm", { agents: 10, events: 300, batch: 10 });
  logger.info(`storm: ${JSON.stringify(storm)}`);
  const idleAfter = await channel.call("frames.idle", 5_000);
  return { idle, drawer, schedule, chats, storm, idleAfter };
}

function summarize(startup: DynamicRecord, result: Awaited<ReturnType<typeof measure>>) {
  return {
    startupBlockedMs: path(startup, ["startup", "blockedMs"]),
    startupLongestMs: path(startup, ["startup", "longestMs"]),
    startupLongFrames: path(startup, ["startup", "longFrames"]),
    bootToListMs: startup.bootToListMs,
    idleJsBlockedMs: median(result.idle.map((item) => path(item, ["js", "blockedMs"]))),
    idleUiBlockedMs: median(result.idle.map((item) => path(item, ["ui", "blockedMs"]))),
    drawerOpenJsBlockedMs: median(result.drawer.map((item) => path(item, ["open", "js", "blockedMs"]))),
    drawerOpenJsDroppedFrames: median(result.drawer.map((item) => path(item, ["open", "js", "droppedFrames"]))),
    drawerOpenRequests: median(result.drawer.map((item) => path(item, ["open", "requests"]))),
    drawerOpenJsLongestMs: median(result.drawer.map((item) => path(item, ["open", "js", "longestMs"]))),
    drawerOpenUiBlockedMs: median(result.drawer.map((item) => path(item, ["open", "ui", "blockedMs"]))),
    drawerOpenUiLongestMs: median(result.drawer.map((item) => path(item, ["open", "ui", "longestMs"]))),
    drawerCloseJsBlockedMs: median(result.drawer.map((item) => path(item, ["close", "js", "blockedMs"]))),
    drawerCloseUiBlockedMs: median(result.drawer.map((item) => path(item, ["close", "ui", "blockedMs"]))),
    scheduleShownMs: median(result.schedule.map((item) => item.shownMs)),
    scheduleCompleteMs: median(result.schedule.map((item) => item.completeMs)),
    scheduleBlockedMs: median(result.schedule.map((item) => item.blockedMs)),
    scheduleLongestFrameMs: median(result.schedule.map((item) => item.longestFrameMs)),
    scheduleRequests: median(result.schedule.map((item) => item.requests)),
    chatShownMs: median(result.chats.map((item) => item.shownMs)),
    chatJsBlockedMs: median(result.chats.map((item) => path(item, ["frames", "blockedMs"]))),
    chatJsLongestMs: median(result.chats.map((item) => path(item, ["frames", "longestFrameMs"]))),
    stormTotalMs: result.storm.totalMs,
    stormBlockedMs: result.storm.blockedMs,
    idleAfterJsBlockedMs: path(result.idleAfter, ["js", "blockedMs"]),
  };
}

async function main() {
  const routines = Number(option("routines") ?? "0");
  const setup = !process.argv.includes("--skip-setup");
  if (setup && option("routines") === null)
    throw new Error("Pass --routines=<count>: the setup deletes all agent routines of the dev app first.");
  const active = option("active") === "on";
  const frequent = option("schedule") === "interval";
  const label = option("label") ?? `routines-${routines}-${active ? "on" : "off"}`;
  if (setup) {
    const host = await setUpHost(routines, active, frequent);
    logger.info(`Host routines: ${JSON.stringify(host)}`);
  }
  if (process.argv.includes("--setup-only")) process.exit(0);
  const port = Number(option("control") ?? "0");
  if (!port) throw new Error("Pass --control=<port> and build the app with EXPO_PUBLIC_OPENBOT_WORKLOAD_CONTROL.");
  const runs = Number(option("runs") ?? "5");
  const settleMs = Number(option("settle-ms") ?? "8000");
  mkdirSync(OUT, { recursive: true });
  const channel = await ControlChannel.listen(port);
  logger.info(`Control channel on port ${port}.`);
  const startup = await startApp(channel, option("relaunch"));
  logger.info(`startup: ${JSON.stringify(startup.startup)} bootToListMs=${String(startup.bootToListMs)}`);
  const result = await measure(channel, runs, settleMs);
  channel.close();
  const commit = await run("git", ["rev-parse", "--short", "HEAD"], { cwd: ROOT }).catch(() => null);
  const summary = summarize(startup, result);
  const report = {
    label,
    platform: option("platform"),
    routines,
    active,
    scheduleKind: frequent ? "interval" : "daily",
    createdAt: new Date().toISOString(),
    commit: commit?.stdout.trim() ?? null,
    summary,
    startup,
    ...result,
  };
  const file = join(OUT, `${label}.json`);
  writeFileSync(file, `${JSON.stringify(report, null, 2)}\n`);
  logger.info(`summary: ${JSON.stringify(summary, null, 2)}`);
  logger.info(`Report: ${file}`);
  const baseline = option("baseline");
  if (baseline) {
    const previous = JSON.parse(readFileSync(baseline, "utf8"));
    for (const [key, now] of Object.entries(summary)) {
      const was = isDynamicRecord(previous.summary) ? previous.summary[key] : undefined;
      logger.info(`${key}: ${String(was)} -> ${String(now)}`);
    }
  }
  process.exit(0);
}

main().catch((error: unknown) => {
  logger.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
