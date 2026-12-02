import { randomBytes } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { ImapFlow } from "imapflow";
import { chromium, type Page } from "playwright-core";

const REPORT_DIRECTORY = join(".openbot-build", "email-suggest-smoke");
const INSTANT_MS = 400;
const ARRIVAL_MS = 90_000;
const MODEL_MS = 120_000;

interface Step {
  name: string;
  passed: boolean;
  ms: number;
  detail?: string;
  error?: string;
}

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set`);
  return value;
}

async function appPage(): Promise<Page> {
  const browser = await chromium.connectOverCDP(`http://127.0.0.1:${process.env.CDP_PORT ?? "9333"}`);
  const page = browser
    .contexts()
    .flatMap((context) => context.pages())
    .find((candidate) => new URL(candidate.url()).pathname === "/");
  if (!page) throw new Error("the app page is not open");
  return page;
}

async function timed(run: () => Promise<void>): Promise<number> {
  const started = performance.now();
  await run();
  return Math.round(performance.now() - started);
}

async function main(): Promise<void> {
  const address = required("EMAIL_SMOKE_ADDRESS");
  const password = required("EMAIL_SMOKE_PASSWORD");
  const page = await appPage();
  const overview = await page.evaluate(() => window.openbot.email.overview());
  const account = overview.accounts.find((entry) => entry.address === address);
  if (!account) throw new Error("the app has no account for the smoke address");
  const roleFolders = overview.folders.filter(
    (folder) => folder.accountId === account.id && (folder.role === "inbox" || folder.role === "sent"),
  );
  const inbox = roleFolders.find((folder) => folder.role === "inbox");
  if (!inbox) throw new Error("the account has no inbox");
  const marker = `OpenBot suggest smoke ${randomBytes(4).toString("hex")}`;
  const body = `${marker}\n\nHi,\n\nCan we meet on Thursday at 10:00 to review the launch plan? Please tell me if another time is better.\n\nThanks`;
  const steps: Step[] = [];

  async function step(name: string, run: () => Promise<{ ms?: number; detail?: string } | undefined>) {
    const started = Date.now();
    try {
      const result = await run();
      steps.push({
        name,
        passed: true,
        ms: result?.ms ?? Date.now() - started,
        ...(result?.detail ? { detail: result.detail } : {}),
      });
      return true;
    } catch (cause) {
      steps.push({
        name,
        passed: false,
        ms: Date.now() - started,
        error: String(cause).replaceAll(address, "<address>").replaceAll(marker, "<marker>").slice(0, 300),
      });
      return false;
    }
  }

  const reply = page.locator('form[aria-label^="Reply to"]');
  const wand = reply.getByRole("button", { name: "Suggest replies", exact: true });
  const panel = reply.getByRole("group", { name: "Reply suggestions" });
  const options = panel.locator(".email-suggest-option");
  const status = panel.getByRole("status");
  const custom = panel.getByRole("textbox", { name: "Describe the reply you want" });
  const message = reply.getByRole("textbox", { name: "Message" });
  const row = page.locator(".email-row").filter({ hasText: marker });

  try {
    (await step("smoke-mail-arrives", async () => {
      const sent = await page.evaluate((input) => window.openbot.email.send(input), {
        accountId: account.id,
        from: address,
        to: [address],
        cc: [],
        subject: marker,
        text: body,
        replyTo: null,
      });
      if (!sent.ok) throw new Error(`send refused: ${sent.error}`);
      await page.getByRole("button", { name: "Email", exact: true }).first().click();
      await row.first().waitFor({ timeout: ARRIVAL_MS });
      return undefined;
    })) &&
      (await step("open-thread-shows-wand", async () => {
        await row.first().click();
        await wand.waitFor();
        return undefined;
      })) &&
      (await step("wand-opens-panel-at-once", async () => {
        const ms = await timed(async () => {
          await wand.click();
          await panel.waitFor();
          await status.waitFor();
        });
        if (ms > INSTANT_MS) throw new Error(`the panel took ${ms} ms`);
        const expanded = await wand.getAttribute("aria-expanded");
        if (expanded !== "true") throw new Error("the wand is not expanded");
        const focused = await custom.evaluate((field) => field === document.activeElement);
        if (!focused) throw new Error("the custom field does not have focus");
        return { ms };
      })) &&
      (await step("three-options-arrive", async () => {
        const ms = await timed(async () => {
          await options.first().waitFor({ timeout: MODEL_MS });
        });
        const count = await options.count();
        if (count !== 3) throw new Error(`${count} options`);
        const labelled = await options.evaluateAll((buttons) =>
          buttons.filter((button) => (button.querySelector(".email-suggest-label")?.textContent ?? "").length > 0),
        );
        return { ms, detail: `${count} options, ${labelled.length} with a label` };
      })) &&
      (await step("escape-closes-panel", async () => {
        await custom.press("Escape");
        await panel.waitFor({ state: "detached" });
        const focused = await message.evaluate((field) => field === document.activeElement);
        if (!focused) throw new Error("the message field does not have focus");
        if ((await reply.count()) !== 1) throw new Error("Escape closed the thread");
        return undefined;
      })) &&
      (await step("reopen-shows-saved-options-at-once", async () => {
        const ms = await timed(async () => {
          await wand.click();
          await options.first().waitFor();
        });
        if (ms > INSTANT_MS) throw new Error(`the saved options took ${ms} ms`);
        return { ms, detail: `${await options.count()} options` };
      })) &&
      (await step("pick-fills-the-reply", async () => {
        const preview = (await options.first().locator(".email-suggest-preview").textContent()) ?? "";
        await options.first().click();
        await panel.waitFor({ state: "detached" });
        const value = await message.inputValue();
        if (value.trim().length === 0 || value !== preview) throw new Error("the reply text is not the option text");
        const focused = await message.evaluate((field) => field === document.activeElement);
        if (!focused) throw new Error("the message field does not have focus");
        return { detail: `${value.length} characters` };
      })) &&
      (await step("custom-instruction-writes-one-reply", async () => {
        const before = await message.inputValue();
        await wand.click();
        await custom.waitFor();
        await custom.fill("Say that Thursday does not work and offer Friday afternoon instead.");
        const ms = await timed(async () => {
          await custom.press("Enter");
          await panel.waitFor({ state: "detached", timeout: MODEL_MS });
        });
        const after = await message.inputValue();
        if (after.trim().length === 0 || after === before) throw new Error("the reply did not change");
        if (!/friday/i.test(after)) throw new Error("the reply does not follow the instruction");
        return { ms, detail: `${after.length} characters` };
      })) &&
      (await step("cancel-stops-the-wait", async () => {
        const before = await message.inputValue();
        await wand.click();
        await status.waitFor();
        const ms = await timed(async () => {
          await status.getByRole("button", { name: "Cancel", exact: true }).click();
          await status.waitFor({ state: "detached" });
        });
        if (ms > INSTANT_MS) throw new Error(`Cancel took ${ms} ms`);
        if ((await panel.count()) !== 1) throw new Error("Cancel closed the panel");
        if ((await options.count()) !== 0) throw new Error("options show after Cancel");
        const focused = await custom.evaluate((field) => field === document.activeElement);
        if (!focused) throw new Error("the custom field does not have focus");
        if ((await message.inputValue()) !== before) throw new Error("Cancel changed the reply");
        await custom.press("Escape");
        await panel.waitFor({ state: "detached" });
        return { ms };
      }));
  } finally {
    if ((await message.count()) > 0) await message.fill("").catch(() => {});
    const client = new ImapFlow({
      host: account.imap.host,
      port: account.imap.port,
      secure: account.imap.security === "tls",
      auth: { user: process.env.EMAIL_SMOKE_USERNAME || address, pass: password },
      logger: false,
    });
    await client.connect();
    for (const folder of roleFolders) {
      const lock = await client.getMailboxLock(folder.path).catch(() => null);
      if (!lock) continue;
      const left = await client.search({ subject: marker }, { uid: true }).catch(() => false as const);
      if (left && left.length > 0) await client.messageDelete(left.join(","), { uid: true }).catch(() => {});
      lock.release();
    }
    await client.logout().catch(() => {});
  }
  await mkdir(REPORT_DIRECTORY, { recursive: true });
  const path = join(REPORT_DIRECTORY, "report.json");
  await writeFile(path, `${JSON.stringify({ at: new Date().toISOString(), steps }, null, 2)}\n`);
  for (const entry of steps)
    process.stdout.write(
      `${entry.passed ? "ok  " : "FAIL"} ${entry.name} ${entry.ms} ms ${entry.detail ?? ""} ${entry.error ?? ""}\n`,
    );
  process.stdout.write(`${path}\n`);
  process.exit(steps.every((entry) => entry.passed) ? 0 : 1);
}

await main();
