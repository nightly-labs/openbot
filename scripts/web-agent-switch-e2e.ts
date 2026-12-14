import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { LOCAL_SERVER_ID } from "@openbot/contracts/ipc";
import { translateFor } from "@openbot/i18n";
import { chromium, type Page } from "playwright-core";
import { argument, connectChannelE2e } from "./channel-e2e-support";
import {
  instrumentRemotePeer,
  literal,
  MARK_PREFIX,
  pageNow,
  settleNetwork,
  signInDevHost,
} from "./remote-perf-support";

const ROOT = resolve(import.meta.dirname, "..");
const OUT = resolve(ROOT, ".openbot-build/web-agent-switch-e2e");
const english = translateFor("en");
const api = (argument("api") ?? "http://localhost:3100").replace(/\/$/, "");
const browserExecutable = argument("browser-executable");

const checks: { name: string; passed: boolean; detail?: unknown }[] = [];
function check(name: string, passed: boolean, detail?: unknown) {
  checks.push({ name, passed, ...(detail === undefined ? {} : { detail }) });
}

interface SwitchReport {
  passed: boolean;
  checks: typeof checks;
  timingsMs?: {
    firstVisit: Record<string, number>;
    revisit: Record<string, number>;
  };
  revisitRoutes?: Record<string, string[]>;
  consoleErrors?: string[];
  error?: string;
}

const report: SwitchReport = { passed: false, checks };

async function openAgent(page: Page, name: string): Promise<number> {
  const start = performance.now();
  await page
    .getByRole("navigation", { name: "Chat list" })
    .getByRole("button", { name: new RegExp(`^${literal(name)},`) })
    .first()
    .click();
  await page.getByRole("textbox", { name: `Message ${name}` }).waitFor({ state: "visible", timeout: 15_000 });
  return Math.round(performance.now() - start);
}

async function checkHostDeletion(page: Page) {
  const host = await connectChannelE2e("web-agent-switch-e2e");
  try {
    const text = "Prepare the final release message and asset review.";
    const message = { agentId: "launch", messageId: "launch-user" };
    await openAgent(page, "Launch");
    const removed = page.getByRole("article").filter({ hasText: text });
    await removed.waitFor({ state: "visible", timeout: 15_000 });
    await openAgent(page, "Chief");
    await host.page.evaluate(
      async ({ server, message, text }) => {
        const read = () => window.openbot.agent.readConversation(message.agentId, server);
        const before = await read();
        if (!before.messages.some((item) => item.id === message.messageId && item.text === text))
          throw new Error("The test message is missing. Use a fresh development profile.");
        await window.openbot.agent.deleteConversationMessage(message, server);
        const after = await read();
        if (after.messages.some((item) => item.id === message.messageId)) throw new Error("The host kept the message.");
      },
      { server: LOCAL_SERVER_ID, message, text },
    );
    await openAgent(page, "Launch");
    await page.getByRole("article").filter({ hasText: "The release package is ready." }).waitFor({ timeout: 15_000 });
    await settleNetwork(page, await pageNow(page));
    check("a reopened chat reflects the deletion of its first message on the host", !(await removed.isVisible()));
    await openAgent(page, "Chief");
  } finally {
    await host.close();
  }
}

const browser = await chromium.launch(
  browserExecutable ? { executablePath: browserExecutable } : { channel: "chrome" },
);
const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const page = await context.newPage();
const consoleErrors: string[] = [];
let signedIn = false;
page.on("console", (msg) => {
  if (!signedIn) return;
  if (msg.type() === "error" || msg.text().includes("REACTIVITY_HALTED")) {
    consoleErrors.push(`[${msg.type()}] ${msg.text()}`);
  }
});
page.on("pageerror", (error) => {
  if (signedIn) consoleErrors.push(`[pageerror] ${error.message}`);
});

