import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { parseLicenseReminderClaim } from "@openbot/contracts/license";
import { Schema } from "effect";
import { chromium, type Page } from "playwright-core";
import { connectChannelE2e, writeReport } from "./channel-e2e-support";
import { readDevStackRecords } from "./dev-automation/stack-registry";
import { developmentChildEnvironment } from "./development-environment";
import { signInDevHost } from "./remote-perf-support";

const decodeFlags = Schema.decodeUnknownSync(
  Schema.fromJsonString(
    Schema.Array(
      Schema.Struct({ results: Schema.Array(Schema.Struct({ license_reminder_claimed: Schema.Literals([0, 1]) })) }),
    ),
  ),
);

function devAccountFlag(accountId: string, value?: 0 | 1) {
  assert.match(accountId, /^[a-f0-9-]{36}$/u);
  const where = `WHERE id = '${accountId}' AND email IN ('openbot-dev-host@example.com', 'openbot-dev-client@example.com')`;
  const sql =
    value === undefined
      ? `SELECT license_reminder_claimed FROM users ${where}`
      : `UPDATE users SET license_reminder_claimed = ${value} ${where} RETURNING license_reminder_claimed`;
  const output = execFileSync(
    resolve(import.meta.dirname, "../node_modules/.bin/wrangler"),
    ["d1", "execute", "openbot-auth", "--local", "--json", "--command", sql],
    {
      cwd: resolve(import.meta.dirname, "../apps/auth-api"),
      encoding: "utf8",
      env: developmentChildEnvironment(process.env, "app"),
    },
  );
  const row = decodeFlags(output)[0]?.results[0];
  assert.ok(row, "Use a development account from this worktree's local account service.");
  return row.license_reminder_claimed;
}

