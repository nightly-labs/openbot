import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { WORKFLOW_STEP_NAME_FIELD } from "@openbot/contracts/ipc";
import { createOpenBotLogger } from "@openbot/logging";
import type { Page } from "playwright-core";
import { assertMutationAllowed, connectToDevApp } from "./dev-automation/cdp-client";
import { type DevInstanceRecord, readDevInstanceRecords } from "./dev-automation/instance-registry";

const NAME = "workflow-step-name-press";
const ROOT = resolve(import.meta.dirname, "..");
const HOST_NAME = "OpenBot Local Dev Host";
const TYPED = "Promo";
const TYPED_ID = "video-typed";
const DRAGGED_ID = "video-dragged";
const DRAG_PX = 120;
const PRESS_HEIGHTS = [0.2, 0.5, 0.8];
const WAIT_MS = 60_000;
const logger = createOpenBotLogger(NAME);

const allowMutations = process.argv.includes("--allow-mutations");
const outDir = join(ROOT, ".openbot-build", NAME);

interface SavedNode {
  at: { x: number; y: number };
  size: unknown;
  stepName: unknown;
}

function appInstance(): DevInstanceRecord {
  const found = readDevInstanceRecords().filter(
    (record) => record.service === "app" && resolve(record.projectRoot) === ROOT,
  );
  assert.equal(found.length, 1, "Expected one app instance of this worktree. Start bun run dev.");
  const [record] = found;
  assert.ok(record);
  return record;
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
  const video = (id: string, x: number) => ({
    id,
    kind: "image" as const,
    at: { x, y: 0 },
    fields: { media: "video", prompt: "A wool-felt robot waves at the camera", aspect: "16:9", duration: 5 },
  });
  const created = await page.evaluate((input) => window.openbot.workflows.create(input), {
    title,
    graph: { nodes: [video(TYPED_ID, 0), video(DRAGGED_ID, 520)], edges: [], strokes: [] },
  });
  return created.summary.id;
}

async function openWorkflow(page: Page, title: string): Promise<void> {
  const serverMenu = page.getByRole("button", { name: /^Open server menu for / });
  if ((await serverMenu.getAttribute("aria-label")) !== `Open server menu for ${HOST_NAME}`) {
    await serverMenu.click();
    await page.getByRole("menuitem", { name: HOST_NAME, exact: true }).click();
    await page.getByRole("button", { name: `Open server menu for ${HOST_NAME}`, exact: true }).waitFor();
  }
  await page.getByRole("navigation", { name: "Pages" }).getByRole("button", { name: "Workflows", exact: true }).click();
  const canvas = page.getByRole("main", { name: /^Workflow canvas: / });
  await canvas.waitFor({ timeout: WAIT_MS });
  await canvas.getByRole("button", { name: /^All workflows/ }).click();
  await page.getByRole("menuitem", { name: new RegExp(`^${title}`) }).click();
  await page.getByRole("main", { name: `Workflow canvas: ${title}`, exact: true }).waitFor({ timeout: WAIT_MS });
}

function nameField(page: Page, id: string) {
  return page.locator(`article[data-node-id="${id}"] input.wfn-step-name`).first();
}

async function nameBox(page: Page, id: string) {
  const field = nameField(page, id);
  await field.waitFor({ timeout: WAIT_MS });
  const box = await field.boundingBox();
  assert.ok(box, `${id}: the step name has no box.`);
  return box;
}

async function pressTargets(page: Page, id: string): Promise<boolean[]> {
  const box = await nameBox(page, id);
  const points = PRESS_HEIGHTS.map((part) => ({ x: box.x + box.width / 2, y: box.y + box.height * part }));
  return page.evaluate(
    ({ points, id }) =>
      points.map(({ x, y }) => {
        const target = document.elementFromPoint(x, y);
        return (
          target instanceof HTMLInputElement &&
          target.matches("input.wfn-step-name") &&
          target.closest("article")?.getAttribute("data-node-id") === id
        );
      }),
    { points, id },
  );
}

async function cornerTargets(page: Page, id: string): Promise<boolean[]> {
  return page.evaluate((id) => {
    const grips = [...document.querySelectorAll<HTMLElement>(`[data-wfn-resize="${id}"]:not([data-side])`)];
    return grips.map((grip) => {
      const box = grip.getBoundingClientRect();
      return document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2) === grip;
    });
  }, id);
}

async function tool(page: Page): Promise<string | null> {
  return page.getByRole("main", { name: /^Workflow canvas: / }).getAttribute("data-tool");
}

interface Expected {
  name: string;
  movedFrom: number;
}