try {
  await instrumentRemotePeer(context, 0);
  await signInDevHost(page, api, OUT);
  await page.waitForFunction((mark) => performance.getEntriesByName(mark).length > 0, `${MARK_PREFIX}workspace-ready`, {
    timeout: 60_000,
  });
  await page.waitForFunction(
    (mark) => performance.getEntriesByName(mark).length > 0,
    `${MARK_PREFIX}conversation-ready`,
    { timeout: 60_000 },
  );
  signedIn = true;
  const startup = await settleNetwork(page, 0);
  const pages = startup.filter((record) => record.route.includes("/conversation-page"));
  check(
    "a new browser reads only the selected chat",
    pages.length <= 1,
    pages.map((record) => record.route),
  );

  const firstVisit: Record<string, number> = {};
  for (const name of ["Research", "Launch", "Builder", "Chief"]) {
    firstVisit[name] = await openAgent(page, name);
    await settleNetwork(page, await pageNow(page));
  }

  const revisit: Record<string, number> = {};
  const revisitRoutes: Record<string, string[]> = {};
  for (const name of ["Research", "Builder", "Chief"]) {
    const since = await pageNow(page);
    revisit[name] = await openAgent(page, name);
    const records = await settleNetwork(page, since);
    revisitRoutes[name] = records.map((record) => `${record.method} ${record.route}`);
  }

  report.timingsMs = { firstVisit, revisit };
  report.revisitRoutes = revisitRoutes;

  for (const [name, routes] of Object.entries(revisitRoutes)) {
    const repeatedConversation = routes.filter((route) => route.includes("/conversation-page"));
    const repeatedCachedAdmin = routes.filter(
      (route) =>
        route.includes("agent-backup-models") ||
        route.includes("agent-builtin-memory") ||
        route.includes("agent-speed") ||
        route.includes("agent-fast-mode"),
    );
    const repeatedRoutines = routes.filter((route) => route.includes("/routines") || route.includes("routine-"));
    const repeatedSkills = routes.filter((route) => route.includes("/skills"));
    check(`${name} revisit skips conversation page fetch`, repeatedConversation.length === 0, repeatedConversation);
    check(`${name} revisit skips cached admin settings fetches`, repeatedCachedAdmin.length === 0, repeatedCachedAdmin);
    check(`${name} revisit skips routine fetches`, repeatedRoutines.length === 0, repeatedRoutines);
    check(`${name} revisit skips skills fetches`, repeatedSkills.length === 0, repeatedSkills);
  }

  if (process.argv.includes("--delete-seed-message")) await checkHostDeletion(page);

  await page.getByRole("button", { name: "View agent settings" }).click({ timeout: 10_000 });
  await page
    .getByRole("button", { name: /^Advanced/ })
    .first()
    .click({ timeout: 10_000 });
  const settingToggle = page.getByRole("switch", { name: "Agent starts new chats" });
  await settingToggle.scrollIntoViewIfNeeded({ timeout: 10_000 });
  const initialChecked = await settingToggle.isChecked({ timeout: 5_000 });
  await settingToggle.click({ force: true, timeout: 10_000 });
  await page.waitForFunction(
    (expected) => {
      const input = document.querySelector<HTMLInputElement>('[role="switch"][aria-label="Agent starts new chats"]');
      return input !== null && input.checked !== expected;
    },
    initialChecked,
    { timeout: 10_000 },
  );
  const toggledChecked = await settingToggle.isChecked({ timeout: 5_000 });
  await settleNetwork(page, await pageNow(page));

  await openAgent(page, "Builder");
  await openAgent(page, "Chief");
  if (!(await settingToggle.isVisible().catch(() => false))) {
    const advanced = page.getByRole("button", { name: /^Advanced/ }).first();
    if (!(await advanced.isVisible().catch(() => false))) {
      await page.getByRole("button", { name: "View agent settings" }).click({ timeout: 10_000 });
    }
    await advanced.click({ timeout: 10_000 });
  }
  await settingToggle.scrollIntoViewIfNeeded({ timeout: 10_000 });
  const afterSwitchChecked = await settingToggle.isChecked({ timeout: 5_000 });

  await settingToggle.click({ force: true, timeout: 10_000 });
  await page.waitForFunction(
    (expected) => {
      const input = document.querySelector<HTMLInputElement>('[role="switch"][aria-label="Agent starts new chats"]');
      return input !== null && input.checked === expected;
    },
    initialChecked,
    { timeout: 10_000 },
  );
  await settleNetwork(page, await pageNow(page));
  const revertedChecked = await settingToggle.isChecked({ timeout: 5_000 });

  check(
    "agent setting toggles, persists across switch, and reverts",
    toggledChecked !== initialChecked && afterSwitchChecked === toggledChecked && revertedChecked === initialChecked,
    {
      initialChecked,
      toggledChecked,
      afterSwitchChecked,
      revertedChecked,
    },
  );

  await page.getByRole("button", { name: english("conversation.threads.new") }).click({ timeout: 10_000 });
  await openAgent(page, "Builder");
  await page
    .getByRole("navigation", { name: "Chat list" })
    .getByRole("button", { name: /^Chief,/ })
    .first()
    .click();
  const sideThreadTab = page
    .getByRole("tablist", { name: english("conversation.threads.open") })
    .getByRole("tab", { name: new RegExp(`^${literal(english("conversation.threads.new"))}`) })
    .first();
  await sideThreadTab.waitFor({ state: "visible", timeout: 10_000 });
  const sideThreadSelected = (await sideThreadTab.getAttribute("aria-selected")) === "true";
  const sideThreadComposer = page.getByRole("textbox", {
    name: english("conversation.threads.view.newPlaceholder", { name: "Chief" }),
  });
  await sideThreadComposer.waitFor({ state: "visible", timeout: 10_000 });
  const sideThreadComposerVisible = await sideThreadComposer.isVisible();
  check("side thread stays selected across agent switch", sideThreadSelected && sideThreadComposerVisible, {
    sideThreadSelected,
    sideThreadComposerVisible,
  });

  report.consoleErrors = consoleErrors;
  check("no console or reactivity errors after sign-in", consoleErrors.length === 0, consoleErrors);
  report.passed = checks.every((entry) => entry.passed);
  assert.ok(report.passed, "One or more web agent-switch E2E checks failed.");
} catch (error) {
  report.error = error instanceof Error ? (error.stack ?? error.message) : String(error);
} finally {
  await context.close();
  await browser.close();
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
  for (const entry of checks) process.stdout.write(`${entry.passed ? "PASS" : "FAIL"} ${entry.name}\n`);
  if (report.error) process.stdout.write(`${report.error}\n`);
  process.stdout.write(`Report: ${join(OUT, "report.json")}\n`);
  if (!report.passed) process.exitCode = 1;
}
