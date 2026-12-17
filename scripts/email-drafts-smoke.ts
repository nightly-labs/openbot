import { randomBytes } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { ImapFlow, type ListResponse } from "imapflow";
import { chromium, type Page } from "playwright-core";

const REPORT_DIRECTORY = join(".openbot-build", "email-drafts-smoke");
const SAVE_MS = 15_000;
const UNDO_WINDOW_MS = 7_000;
const POLL_MS = 250;

interface Step {
  name: string;
  passed: boolean;
  ms: number;
  error?: string;
}

interface StoredDraft {
  subject: string;
  body: string;
  inReplyTo: string;
  flags: string[];
}

interface ImapTarget {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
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

function isLoopback(host: string): boolean {
  return host === "localhost" || host === "::1" || host.startsWith("127.");
}

async function withImap<T>(target: ImapTarget, run: (client: ImapFlow) => Promise<T>): Promise<T> {
  const client = new ImapFlow({
    host: target.host,
    port: target.port,
    secure: target.secure,
    auth: { user: target.user, pass: target.pass },
    logger: false,
    tls: { rejectUnauthorized: !isLoopback(target.host) },
  });
  await client.connect();
  try {
    return await run(client);
  } finally {
    await client.logout().catch(() => {});
  }
}

function draftsFolder(folders: ListResponse[]): ListResponse | undefined {
  return (
    folders.find((folder) => folder.specialUse === "\\Drafts") ??
    folders.find((folder) => /^(INBOX[./])?drafts?$/i.test(folder.path))
  );
}

function bodyOf(source: string): string {
  const start = source.indexOf("\r\n\r\n");
  return start === -1 ? "" : source.slice(start + 4).replaceAll("=\r\n", "");
}

function headerOf(source: string, name: string): string {
  const start = source.indexOf("\r\n\r\n");
  const head = start === -1 ? source : source.slice(0, start);
  const line = head.split("\r\n").find((entry) => entry.toLowerCase().startsWith(`${name.toLowerCase()}:`));
  return line ? line.slice(name.length + 1).trim() : "";
}

async function storedDrafts(target: ImapTarget, marker: string): Promise<StoredDraft[]> {
  return withImap(target, async (client) => {
    const folder = draftsFolder(await client.list());
    if (!folder) return [];
    const lock = await client.getMailboxLock(folder.path);
    try {
      const found: StoredDraft[] = [];
      const uids = await client.search({ all: true }, { uid: true });
      if (!uids || uids.length === 0) return found;
      for await (const message of client.fetch(
        uids.join(","),
        { envelope: true, flags: true, source: true },
        { uid: true },
      )) {
        const subject = message.envelope?.subject ?? "";
        const source = message.source?.toString("utf8") ?? "";
        const body = bodyOf(source);
        if (!subject.includes(marker) && !body.includes(marker)) continue;
        found.push({
          subject,
          body,
          inReplyTo: headerOf(source, "In-Reply-To"),
          flags: [...(message.flags ?? [])],
        });
      }
      return found;
    } finally {
      lock.release();
    }
  });
}

async function until<T>(read: () => Promise<T>, done: (value: T) => boolean, what: string): Promise<T> {
  const started = Date.now();
  let last = await read();
  while (!done(last)) {
    if (Date.now() - started > SAVE_MS) throw new Error(`${what}: last state ${JSON.stringify(last).slice(0, 300)}`);
    await new Promise((resolve) => setTimeout(resolve, POLL_MS));
    last = await read();
  }
  return last;
}

async function main(): Promise<void> {
  const address = required("EMAIL_SMOKE_ADDRESS");
  const password = required("EMAIL_SMOKE_PASSWORD");
  const page = await appPage();
  const serverId = process.env.EMAIL_SMOKE_SERVER_ID || undefined;
  const overview = await page.evaluate((server) => window.openbot.email.overview(server), serverId);
  const account = overview.accounts.find((entry) => entry.address === address);
  if (!account) throw new Error("the app has no account for the smoke address");
  const target: ImapTarget = {
    host: account.imap.host,
    port: account.imap.port,
    secure: account.imap.security === "tls",
    user: process.env.EMAIL_SMOKE_USERNAME || address,
    pass: password,
  };
  const marker = `drafts-smoke-${randomBytes(4).toString("hex")}`;
  const replySubject = `Launch date ${marker}`;
  const replyMessageId = `<${marker}@smoke.example>`;
  const steps: Step[] = [];
  const drafts = () => storedDrafts(target, marker);
  const onlyDraft = (text: string) => (found: StoredDraft[]) =>
    found.length === 1 && found[0] !== undefined && found[0].body.includes(text);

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
        error: String(cause).replaceAll(address, "<address>").slice(0, 400),
      });
      return false;
    }
  }

  await withImap(target, (client) =>
    client.append(
      "INBOX",
      [
        "From: Smoke Sender <sender@smoke.example>",
        `To: <${address}>`,
        `Subject: ${replySubject}`,
        `Message-ID: ${replyMessageId}`,
        `Date: ${new Date().toUTCString()}`,
        "Content-Type: text/plain; charset=utf-8",
        "",
        "Can we move the launch to Thursday?",
        "",
      ].join("\r\n"),
      [],
    ),
  );

  const mailboxes = page.getByRole("navigation", { name: "Mailboxes" });
  const place = (name: string) => mailboxes.getByRole("button", { name: new RegExp(`^${name}( \\d+)?$`) });
  const composer = page.getByRole("form", { name: "New email" });
  const threads = page.getByRole("list", { name: "Threads" });
  const row = (text: string) => threads.getByRole("button").filter({ hasText: text });
  const replyForm = page.getByRole("form", { name: /^Reply to/ });
  const undo = page.getByRole("button", { name: "Undo", exact: true });
  const firstText = `First ${marker}.`;
  const replyText = `Reply ${marker}.`;

  async function openEmail(): Promise<void> {
    await page.getByRole("navigation", { name: "Pages" }).getByRole("button", { name: "Email", exact: true }).click();
    await mailboxes.waitFor();
  }

  async function newEmail(subject: string): Promise<void> {
    await mailboxes.getByRole("button", { name: "New email" }).click();
    await composer.waitFor();
    await composer.getByLabel("To", { exact: true }).fill(address);
    await composer.getByLabel("Subject", { exact: true }).fill(subject);
  }

  async function sendAndWait(): Promise<void> {
    await page.getByRole("button", { name: "Send", exact: true }).click();
    await undo.first().waitFor();
    await undo.first().waitFor({ state: "detached", timeout: UNDO_WINDOW_MS + 5_000 });
  }

  try {
    await openEmail();
    const before = await withImap(target, async (client) => draftsFolder(await client.list())?.path ?? null);

    (await step("new-email-autosaves-full-text", async () => {
      await newEmail(`New ${marker}`);
      await composer.getByRole("textbox", { name: "Message" }).pressSequentially(firstText);
      await composer.getByRole("status").filter({ hasText: "Draft saved" }).waitFor({ timeout: SAVE_MS });
      const [saved] = await until(drafts, onlyDraft(firstText), "one draft with the full text");
      if (!saved?.flags.includes("\\Draft") || !saved.flags.includes("\\Seen"))
        throw new Error(`draft flags are ${saved?.flags.join(" ")}`);
      if (saved.subject !== `New ${marker}`) throw new Error("the draft subject is wrong");
    })) &&
      (await step("change-replaces-draft", async () => {
        await composer.getByRole("textbox", { name: "Message" }).pressSequentially(" Second.");
        await until(drafts, onlyDraft(`${firstText} Second.`), "one draft with the changed text");
      })) &&
      (await step("drafts-place-lists-draft", async () => {
        await place("Drafts").click();
        await row(`New ${marker}`).waitFor();
      })) &&
      (await step("drafts-place-opens-editor", async () => {
        await row(`New ${marker}`).click();
        const subject = page.getByRole("textbox", { name: "Subject", exact: true });
        await subject.waitFor();
        if ((await subject.inputValue()) !== `New ${marker}`) throw new Error("the editor subject is wrong");
        const message = page.getByRole("textbox", { name: "Message", exact: true });
        if (!(await message.inputValue()).includes(`${firstText} Second.`)) throw new Error("the editor text is wrong");
      })) &&
      (await step("editor-change-saves", async () => {
        const message = page.getByRole("textbox", { name: "Message", exact: true });
        await message.press("End");
        await message.pressSequentially(" Third.");
        await until(drafts, onlyDraft("Second. Third."), "one draft with the editor change");
      })) &&
      (await step("editor-keeps-cursor-after-list-refresh", async () => {
        await until(
          () => row(`New ${marker}`).allInnerTexts(),
          (texts) => texts.length === 1 && texts[0]?.includes("Third.") === true,
          "only the saved draft row in the list",
        );
        const message = page.getByRole("textbox", { name: "Message", exact: true });
        if (!(await message.evaluate((field) => field === document.activeElement)))
          throw new Error("the draft editor opened again and lost the cursor after the save");
      })) &&
      (await step("discard-deletes-draft", async () => {
        await page.getByRole("button", { name: "Discard", exact: true }).click();
        await until(drafts, (found) => found.length === 0, "no draft after discard");
        await row(`New ${marker}`).waitFor({ state: "detached" });
      }));

    (await step("reply-autosaves-with-reply-headers", async () => {
      await place("Inbox").click();
      await row(replySubject).click();
      const reply = replyForm.getByRole("textbox", { name: "Message" });
      await reply.pressSequentially(replyText);
      const [saved] = await until(drafts, onlyDraft(replyText), "one reply draft");
      if (saved?.inReplyTo !== replyMessageId) throw new Error(`In-Reply-To is ${saved?.inReplyTo}`);
      if (!saved.subject.startsWith("Re: ")) throw new Error(`reply subject is ${saved.subject}`);
    })) &&
      (await step("reply-draft-restores-and-stays-hidden", async () => {
        await place("Drafts").click();
        await row(replySubject).waitFor();
        await place("Inbox").click();
        await row(replySubject).click();
        const reply = replyForm.getByRole("textbox", { name: "Message" });
        await page.waitForFunction(
          ({ text }) => [...document.querySelectorAll("textarea")].some((field) => field.value === text),
          { text: replyText },
        );
        if ((await reply.inputValue()) !== replyText) throw new Error("the reply box lost its draft");
        if ((await page.getByText(replyText).count()) !== 0) throw new Error("the thread shows its reply draft");
      })) &&
      (await step("reply-send-deletes-draft", async () => {
        await sendAndWait();
        await until(drafts, (found) => found.length === 0, "no draft after the reply is sent");
      }));

    await step("empty-composer-deletes-draft", async () => {
      await newEmail(`Empty ${marker}`);
      await until(drafts, (found) => found.length === 1, "one draft for the subject");
      await composer.getByRole("button", { name: `Remove ${address}`, exact: true }).click();
      await composer.getByLabel("Subject", { exact: true }).fill("");
      await until(drafts, (found) => found.length === 0, "no draft for an empty composer");
      await page.getByRole("button", { name: "Discard", exact: true }).click();
      await composer.waitFor({ state: "detached" });
    });

    (await step("undo-send-keeps-draft", async () => {
      await newEmail(`Undo ${marker}`);
      await composer.getByRole("textbox", { name: "Message" }).pressSequentially(`Undo ${marker}.`);
      await until(drafts, onlyDraft(`Undo ${marker}.`), "one draft before send");
      await page.getByRole("button", { name: "Send", exact: true }).click();
      await undo.first().click();
      await composer.waitFor();
      await page.waitForTimeout(UNDO_WINDOW_MS);
      const kept = await drafts();
      if (kept.length !== 1) throw new Error(`${kept.length} drafts after undo send`);
    })) &&
      (await step("change-after-undo-replaces-draft", async () => {
        const message = composer.getByRole("textbox", { name: "Message" });
        await message.press("End");
        await message.pressSequentially(" More.");
        await until(drafts, onlyDraft(`Undo ${marker}. More.`), "one draft after undo and change");
      })) &&
      (await step("send-deletes-draft-and-delivers", async () => {
        await sendAndWait();
        await until(drafts, (found) => found.length === 0, "no draft after send");
        await until(
          () =>
            withImap(target, async (client) => {
              const lock = await client.getMailboxLock("INBOX");
              try {
                return (await client.search({ subject: `Undo ${marker}` }, { uid: true })) || [];
              } finally {
                lock.release();
              }
            }),
          (found) => found.length > 0,
          "the sent mail in INBOX",
        );
      }));

    await step("reload-flushes-pending-draft", async () => {
      await newEmail(`Flush ${marker}`);
      await page.reload();
      await until(
        drafts,
        (found) => found.length === 1 && found[0]?.subject === `Flush ${marker}`,
        "the draft saved when the page unloads",
      );
      await page.locator("body").waitFor();
    });

    await step("reload-during-undo-delivers", async () => {
      await openEmail();
      await newEmail(`Leave ${marker}`);
      const message = composer.getByRole("textbox", { name: "Message" });
      await message.pressSequentially(`Leave ${marker}.`);
      await composer.getByRole("status").filter({ hasText: "Draft saved" }).waitFor({ timeout: SAVE_MS });
      await message.pressSequentially(" More.");
      await page.getByRole("button", { name: "Send", exact: true }).click();
      await undo.first().waitFor();
      await page.reload();
      await until(
        () =>
          withImap(target, async (client) => {
            const lock = await client.getMailboxLock("INBOX");
            try {
              return (await client.search({ subject: `Leave ${marker}` }, { uid: true })) || [];
            } finally {
              lock.release();
            }
          }),
        (found) => found.length > 0,
        "the mail sent when the page unloads",
      );
      await page.locator("body").waitFor();
    });

    steps.push({ name: `drafts-folder-before:${before ?? "none"}`, passed: true, ms: 0 });
  } finally {
    await withImap(target, async (client) => {
      const folders = await client.list();
      for (const folder of folders) {
        const lock = await client.getMailboxLock(folder.path).catch(() => null);
        if (!lock) continue;
        try {
          const left = await client.search({ or: [{ subject: marker }, { body: marker }] }, { uid: true });
          if (left && left.length > 0) await client.messageDelete(left.join(","), { uid: true });
        } catch (cause) {
          process.stderr.write(`cleanup of ${folder.path} failed: ${String(cause).slice(0, 200)}\n`);
        } finally {
          lock.release();
        }
      }
    }).catch(() => {});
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
