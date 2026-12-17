import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { isFilePreviewPageUrl } from "@openbot/contracts/ipc";
import { createOpenBotLogger } from "@openbot/logging";
import { assertMutationAllowed, connectToDevApp } from "./dev-automation/cdp-client";
import { readDevInstanceRecords } from "./dev-automation/instance-registry";

const filename = process.argv.find((argument) => argument.startsWith("--file="))?.slice(7);
assert.ok(filename, "Open a mail with a PDF in the dev app and pass --file=<filename>.");
const instances = readDevInstanceRecords().filter(
  (record) => record.service === "app" && resolve(record.projectRoot) === process.cwd(),
);
assert.equal(instances.length, 1, "Start one dev app for this worktree first.");
const instance = instances[0];
assert.ok(instance);
assertMutationAllowed({
  command: "email-pdf-preview-e2e",
  allowMutations: process.argv.includes("--allow-mutations"),
  instanceNamed: true,
  target: instance.instanceId,
});
const session = await connectToDevApp(instance.remoteDebuggingPort, createOpenBotLogger("email-pdf-preview-e2e"), {
  expectedRendererPort: instance.rendererPort,
  ownerPid: instance.pid,
});
const out = resolve(".openbot-build/email-pdf-preview-e2e");
mkdirSync(out, { recursive: true });
const results: string[] = [];
try {
  const page = session.page;
  page.setDefaultTimeout(15_000);
  const attachments = page.getByRole("list", { name: "Attachments" });
  const preview = attachments.getByRole("button", { name: `Preview ${filename}`, exact: true });
  const save = attachments.getByRole("button", { name: `Save ${filename}`, exact: true });
  const dialog = page.getByRole("dialog", { name: filename, exact: true });
  const open = async () => {
    const [frame] = await Promise.all([
      page.waitForEvent("framenavigated", {
        predicate: (frame) =>
          frame.url().startsWith("chrome-extension:") && isFilePreviewPageUrl(frame.parentFrame()?.url().split("#")[0]),
      }),
      preview.click(),
    ]);
    await dialog.waitFor();
    await frame.getByRole("button", { name: "Toggle sidebar", expanded: false }).waitFor();
    return frame;
  };
  await save.waitFor();
  const first = await open();
  results.push("The PDF opens with the page panel closed.");
  await first.getByRole("button", { name: "Toggle sidebar" }).click();
  await first.getByRole("button", { name: "Toggle sidebar", expanded: true }).waitFor();
  results.push("The page panel opens on request.");
  const firstUrl = first.parentFrame()?.url();
  await dialog.getByRole("button", { name: "Close file preview" }).click();
  await dialog.waitFor({ state: "detached" });
  assert.ok(await save.isEnabled());
  results.push("Save is available after the preview closes.");
  const second = await open();
  assert.notEqual(second.parentFrame()?.url(), firstUrl);
  await page.keyboard.press("Escape");
  await dialog.waitFor({ state: "detached" });
  await preview.waitFor();
  results.push("Reopening gets a new preview. Escape returns to the mail.");
} finally {
  writeFileSync(resolve(out, "report.json"), JSON.stringify({ results, passed: results.length === 4 }, null, 2));
  await session.close();
}
