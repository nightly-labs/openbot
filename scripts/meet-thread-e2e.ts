import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { chromium, type Page } from "playwright-core";

const output = resolve(import.meta.dirname, "../.openbot-build/meet-thread-e2e");
const storybook = process.argv.find((arg) => arg.startsWith("--storybook="))?.slice("--storybook=".length);
assert.ok(storybook, "Pass --storybook=<url> with the URL that bun run storybook reports.");
const story = (name: string) => new URL(`iframe.html?id=conversation-${name}&viewMode=story`, `${storybook}/`).href;
const cases: string[] = [];
const agentId = "chief";
const followUp = "Please add the date to the heading.";

async function meetingTask(page: Page) {
  return page.evaluate(async (id) => {
    const agent = window.openbot.agent;
    const { tasks } = await agent.listTasks(id);
    const meeting = tasks.find((task) => task.title.startsWith("Google Meet"));
    if (meeting) return meeting;
    const last = tasks.at(-1);
    if (!last) throw new Error("Missing meeting work");
    const page = await agent.listArchivedTasks({
      agentId: id,
      before: { updatedAt: last.updatedAt, threadId: last.threadId },
    });
    const older = page.tasks.find((task) => task.title.startsWith("Google Meet"));
    if (!older) throw new Error("Missing archived meeting work");
    return older;
  }, agentId);
}

async function capture(page: Page, filename: string) {
  await page.mouse.move(0, 0);
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await page.screenshot({ path: resolve(output, filename), animations: "disabled" });
}

