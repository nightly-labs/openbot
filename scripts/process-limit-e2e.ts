import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { createOpenBotLogger } from "@openbot/logging";
import { CgroupProcessLimit } from "../src/main/server-memory";

const NAME = "process-limit-e2e";
const ROOT = resolve(import.meta.dirname, "..");
const OUT = join(ROOT, ".openbot-build", NAME);
const REAL_LIMIT = 48;
const DEADLINE_MS = 20_000;
const logger = createOpenBotLogger(NAME);

interface CgroupFiles {
  max?: string;
  current?: number;
  hits?: number;
}

function fakeHost(own: string, groups: Record<string, CgroupFiles>) {
  const directory = mkdtempSync(join(tmpdir(), `${NAME}-`));
  const fs = join(directory, "cgroup");
  const ownFile = join(directory, "own-cgroup");
  writeFileSync(ownFile, `0::${own}\n`);
  const write = (path: string, files: CgroupFiles) => {
    const base = join(fs, path);
    mkdirSync(base, { recursive: true });
    if (files.max !== undefined) writeFileSync(join(base, "pids.max"), `${files.max}\n`);
    if (files.current !== undefined) writeFileSync(join(base, "pids.current"), `${files.current}\n`);
    if (files.hits !== undefined) writeFileSync(join(base, "pids.events"), `max ${files.hits}\n`);
  };
  for (const [path, files] of Object.entries(groups)) write(path, files);
  return {
    limit: new CgroupProcessLimit({ cgroupFs: fs, ownCgroupFile: ownFile }),
    set: write,
    remove: () => rmSync(directory, { recursive: true, force: true }),
  };
}

function fakeCases() {
  const results: Record<string, number | null> = {};
  let hits: number | null = null;
  const container = fakeHost("/", { "": { max: "384", current: 40, hits: 5 } });
  hits = container.limit.limitHits();
  results.staleHits = container.limit.reachedLimit(hits);
  container.set("", { max: "384", current: 40, hits: 6 });
  results.freshHit = container.limit.reachedLimit(hits);
  hits = container.limit.limitHits();
  container.set("", { max: "384", current: 380, hits: 6 });
  results.nearLimit = container.limit.reachedLimit(hits);
  container.set("", { max: "384", current: 40, hits: 6 });
  const firstTabHits = container.limit.limitHits();
  container.set("", { max: "384", current: 40, hits: 7 });
  const secondTabHits = container.limit.limitHits();
  results.hitBeforeOtherTabStart = container.limit.reachedLimit(firstTabHits);
  results.otherTabAfterHit = container.limit.reachedLimit(secondTabHits);
  container.remove();

  const small = fakeHost("/", { "": { max: "8", current: 1, hits: 0 } });
  results.smallLimitFarFromLimit = small.limit.reachedLimit(small.limit.limitHits());
  small.remove();

  const service = fakeHost("/system.slice/openbot.service/main", {
    "system.slice": { max: "max", current: 300, hits: 0 },
    "system.slice/openbot.service": { max: "512", current: 100, hits: 0 },
    "system.slice/openbot.service/main": { max: "max", current: 90, hits: 0 },
  });
  hits = service.limit.limitHits();
  service.set("system.slice/openbot.service/main", { max: "max", current: 90, hits: 1 });
  results.hitInChildCgroup = service.limit.reachedLimit(hits);
  hits = service.limit.limitHits();
  service.set("system.slice", { max: "max", current: 300, hits: 4 });
  results.hitAboveLimitingCgroup = service.limit.reachedLimit(hits);
  service.remove();

  const nested = fakeHost("/a/b", { a: { max: "384", current: 10, hits: 0 }, "a/b": { max: "8192", current: 10 } });
  hits = nested.limit.limitHits();
  nested.set("a", { max: "384", current: 10, hits: 1 });
  results.smallestLimit = nested.limit.reachedLimit(hits);
  nested.remove();

  const unlimited = fakeHost("/user.slice", { "user.slice": { max: "max", current: 10, hits: 0 } });
  hits = unlimited.limit.limitHits();
  unlimited.set("user.slice", { max: "max", current: 10, hits: 3 });
  results.noLimit = unlimited.limit.reachedLimit(hits);
  unlimited.remove();

  const missing = new CgroupProcessLimit({ cgroupFs: join(tmpdir(), `${NAME}-missing`), ownCgroupFile: "/missing" });
  hits = missing.limitHits();
  results.noCgroupFiles = missing.reachedLimit(hits);

  assert.equal(results.staleHits, null, "Old limit hits do not name the limit.");
  assert.equal(results.freshHit, 384, "A new limit hit names the limit.");
  assert.equal(results.nearLimit, 384, "A process count at the limit names the limit.");
  assert.equal(results.hitBeforeOtherTabStart, 384, "A hit after a tab start names the limit for that tab.");
  assert.equal(results.otherTabAfterHit, null, "A tab that started after the hit does not name the limit.");
  assert.equal(results.smallLimitFarFromLimit, null, "A small limit far from its count names no limit.");
  assert.equal(results.hitInChildCgroup, 512, "A hit that the child cgroup records names the limit of its parent.");
  assert.equal(results.hitAboveLimitingCgroup, null, "A hit above the limiting cgroup does not name the limit.");
  assert.equal(results.smallestLimit, 384, "The smallest limit of the cgroup and its parents applies.");
  assert.equal(results.noLimit, null, "A cgroup with no limit names no limit.");
  assert.equal(results.noCgroupFiles, null, "No cgroup files name no limit.");
  return results;
}

