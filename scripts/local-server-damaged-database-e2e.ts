import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import type { OpenBotDesktopApi, ServerSummary } from "@openbot/contracts/ipc";
import { en } from "@openbot/i18n";
import { createOpenBotLogger } from "@openbot/logging";
import type { Page } from "playwright-core";
import { assertMutationAllowed, connectToDevApp } from "./dev-automation/cdp-client";
import { readDevInstanceRecords } from "./dev-automation/instance-registry";

declare global {
  interface Window {
    openbot: OpenBotDesktopApi;
  }
}

const OUT = resolve(import.meta.dirname, "../.openbot-build/local-server-damaged-database-e2e");
const NAME = "E2E damaged database";
const START_DEADLINE_MS = 90_000;
const STOPPED_API_URL = "http://127.0.0.1:0";
const RESTART_OBSERVATION_MS = 20_000;
const DAMAGED_TEXT = en["error.remote.localServerDatabaseDamaged"];

interface Step {
  name: string;
  passed: boolean;
  detail?: unknown;
  error?: string;
}

const report: { passed: boolean; steps: Step[]; unverified: string[] } = {
  passed: false,
  steps: [],
  unverified: [
    "A file that SQLite cannot open at all: the check damages one table so that the integrity check fails, which is the same start failure path.",
  ],
};

async function step<T>(name: string, run: () => Promise<T>): Promise<T> {
  process.stdout.write(`- ${name}\n`);
  try {
    const value = await run();
    report.steps.push({ name, passed: true, detail: value });
    return value;
  } catch (error) {
    report.steps.push({ name, passed: false, error: error instanceof Error ? error.message : String(error) });
    throw error;
  }
}

function childPids(entryId: string): number[] {
  const lines = execFileSync("ps", ["-axww", "-o", "pid=,command="], { encoding: "utf8" }).split("\n");
  return lines.flatMap((line) => {
    const match = /^\s*(\d+)\s+(.*)$/.exec(line);
    const userData = match?.[2] ? /--user-data-dir=(.*?\/local-servers\/[^\s/]+)/.exec(match[2])?.[1] : undefined;
    if (!match?.[2] || !userData || /\s--type=/.test(match[2]) || basename(userData) !== entryId) return [];
    return [Number(match[1])];
  });
}

function newChild(before: ReadonlySet<number>): { pid: number; userData: string } {
  const lines = execFileSync("ps", ["-axww", "-o", "pid=,command="], { encoding: "utf8" }).split("\n");
  for (const line of lines) {
    const match = /^\s*(\d+)\s+(.*)$/.exec(line);
    const userData = match?.[2] ? /--user-data-dir=(.*?\/local-servers\/[^\s/]+)/.exec(match[2])?.[1] : undefined;
    if (!match?.[2] || !userData || /\s--type=/.test(match[2])) continue;
    const pid = Number(match[1]);
    if (!before.has(pid)) return { pid, userData };
  }
  throw new Error("No child process started for the new server.");
}

function allChildPids(): Set<number> {
  const lines = execFileSync("ps", ["-axww", "-o", "pid=,command="], { encoding: "utf8" }).split("\n");
  return new Set(
    lines.flatMap((line) => {
      const match = /^\s*(\d+)\s+(.*)$/.exec(line);
      return match?.[2]?.includes("/local-servers/") ? [Number(match[1])] : [];
    }),
  );
}

async function waitForDamagedIssue(page: Page, serverId: string): Promise<ServerSummary> {
  const deadline = Date.now() + START_DEADLINE_MS;
  for (;;) {
    const summary = (await page.evaluate(() => window.openbot.servers.list())).find((item) => item.id === serverId);
    if (summary?.apiUrl === STOPPED_API_URL && summary.state === "offline" && summary.issue?.message === DAMAGED_TEXT)
      return summary;
    assert.ok(
      Date.now() < deadline,
      `${serverId} did not show the damaged database text within ${START_DEADLINE_MS} ms: ${JSON.stringify(summary)}`,
    );
    await new Promise((done) => setTimeout(done, 250));
  }
}

function damageDatabase(userData: string): void {
  const path = join(userData, "openbot.db");
  assert.ok(existsSync(path), `${path} does not exist.`);
  const connection = new DatabaseSync(path, { defensive: false, timeout: 10_000 });
  connection.exec("CREATE TABLE damage_probe (value TEXT); INSERT INTO damage_probe VALUES (NULL)");
  connection.exec("PRAGMA writable_schema = ON");
  connection
    .prepare("UPDATE sqlite_master SET sql = ? WHERE name = 'damage_probe'")
    .run("CREATE TABLE damage_probe (value TEXT NOT NULL)");
  connection.close();
}

function processesOf(userData: string): number[] {
  const lines = execFileSync("ps", ["-axww", "-o", "pid=,command="], { encoding: "utf8" }).split("\n");
  return lines.flatMap((line) => {
    const match = /^\s*(\d+)\s+(.*)$/.exec(line);
    return match?.[2]?.includes(userData) ? [Number(match[1])] : [];
  });
}

