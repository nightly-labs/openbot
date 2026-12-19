import assert from "node:assert/strict";
import { translateFor } from "@openbot/i18n";
import { connectChannelE2e, writeReport } from "./channel-e2e-support";

const name = "tasks-page-drafts-e2e";
const session = await connectChannelE2e(name);
const { page } = session;
page.setDefaultTimeout(15_000);
const english = translateFor("en");
const title = `Draft check ${crypto.randomUUID().slice(0, 8)}`;
const agentId = "research";
const tasks = page.locator(".tasks-page");
const panel = page.getByRole("complementary", { name: english("conversation.tasks.panel.label", { title }) });
const editor = panel.getByRole("textbox").first();
const chat = page.getByRole("textbox", {
  name: english("conversation.threads.view.placeholder", { name: "Research" }),
  exact: true,
});
const steps: string[] = [];
const errors: string[] = [];
page.on("pageerror", (error) => errors.push(error.name));

async function openThread() {
  await page
    .getByRole("button", { name: english("app.rail.tasks"), exact: true })
    .first()
    .click();
  await tasks.getByRole("button", { name: new RegExp(`^${title},`) }).click();
  await editor.waitFor();
}

async function openChat() {
  await panel.getByRole("button", { name: english("conversation.tasks.panel.openInChat"), exact: true }).click();
  await tasks.waitFor({ state: "detached" });
  await chat.waitFor();
}

let taskId: string | undefined;
try {
  await page.bringToFront();
  const whatsNew = page.getByRole("dialog", { name: english("update.whatsNew.title") });
  if (await whatsNew.isVisible()) await whatsNew.getByRole("button", { name: english("update.whatsNew.done") }).click();
  const task = await page.evaluate((input) => window.openbot.agent.branchTask(input), {
    agentId,
    taskId: null,
    messageId: "research-assistant",
    requestId: crypto.randomUUID(),
  });
  taskId = task.id;
  await page.evaluate((input) => window.openbot.agent.renameTask(input), { agentId, taskId, title });
  await openThread();
  await editor.click();
  await page.keyboard.insertText("Keep this draft");
  await openChat();
  assert.equal(await chat.textContent(), "");
  await chat.click();
  await page.keyboard.insertText("Separate chat draft");
  await openThread();
  assert.equal(await editor.textContent(), "Keep this draft");
  steps.push("Threads restores the unsent text after Open in chat.");
  await editor.click();
  await editor.evaluate((element) => {
    const clipboardData = new DataTransfer();
    clipboardData.items.add(new File(["test"], "draft.txt", { type: "text/plain" }));
    element.dispatchEvent(new ClipboardEvent("paste", { bubbles: true, cancelable: true, clipboardData }));
  });
  const file = editor.locator('[data-attachment-reference-name="draft.txt"]');
  await file.waitFor();
  await openChat();
  assert.equal(await chat.textContent(), "Separate chat draft");
  await chat.fill("");
  await openThread();
  await file.waitFor();
  assert.ok((await editor.textContent())?.includes("Keep this draft"));
  steps.push("Chat keeps separate text. Threads restores the file with the text.");
  await editor.fill("");
  const remove = panel.getByRole("button", { name: english("composer.attachment.remove", { name: "draft.txt" }) });
  await remove.click();
  await remove.waitFor({ state: "detached" });
  await openChat();
  assert.equal(await chat.textContent(), "");
  await openThread();
  assert.equal(await editor.textContent(), "");
  assert.equal(await remove.count(), 0);
  assert.equal(await file.count(), 0);
  steps.push("Cleared text and removed files stay out of both views.");
  assert.deepEqual(errors, []);
} finally {
  if (taskId) await page.evaluate((input) => window.openbot.agent.deleteTask(input), { agentId, taskId });
  writeReport(name, { steps, errors, passed: steps.length === 3 && errors.length === 0 });
  await session.close();
}
