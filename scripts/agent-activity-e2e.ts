import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { chromium } from "playwright-core";
import { updateStoryArgs } from "./storybook-args";

const out = resolve(import.meta.dirname, "../.openbot-build/agent-activity-e2e");
const storybook = process.argv.find((arg) => arg.startsWith("--storybook="))?.slice("--storybook=".length);
assert.ok(storybook, "Pass --storybook=<url> with the URL that bun run storybook reports.");
const story = "conversation-conversation--thinking";
const turnId = "turn-progress";
const opening = "I will check the files.";
const messages = (thought?: string) => [
  { id: "request", author: "you", kind: "text", time: "10:00", body: "Check the files." },
  {
    id: "thinking",
    turnId,
    author: "agent",
    kind: "thinking",
    itemType: "commentary",
    time: "10:01",
    body: "",
    items: thought ? [opening, thought] : [opening],
    itemIds: thought ? ["turn:narration:1", "rs_1"] : ["turn:narration:1"],
    itemStreaming: thought ? [false, true] : [false],
    streaming: Boolean(thought),
  },
];
const browser = await chromium.launch({ channel: "chrome" });
const report: { passed: boolean; updates: string[] } = { passed: false, updates: [] };
try {
  const page = await browser.newPage();
  const activity = page.getByRole("region", { name: "Current activity" });
  const expectStatus = async (label: string) => {
    await activity.filter({ hasText: label }).waitFor({ timeout: 5000 });
    assert.ok((await activity.innerText()).includes(label));
    report.updates.push(label);
  };
  await page.clock.install();
  await page.goto(`${storybook}/iframe.html?id=${story}&viewMode=story`);
  await activity.waitFor();
  await updateStoryArgs(page, story, { activeTurnId: turnId, responseStyle: "natural", messages: messages() });
  await page.getByText(opening, { exact: true }).first().waitFor();
  await activity.getByRole("button", { name: "Show steps" }).waitFor();
  await expectStatus("Thinking it through…");
  for (const text of ["Checking", "Checking the last file"]) {
    await updateStoryArgs(page, story, { messages: messages(`**${text}**`) });
    await expectStatus(text);
  }
  await activity.getByRole("button", { name: "Show steps" }).click();
  await page.getByRole("region", { name: "Agent steps" }).getByText(opening).waitFor();
  await activity.getByRole("button", { name: "Hide steps" }).click();
  await expectStatus("Checking the last file");
  await page.clock.fastForward(62_000);
  await expectStatus("Waiting for ChatGPT…");
  await updateStoryArgs(page, story, { activityDetail: "Running a command…", activityRunning: true });
  await expectStatus("Running a command…");
  await updateStoryArgs(page, story, { activeTurnId: null, messages: messages(), activityRunning: false });
  await activity.waitFor({ state: "hidden" });
  report.passed = true;
} finally {
  await browser.close();
  mkdirSync(out, { recursive: true });
  writeFileSync(resolve(out, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
}
