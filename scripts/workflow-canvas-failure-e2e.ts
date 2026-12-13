import { Database } from "bun:sqlite";
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { createOpenBotLogger } from "@openbot/logging";
import type { Page } from "playwright-core";
import { assertMutationAllowed, connectToDevApp } from "./dev-automation/cdp-client";
import { type DevInstanceRecord, readDevInstanceRecords } from "./dev-automation/instance-registry";

const NAME = "workflow-canvas-failure";
const ROOT = resolve(import.meta.dirname, "..");
const HOST_NAME = "OpenBot Local Dev Host";
const FAILED_TEXT = "This workflow could not open";
const BAD_DATE = "not-a-date";
const WAIT_MS = 60_000;
const logger = createOpenBotLogger(NAME);

const allowMutations = process.argv.includes("--allow-mutations");
const outDir = join(ROOT, ".openbot-build", NAME);

function appInstance(): DevInstanceRecord {
  const found = readDevInstanceRecords().filter(
    (record) => record.service === "app" && resolve(record.projectRoot) === ROOT,
  );
  assert.equal(found.length, 1, "Expected one app instance of this worktree. Start bun run dev.");
  const [record] = found;
  assert.ok(record);
  return record;
}

function appDataDirectory(): string {
  if (process.platform === "darwin") return join(homedir(), "Library", "Application Support");
  if (process.platform === "win32") return process.env.APPDATA ?? join(homedir(), "AppData", "Roaming");
  return process.env.XDG_CONFIG_HOME ?? join(homedir(), ".config");
}

async function connect(record: DevInstanceRecord) {
  assertMutationAllowed({
    command: NAME,
    allowMutations,
    instanceNamed: true,
    target: `${record.service} ${record.instanceId}`,
  });
  return connectToDevApp(record.remoteDebuggingPort, logger, {
    expectedRendererPort: record.rendererPort,
    ownerPid: record.pid,
  });
}

async function seedWorkflow(page: Page, title: string): Promise<string> {
  const created = await page.evaluate((input) => window.openbot.workflows.create(input), {
    title,
    graph: {
      nodes: [
        { id: "start", kind: "trigger" as const, at: { x: 0, y: 0 }, fields: { stepName: "Start" } },
        { id: "check", kind: "approval" as const, at: { x: 360, y: 0 }, fields: { stepName: "Check" } },
      ],
      edges: [{ id: "start-check", from: "start", to: "check", type: "text" as const }],
      strokes: [],
    },
  });
  return created.summary.id;
}

function setNextRunDate(record: DevInstanceRecord, workflowId: string, value: string | null): number {
  const database = new Database(join(appDataDirectory(), record.profile, "openbot.db"));
  try {
    database.run("PRAGMA busy_timeout = 5000");
    return database.run("UPDATE workflow_triggers SET next_due_at = ? WHERE workflow_id = ?", [value, workflowId])
      .changes;
  } finally {
    database.close();
  }
}

async function showWorkflowsPage(page: Page): Promise<void> {
  const serverMenu = page.getByRole("button", { name: /^Open server menu for / });
  if ((await serverMenu.getAttribute("aria-label")) !== `Open server menu for ${HOST_NAME}`) {
    await serverMenu.click();
    await page.getByRole("menuitem", { name: HOST_NAME, exact: true }).click();
    await page.getByRole("button", { name: `Open server menu for ${HOST_NAME}`, exact: true }).waitFor();
  }
  await page.getByRole("navigation", { name: "Pages" }).getByRole("button", { name: "Workflows", exact: true }).click();
}

async function pickWorkflow(page: Page, title: string): Promise<void> {
  const canvas = page.getByRole("main", { name: /^Workflow canvas: / });
  await canvas.or(failedNotice(page)).first().waitFor({ timeout: WAIT_MS });
  if (await failedNotice(page).isVisible()) {
    await failedNotice(page)
      .getByRole("button", { name: /^Open / })
      .click();
  }
  await canvas.waitFor({ timeout: WAIT_MS });
  await canvas.getByRole("button", { name: /^All workflows/ }).click();
  await page.getByRole("menuitem", { name: new RegExp(`^${title}`) }).click();
}

function failedNotice(page: Page) {
  return page.getByRole("alert").filter({ hasText: FAILED_TEXT });
}

async function rememberedLastWorkflows(page: Page): Promise<string[]> {
  return page.evaluate(() =>
    Object.keys(window.localStorage)
      .filter((key) => key.startsWith("openbot:last-workflow:"))
      .map((key) => window.localStorage.getItem(key) ?? ""),
  );
}