const session = await connectChannelE2e(
  "license-reminder-e2e",
  process.argv.includes("--test-client") ? "test-client" : "app",
);
const { page } = session;
const checks: string[] = [];
try {
  const { key, accountId, previous, kind, serverId } = await page.evaluate(async () => {
    const auth = await window.openbot.auth.getState();
    const server = (await window.openbot.servers.list()).find((item) => item.active);
    if (auth.status !== "signed_in" || !server) throw new Error("Sign in to a dev server first.");
    const license = await window.openbot.license.getState();
    if (!license.available || license.license || license.coveredBy.length)
      throw new Error("Use a free dev account with billing enabled.");
    const key = `openbot:license-reminder:v1:${auth.user.id}`;
    return {
      key,
      accountId: auth.user.id,
      previous: localStorage.getItem(key),
      kind: server.kind,
      serverId: server.id,
    };
  });
  const originalFlag = devAccountFlag(accountId);
  const reminderOn = (client: Page) => client.getByRole("dialog", { name: "Using OpenBot for work?" });
  const reminder = reminderOn(page);
  const buy = page.getByRole("alertdialog", { name: "Buy a license" });
  const focus = await page.context().newCDPSession(page);
  await focus.send("Emulation.setFocusEmulationEnabled", { enabled: true });
  await page.bringToFront();
  await page.clock.install();
  async function visit(client = page) {
    await client.reload();
    await client.locator(".composer [contenteditable=true]").first().waitFor();
    await client.locator(".app-loading").first().waitFor({ state: "detached" });
    assert.equal(await reminderOn(client).isVisible(), false);
  }
  async function visitWithHistory(client = page) {
    await client.evaluate(
      (key) => localStorage.setItem(key, JSON.stringify({ firstSentAt: Date.now() - 14 * 86_400_000, sent: 100 })),
      key,
    );
    await visit(client);
    await client.waitForFunction((key) => localStorage.getItem(key)?.includes("included"), key);
  }
  async function waitForClaim(client = page) {
    await client.waitForFunction((key) => localStorage.getItem(key) === "claimed", key);
  }
  async function checkWeb() {
    assert.equal(kind, "local", "Use --web with the local development host.");
    const stack = readDevStackRecords().find((item) =>
      item.processes.some((entry) => entry.pid === session.instance.pid),
    );
    const port = stack?.ports.find((item) => item.name === "api")?.port;
    assert.ok(port, "Start a local account service for the dev app.");
    const api = `http://localhost:${port}`;
    const licenseUrl = `${api}/api/browser/v1/me/license`;
    const url = `${licenseUrl}/reminder`;
    const browser = await chromium.launch({ channel: "chrome" });
    try {
      const web = await browser.newPage({ locale: "en-US" });
      devAccountFlag(accountId, 0);
      const anonymous = await web.request.post(`${api}/v1/me/license/reminder`, { data: { accountId } });
      assert.equal(anonymous.status(), 401);
      await signInDevHost(web, api, resolve(import.meta.dirname, "../.openbot-build/license-reminder-web"));
      await web.waitForFunction((key) => localStorage.getItem(key)?.includes("included"), key);
      const headers = { Origin: api, "X-OpenBot-Browser": "1" };
      assert.equal((await web.request.post(url, { data: { accountId } })).status(), 403);
      for (const data of [{ accountId: "another-account" }, { accountId, sent: 100 }]) {
        assert.equal((await web.request.post(url, { headers, data })).status(), 400);
      }
      assert.equal(devAccountFlag(accountId), 0);
      checks.push(
        "The service rejects a missing session, missing browser headers, a different account and extra fields.",
      );

      await web.clock.install();
      await web.route(url, (route) => route.fulfill({ status: 503, json: {} }), { times: 1 });
      await visitWithHistory(web);
      const [failure] = await Promise.all([web.waitForResponse(url), web.clock.fastForward(245000)]);
      assert.equal(failure.status(), 503);
      await failure.finished();
      await web.clock.fastForward(15000);
      assert.equal(await reminderOn(web).isVisible(), false);
      assert.ok(await web.evaluate((key) => localStorage.getItem(key)?.includes("included"), key));
      checks.push("A service failure keeps the reminder closed and preserves the local history for a later attempt.");

      await visitWithHistory(page);
      await visit(web);
      const [response] = await Promise.all([
        web.waitForResponse(url),
        page.clock.fastForward(245000),
        web.clock.fastForward(245000),
      ]);
      assert.equal(response.status(), 200);
      assert.deepEqual(response.request().postDataJSON(), { accountId });
      const webClaimed = parseLicenseReminderClaim(await response.json());
      assert.notEqual(webClaimed, null);
      await waitForClaim(page);
      await waitForClaim(web);
      const winner = webClaimed ? web : page;
      const other = webClaimed ? page : web;
      await reminderOn(winner).waitFor();
      assert.equal(await reminderOn(other).isVisible(), false);
      await reminderOn(winner).getByRole("button", { name: "Not now" }).click();
      await reminderOn(winner).waitFor({ state: "hidden" });
      checks.push("Only one of the desktop and web sessions shows the reminder for the same account.");

      let claims = 0;
      await web.route(url, async (route) => {
        claims++;
        await web.keyboard.press("Shift");
        await route.continue();
      });
      for (const covered of [true, false]) {
        devAccountFlag(accountId, 0);
        await visitWithHistory(web);
        await web.clock.fastForward(245000);
        await waitForClaim(web);
        assert.equal(await reminderOn(web).isVisible(), false);
        if (covered) {
          const coveredBy = [{ ownerName: null, ownerEmail: "owner@example.com" }];
          const json = { available: true, currency: null, used: 0, users: [], license: null, coveredBy };
          await web.route(licenseUrl, (route) => route.fulfill({ json }), { times: 1 });
        }
        const [refresh] = await Promise.all([web.waitForResponse(licenseUrl), web.clock.fastForward(16000)]);
        await refresh.finished();
        if (covered) {
          await web.clock.fastForward(1000);
          assert.equal(await reminderOn(web).isVisible(), false);
        } else {
          await reminderOn(web).waitFor();
        }
      }
      assert.equal(claims, 2);
      checks.push("After a pause, the app checks coverage again and uses the original claim.");
    } finally {
      await browser.close();
    }
  }
  try {
    devAccountFlag(accountId, 0);
    await assert.rejects(page.evaluate(() => window.openbot.license.claimReminder("")));
    await assert.rejects(page.evaluate(() => window.openbot.license.claimReminder("another-account")));
    const claims = await page.evaluate(
      (id) => Promise.all([window.openbot.license.claimReminder(id), window.openbot.license.claimReminder(id)]),
      accountId,
    );
    assert.deepEqual(claims.sort(), [false, true]);
    checks.push("The account service refuses a different account ID and grants only one simultaneous request.");
    devAccountFlag(accountId, 0);
    await page.evaluate(
      ({ key, serverId }) => {
        const sent = 100;
        const firstSentAt = Date.now() - 13 * 86_400_000;
        const servers = { [serverId]: { sent, included: true } };
        localStorage.setItem(key, JSON.stringify({ firstSentAt, sent, servers }));
      },
      { key, serverId },
    );
    await visit();
    await page.clock.fastForward(245000);
    assert.equal(devAccountFlag(accountId), 0);
    assert.equal(await reminder.isVisible(), false);
    checks.push("The reminder stays closed after 13 days, even with 100 messages.");
    for (const action of ["cancel", "dismiss"]) {
      if (action === "dismiss") devAccountFlag(accountId, 0);
      await visitWithHistory();
      await page.clock.fastForward(210000);
      assert.equal(await reminder.isVisible(), false);
      await page.clock.fastForward(35000);
      await reminder.waitFor();
      if (action === "cancel") {
        checks.push("The reminder opens after 14 days and the initial wait.");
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
      await waitForClaim();
      checks.push(`The reminder stays closed after ${action} and reload.`);
    }
    await visitWithHistory();
    await page.clock.fastForward(245000);
    await waitForClaim();
    assert.equal(await reminder.isVisible(), false);
    checks.push("The reminder stays closed when the local flag is missing.");

    devAccountFlag(accountId, 0);
    await page.evaluate((key) => localStorage.setItem(key, "shown"), key);
    await visit();
    await waitForClaim();
    assert.equal(devAccountFlag(accountId), 1);
    await page.clock.fastForward(245000);
    assert.equal(await reminder.isVisible(), false);
    checks.push("An old local dismissal sets the account flag without opening the reminder.");
    if (process.argv.includes("--web")) await checkWeb();
  } finally {
    devAccountFlag(accountId, originalFlag);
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
