import { randomBytes } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { chromium, type Page } from "playwright-core";

const REPORT_DIRECTORY = join(".openbot-build", "email-rename-smoke");

interface Step {
  name: string;
  passed: boolean;
  ms: number;
  error?: string;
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

function escaped(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

async function accountName(page: Page, accountId: string): Promise<string | null> {
  const overview = await page.evaluate(() => window.openbot.email.overview());
  return overview.accounts.find((entry) => entry.id === accountId)?.name ?? null;
}

async function main(): Promise<void> {
  const page = await appPage();
  const overview = await page.evaluate(() => window.openbot.email.overview());
  const wanted = process.env.EMAIL_SMOKE_ADDRESS;
  const account = overview.accounts.find((entry) => wanted === undefined || entry.address === wanted);
  if (!account) throw new Error("the app has no mailbox");
  const address = account.address;
  const original = account.name;
  const name = `OpenBot rename smoke ${randomBytes(4).toString("hex")}`;
  const steps: Step[] = [];

  async function step(title: string, run: () => Promise<void>): Promise<boolean> {
    const started = Date.now();
    try {
      await run();
      steps.push({ name: title, passed: true, ms: Date.now() - started });
      return true;
    } catch (cause) {
      steps.push({
        name: title,
        passed: false,
        ms: Date.now() - started,
        error: String(cause).replaceAll(address, "<address>").replaceAll(original, "<name>").slice(0, 300),
      });
      return false;
    }
  }

  const trigger = page.getByRole("button", { name: new RegExp(`, ${escaped(address)}$`) });
  const field = page.getByRole("textbox", { name: "Name", exact: true });
  const openDialog = async () => {
    await trigger.click();
    await page.getByRole("menuitem", { name: "Rename mailbox" }).click();
    await field.waitFor();
  };

  try {
    await page.getByRole("button", { name: "Email", exact: true }).first().click();
    (await step("dialog-shows-the-current-name", async () => {
      await openDialog();
      const value = await field.inputValue();
      if (value !== original) throw new Error("the field does not show the saved name");
    })) &&
      (await step("enter-saves-the-name", async () => {
        await field.fill(name);
        await field.press("Enter");
        await field.waitFor({ state: "detached" });
        await page.getByText(`Saved the name of ${address}`).first().waitFor();
        if ((await accountName(page, account.id)) !== name) throw new Error("the host did not save the name");
      })) &&
      (await step("dialog-shows-the-new-name", async () => {
        await openDialog();
        if ((await field.inputValue()) !== name) throw new Error("the field does not show the new name");
      })) &&
      (await step("escape-keeps-the-name", async () => {
        await field.fill("discarded");
        await field.press("Escape");
        await field.waitFor({ state: "detached" });
        if ((await accountName(page, account.id)) !== name) throw new Error("Escape changed the name");
      })) &&
      (await step("save-restores-the-old-name", async () => {
        await openDialog();
        await field.fill(original);
        await page.getByRole("button", { name: "Save", exact: true }).click();
        await field.waitFor({ state: "detached" });
        if ((await accountName(page, account.id)) !== original) throw new Error("the old name did not come back");
      }));
  } finally {
    if ((await accountName(page, account.id)) !== original)
      await page.evaluate(({ accountId, name }) => window.openbot.email.updateAccount({ accountId, name }), {
        accountId: account.id,
        name: original,
      });
  }
  await mkdir(REPORT_DIRECTORY, { recursive: true });
  const path = join(REPORT_DIRECTORY, "report.json");
  await writeFile(path, `${JSON.stringify({ at: new Date().toISOString(), steps }, null, 2)}\n`);
  for (const entry of steps)
    process.stdout.write(`${entry.passed ? "ok  " : "FAIL"} ${entry.name} ${entry.ms} ms ${entry.error ?? ""}\n`);
  process.stdout.write(`${path}\n`);
  process.exit(steps.every((entry) => entry.passed) ? 0 : 1);
}

await main();