const record = appInstance();
const session = await connect(record);
const page = session.page;
const halted: string[] = [];
page.on("console", (message) => {
  if (message.text().includes("REACTIVITY_HALTED")) halted.push(message.text().slice(0, 300));
});
const stamp = Date.now();
const goodTitle = `Canvas failure good ${stamp}`;
const brokenTitle = `Canvas failure broken ${stamp}`;
const created: string[] = [];
try {
  const goodId = await seedWorkflow(page, goodTitle);
  created.push(goodId);
  const brokenId = await seedWorkflow(page, brokenTitle);
  created.push(brokenId);
  const changed = setNextRunDate(record, brokenId, BAD_DATE);
  assert.equal(changed, 1, "The trigger row of the broken workflow was not found.");

  await showWorkflowsPage(page);
  await pickWorkflow(page, goodTitle);
  await page.getByRole("main", { name: `Workflow canvas: ${goodTitle}`, exact: true }).waitFor({ timeout: WAIT_MS });

  await pickWorkflow(page, brokenTitle);
  await failedNotice(page).waitFor({ timeout: WAIT_MS });
  const rememberedAfterFailure = await rememberedLastWorkflows(page);
  await page.getByRole("menu").waitFor({ state: "detached", timeout: WAIT_MS });
  const menusAfterFailure = await page.getByRole("menu").count();
  mkdirSync(outDir, { recursive: true });
  const failedShot = join(outDir, "failed.png");
  await page.screenshot({ path: failedShot });

  await failedNotice(page).getByRole("button", { name: "Try again", exact: true }).click();
  await failedNotice(page).waitFor({ timeout: WAIT_MS });
  const shownAfterRetry = await failedNotice(page).isVisible();

  await failedNotice(page)
    .getByRole("button", { name: `Open ${goodTitle}`, exact: true })
    .click();
  await page.getByRole("main", { name: `Workflow canvas: ${goodTitle}`, exact: true }).waitFor({ timeout: WAIT_MS });
  const noticeAfterOpen = await failedNotice(page).count();

  await page
    .getByRole("tablist", { name: "Open workflows" })
    .getByRole("tab", { name: new RegExp(`^${brokenTitle}`) })
    .click();
  await failedNotice(page).waitFor({ timeout: WAIT_MS });
  const shownFromTab = await failedNotice(page).isVisible();
  await failedNotice(page)
    .getByRole("button", { name: `Open ${goodTitle}`, exact: true })
    .click();
  await page.getByRole("main", { name: `Workflow canvas: ${goodTitle}`, exact: true }).waitFor({ timeout: WAIT_MS });
  const rememberedAfterTab = await rememberedLastWorkflows(page);

  await page
    .getByRole("tablist", { name: "Open workflows" })
    .getByRole("tab", { name: new RegExp(`^${brokenTitle}`) })
    .click();
  await failedNotice(page).waitFor({ timeout: WAIT_MS });
  const repaired = setNextRunDate(record, brokenId, null);
  await failedNotice(page).getByRole("button", { name: "Try again", exact: true }).click();
  await page.getByRole("main", { name: `Workflow canvas: ${brokenTitle}`, exact: true }).waitFor({ timeout: WAIT_MS });
  const openedAfterRepair = (await failedNotice(page).count()) === 0;
  const rememberedAfterRepair = await rememberedLastWorkflows(page);

  await page.getByRole("navigation", { name: "Pages" }).getByRole("button", { name: "Agents", exact: true }).click();
  await page.getByRole("main", { name: /^Workflow canvas: / }).waitFor({ state: "detached", timeout: WAIT_MS });
  const leftWorkflows = (await page.getByRole("main", { name: /^Workflow canvas: / }).count()) === 0;

  const result = {
    goodId,
    brokenId,
    rememberedAfterFailure,
    menusAfterFailure,
    shownAfterRetry,
    shownFromTab,
    rememberedAfterTab,
    repaired,
    openedAfterRepair,
    rememberedAfterRepair,
    noticeAfterOpen,
    leftWorkflows,
    halted,
    failedShot,
  };
  const report = join(outDir, "report.json");
  writeFileSync(report, `${JSON.stringify({ at: new Date().toISOString(), result }, null, 2)}\n`);
  logger.info(`wrote ${report}`);
  assert.ok(!rememberedAfterFailure.includes(brokenId), "The failed workflow stayed the last opened workflow.");
  assert.ok(shownAfterRetry, "Try again did not show the notice again for the same broken workflow.");
  assert.equal(menusAfterFailure, 0, "A menu of the failed canvas stayed open.");
  assert.equal(noticeAfterOpen, 0, "The notice stayed after another workflow opened.");
  assert.ok(shownFromTab, "The tab of the broken workflow did not show the notice.");
  assert.ok(!rememberedAfterTab.includes(brokenId), "The failed workflow became the last opened workflow again.");
  assert.equal(repaired, 1, "The trigger row of the broken workflow was not repaired.");
  assert.ok(openedAfterRepair, "Try again did not open the repaired workflow.");
  assert.ok(rememberedAfterRepair.includes(brokenId), "The repaired workflow did not become the last opened workflow.");
  assert.ok(leftWorkflows, "The window did not leave the Workflows page.");
  assert.deepEqual(halted, [], "The renderer stopped its updates.");
} finally {
  try {
    for (const workflowId of created) await page.evaluate((id) => window.openbot.workflows.delete(id), workflowId);
  } finally {
    await session.close();
  }
}