function databaseOpen(path: string): boolean {
  try {
    execFileSync("lsof", ["-t", path], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

async function stopUncleanly(pid: number, userData: string): Promise<void> {
  const database = join(userData, "openbot.db");
  process.kill(pid, "SIGKILL");
  const deadline = Date.now() + 4_000;
  while (processesOf(userData).length > 0 || databaseOpen(database)) {
    assert.ok(Date.now() < deadline, `The processes of ${userData} did not stop.`);
    await new Promise((done) => setTimeout(done, 50));
  }
  const wal = `${database}-wal`;
  if (!existsSync(wal)) writeFileSync(wal, "");
}

const instances = readDevInstanceRecords().filter(
  (record) => record.service === "app" && resolve(record.projectRoot) === resolve(process.cwd()),
);
assert.equal(instances.length, 1, "Start one dev app for this worktree first.");
const instance = instances[0];
assert.ok(instance);
assertMutationAllowed({
  command: "local-server-damaged-database-e2e",
  allowMutations: process.argv.includes("--allow-mutations"),
  instanceNamed: true,
  target: instance.instanceId,
});
const logger = createOpenBotLogger("local-server-damaged-database-e2e");
const session = await connectToDevApp(instance.remoteDebuggingPort, logger, {
  expectedRendererPort: instance.rendererPort,
  ownerPid: instance.pid,
});
const page = session.page;
mkdirSync(OUT, { recursive: true });

let createdId: string | null = null;
try {
  const created = await step("Create a server on this computer", async () => {
    const before = allChildPids();
    const summary = await page.evaluate((name) => window.openbot.localServers.create(name), NAME);
    createdId = summary.id;
    const child = newChild(before);
    return { serverId: summary.id, entryId: basename(child.userData), pid: child.pid, userData: child.userData };
  });

  await step("A damaged database shows its cause and stops the automatic restarts", async () => {
    damageDatabase(created.userData);
    await stopUncleanly(created.pid, created.userData);
    const summary = await waitForDamagedIssue(page, created.serverId);
    assert.equal(summary.issue?.reference, "local/database_damaged", JSON.stringify(summary.issue));
    await new Promise((done) => setTimeout(done, RESTART_OBSERVATION_MS));
    const running = childPids(created.entryId);
    assert.deepEqual(running, [], "The app started the server again with a damaged database.");
    return { issue: summary.issue, observedMs: RESTART_OBSERVATION_MS };
  });

  await step("Retry tries once more and shows the same cause", async () => {
    const failure = await page
      .evaluate((id) => window.openbot.servers.retryConnection(id), created.serverId)
      .then(
        () => null,
        (error: unknown) => (error instanceof Error ? error.message : String(error)),
      );
    assert.ok(failure?.includes(DAMAGED_TEXT), `Retry did not fail with the damaged database text: ${failure}`);
    await waitForDamagedIssue(page, created.serverId);
    return { failure };
  });

  await step("Restart server shows the same cause", async () => {
    const failure = await page
      .evaluate((id) => window.openbot.localServers.restart(id), created.serverId)
      .then(
        () => null,
        (error: unknown) => (error instanceof Error ? error.message : String(error)),
      );
    assert.ok(failure?.includes(DAMAGED_TEXT), `Restart did not fail with the damaged database text: ${failure}`);
    return { failure };
  });

  await step("A failed request to the stopped server keeps the cause", async () => {
    const failure = await page
      .evaluate((id) => window.openbot.servers.getPresenceFor(id), created.serverId)
      .then(
        () => null,
        (error: unknown) => (error instanceof Error ? error.message : String(error)),
      );
    assert.ok(failure, "The presence request to the stopped server did not fail.");
    const summary = (await page.evaluate(() => window.openbot.servers.list())).find(
      (item) => item.id === created.serverId,
    );
    assert.equal(summary?.issue?.reference, "local/database_damaged", JSON.stringify(summary?.issue));
    assert.equal(summary?.issue?.message, DAMAGED_TEXT);
    return { failure, issue: summary?.issue };
  });

  await step("The workspace of the server shows the cause", async () => {
    await page.evaluate((id) => window.openbot.servers.select(id), created.serverId);
    await page.getByText(DAMAGED_TEXT).first().waitFor({ timeout: START_DEADLINE_MS });
    await page.screenshot({ path: resolve(OUT, "workspace.png") });
    return { screenshot: resolve(OUT, "workspace.png") };
  });

  await step("The damaged database file stays in place", async () => {
    const path = join(created.userData, "openbot.db");
    assert.ok(existsSync(path), `${path} is gone.`);
    return { path };
  });

  report.passed = true;
} finally {
  const local = (await page.evaluate(() => window.openbot.servers.list()).catch(() => [])).find(
    (item) => item.kind === "local",
  );
  if (local) await page.evaluate((id) => window.openbot.servers.select(id), local.id).catch(() => undefined);
  if (createdId) await page.evaluate((id) => window.openbot.localServers.delete(id), createdId).catch(() => undefined);
  writeFileSync(resolve(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  await session.close();
}
logger.info(`Checked a server on this computer with a damaged database. Wrote ${resolve(OUT, "report.json")}.`);
