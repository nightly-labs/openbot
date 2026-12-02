import { randomBytes } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { EmailFolder, EmailListInput, EmailOverview } from "@openbot/contracts/ipc";
import { ImapFlow } from "imapflow";
import { chromium, type Page } from "playwright-core";

const STEP_TIMEOUT_MS = 150_000;
const POLL_MS = 200;
const REPORT_DIRECTORY = join(".openbot-build", "email-sync-smoke");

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

function overview(page: Page): Promise<EmailOverview> {
  return page.evaluate(() => window.openbot.email.overview());
}

function listed(page: Page, input: EmailListInput, marker: string) {
  return page.evaluate(
    async ({ input, marker }) => {
      const found = (await window.openbot.email.list(input)).threads.find((thread) => thread.subject.includes(marker));
      return found ? { unread: found.unread, starred: found.starred, refs: found.refs } : null;
    },
    { input, marker },
  );
}

async function until<A>(check: () => Promise<A | null | false>): Promise<A> {
  const deadline = Date.now() + STEP_TIMEOUT_MS;
  while (Date.now() < deadline) {
    const value = await check();
    if (value !== null && value !== false) return value;
    await new Promise((done) => setTimeout(done, POLL_MS));
  }
  throw new Error("the app did not show the change in time");
}

function rawMessage(address: string, marker: string): string {
  return [
    `From: OpenBot Smoke <${address}>`,
    `To: <${address}>`,
    `Subject: ${marker}`,
    `Date: ${new Date().toUTCString()}`,
    `Message-ID: <${randomBytes(8).toString("hex")}@openbot.smoke>`,
    "Content-Type: text/plain; charset=utf-8",
    "",
    `${marker}: a test of email sync from another client.`,
    "",
  ].join("\r\n");
}

async function main(): Promise<void> {
  const address = required("EMAIL_SMOKE_ADDRESS");
  const password = required("EMAIL_SMOKE_PASSWORD");
  const page = await appPage();
  const start = await overview(page);
  const account = start.accounts.find((entry) => entry.address === address);
  if (!account) throw new Error("the app has no account for the smoke address");
  const inbox = start.folders.find((folder) => folder.accountId === account.id && folder.role === "inbox");
  if (!inbox) throw new Error("the account has no inbox");
  const inboxPath = inbox.path;
  const marker = `OpenBot sync smoke ${randomBytes(4).toString("hex")}`;
  const smokeFolder = marker;
  const client = new ImapFlow({
    host: account.imap.host,
    port: account.imap.port,
    secure: account.imap.security === "tls",
    auth: { user: process.env.EMAIL_SMOKE_USERNAME || address, pass: password },
    logger: false,
  });
  await client.connect();
  const steps: Step[] = [];
  const own = { accountId: account.id };
  let movedUid: number | null = null;
  let folderMade = false;

  async function step(name: string, run: () => Promise<void>): Promise<boolean> {
    const started = Date.now();
    try {
      await run();
      steps.push({ name, passed: true, ms: Date.now() - started });
      return true;
    } catch (cause) {
      steps.push({
        name,
        passed: false,
        ms: Date.now() - started,
        error: String(cause).replaceAll(address, "<address>").slice(0, 300),
      });
      return false;
    }
  }

  async function inInbox<A>(change: (uid: number) => Promise<A>, uid: number): Promise<A> {
    const lock = await client.getMailboxLock(inboxPath);
    try {
      return await change(uid);
    } finally {
      lock.release();
    }
  }

  try {
    const appended = await client.append(inboxPath, rawMessage(address, marker), []);
    const uid = appended && typeof appended === "object" ? appended.uid : undefined;
    if (!uid) throw new Error("the server gave no UID for the test message");
    const inboxInput = { ...own, folderPath: inboxPath };

    (await step("new-mail-in-inbox", async () => {
      await until(() => listed(page, inboxInput, marker));
    })) &&
      (await step("unread-filter-has-new-mail", async () => {
        await until(() => listed(page, { ...inboxInput, flag: "unread" }, marker));
      })) &&
      (await step("star-from-other-client", async () => {
        await inInbox((target) => client.messageFlagsAdd(String(target), ["\\Flagged"], { uid: true }), uid);
        await until(() => listed(page, { ...inboxInput, flag: "starred" }, marker));
      })) &&
      (await step("read-from-other-client", async () => {
        await inInbox((target) => client.messageFlagsAdd(String(target), ["\\Seen"], { uid: true }), uid);
        await until(async () => (await listed(page, { ...inboxInput, flag: "unread" }, marker)) === null);
      })) &&
      (await step("new-folder-from-other-client", async () => {
        await client.mailboxCreate(smokeFolder);
        folderMade = true;
        await until(async () =>
          (await overview(page)).folders.some(
            (folder: EmailFolder) => folder.accountId === account.id && folder.path === smokeFolder,
          ),
        );
      })) &&
      (await step("move-from-other-client", async () => {
        const moved = await inInbox((target) => client.messageMove(String(target), smokeFolder, { uid: true }), uid);
        movedUid = moved && typeof moved === "object" ? (moved.uidMap?.get(uid) ?? null) : null;
        await until(() => listed(page, { ...own, folderPath: smokeFolder }, marker));
        await until(async () => (await listed(page, inboxInput, marker)) === null);
      })) &&
      (await step("own-unstar-shows-at-once", async () => {
        const found = await listed(page, { ...own, folderPath: smokeFolder }, marker);
        if (!found?.starred) throw new Error("the moved message is not starred");
        await page.evaluate(
          ({ accountId, refs }) => window.openbot.email.apply({ kind: "flags", accountId, refs, flagged: false }),
          { accountId: account.id, refs: found.refs },
        );
        const after = await listed(page, { ...own, folderPath: smokeFolder }, marker);
        if (!after || after.starred) throw new Error("the list returned the page from before the edit");
      }));
  } finally {
    const inboxLock = await client.getMailboxLock(inboxPath);
    const left = await client.search({ subject: marker }, { uid: true }).catch(() => false as const);
    if (left && left.length > 0) await client.messageDelete(left.join(","), { uid: true }).catch(() => {});
    inboxLock.release();
    if (folderMade) {
      const lock = await client.getMailboxLock(smokeFolder).catch(() => null);
      if (lock) {
        await client.messageDelete(movedUid ? String(movedUid) : "1:*", { uid: movedUid !== null }).catch(() => {});
        lock.release();
      }
      await client.mailboxDelete(smokeFolder).catch(() => {});
      await step("deleted-folder-from-other-client", async () => {
        await until(async () => !(await overview(page)).folders.some((folder) => folder.path === smokeFolder));
      });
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

await main();