async function savedGraph(page: Page, workflowId: string, expected?: Expected) {
  return page.evaluate(
    async ({ workflowId, field, wait, expected, typedId, draggedId }) => {
      const deadline = Date.now() + wait;
      const read = async () => {
        const detail = await window.openbot.workflows.get(workflowId);
        const nodes: Record<string, SavedNode> = Object.fromEntries(
          detail.graph.nodes.map((node) => [
            node.id,
            { at: node.at, size: node.size ?? null, stepName: node.fields?.[field] ?? null },
          ]),
        );
        return { nodes, strokes: detail.graph.strokes.length };
      };
      let graph = await read();
      while (
        expected &&
        Date.now() < deadline &&
        (graph.nodes[typedId]?.stepName !== expected.name || graph.nodes[draggedId]?.at.x === expected.movedFrom)
      ) {
        await new Promise((resolve) => setTimeout(resolve, 250));
        graph = await read();
      }
      return graph;
    },
    { workflowId, field: WORKFLOW_STEP_NAME_FIELD, wait: WAIT_MS, expected, typedId: TYPED_ID, draggedId: DRAGGED_ID },
  );
}

async function typeIntoUnselectedName(page: Page) {
  await page.keyboard.press("Escape");
  await page.locator(`article[data-node-id="${TYPED_ID}"]:not([data-selected])`).waitFor({ timeout: WAIT_MS });
  const box = await nameBox(page, TYPED_ID);
  await page.mouse.click(box.x + box.width / 2, box.y + box.height * 0.8);
  await page.locator(`article[data-node-id="${TYPED_ID}"][data-selected]`).waitFor({ timeout: WAIT_MS });
  await page.keyboard.type(TYPED);
  const toolAfterTyping = await tool(page);
  const fieldValue = await nameField(page, TYPED_ID).inputValue();
  await page.keyboard.press("Enter");
  return { toolAfterTyping, fieldValue };
}

async function dragByName(page: Page) {
  await page.keyboard.press("Escape");
  const box = await nameBox(page, DRAGGED_ID);
  const start = { x: box.x + box.width / 2, y: box.y + box.height * 0.8 };
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x + DRAG_PX, start.y, { steps: 12 });
  await page.mouse.up();
  return start;
}

async function shortcutStillWorks(page: Page) {
  await page.keyboard.press("Escape");
  await page.keyboard.press("p");
  const pen = await tool(page);
  await page.keyboard.press("v");
  return { pen, back: await tool(page) };
}

const session = await connect(appInstance());
const title = `Step name press ${Date.now()}`;
let workflowId = "";
try {
  workflowId = await seedWorkflow(session.page, title);
  await openWorkflow(session.page, title);
  const before = (await savedGraph(session.page, workflowId)).nodes;
  const typedTargets = await pressTargets(session.page, TYPED_ID);
  const draggedTargets = await pressTargets(session.page, DRAGGED_ID);
  const corners = await cornerTargets(session.page, DRAGGED_ID);
  const typing = await typeIntoUnselectedName(session.page);
  await dragByName(session.page);
  const shortcut = await shortcutStillWorks(session.page);
  const saved = await savedGraph(session.page, workflowId, {
    name: TYPED,
    movedFrom: before[DRAGGED_ID]?.at.x ?? 0,
  });
  const after = saved.nodes;
  const result = {
    workflowId,
    typedTargets,
    draggedTargets,
    corners,
    typing,
    shortcut,
    strokes: saved.strokes,
    savedName: after[TYPED_ID]?.stepName,
    draggedFrom: before[DRAGGED_ID],
    draggedTo: after[DRAGGED_ID],
  };
  mkdirSync(outDir, { recursive: true });
  const report = join(outDir, "report.json");
  writeFileSync(report, `${JSON.stringify({ at: new Date().toISOString(), result }, null, 2)}\n`);
  logger.info(`wrote ${report}`);
  assert.deepEqual(typedTargets, [true, true, true], "A press on the step name reached another element.");
  assert.deepEqual(draggedTargets, [true, true, true], "A press on the step name reached another element.");
  assert.ok(corners.length > 0 && corners.every(Boolean), "A resize corner lost its press area.");
  assert.equal(typing.toolAfterTyping, "select", "Typing into a step name changed the canvas tool.");
  assert.equal(typing.fieldValue, TYPED, "The step name did not get the typed text.");
  assert.equal(result.savedName, TYPED, "The typed step name was not saved.");
  assert.ok(
    (result.draggedTo?.at.x ?? 0) > (result.draggedFrom?.at.x ?? 0),
    "A drag of the step name did not move the step.",
  );
  assert.deepEqual(result.draggedTo?.size, result.draggedFrom?.size, "A drag of the step name resized the step.");
  assert.equal(result.strokes, 0, "The canvas saved an ink stroke.");
  assert.deepEqual(shortcut, { pen: "draw", back: "select" }, "The tool shortcuts stopped working.");
} finally {
  try {
    if (workflowId) await session.page.evaluate((id) => window.openbot.workflows.delete(id), workflowId);
  } finally {
    await session.close();
  }
}
