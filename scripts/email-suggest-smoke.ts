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

const LONG_DRAFT =
  "Thank you very much for your message. I have read it carefully, and I want to say that I am happy to help with this. I will look at the details again tomorrow morning, and then I will send you a full answer with all the information that you asked for.";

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
  const suggestWand = reply.getByRole("button", { name: "Suggest replies", exact: true });
  const improveWand = reply.getByRole("button", { name: "Improve draft", exact: true });
  const choices = reply.getByRole("group", { name: "Reply suggestions" });
  const improve = reply.getByRole("group", { name: "Improve draft" });
  const chips = choices.locator(".email-suggest-chip").filter({ hasNot: page.locator("svg") });
  const status = choices.getByRole("status");
  const describe = reply.getByRole("button", { name: "Describe…", exact: true });
  const custom = choices.getByRole("textbox", { name: "Describe the reply you want" });
  const change = improve.getByRole("textbox", { name: "Describe the change" });
  const undo = improve.getByRole("button", { name: "Undo", exact: true });
  const message = reply.getByRole("textbox", { name: "Message" });
  const row = page.locator(".email-row").filter({ hasText: marker });
  const hasFocus = (target: typeof message) => target.evaluate((element) => element === document.activeElement);
  const isReadOnly = () => message.evaluate((field) => field instanceof HTMLTextAreaElement && field.readOnly);
  const previewing = () => reply.evaluate((form) => form.hasAttribute("data-preview"));
  const composerHeight = () => reply.evaluate((form) => Math.round(form.getBoundingClientRect().height));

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
        attachments: [],
      });
      if (!sent.ok) throw new Error(`send refused: ${sent.error}`);
      await page.getByRole("button", { name: "Email", exact: true }).first().click();
      await row.first().waitFor({ timeout: ARRIVAL_MS });
      return undefined;
    })) &&
      (await step("open-thread-shows-wand", async () => {
        await row.first().click();
        await suggestWand.waitFor();
        await message.fill("");
        return undefined;
      })) &&
      (await step("wand-opens-chips-at-once-and-keeps-the-composer-size", async () => {
        const before = await composerHeight();
        const ms = await timed(async () => {
          await suggestWand.click();
          await choices.waitFor();
          await status.waitFor();
        });
        if (ms > INSTANT_MS) throw new Error(`the chips took ${ms} ms`);
        if ((await suggestWand.getAttribute("aria-expanded")) !== "true") throw new Error("the wand is not expanded");
        const after = await composerHeight();
        if (Math.abs(after - before) > 1) throw new Error(`the composer changed from ${before} to ${after} px`);
        return { ms, detail: `composer ${after} px` };
      })) &&
      (await step("three-chips-arrive", async () => {
        const ms = await timed(async () => {
          await chips.first().waitFor({ timeout: MODEL_MS });
        });
        const count = await chips.count();
        if (count !== 3) throw new Error(`${count} chips`);
        return { ms, detail: `${count} chips` };
      })) &&
      (await step("hover-previews-the-reply", async () => {
        await chips.first().hover();
        await page.waitForFunction(() => document.querySelector("form[data-preview]") !== null);
        const shown = await message.inputValue();
        if (shown.trim().length === 0) throw new Error("the preview is empty");
        if (!(await isReadOnly())) throw new Error("the message field is editable during the preview");
        await page.mouse.move(1, 1);
        await page.waitForFunction(() => document.querySelector("form[data-preview]") === null);
        if ((await message.inputValue()) !== "") throw new Error("the preview stayed in the message field");
        return { detail: `${shown.length} characters` };
      })) &&
      (await step("escape-closes-the-chips", async () => {
        await chips.first().focus();
        if (!(await previewing())) throw new Error("focus does not preview the reply");
        await chips.first().press("Escape");
        await choices.waitFor({ state: "detached" });
        if (!(await hasFocus(message))) throw new Error("the message field does not have focus");
        if ((await message.inputValue()) !== "") throw new Error("Escape kept the preview");
        if ((await reply.count()) !== 1) throw new Error("Escape closed the thread");
        return undefined;
      })) &&
      (await step("reopen-shows-saved-chips-at-once", async () => {
        const ms = await timed(async () => {
          await suggestWand.click();
          await chips.first().waitFor();
        });
        if (ms > INSTANT_MS) throw new Error(`the saved chips took ${ms} ms`);
        return { ms, detail: `${await chips.count()} chips` };
      })) &&
      (await step("pick-fills-the-reply", async () => {
        await chips.first().hover();
        await page.waitForFunction(() => document.querySelector("form[data-preview]") !== null);
        const preview = await message.inputValue();
        await chips.first().click();
        await choices.waitFor({ state: "detached" });
        const value = await message.inputValue();
        if (value.trim().length === 0 || value !== preview) throw new Error("the reply text is not the chip text");
        if (!(await hasFocus(message))) throw new Error("the message field does not have focus");
        if (await isReadOnly()) throw new Error("the message field stayed read-only");
        return { detail: `${value.length} characters` };
      })) &&
      (await step("wand-offers-rewrites-for-a-draft", async () => {
        const ms = await timed(async () => {
          await improveWand.click();
          await improve.getByRole("button", { name: "Shorter", exact: true }).waitFor();
        });
        if (ms > INSTANT_MS) throw new Error(`the rewrite chips took ${ms} ms`);
        if ((await undo.count()) !== 0) throw new Error("Undo shows before a rewrite");
        return { ms };
      })) &&
      (await step("shorter-rewrites-the-draft", async () => {
        await message.fill(LONG_DRAFT);
        const before = await message.inputValue();
        const shorter = improve.getByRole("button", { name: "Shorter", exact: true });
        await shorter.click();
        if (!(await isReadOnly())) throw new Error("the message field is editable during the rewrite");
        const ms = await timed(async () => {
          await undo.waitFor({ timeout: MODEL_MS });
        });
        const after = await message.inputValue();
        if (after.trim().length === 0 || after === before) throw new Error("the draft did not change");
        if (await isReadOnly()) throw new Error("the message field stayed read-only");
        if ((await improve.count()) !== 1) throw new Error("the rewrite closed the chips");
        return { ms, detail: `${before.length} to ${after.length} characters` };
      })) &&
      (await step("undo-restores-the-draft", async () => {
        const rewritten = await message.inputValue();
        await undo.click();
        await undo.waitFor({ state: "detached" });
        const restored = await message.inputValue();
        if (restored === rewritten) throw new Error("Undo did not change the draft");
        return { detail: `${restored.length} characters` };
      })) &&
      (await step("describe-morphs-into-a-field-and-back", async () => {
        const before = await composerHeight();
        await describe.click();
        await change.waitFor();
        if (!(await hasFocus(change))) throw new Error("the field does not have focus");
        const during = await composerHeight();
        if (Math.abs(during - before) > 1) throw new Error(`the composer changed from ${before} to ${during} px`);
        await change.press("Escape");
        await change.waitFor({ state: "detached" });
        if ((await improve.count()) !== 1) throw new Error("Escape closed the chips");
        if (!(await hasFocus(describe))) throw new Error("the Describe chip does not have focus");
        return { detail: `composer ${during} px` };
      })) &&
      (await step("cancel-stops-a-rewrite", async () => {
        const before = await message.inputValue();
        await improve.getByRole("button", { name: "Improve", exact: true }).click();
        const ms = await timed(async () => {
          await improve.getByRole("button", { name: "Cancel", exact: true }).click();
          await page.waitForFunction(() => document.querySelector("form[data-preview]") === null);
        });
        if (ms > INSTANT_MS) throw new Error(`Cancel took ${ms} ms`);
        if ((await message.inputValue()) !== before) throw new Error("Cancel changed the draft");
        if (await isReadOnly()) throw new Error("the message field stayed read-only");
        return { ms };
      })) &&
      (await step("described-change-rewrites-the-draft", async () => {
        const before = await message.inputValue();
        await describe.click();
        await change.fill("Add that Friday afternoon also works.");
        const ms = await timed(async () => {
          await change.press("Enter");
          await change.waitFor({ state: "detached", timeout: MODEL_MS });
        });
        const after = await message.inputValue();
        if (after === before) throw new Error("the draft did not change");
        if (!/friday/i.test(after)) throw new Error("the draft does not follow the instruction");
        await improveWand.click();
        await improve.waitFor({ state: "detached" });
        return { ms, detail: `${after.length} characters` };
      })) &&
      (await step("cancel-stops-a-described-reply", async () => {
        await message.fill("");
        await suggestWand.click();
        await chips.first().waitFor({ timeout: MODEL_MS });
        await describe.click();
        await custom.fill("Say that Thursday does not work and offer Friday afternoon instead.");
        await custom.press("Enter");
        const ms = await timed(async () => {
          await choices.getByRole("button", { name: "Cancel", exact: true }).click();
          await choices.getByRole("button", { name: "Back", exact: true }).waitFor();
        });
        if (ms > INSTANT_MS) throw new Error(`Cancel took ${ms} ms`);
        if (!(await hasFocus(custom))) throw new Error("the field does not have focus");
        if ((await message.inputValue()) !== "") throw new Error("Cancel changed the reply");
        return { ms };
      })) &&
      (await step("described-reply-fills-the-composer", async () => {
        const ms = await timed(async () => {
          await custom.press("Enter");
          await choices.waitFor({ state: "detached", timeout: MODEL_MS });
        });
        const after = await message.inputValue();
        if (after.trim().length === 0) throw new Error("the reply is empty");
        if (!/friday/i.test(after)) throw new Error("the reply does not follow the instruction");
        return { ms, detail: `${after.length} characters` };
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
