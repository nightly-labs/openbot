import assert from "node:assert/strict";
import { chmodSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import type { OpenBotDesktopApi } from "@openbot/contracts/ipc";
import { ANTIGRAVITY_CODE_SIGN_IN_CAPABILITY } from "@openbot/contracts/team-protocol/antigravity-code-sign-in-v1";
import { createOpenBotLogger } from "@openbot/logging";
import type { Page } from "playwright-core";
import { assertMutationAllowed, connectToDevApp } from "./dev-automation/cdp-client";
import { type DevInstanceRecord, readDevInstanceRecords } from "./dev-automation/instance-registry";

declare global {
  interface Window {
    openbot: OpenBotDesktopApi;
    geminiFallbackEvents?: { ms: number; kind: "dialog" | "toast"; text: string }[];
  }
}

const OUT = resolve(import.meta.dirname, "../.openbot-build/gemini-joined-code-fallback-e2e");
const WRAPPER = resolve(OUT, "antigravity-no-display");
const WAIT_MS = 120_000;

interface Check {
  name: string;
  passed: boolean;
  detail: unknown;
}

const logger = createOpenBotLogger("gemini-joined-code-fallback-e2e");
const checks: Check[] = [];
const check = (name: string, passed: boolean, detail: unknown = null) => checks.push({ name, passed, detail });

function writeNoDisplayWrapper(): void {
  const cli = process.env.OPENBOT_E2E_ANTIGRAVITY_CLI?.trim();
  assert.ok(cli && existsSync(cli), "Set OPENBOT_E2E_ANTIGRAVITY_CLI to a real Antigravity CLI binary.");
  mkdirSync(OUT, { recursive: true });
  writeFileSync(WRAPPER, `#!/bin/sh\nexec env -u DISPLAY -u WAYLAND_DISPLAY '${cli.replaceAll("'", `'\\''`)}' "$@"\n`);
  chmodSync(WRAPPER, 0o755);
  logger.info(
    `Wrote ${WRAPPER}. Start the stack with: env -u ELECTRON_RUN_AS_NODE OPENBOT_ANTIGRAVITY_PATH=${WRAPPER} bun run dev:test-client. Make the test client an admin of the host, then run this script with --allow-mutations.`,
  );
}

function testClient(): DevInstanceRecord {
  const records = readDevInstanceRecords().filter(
    (record) => record.service === "test-client" && resolve(record.projectRoot) === resolve(process.cwd()),
  );
  assert.equal(
    records.length,
    1,
    "Start `bun run dev:test-client` for this worktree first. Run with --setup for the steps.",
  );
  const record = records[0];
  assert.ok(record);
  assertMutationAllowed({
    command: "gemini-joined-code-fallback-e2e",
    allowMutations: process.argv.includes("--allow-mutations"),
    instanceNamed: true,
    target: record.instanceId,
  });
  return record;
}

function recordDialogsAndToasts(page: Page) {
  return page.evaluate(() => {
    const started = Date.now();
    const events: { ms: number; kind: "dialog" | "toast"; text: string }[] = [];
    const seen = new Set<string>();
    window.geminiFallbackEvents = events;
    new MutationObserver(() => {
      for (const element of document.querySelectorAll("[role=dialog], [data-sonner-toast]")) {
        const kind = element.getAttribute("role") === "dialog" ? "dialog" : "toast";
        const text = (element.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 240);
        if (!text || seen.has(`${kind}|${text}`)) continue;
        seen.add(`${kind}|${text}`);
        events.push({ ms: Date.now() - started, kind, text });
      }
    }).observe(document.body, { subtree: true, childList: true, characterData: true });
  });
}

async function openGeminiInServerSettings(page: Page): Promise<void> {
  await page
    .getByRole("button", { name: /^Open server menu for / })
    .first()
    .click();
  await page.getByRole("menuitem", { name: "Server settings" }).click();
  await page.getByRole("tab", { name: "Providers" }).click();
  await page.getByRole("button", { name: "Open Gemini" }).click();
}

if (process.argv.includes("--setup")) {
  writeNoDisplayWrapper();
  process.exit(0);
}

mkdirSync(OUT, { recursive: true });
try {
  const client = testClient();
  const session = await connectToDevApp(client.remoteDebuggingPort, logger, {
    expectedRendererPort: client.rendererPort,
    ownerPid: client.pid,
  });
  try {
    const { page } = session;
    const servers = await page.evaluate(() => window.openbot.servers.list());
    const remote = servers.find(
      (item) =>
        item.kind === "remote" &&
        item.compatibility?.capabilities.includes(ANTIGRAVITY_CODE_SIGN_IN_CAPABILITY) === true,
    );
    check("the joined host advertises antigravity-code-sign-in-v1", remote !== undefined, remote?.role ?? null);
    assert.ok(remote, "No joined server advertises antigravity-code-sign-in-v1.");
    check("the test client administers the host", remote.role === "owner" || remote.role === "admin", remote.role);
    assert.ok(remote.role === "owner" || remote.role === "admin", "Make the test client an admin of the host.");

    await openGeminiInServerSettings(page);
    await recordDialogsAndToasts(page);
    await page.getByRole("button", { name: "Connect Gemini" }).click();

    const codeField = page.getByRole("dialog").getByRole("textbox", { name: "Code from the page" });
    const reached = await codeField
      .waitFor({ state: "visible", timeout: WAIT_MS })
      .then(() => true)
      .catch(() => false);
    const events = await page.evaluate(() => window.geminiFallbackEvents ?? []);
    const dialogs = events.filter((event) => event.kind === "dialog").map((event) => event.text);
    const toasts = events.filter((event) => event.kind === "toast").map((event) => event.text);
    check(
      "Connect first tried the sign-in in a browser on the host",
      dialogs.some((text) => text.startsWith("Sign in to Gemini")),
      dialogs,
    );
    check("Connect goes on to the code field in the same dialog", reached, dialogs);
    check(
      "the dialog shows the Google link",
      dialogs.some((text) => text.includes("accounts.google.com")),
      dialogs,
    );
    check("no failure toast shows", !toasts.some((text) => text.startsWith("Could not connect Gemini")), toasts);
    if (reached) await page.getByRole("button", { name: "Close log in to Gemini" }).click();
  } finally {
    await session.close();
  }
} finally {
  writeFileSync(resolve(OUT, "report.json"), `${JSON.stringify({ checks }, null, 2)}\n`);
}
const failed = checks.filter((item) => !item.passed);
for (const item of failed) logger.error(`Failed: ${item.name}.`, { detail: item.detail });
assert.equal(failed.length, 0, `${failed.length} of ${checks.length} Gemini code fallback checks failed.`);
logger.info(`Passed ${checks.length} Gemini code fallback checks. Wrote ${resolve(OUT, "report.json")}.`);
