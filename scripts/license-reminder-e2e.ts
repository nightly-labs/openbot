import assert from "node:assert/strict";
import { connectChannelE2e, writeReport } from "./channel-e2e-support";

const session = await connectChannelE2e(
  "license-reminder-e2e",
  process.argv.includes("--test-client") ? "test-client" : "app",
);
const { page } = session;
const checks: string[] = [];
try {
  const { key, previous, kind } = await page.evaluate(async () => {
    const auth = await window.openbot.auth.getState();
    const server = (await window.openbot.servers.list()).find((item) => item.active);
    if (auth.status !== "signed_in" || !server) throw new Error("Sign in to a dev server first.");
    const license = await window.openbot.license.getState();
    if (!license.available || license.license || license.coveredBy.length)
      throw new Error("Use a free dev account with billing enabled.");
    const key = `openbot:license-reminder:v1:${auth.user.id}`;
    return { key, previous: localStorage.getItem(key), kind: server.kind };
  });
  const reminder = page.getByRole("dialog", { name: "Using OpenBot for work?" });
  const buy = page.getByRole("alertdialog", { name: "Buy a license" });
  const focus = await page.context().newCDPSession(page);
  await focus.send("Emulation.setFocusEmulationEnabled", { enabled: true });
  await page.bringToFront();
  await page.clock.install();
  async function visit() {
    await page.reload();
    await page.locator(".composer [contenteditable=true]").first().waitFor();
    await page.locator(".app-loading").waitFor({ state: "detached" });
    assert.equal(await reminder.isVisible(), false);
  }
  try {
    for (const action of ["cancel", "dismiss"]) {
      await page.evaluate(
        (key) => localStorage.setItem(key, JSON.stringify({ firstSentAt: Date.now() - 15 * 86400000, sent: 100 })),
        key,
      );
      await visit();
      await page.waitForFunction((key) => localStorage.getItem(key)?.includes("included"), key);
      await page.clock.fastForward(210000);
      assert.equal(await reminder.isVisible(), false);
      await page.clock.fastForward(35000);
      await reminder.waitFor();
      if (action === "cancel") {
        await reminder.getByRole("button", { name: "Buy a license" }).click();
        await buy.getByRole("button", { name: "Continue to payment" }).waitFor();
        await buy.getByRole("button", { name: "Cancel" }).click();
        await buy.waitFor({ state: "hidden" });
        checks.push("The purchase form opens and can be canceled.");
      } else {
        await reminder.getByRole("button", { name: "Not now" }).click();
      }
      await reminder.waitFor({ state: "hidden" });
      await visit();
      await page.clock.fastForward(245000);
      assert.equal(await reminder.isVisible(), false);
      assert.equal(await page.evaluate((key) => localStorage.getItem(key), key), "shown");
      checks.push(`The reminder stays closed after ${action} and reload.`);
    }
  } finally {
    await page.evaluate(
      ({ key, previous }) => {
        if (previous === null) localStorage.removeItem(key);
        else localStorage.setItem(key, previous);
      },
      { key, previous },
    );
    await focus.detach();
    await page.reload();
  }
  writeReport(`license-reminder-${kind}`, { kind, checks });
} finally {
  await session.close();
}
