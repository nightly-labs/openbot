import { randomBytes } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { EmailChange, EmailFolder } from "@openbot/contracts/ipc";
import { ImapFlow } from "imapflow";
import { chromium, type Locator, type Page } from "playwright-core";

import { connectChannelE2e, writeReport } from "./channel-e2e-support";

const REPORT_DIRECTORY = join(".openbot-build", "email-optimistic-smoke");
const INSTANT_MS = 400;
const ARRIVAL_MS = 90_000;

interface Step {
  name: string;
  passed: boolean;
  ms: number;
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

function instant(ms: number, what: string): void {
  if (ms > INSTANT_MS) throw new Error(`${what} took ${ms} ms`);
}

async function pressUntil(button: Locator, appears: string, marker: string | null): Promise<number> {
  await button.waitFor();
  return button.evaluate(
    (element, { appears, marker }) =>
      new Promise<number>((done, fail) => {
        const shown = () =>
          [...document.querySelectorAll(appears)].some(
            (entry) => marker === null || entry.textContent?.includes(marker),
          );
        const started = performance.now();
        if (!(element instanceof HTMLElement)) return fail(new Error("the button is not an element"));
        element.click();
        const check = () => {
          if (shown()) return done(Math.round(performance.now() - started));
          if (performance.now() - started > 10_000) return fail(new Error(`${appears} did not appear`));
          setTimeout(check, 5);
        };
        check();
      }),
    { appears, marker },
  );
}

function countOf(text: string): number {
  const match = /(\d+)\s*$/.exec(text.trim());
  return match ? Number(match[1]) : 0;
}

async function main(): Promise<void> {
  const address = required("EMAIL_SMOKE_ADDRESS");
  const password = required("EMAIL_SMOKE_PASSWORD");
  const page = await appPage();
  const overview = await page.evaluate(() => window.openbot.email.overview());
  const account = overview.accounts.find((entry) => entry.address === address);
  if (!account) throw new Error("the app has no account for the smoke address");
  const roleFolders = overview.folders.filter(
    (folder) =>
      folder.accountId === account.id &&
      (folder.role === "inbox" || folder.role === "sent" || folder.role === "archive"),
  );
  const inbox = roleFolders.find((folder) => folder.role === "inbox");
  if (!inbox) throw new Error("the account has no inbox");
  const marker = `OpenBot undo smoke ${randomBytes(4).toString("hex")}`;
  const body = `${marker}: a test of undo send.`;
  const steps: Step[] = [];

  async function step(name: string, run: () => Promise<number | undefined>): Promise<boolean> {
    const started = Date.now();
    try {
      const ms = await run();
      steps.push({ name, passed: true, ms: ms ?? Date.now() - started });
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

  const composer = page.locator('form[aria-label="New email"]');
  const undo = page.getByRole("button", { name: "Undo", exact: true });
  const row: Locator = page.locator(".email-row").filter({ hasText: marker });
  const inboxPlace = page
    .locator(".email-side button")
    .filter({ hasText: /^Inbox/ })
    .first();

  async function compose(): Promise<void> {
    await page.keyboard.press("Escape");
    await page.locator("body").click({ position: { x: 1, y: 1 } });
    await page.keyboard.press("c");
    await composer.waitFor();
    await composer.getByLabel("To", { exact: true }).fill(address);
    await composer.getByLabel("Subject", { exact: true }).fill(marker);
    await composer.getByRole("textbox", { name: "Message" }).fill(body);
  }

  async function sendNow(): Promise<number> {
    return timed(async () => {
      await composer.getByRole("button", { name: "Send" }).click();
      await composer.waitFor({ state: "detached" });
      await undo.first().waitFor();
    });
  }

  try {
    await page.getByRole("button", { name: "Email", exact: true }).first().click();
    await page.locator(".email-rows, .email-reading").first().waitFor();

    (await step("send-closes-at-once", async () => {
      await compose();
      const ms = await sendNow();
      instant(ms, "closing the composer");
      return ms;
    })) &&
      (await step("undo-send-restores-draft", async () => {
        const ms = await pressUntil(undo.first(), 'form[aria-label="New email"]', null);
        instant(ms, "restoring the draft");
        const values = await composer.evaluate((form) =>
          [...form.querySelectorAll("input, textarea")].map((field) =>
            field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement ? field.value : "",
          ),
        );
        if (!values.includes(address) || !values.includes(marker) || !values.includes(body))
          throw new Error("the restored draft is not the same as the sent draft");
        return ms;
      })) &&
      (await step("undo-send-did-not-send", async () => {
        await page.waitForTimeout(7_000);
        const sent = roleFolders.find((folder) => folder.role === "sent");
        const found = await page.evaluate(
          async ({ input, marker }) =>
            (await window.openbot.email.list(input)).threads.some((thread) => thread.subject.includes(marker)),
          { input: { accountId: account.id, folderPath: inbox.path }, marker },
        );
        if (found) throw new Error("the undone email arrived");
        if (sent) {
          const inSent = await page.evaluate(
            async ({ input, marker }) =>
              (await window.openbot.email.list(input)).threads.some((thread) => thread.subject.includes(marker)),
            { input: { accountId: account.id, folderPath: sent.path }, marker },
          );
          if (inSent) throw new Error("the undone email is in Sent");
        }
        return undefined;
      })) &&
      (await step("send-after-undo-window-delivers", async () => {
        await sendNow();
        await undo.first().waitFor({ state: "detached", timeout: 10_000 });
        await row.first().waitFor({ timeout: ARRIVAL_MS });
        return undefined;
      })) &&
      (await step("mark-unread-count-at-once", async () => {
        await row.first().click();
        await page.waitForFunction(
          (selector) => document.querySelector(selector)?.getAttribute("aria-current") === "true",
          ".email-row[aria-current]",
        );
        await row.first().waitFor();
        await page.waitForFunction(() => !document.querySelector(".email-row[aria-current][data-unread]"));
        const before = countOf(await inboxPlace.innerText());
        const ms = await timed(async () => {
          await page.keyboard.press("u");
          await page.waitForFunction(
            ({ expected }) => {
              const button = [...document.querySelectorAll(".email-side button")].find((entry) =>
                entry.textContent?.trim().startsWith("Inbox"),
              );
              const match = /(\d+)\s*$/.exec(button?.textContent?.trim() ?? "");
              return (match ? Number(match[1]) : 0) === expected;
            },
            { expected: before + 1 },
          );
        });
        instant(ms, "the unread count");
        return ms;
      })) &&
      (await step("archive-toast-at-once", async () => {
        const ms = await timed(async () => {
          await page.keyboard.press("e");
          await row.first().waitFor({ state: "detached" });
          await undo.first().waitFor();
        });
        instant(ms, "archive and its toast");
        return ms;
      })) &&
      (await step("undo-archive-shows-at-once", async () => {
        const ms = await pressUntil(undo.first(), ".email-row", marker);
        instant(ms, "undo archive");
        await page.waitForTimeout(3_000);
        if ((await row.count()) === 0) throw new Error("the restored row went away again");
        return ms;
      }));
  } finally {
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
    process.stdout.write(`${entry.passed ? "ok  " : "FAIL"} ${entry.name} ${entry.ms} ms ${entry.error ?? ""}\n`);
  process.stdout.write(`${path}\n`);
  process.exit(steps.every((entry) => entry.passed) ? 0 : 1);
}

async function checkArchive(): Promise<void> {
  const name = "email-archive-smoke";
  const session = await connectChannelE2e(name);
  try {
    const results = await session.page.evaluate(async (base) => {
      const { createEmailController } = await import(`${base}features/email/email-controller.ts`);
      const { mockEmail, mockEmailDemo } = await import(`${base}preview/mock-email.ts`);
      const { createRoot } = await import("/@id/" + "solid-js");
      const until = async (label: string, ready: () => boolean) => {
        const end = performance.now() + 5000;
        while (!ready()) {
          if (performance.now() > end) throw new Error(label);
          await new Promise(requestAnimationFrame);
        }
      };
      const notice = (title: string) =>
        [...document.querySelectorAll<HTMLElement>('[data-sonner-toast]:not([data-removed="true"])')].find(
          (entry) => entry.querySelector("[data-title]")?.textContent === title,
        );
      const passed: string[] = [];
      for (const outcome of ["refused", "undo-pending", "success"]) {
        const seed = mockEmailDemo();
        seed.messages = [{ ...seed.messages[0], draft: true, ref: { folderPath: "Drafts", uid: 1 } }];
        const mail = mockEmail(seed, () => {});
        let release = () => {};
        const gate = new Promise<void>((resolve) => {
          release = resolve;
        });
        const changes: string[] = [];
        const host = {
          ...mail,
          onChanged: () => () => {},
          onSync: () => () => {},
          async apply(change: EmailChange) {
            changes.push(change.kind);
            if (change.kind === "archive") {
              await gate;
              if (outcome === "refused") return { ok: false, error: "server" };
            }
            return mail.apply(change);
          },
        };
        const { model, dispose } = createRoot((dispose: () => void) => ({
          dispose,
          model: createEmailController(
            host,
            { drafts: () => true, templates: () => false },
            () => ({}),
            outcome,
            () => null,
          ),
        }));
        try {
          const drafts = () =>
            model.data.overview?.folders.find((folder: EmailFolder) => folder.role === "drafts")?.total;
          await until("Drafts folder missing", () => drafts() === 1 && !model.data.loading);
          model.setPlace({ kind: "drafts" });
          await until("Draft missing", () => model.data.threads.length === 1);
          model.archive(model.data.threads[0].key);
          await until("Missing pending Undo", () => !!notice("Archiving…")?.querySelector("[data-action]"));
          if (notice("Archived") || model.data.threads.length || drafts() !== 0) throw new Error("Wrong pending state");
          if (outcome === "undo-pending") {
            notice("Archiving…")?.querySelector<HTMLButtonElement>("[data-action]")?.click();
            await until("Early Undo did not restore the draft", () => model.data.threads.length === 1);
          }
          release();
          if (outcome === "refused") {
            await until("Missing archive error", () => !!notice("Could not archive message."));
            const error = notice("Could not archive message.");
            if (
              !error?.textContent?.includes("The mail server refused the request.") ||
              error.querySelector("[data-action]") ||
              notice("The change could not be saved.")
            )
              throw new Error("Wrong archive error");
          } else {
            if (outcome === "success") {
              await until("Missing confirmed Undo", () => !!notice("Archived")?.querySelector("[data-action]"));
              notice("Archived")?.querySelector<HTMLButtonElement>("[data-action]")?.click();
            }
            await until("Missing reverse move", () => changes.join() === "archive,move");
          }
          await until("Draft or count not restored", () => model.data.threads.length === 1 && drafts() === 1);
          await until("Stale archive notice", () => !notice("Archived") && !notice("Archiving…"));
          passed.push(outcome);
        } finally {
          release();
          dispose();
        }
      }
      return passed;
    }, "/src/");
    process.stdout.write(`${writeReport(name, { passed: results })}\n`);
  } finally {
    await session.close();
  }
}

if (process.argv.includes("--archive")) await checkArchive();
else await main();
