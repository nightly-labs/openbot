import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { createOpenBotLogger } from "@openbot/logging";
import { assertMutationAllowed, connectToDevApp } from "./dev-automation/cdp-client";
import { readDevInstanceRecords } from "./dev-automation/instance-registry";

const OUT = resolve(import.meta.dirname, "../.openbot-build/marketplace-skills-e2e");
const SKILL = "Change Review";
const TOAST_WAIT = 15_000;

const instances = readDevInstanceRecords().filter(
  (record) => record.service === "app" && resolve(record.projectRoot) === resolve(process.cwd()),
);
assert.equal(instances.length, 1, "Start one dev app for this worktree first.");
const instance = instances[0];
assert.ok(instance);
assertMutationAllowed({
  command: "marketplace-skills-e2e",
  allowMutations: process.argv.includes("--allow-mutations"),
  instanceNamed: true,
  target: instance.instanceId,
});
const logger = createOpenBotLogger("marketplace-skills-e2e");
const session = await connectToDevApp(instance.remoteDebuggingPort, logger, {
  expectedRendererPort: instance.rendererPort,
  ownerPid: instance.pid,
});
const steps: string[] = [];
const consoleErrors: string[] = [];
const added: string[] = [];
const removeExtras = async () => {
  if (!added.length) return;
  await session.page.evaluate(async (names) => {
    const chief = (await window.openbot.agent.listAgents()).find((agent) => agent.name === "Chief");
    if (!chief) throw new Error("Cannot find Chief");
    for (const skill of await window.openbot.skills.listInstalled(chief.id))
      if (names.includes(skill.name))
        await window.openbot.skills.uninstall({ agentId: chief.id, skillId: skill.skillId });
  }, added);
  added.length = 0;
};
try {
  const page = session.page;
  page.on("console", (message) => {
    if (message.type() === "error") consoleErrors.push(message.text().slice(0, 400));
  });
  const rail = page.getByRole("navigation", { name: "Pages", exact: true });
  const marketplace = page.getByRole("region", { name: "Marketplace", exact: true });
  const dialog = page.getByRole("dialog", { name: SKILL, exact: true });
  const toast = (text: string) =>
    page.locator('[data-sonner-toast]:not([data-removed="true"])').filter({ hasText: text });

  const holders = async (enabledOnly = false) =>
    page.evaluate(
      async ({ name, enabledOnly }) => {
        const agents = await window.openbot.agent.listAgents();
        const ids: string[] = [];
        for (const agent of agents) {
          const skills = await window.openbot.skills.listInstalled(agent.id);
          if (skills.some((skill) => skill.name === name && (!enabledOnly || skill.enabled !== false)))
            ids.push(agent.name);
        }
        return ids.sort();
      },
      { name: SKILL, enabledOnly },
    );
  const waitForHolders = async (expected: readonly string[], enabledOnly = false) => {
    const want = [...expected].sort();
    const end = Date.now() + 10_000;
    let actual = await holders(enabledOnly);
    while (JSON.stringify(actual) !== JSON.stringify(want) && Date.now() < end) {
      await page.waitForTimeout(250);
      actual = await holders(enabledOnly);
    }
    assert.deepEqual(actual, want, `Agents with ${SKILL}${enabledOnly ? " on" : ""}`);
  };
  const tab = async (name: string) => {
    await marketplace
      .getByRole("navigation", { name: "Marketplace content types" })
      .getByRole("button", { name, exact: true })
      .click();
  };
  const openSkills = async () => {
    await rail.getByRole("button", { name: "Marketplace", exact: true }).click();
    await marketplace.waitFor();
    await tab("Skills");
    await marketplace.getByRole("tablist", { name: "Source" }).waitFor();
    await marketplace.getByRole("tablist", { name: "Source" }).getByRole("tab", { name: "All", exact: true }).click();
  };
  const saveDialog = async (check: Record<string, boolean>) => {
    await dialog.waitFor();
    for (const [agent, on] of Object.entries(check)) {
      const box = dialog.getByRole("checkbox", { name: new RegExp(`^${agent}(?: |$)`) });
      if ((await box.isChecked()) !== on) await box.click();
      assert.equal(await box.isChecked(), on, `${agent} in the dialog`);
    }
    const save = dialog.getByRole("button").last();
    assert.equal(await save.isEnabled(), true, "Save is off after a change");
    await save.click();
    await dialog.waitFor({ state: "detached" });
  };

  assert.deepEqual(await holders(), [], `Remove ${SKILL} from every agent before the run.`);
  await openSkills();

  await marketplace.getByRole("region", { name: "Coding", exact: true }).waitFor();
  const firstGroup = marketplace.getByRole("heading", { level: 4 }).first();
  assert.match(await firstGroup.innerText(), /^Your skills/);
  steps.push("library shows Your skills, then catalog groups without a total");

  const source = marketplace.getByRole("tablist", { name: "Source" });
  const catalogCards = marketplace.getByRole("button", { name: /^Add .* to agents$/ });
  const verified = await page.evaluate(async () =>
    (await window.openbot.skills.list({ verified: true, limit: 50 })).skills.map((item) => item.name),
  );
  await source.getByRole("tab", { name: "Verified", exact: true }).click();
  await source.getByRole("tab", { name: "Verified", exact: true, selected: true }).waitFor();
  await marketplace.getByRole("button", { name: "Add Project Plan to agents" }).waitFor({ state: "detached" });
  if (verified.length > 0) await catalogCards.first().waitFor();
  else await marketplace.getByRole("button", { name: "Clear filters", exact: true }).waitFor();
  const verifiedNames = await catalogCards.evaluateAll((all) => all.map((one) => one.getAttribute("aria-label")));
  assert.ok(
    verifiedNames.every((name) => verified.some((skill) => name === `Add ${skill} to agents`)),
    `Verified lists an unverified skill: ${verifiedNames.join(", ")}`,
  );
  await source.getByRole("tab", { name: "Public", exact: true }).click();
  await marketplace.getByRole("button", { name: "Add Project Plan to agents" }).waitFor();
  for (const name of verifiedNames) {
    assert.ok(name);
    await marketplace.getByRole("button", { name, exact: true }).waitFor({ state: "detached" });
  }
  await source.getByRole("tab", { name: "All", exact: true }).click();
  await marketplace.getByRole("button", { name: `Add ${SKILL} to agents` }).waitFor();
  steps.push(`source switch: Verified shows ${verifiedNames.length} verified skills, Public hides them`);

  const extra = [
    "Project Plan",
    "Meeting Actions",
    "Launch Notes",
    "Outreach Draft",
    "Voice Edit",
    "Support Reply",
    "Daily Brief",
  ];
  const seeAll = marketplace.getByRole("button", { name: "See all: Your skills", exact: true });
  const ownSkills = marketplace.getByRole("region", { name: /^Your skills/ });
  for (const name of extra) {
    if (await seeAll.isVisible()) break;
    if (!(await marketplace.getByRole("button", { name: `Add ${name} to agents`, exact: true }).count())) continue;
    await marketplace.getByRole("button", { name: `Add ${name} to agents` }).click();
    const extraDialog = page.getByRole("dialog", { name, exact: true });
    const chief = extraDialog.getByRole("checkbox", { name: /^Chief(?: |$)/ });
    assert.equal(await chief.isChecked(), false);
    await chief.click();
    added.push(name);
    await extraDialog.getByRole("button").last().click();
    await extraDialog.waitFor({ state: "detached" });
    await ownSkills
      .getByRole("button", { name: `Open ${name}`, exact: true })
      .or(seeAll)
      .first()
      .waitFor();
  }
  await seeAll.click();
  const sort = marketplace.getByRole("button", { name: /^Sort: / });
  await sort.waitFor();
  assert.equal(await sort.getAttribute("aria-label"), "Sort: Most used");
  const shownNames = () =>
    marketplace
      .getByRole("button", { name: /^Open / })
      .evaluateAll((all) => all.map((one) => (one.getAttribute("aria-label") ?? "").slice(5)));
  for (const choice of ["Name", "Recently updated", "Most used"]) {
    await marketplace.getByRole("button", { name: /^Sort: / }).click();
    await page.getByRole("menuitemradio", { name: choice, exact: true }).click();
    await page.getByRole("menu").waitFor({ state: "detached" });
    await marketplace.getByRole("button", { name: `Sort: ${choice}`, exact: true }).waitFor();
    if (choice === "Name") {
      const names = await shownNames();
      assert.deepEqual(
        names,
        [...names].sort((left, right) => left.localeCompare(right)),
        "Name sort order",
      );
    }
  }
  steps.push(`Your skills page: each sort closes the menu; Name gives ${(await shownNames()).length} skills in order`);
  await page.keyboard.press("Escape");
  await marketplace.getByRole("tablist", { name: "Source" }).waitFor();
  await removeExtras();
  await seeAll.waitFor({ state: "detached" });

  await marketplace.getByRole("button", { name: `Add ${SKILL} to agents` }).click();
  await dialog.waitFor();
  await dialog.getByRole("checkbox", { name: /^Chief(?: |$)/ }).click();
  await page.keyboard.press("Escape");
  await dialog.waitFor({ state: "detached" });
  assert.deepEqual(await holders(), []);
  steps.push("Escape closes the dialog with no change");

  await marketplace.getByRole("button", { name: `Add ${SKILL} to agents` }).click();
  await saveDialog({ Chief: true, Research: true });
  await toast(`${SKILL} installed on 2 agents.`).waitFor();
  await waitForHolders(["Chief", "Research"]);
  const yours = marketplace.getByRole("region", { name: /^Your skills/ });
  await yours.getByRole("button", { name: `Open ${SKILL}` }).waitFor();
  steps.push("dialog adds the skill to Chief and Research; it shows in Your skills");

  await toast(`${SKILL} installed on 2 agents.`).getByRole("button", { name: "Undo" }).click();
  await page.getByText(`The change to ${SKILL} is undone.`).waitFor({ state: "attached" });
  await waitForHolders([]);
  await yours.getByRole("button", { name: `Open ${SKILL}` }).waitFor({ state: "detached" });
  steps.push("Undo takes the add back");

  await marketplace.getByRole("button", { name: `Add ${SKILL} to agents` }).click();
  await saveDialog({ Chief: true, Research: true });
  await waitForHolders(["Chief", "Research"]);
  await toast(`${SKILL} installed on 2 agents.`).waitFor({ state: "detached", timeout: TOAST_WAIT });
  await yours.getByRole("button", { name: `${SKILL} is on Chief and Research. Choose agents` }).click();
  await saveDialog({ Research: false });
  await toast(`${SKILL} removed from 1 agent.`).waitFor();
  assert.deepEqual(await holders(), ["Chief", "Research"], "The remove did not wait for the toast");
  await yours.getByRole("button", { name: `${SKILL} is on Chief. Choose agents` }).waitFor();
  await toast(`${SKILL} removed from 1 agent.`).waitFor({ state: "detached", timeout: TOAST_WAIT });
  await waitForHolders(["Chief"]);
  steps.push("remove from Research hides it at once and commits when the toast closes");

  await yours.getByRole("button", { name: `Open ${SKILL}` }).click();
  await marketplace.getByRole("heading", { name: "Agents · 1" }).waitFor();
  const toggle = marketplace.getByRole("switch", { name: `${SKILL} for Chief` });
  assert.equal(await toggle.isChecked(), true);
  await toggle.press("Space");
  await waitForHolders([], true);
  assert.equal(await toggle.isChecked(), false);
  await toggle.press("Space");
  await waitForHolders(["Chief"], true);
  assert.equal(await toggle.isChecked(), true);
  steps.push("switch turns the skill off and on for Chief");

  await marketplace.getByRole("button", { name: `Remove ${SKILL} from 1 agent`, exact: true }).click();
  await marketplace.getByRole("heading", { name: "Agents · 1" }).waitFor({ state: "detached" });
  await toast(`${SKILL} removed from 1 agent.`).getByRole("button", { name: "Undo" }).click();
  await page.getByText(`The change to ${SKILL} is undone.`).waitFor({ state: "attached" });
  await marketplace.getByRole("heading", { name: "Agents · 1" }).waitFor();
  assert.deepEqual(await holders(), ["Chief"]);
  steps.push("Remove all hides the agent; Undo brings it back with no reinstall");

  await marketplace.getByRole("button", { name: `Remove ${SKILL} from 1 agent`, exact: true }).click();
  await toast(`${SKILL} removed from 1 agent.`).waitFor();
  await rail.getByRole("button", { name: "Agents", exact: true }).click();
  await marketplace.waitFor({ state: "detached" });
  await toast(`${SKILL} removed from 1 agent.`).waitFor({ state: "detached", timeout: TOAST_WAIT });
  await waitForHolders([]);
  steps.push("a remove commits after the Marketplace closes");

  await openSkills();
  const local = marketplace.getByRole("button", { name: "Open smoke-hello", exact: true });
  if ((await local.count()) > 0) {
    await local.click();
    await marketplace.getByRole("heading", { name: "smoke-hello", exact: true }).first().waitFor();
    await marketplace.getByRole("switch", { name: "smoke-hello for Chief" }).waitFor();
    steps.push("local skill page opens with its agents");
  } else {
    steps.push("no local skill on this profile");
  }

  mkdirSync(OUT, { recursive: true });
  await page.screenshot({ path: resolve(OUT, "skills.png") });
  const report = { passed: true, steps, consoleErrors };
  writeFileSync(resolve(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
} catch (error) {
  mkdirSync(OUT, { recursive: true });
  await session.page.screenshot({ path: resolve(OUT, "failure.png") }).catch(() => undefined);
  const report = { passed: false, steps, consoleErrors, error: String(error) };
  writeFileSync(resolve(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  throw error;
} finally {
  try {
    await removeExtras();
  } finally {
    await session.close();
  }
}
