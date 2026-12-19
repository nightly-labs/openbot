import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { createOpenBotLogger } from "@openbot/logging";
import type { Locator } from "playwright-core";
import { assertMutationAllowed, connectToDevApp } from "./dev-automation/cdp-client";
import { readDevInstanceRecords } from "./dev-automation/instance-registry";

const instance = readDevInstanceRecords().find(
  (record) => record.service === "app" && resolve(record.projectRoot) === resolve(process.cwd()),
);
assert.ok(instance, "Start this checkout's dev app with bun run dev.");
assertMutationAllowed({
  command: "conversation-drop-overlay-e2e",
  allowMutations: process.argv.includes("--allow-mutations"),
  instanceNamed: true,
  target: instance.instanceId,
});
const session = await connectToDevApp(
  instance.remoteDebuggingPort,
  createOpenBotLogger("conversation-drop-overlay-e2e"),
  { expectedRendererPort: instance.rendererPort, ownerPid: instance.pid },
);
const out = resolve(".openbot-build/conversation-drop-overlay-e2e");
mkdirSync(out, { recursive: true });
const file = resolve(out, "dropped.png");
writeFileSync(
  file,
  Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9ZlS8AAAAASUVORK5CYII=", "base64"),
);
const results: string[] = [];
let passed = false;
const page = session.page;
page.setDefaultTimeout(10_000);
const cdp = await page.context().newCDPSession(page);
const overlay = page.locator(".attachment-drop-overlay, .agent-folders-chat-drop");

async function drag(type: "dragEnter" | "dragOver" | "drop" | "dragCancel", point: { x: number; y: number }) {
  await cdp.send("Input.dispatchDragEvent", {
    type,
    ...point,
    data: { items: [], files: [file], dragOperationsMask: 1 },
  });
}

async function setAccess(name: string, access: "full" | "workspace"): Promise<void> {
  await page.evaluate(
    `window.openbot.agent.listAgents("local").then((agents) => {
      const agent = agents.find((entry) => entry.name === ${JSON.stringify(name)});
      return window.openbot.agent.updateAgent({ agentId: agent.id, access: ${JSON.stringify(access)} }, "local");
    })`,
  );
}

async function openAgent(name: string): Promise<Locator> {
  await page
    .getByRole("navigation", { name: "Chat list", exact: true })
    .getByRole("button", { name: new RegExp(`^${name},`, "u") })
    .click();
  const editor = page.getByRole("textbox", { name: `Message ${name}`, exact: true });
  await editor.waitFor();
  return editor;
}

async function checkAgent(expectedOverlay: string, label: string): Promise<void> {
  const editor = await openAgent("Chief");
  const panel = await page.locator("main.conversation-panel").boundingBox();
  const frame = page.locator("main.conversation-panel iframe.message-preview-frame").last();
  await frame.scrollIntoViewIfNeeded();
  const preview = await frame.boundingBox();
  assert.ok(panel && preview);
  const header = { x: panel.x + panel.width / 2, y: 20 };
  const overFrame = { x: preview.x + preview.width / 2, y: preview.y + preview.height / 2 };
  const remove = page.getByRole("button", { name: "Remove dropped.png", exact: true });

  await drag("dragEnter", header);
  await drag("dragOver", header);
  await page.locator(expectedOverlay).waitFor();
  await drag("dragOver", overFrame);
  await drag("dragOver", { x: overFrame.x + 5, y: overFrame.y });
  assert.equal(await overlay.count(), 1);
  await page.screenshot({ path: resolve(out, `${label}-drag.png`) });
  await drag("drop", overFrame);
  await page.screenshot({ path: resolve(out, `${label}-drop.png`) });
  await overlay.waitFor({ state: "detached" });
  await remove.waitFor();
  await remove.click();
  await remove.waitFor({ state: "detached" });
  results.push(`${label}: a drop on a page preview attaches the file and closes the overlay.`);

  await drag("dragEnter", header);
  await drag("dragOver", header);
  await page.locator(expectedOverlay).waitFor();
  await drag("dragOver", { x: panel.x / 2, y: header.y });
  await overlay.waitFor({ state: "detached" });
  await drag("drop", { x: panel.x / 2, y: header.y });
  results.push(`${label}: a drag that leaves the chat closes the overlay.`);

  await drag("dragEnter", header);
  await drag("dragOver", header);
  await page.locator(expectedOverlay).waitFor();
  await drag("dragCancel", header);
  await page.mouse.move(header.x - 10, header.y);
  await page.mouse.move(header.x, header.y);
  await overlay.waitFor({ state: "detached" });
  await editor.fill("Still works");
  assert.equal((await editor.textContent())?.trim(), "Still works");
  await editor.fill("");
  await drag("dragEnter", { x: panel.x / 2, y: header.y });
  await drag("drop", { x: panel.x / 2, y: header.y });
  results.push(`${label}: a drag that ends with no event closes the overlay when the pointer moves.`);
}

try {
  await checkAgent(".attachment-drop-overlay", "full-access");
  await setAccess("Chief", "workspace");
  await checkAgent(".agent-folders-chat-drop", "workspace-access");
  passed = true;
} finally {
  await setAccess("Chief", "full");
  writeFileSync(resolve(out, "report.json"), `${JSON.stringify({ results, passed }, null, 2)}\n`);
  await session.close();
}
process.stdout.write(`${JSON.stringify({ results, passed }, null, 2)}\n`);