function userScopesAvailable(): boolean {
  const probe = spawnSync("systemd-run", ["--user", "--scope", "-q", "-p", "TasksMax=64", "true"], {
    stdio: "ignore",
  });
  return probe.status === 0;
}

async function realCgroupCase() {
  if (process.platform !== "linux" || !userScopesAvailable()) return { skipped: "no systemd user scope with TasksMax" };
  const unit = `openbot-${NAME}-${process.pid}`;
  const directory = mkdtempSync(join(tmpdir(), `${NAME}-real-`));
  const ownFile = join(directory, "own-cgroup");
  const child = spawn(
    "systemd-run",
    [
      "--user",
      "--scope",
      "-q",
      `--unit=${unit}`,
      "-p",
      `TasksMax=${REAL_LIMIT}`,
      "sh",
      "-c",
      `sleep 2; i=0; while [ $i -lt ${REAL_LIMIT * 2} ]; do sleep 20 & i=$((i+1)); done; sleep 3`,
    ],
    { stdio: "ignore", detached: true },
  );
  try {
    const deadline = Date.now() + DEADLINE_MS;
    let scope: string | null = null;
    while (scope === null && Date.now() < deadline) {
      const found = spawnSync("systemctl", ["--user", "show", "-P", "ControlGroup", `${unit}.scope`], {
        encoding: "utf8",
      }).stdout.trim();
      scope = found === "" ? null : found;
      if (scope === null) await delay(50);
    }
    assert.ok(scope, "The test scope started.");
    writeFileSync(ownFile, `0::${scope}\n`);
    const limit = new CgroupProcessLimit({ ownCgroupFile: ownFile });
    let hits: number | null = null;
    hits = limit.limitHits();
    const before = limit.reachedLimit(hits);
    let reached: number | null = null;
    while (reached === null && Date.now() < deadline) {
      await delay(100);
      reached = limit.reachedLimit(hits);
    }
    const events = readFileSync(`/sys/fs/cgroup${scope}/pids.events`, "utf8").trim();
    assert.equal(before, null, "The limit is not named before the scope reaches it.");
    assert.equal(reached, REAL_LIMIT, "The limit is named after the scope reaches it.");
    return { scope, before, reached, events };
  } finally {
    spawnSync("systemctl", ["--user", "kill", "--signal=SIGKILL", `${unit}.scope`], { stdio: "ignore" });
    if (child.pid) {
      try {
        process.kill(-child.pid, "SIGKILL");
      } catch {}
    }
    rmSync(directory, { recursive: true, force: true });
  }
}

const report = { fake: fakeCases(), real: await realCgroupCase() };
const file = join(OUT, "report.json");
mkdirSync(dirname(file), { recursive: true });
writeFileSync(file, `${JSON.stringify(report, null, 2)}\n`);
logger.info("Process limit E2E passed.", { report: file });