async function checkThread(page: Page, live: boolean) {
  const name = live ? "live-meeting" : "older-archived-meeting";
  await page.goto(story(`agent-threads--${name}`));
  const card = page.getByRole("button", { name: /Google Meet transcript/ });
  const entry = page.getByRole("button", { name: /^Meeting thread/ });
  const mainTab = page.getByRole("button", { name: "Open main chat", exact: true });
  const thread = page.getByRole("region", { name: /^Thread Google Meet/ });
  const tab = page.getByRole("tab", { name: /Meet ·/ });
  const active = page.getByRole("textbox", { name: "Message Chief in this thread" });
  const saved = page.getByRole("textbox", { name: "Send a message to restore this thread" });
  const main = page.getByRole("textbox", { name: "Message Chief", exact: true });
  const open = async (captureTranscript = false) => {
    await card.click({ timeout: 120_000 });
    await entry.waitFor();
    assert.equal(
      await page
        .getByRole("button", { name: /Share in Meet|Keep private|Publish and send link|Send existing link/u })
        .count(),
      0,
    );
    if (captureTranscript) await capture(page, "live-transcript.png");
    await entry.click();
    await thread.getByRole("article", { name: "Message from Alex" }).getByText("Chief, make a launch note.").waitFor();
    await thread.getByText("The launch note is ready.").waitFor();
    assert.equal(await page.getByRole("button", { name: "Google Meet transcript", exact: true }).count(), 0);
    await thread.getByRole("button", { name: "Preview Launch.txt" }).waitFor();
  };
  await open(live);
  const task = await meetingTask(page);
  if (live) {
    await active.waitFor();
    await capture(page, "live-thread.png");
    assert.equal(task.state, "idle");
    assert.equal(task.liveMeeting, true);
    await tab.click({ button: "right" });
    for (const name of ["Archive", "Delete"]) {
      const item = page.getByRole("menuitem", { name, exact: true });
      await item.waitFor();
      assert(await item.isDisabled());
    }
    await page.getByRole("menuitem", { name: "Close tab", exact: true }).click();
    await main.waitFor();
    assert.equal((await meetingTask(page)).liveMeeting, true);
    await open();
    await active.waitFor();
    cases.push("Close tab keeps the meeting thread live. Archive and Delete are disabled.");
    await page.evaluate((input) => window.openbot.agent.closeTask(input), { agentId, taskId: task.id });
    await main.waitFor();
    await tab.waitFor({ state: "detached" });
    await open();
    await saved.waitFor();
    await tab.press("Delete");
    await main.waitFor();
    await open();
    await saved.waitFor();
    assert.equal((await meetingTask(page)).state, "closed");
    cases.push(
      "The archive event closes the live tab. Opening and closing it from the transcript preserves the archive.",
    );
    await tab.click({ button: "right" });
    await page.getByRole("menuitem", { name: "Restore", exact: true }).click();
    await active.waitFor();
    assert.equal((await meetingTask(page)).state, "idle");
    await tab.click({ button: "right" });
    await page.getByRole("menuitem", { name: "Archive", exact: true }).click();
    await main.waitFor();
    assert.equal((await meetingTask(page)).state, "closed");
    cases.push("The tab menu can restore and archive the same thread.");
    return;
  }
  assert.equal(task.state, "closed");
  await saved.waitFor();
  const first = thread.getByText("Launch note revision 1.", { exact: true });
  if (!(await first.count())) await thread.getByRole("button", { name: "Load older messages" }).click();
  await first.waitFor();
  await thread.getByRole("button", { name: "Preview Launch.txt" }).click();
  await page.getByText("The launch date is Friday.", { exact: false }).first().waitFor();
  await capture(page, "older-preview.png");
  await page.getByRole("tab", { name: "Google Meet transcript" }).click();
  await entry.click();
  await entry.waitFor({ state: "hidden" });
  await mainTab.click();
  await main.waitFor();
  await open();
  await saved.waitFor();
  assert.equal((await meetingTask(page)).state, "closed");
  cases.push(
    "An older thread opens with the correct speaker. Reading the first message and the file keeps it archived.",
  );
  await saved.press("Meta+f");
  const search = page.getByRole("search", { name: "Search conversation" });
  await search.getByLabel("Search messages").fill("launch note revision 1.");
  await search.getByText("1/1", { exact: true }).waitFor();
  await search.getByRole("button", { name: "Close conversation search" }).click();
  const request = thread.getByRole("article", { name: "Message from Alex" });
  await request.hover();
  await request.getByRole("button", { name: "Reply to Alex message" }).click();
  await page.getByText("Quoting Alex from Meet").waitFor();
  await page.getByRole("button", { name: "Cancel reply" }).click();
  assert.equal((await meetingTask(page)).state, "closed");
  cases.push(
    "Search finds the first message. Quoting the speaker and cancelling the reply leaves the archive unchanged.",
  );
  await saved.fill(followUp);
  await saved.press("Enter");
  await active.waitFor();
  await thread.getByText(followUp, { exact: true }).waitFor();
  const restored = await meetingTask(page);
  assert.equal(restored.threadId, task.threadId);
  assert.notEqual(restored.state, "closed");
  const history = await page.evaluate((input) => window.openbot.agent.readTask(input), { agentId, taskId: task.id });
  assert.equal(history.messages.filter((message) => message.author === "user" && message.text === followUp).length, 1);
  cases.push("Sending a message restores the original thread and adds the message once.");
}

async function checkRecovery(page: Page) {
  await page.goto(story("meet-transcript--work-thread"));
  const panel = page.getByRole("complementary", { name: "Google Meet transcript" });
  await panel.getByRole("button", { name: "Meeting thread" }).waitFor({ timeout: 120_000 });
  await panel.getByText(/Check the latest launch plan/u).waitFor();
  await panel.getByRole("button", { name: "Retry", exact: true }).click();
  cases.push("Retry is available for interrupted work. Files open in the thread without a sharing prompt.");
}

mkdirSync(output, { recursive: true });
const browser = await chromium.launch({ channel: "chrome" });
let passed = false;
try {
  for (const live of [true, false]) {
    const page = await browser.newPage({ viewport: { width: live ? 1330 : 960, height: 800 } });
    await checkThread(page, live);
    await page.close();
  }
  await checkRecovery(await browser.newPage());
  passed = true;
} finally {
  await browser.close();
  const report = `${JSON.stringify({ passed, cases }, null, 2)}\n`;
  writeFileSync(resolve(output, "report.json"), report);
  process.stdout.write(report);
}
