import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { createOpenBotLogger } from "@openbot/logging";
import { assertMutationAllowed, connectToDevApp } from "./dev-automation/cdp-client";
import { readDevInstanceRecords } from "./dev-automation/instance-registry";

const filename = process.argv.find((arg) => arg.startsWith("--file="))?.slice(7);
assert.ok(filename, "Pass --file=<workspace file linked in the open Chief chat>.");
const instances = readDevInstanceRecords().filter((record) => resolve(record.projectRoot) === process.cwd());
const results: string[] = [];
for (const service of ["app", "test-client"]) {
  const matches = instances.filter((record) => record.service === service);
  assert.equal(matches.length, 1, "Start one dev:test-client stack for this worktree.");
  const instance = matches[0];
  assert.ok(instance);
  assert.ok(instance.instanceId.startsWith("wt-"));
  assertMutationAllowed({
    command: "joined-file-preview-e2e",
    allowMutations: process.argv.includes("--allow-mutations"),
    instanceNamed: true,
    target: instance.instanceId,
  });
  const session = await connectToDevApp(instance.remoteDebuggingPort, createOpenBotLogger("joined-file-preview-e2e"), {
    expectedRendererPort: instance.rendererPort,
    ownerPid: instance.pid,
  });
  try {
    const page = session.page;
    page.setDefaultTimeout(10_000);
    const local = service === "app";
    const button = (name: string) => page.getByRole("button", { name, exact: true });
    const panel = page.getByRole("complementary", { name: "File preview", exact: true });
    const checkPreview = async (source: string) => {
      const downloads = panel.getByRole("button", { name: "Download file", exact: true });
      await downloads.first().waitFor();
      const unavailable = await panel.getByText(/^(Preview unavailable|File too large to preview)$/u).isVisible();
      assert.equal(await downloads.count(), !local && unavailable ? 2 : 1);
      assert.equal(
        await panel.getByRole("button", { name: "Open externally", exact: true }).isVisible(),
        local && unavailable,
      );
      for (const name of ["Open file externally", "Show file in Finder"]) {
        const action = panel.getByRole("button", { name, exact: true });
        assert.equal(await action.isVisible(), local, `${service} ${source} ${name}`);
      }
      results.push(`${service} ${source}`);
    };
    for (const name of [`Open workspace file ${filename}`, "Open attached file launch-brief.md"]) {
      await button(name).last().click();
      await checkPreview(name);
      await button("Close side panel").click();
      await panel.waitFor({ state: "hidden" });
    }
    const pages = page.getByRole("navigation", { name: "Pages", exact: true });
    await pages.getByRole("button", { name: "Library", exact: true }).click();
    const file = button("launch-brief.md Chief");
    await file.hover();
    await button("More actions for launch-brief.md").click();
    const menu = page.getByRole("menu", { name: "More actions for launch-brief.md" });
    await menu.getByRole("menuitem", { name: "Download", exact: true }).waitFor();
    for (const name of ["Open", "Show in Finder"]) {
      assert.equal(await menu.getByRole("menuitem", { name, exact: true }).isVisible(), local, `${service} ${name}`);
    }
    results.push(`${service} Library menu`);
    await page.keyboard.press("Escape");
    await file.click();
    await checkPreview("Library");
    await page.keyboard.press("Escape");
    await panel.waitFor({ state: "hidden" });
    await pages.getByRole("button", { name: "Agents", exact: true }).click();
  } finally {
    await session.close();
  }
}
const out = resolve(".openbot-build/joined-file-preview-e2e");
await mkdir(out, { recursive: true });
await writeFile(resolve(out, "report.json"), JSON.stringify({ results }, null, 2));
