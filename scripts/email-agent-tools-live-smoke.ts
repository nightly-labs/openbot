import { randomBytes } from "node:crypto";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { EMAIL_SECURITY, type EmailSecurity, type EmailServer, type EmailSyncStatus } from "@openbot/contracts/ipc";
import { redactPostText, redactText, registerSecretValue } from "@openbot/logging";
import { Effect } from "effect";
import { z } from "zod";
import { AgentEmailTools } from "../src/backend/agent/email-tool";
import { createEmailService } from "../src/main/email/email-service";
import type { SecretStorageCipher } from "../src/main/secret-storage-cipher";

const OUT = resolve(import.meta.dirname, "../.openbot-build/email-agent-tools-live");
const FIRST_SYNC_MS = 300_000;
const ARRIVAL_MS = 180_000;
const POLL_MS = 3_000;
const STALE_FOLDER = /(^|[/.])OpenBot test [0-9a-f]{4}$/u;
const STALE_SUBJECT = /^(Re: )?OpenBot agent test obtest[0-9a-f]{8}$/u;

const cipher: SecretStorageCipher = {
  canPersist: () => true,
  encrypt: (value) => Buffer.from(value, "utf8").reverse(),
  decrypt: (value) => Buffer.from(value).reverse().toString("utf8"),
};

function required(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`${name} is not set.`);
  return value;
}

function isSecurity(value: string): value is EmailSecurity {
  return EMAIL_SECURITY.some((security) => security === value);
}

function serverOverride(prefix: "IMAP" | "SMTP", detected: EmailServer | null): EmailServer | null {
  const host = process.env[`EMAIL_SMOKE_${prefix}_HOST`];
  const port = process.env[`EMAIL_SMOKE_${prefix}_PORT`];
  const security = process.env[`EMAIL_SMOKE_${prefix}_SECURITY`];
  if (!host && !detected) return null;
  return {
    host: host ?? detected?.host ?? "",
    port: port ? Number(port) : (detected?.port ?? (prefix === "IMAP" ? 993 : 465)),
    security: security && isSecurity(security) ? security : (detected?.security ?? "tls"),
  };
}

const threadSchema = z.object({
  id: z.string(),
  subject: z.string(),
  unread: z.boolean().optional(),
  tags: z.array(z.string()).optional(),
});
const foundSchema = z.object({ threads: z.array(threadSchema), next: z.string().optional() });
const folderSchema = z.object({
  folder: z.string(),
  role: z.string().optional(),
  icon: z.string().optional(),
  unread: z.number().optional(),
  total: z.number(),
});
const mailboxesSchema = z.object({
  mailboxes: z.array(
    z.object({
      address: z.string(),
      problem: z.string().optional(),
      folders: z.array(folderSchema),
      rules: z.array(z.object({ sender: z.string(), folder: z.string() })).optional(),
      signature: z.string().optional(),
    }),
  ),
  tags: z.array(z.object({ tag: z.string(), color: z.string() })),
  signatures: z.array(z.object({ signature: z.string() })).optional(),
  templates: z.array(z.object({ template: z.string(), design: z.string() })).optional(),
});
const readSchema = z.object({
  note: z.string(),
  conversations: z.array(
    z.object({
      id: z.string(),
      error: z.string().optional(),
      messages: z.array(z.object({ text: z.string() })).optional(),
    }),
  ),
});

interface Step {
  name: string;
  passed: boolean;
  ms: number;
  details: string;
  error?: string;
}

interface Answer {
  ok: boolean;
  text: string;
  json: unknown;
  chars: number;
  ms: number;
}

async function main(): Promise<void> {
  const address = required("EMAIL_SMOKE_ADDRESS").toLowerCase();
  const password = required("EMAIL_SMOKE_PASSWORD");
  registerSecretValue(password, { allowShort: true });
  const username = process.env.EMAIL_SMOKE_USERNAME?.trim() || address;
  const sendMail = process.env.EMAIL_SMOKE_NO_SEND !== "1";
  const directory = await mkdtemp(join(tmpdir(), "openbot-agent-email-live-"));
  const workspace = join(directory, "workspace");
  await mkdir(workspace, { recursive: true });
  const marker = `obtest${randomBytes(4).toString("hex")}`;
  const tagName = `OpenBot test ${marker.slice(-4)}`;
  const folderName = `OpenBot test ${marker.slice(-4)}`;
  const syncEvents: EmailSyncStatus[][] = [];
  const syncWaiters = new Set<() => void>();
  const service = createEmailService({
    directory,
    cipher,
    onChanged: () => {},
    onTemplatesChanged: () => {},
    onSyncChanged: (accounts) => {
      syncEvents.push(accounts);
      for (const wake of syncWaiters) wake();
    },
    generateText: () => Effect.succeed(""),
    drafts: { read: () => Effect.succeed(null), discard: () => Effect.void },
  });
  const tools = new AgentEmailTools(() => service);
  const context = {
    workspacePath: () => workspace,
    redact: redactPostText,
    agentId: "agent-live-smoke",
    turnId: "turn-live-smoke",
    requestedByAdministrator: () => true,
  };
  const steps: Step[] = [];

  async function call(tool: string, args: unknown): Promise<Answer> {
    const started = performance.now();
    const answer = await Effect.runPromise(tools.handle(tool, args, context));
    const ms = Math.round(performance.now() - started);
    const text = answer.contentItems.map((item) => item.text).join("\n");
    let json: unknown = null;
    try {
      json = JSON.parse(text);
    } catch {
      json = null;
    }
    return { ok: answer.success, text, json, chars: text.length, ms };
  }

  async function expectOk(tool: string, args: unknown): Promise<Answer> {
    const answer = await call(tool, args);
    if (!answer.ok) throw new Error(`${tool} refused: ${answer.text}`);
    return answer;
  }

  async function step(name: string, run: () => Promise<string>): Promise<boolean> {
    const started = Date.now();
    try {
      const details = await run();
      steps.push({ name, passed: true, ms: Date.now() - started, details: redactText(details) });
      return true;
    } catch (cause) {
      const error = redactText(cause instanceof Error ? cause.message : String(cause));
      steps.push({ name, passed: false, ms: Date.now() - started, details: "", error });
      return false;
    }
  }

  async function until<T>(deadlineMs: number, probe: () => Promise<T | null>): Promise<T | null> {
    const deadline = Date.now() + deadlineMs;
    for (;;) {
      const value = await probe();
      if (value !== null || Date.now() > deadline) return value;
      await new Promise((wake) => setTimeout(wake, POLL_MS));
    }
  }

  async function mailboxes() {
    return mailboxesSchema.parse((await expectOk("email_mailboxes", { allFolders: true })).json);
  }

  async function folderOf(name: string) {
    return (await mailboxes()).mailboxes[0]?.folders.find((entry) => entry.folder.endsWith(name)) ?? null;
  }

  async function testThreads(folder: string, pattern: RegExp) {
    const found = [];
    for (const args of [
      { folder, limit: 30 },
      { folder, query: "OpenBot agent test", limit: 20 },
    ]) {
      const answer = await call("email_find", args);
      if (answer.ok)
        found.push(...foundSchema.parse(answer.json).threads.filter((entry) => pattern.test(entry.subject)));
    }
    return [...new Map(found.map((entry) => [entry.id, entry])).values()];
  }

  async function findMarker(folder: string) {
    return (await testThreads(folder, new RegExp(`OpenBot agent test ${marker}$`, "u")))[0] ?? null;
  }

  const state: { firstId: string | null; selfId: string | null; folderMade: boolean; tagMade: boolean } = {
    firstId: null,
    selfId: null,
    folderMade: false,
    tagMade: false,
  };

  try {
    await Effect.runPromise(service.setSettings({ enabled: true }));
    const detected = await Effect.runPromise(service.detect({ address }));
    const imap = serverOverride("IMAP", detected.imap);
    const smtp = serverOverride("SMTP", detected.smtp);
    const added = await step("add the mailbox", async () => {
      if (!imap || !smtp) throw new Error("no IMAP or SMTP server was found for this address");
      const result = await Effect.runPromise(
        service.addAccount({ address, name: "OpenBot Agent Test", username, password, imap, smtp }),
      );
      if (!result.ok) throw new Error(`the mail server refused the mailbox: ${result.error}`);
      return JSON.stringify({ provider: detected.providerId, imap: imap.host, smtp: smtp.host });
    });
    if (!added) return;

    await step("first sync", async () => {
      const done = await new Promise<boolean>((resolveDone) => {
        const check = () => {
          const last = syncEvents.at(-1);
          if (!last || syncEvents.length < 2 || last.some((status) => status.total > 0)) return;
          clearTimeout(timer);
          syncWaiters.delete(check);
          resolveDone(true);
        };
        const timer = setTimeout(() => {
          syncWaiters.delete(check);
          resolveDone(false);
        }, FIRST_SYNC_MS);
        syncWaiters.add(check);
        check();
      });
      return JSON.stringify({ finished: done, events: syncEvents.length });
    });

    await step("remove what earlier runs left", async () => {
      const folders = (await mailboxes()).mailboxes[0]?.folders ?? [];
      const staleFolders = folders.filter((entry) => STALE_FOLDER.test(entry.folder));
      for (const entry of staleFolders) await call("email_organize", { action: "delete_folder", folder: entry.folder });
      const staleMail: Record<string, number> = {};
      for (const folder of ["inbox", "junk", "sent", "drafts"]) {
        const ids = (await testThreads(folder, STALE_SUBJECT)).map((thread) => thread.id);
        if (ids.length > 0) await call("email_update", { ids, action: "trash" });
        if (ids.length > 0) staleMail[folder] = ids.length;
      }
      return JSON.stringify({ staleFolders: staleFolders.length, staleMail });
    });

    await step("email_mailboxes", async () => {
      const answer = await expectOk("email_mailboxes", {});
      const view = mailboxesSchema.parse(answer.json);
      const box = view.mailboxes[0];
      if (!box) throw new Error("no mailbox");
      if (box.problem) throw new Error(`the mailbox has a problem: ${box.problem}`);
      const roles = box.folders.flatMap((entry) => (entry.role ? [entry.role] : []));
      if (!roles.includes("inbox")) throw new Error("no inbox role");
      return JSON.stringify({
        folders: box.folders.length,
        roles,
        tags: view.tags.length,
        rules: box.rules?.length ?? 0,
        chars: answer.chars,
        ms: answer.ms,
        allChars: (await expectOk("email_mailboxes", { allFolders: true })).chars,
      });
    });

    await step("email_find inbox, unread and query", async () => {
      const inbox = await expectOk("email_find", { limit: 10 });
      const threads = foundSchema.parse(inbox.json).threads;
      state.firstId = threads[0]?.id ?? null;
      const unread = await expectOk("email_find", { unread: true, limit: 5 });
      const unreadThreads = foundSchema.parse(unread.json).threads;
      if (unreadThreads.some((thread) => !thread.unread)) throw new Error("a read thread is in the unread search");
      const word = threads[0]?.subject.split(/\s+/u).find((part) => part.length > 4);
      const query = word ? await expectOk("email_find", { query: word, limit: 5 }) : null;
      const next = foundSchema.parse(inbox.json).next;
      const page2 = next ? await expectOk("email_find", { cursor: next, limit: 10 }) : null;
      const ids = new Set(threads.map((thread) => thread.id));
      const repeated = page2 ? foundSchema.parse(page2.json).threads.filter((thread) => ids.has(thread.id)).length : 0;
      if (repeated > 0) throw new Error(`the second page repeats ${repeated} threads`);
      return JSON.stringify({
        inbox: {
          threads: threads.length,
          chars: inbox.chars,
          ms: inbox.ms,
          perThread: Math.round(inbox.chars / Math.max(1, threads.length)),
        },
        unread: { threads: unreadThreads.length, ms: unread.ms },
        query: query ? { threads: foundSchema.parse(query.json).threads.length, ms: query.ms } : null,
        page2: page2 ? { threads: foundSchema.parse(page2.json).threads.length, ms: page2.ms } : null,
      });
    });

    if (state.firstId)
      await step("email_read the newest inbox conversation", async () => {
        const plain = await expectOk("email_read", { ids: [state.firstId] });
        const full = await expectOk("email_read", { ids: [state.firstId], full: true });
        const conversation = readSchema.parse(plain.json).conversations[0];
        if (!conversation || conversation.error) throw new Error(conversation?.error ?? "no conversation");
        return JSON.stringify({
          messages: conversation.messages?.length ?? 0,
          chars: plain.chars,
          fullChars: full.chars,
          ms: plain.ms,
        });
      });

    await step("tags: make, tag, find by tag, untag, recolor, delete", async () => {
      if (!state.firstId) throw new Error("no inbox conversation to tag");
      await expectOk("email_organize", { action: "create_tag", name: tagName, color: "teal" });
      state.tagMade = true;
      await expectOk("email_update", { ids: [state.firstId], action: "tag", tag: tagName });
      const tagged = await expectOk("email_find", { tag: tagName });
      const hits = foundSchema.parse(tagged.json).threads.map((thread) => thread.id);
      if (!hits.includes(state.firstId)) throw new Error("the tagged conversation is not found by its tag");
      await expectOk("email_update", { ids: [state.firstId], action: "untag", tag: tagName });
      await expectOk("email_organize", { action: "color_tag", tag: tagName, color: "pink" });
      const colored = (await mailboxes()).tags.find((tag) => tag.tag === tagName);
      if (colored?.color !== "pink") throw new Error("the tag color did not change");
      await expectOk("email_organize", { action: "delete_tag", tag: tagName });
      state.tagMade = false;
      return JSON.stringify({ taggedFound: hits.length });
    });

    await step("folders and rules: make, rule by domain and address, remove", async () => {
      await expectOk("email_organize", { action: "create_folder", name: folderName });
      state.folderMade = true;
      const made = await until(30_000, () => folderOf(folderName));
      if (!made) throw new Error("the new folder is not in email_mailboxes");
      await expectOk("email_organize", { action: "set_rule", sender: `${marker}.example.com`, folder: made.folder });
      await expectOk("email_organize", { action: "set_rule", sender: `x@${marker}.example.com`, folder: made.folder });
      const rules = (await mailboxes()).mailboxes[0]?.rules ?? [];
      if (rules.filter((rule) => rule.sender.includes(marker)).length !== 2) throw new Error("the rules are missing");
      await expectOk("email_organize", { action: "remove_rule", sender: `${marker}.example.com` });
      await expectOk("email_organize", { action: "remove_rule", sender: `x@${marker}.example.com` });
      const left = (await mailboxes()).mailboxes[0]?.rules ?? [];
      if (left.some((rule) => rule.sender.includes(marker))) throw new Error("a rule was not removed");
      return JSON.stringify({ folder: made.folder });
    });

    await step("folder icon, folder and tag order, signatures and templates (no mail sent)", async () => {
      const folder = await folderOf(folderName);
      if (!folder) throw new Error("the test folder is gone");
      await expectOk("email_organize", { action: "set_folder_icon", folder: folder.folder, icon: "🧪" });
      await expectOk("email_organize", { action: "order_folders", order: [folder.folder] });
      const ordered = (await mailboxes()).mailboxes[0]?.folders ?? [];
      const firstCustom = ordered.find((entry) => entry.role === undefined);
      if (firstCustom?.folder !== folder.folder) throw new Error("the test folder is not the first custom folder");
      if (firstCustom?.icon !== "🧪") throw new Error("the folder icon is missing");
      const systemIcon = await call("email_organize", { action: "set_folder_icon", folder: "inbox", icon: "🧪" });
      if (systemIcon.ok) throw new Error("an icon on a system folder was not refused");
      await expectOk("email_organize", { action: "set_folder_icon", folder: folder.folder, icon: "none" });
      await expectOk("email_organize", { action: "create_tag", name: tagName, color: "teal" });
      state.tagMade = true;
      await expectOk("email_organize", { action: "order_tags", order: [tagName] });
      const firstTag = (await mailboxes()).tags[0]?.tag;
      await expectOk("email_organize", { action: "delete_tag", tag: tagName });
      state.tagMade = false;
      if (firstTag !== tagName) throw new Error("the test tag is not first");

      await expectOk("email_templates", { action: "create_signature", name: tagName, text: `Signature ${marker}` });
      await expectOk("email_templates", { action: "default_signature", signature: tagName });
      await expectOk("email_templates", {
        action: "create_template",
        name: tagName,
        subject: `Template ${marker}`,
        text: `Template text ${marker}`,
        design: "letter",
      });
      const library = await mailboxes();
      if (library.mailboxes[0]?.signature !== tagName) throw new Error("the default signature is not set");
      if (library.templates?.find((entry) => entry.template === tagName)?.design !== "letter")
        throw new Error("the template is not in email_mailboxes");
      const plan = await Effect.runPromise(tools.planSend({ to: [address], template: tagName }, context));
      if (plan.kind !== "confirm") throw new Error(`no Send card: ${plan.response.contentItems[0]?.text ?? ""}`);
      const letterOk =
        plan.letter.subject === `Template ${marker}` &&
        plan.letter.text.startsWith(`Template text ${marker}`) &&
        plan.letter.text.includes(`Signature ${marker}`) &&
        plan.letter.template?.design === "letter";
      if (!letterOk) throw new Error("the planned mail does not use the template and the signature");
      await expectOk("email_templates", { action: "delete_template", template: tagName });
      await expectOk("email_templates", { action: "delete_signature", signature: tagName });
      const after = await mailboxes();
      if (after.mailboxes[0]?.signature || (after.templates?.length ?? 0) > 0 || (after.signatures?.length ?? 0) > 0)
        throw new Error("a signature or template is left");
      return JSON.stringify({ folders: ordered.length, sent: false });
    });

    if (sendMail)
      await step("email_send to the mailbox itself after the Send press", async () => {
        const plan = await Effect.runPromise(
          tools.planSend(
            { to: [address], subject: `OpenBot agent test ${marker}`, text: `Test mail ${marker}. You can delete it.` },
            context,
          ),
        );
        if (plan.kind !== "confirm") throw new Error(`no Send card: ${plan.response.contentItems[0]?.text ?? ""}`);
        const sent = await Effect.runPromise(tools.send(plan.letter).pipe(Effect.mapError((error) => error.cause)));
        const arrived = await until(ARRIVAL_MS, () => findMarker("inbox"));
        if (!arrived) throw new Error("the test mail did not arrive in the inbox");
        state.selfId = arrived.id;
        return JSON.stringify({ status: sent.status, arrived: true });
      });

    if (state.selfId)
      await step("reply draft, move to the test folder, mark read, trash, delete the folder", async () => {
        const selfId = state.selfId ?? "";
        const read = readSchema.parse((await expectOk("email_read", { ids: [selfId] })).json);
        if (!read.conversations[0]?.messages?.some((message) => message.text.includes(marker)))
          throw new Error(
            `the test mail text is not in email_read: ${JSON.stringify(
              read.conversations[0]?.messages?.map((message) => message.text.length) ?? read.conversations[0]?.error,
            )}`,
          );
        const draft = await Effect.runPromise(
          tools.planSend({ replyTo: selfId, text: `Draft reply ${marker}`, draft: true }, context),
        );
        if (draft.kind !== "result" || !draft.response.success) throw new Error("the reply draft was refused");
        const folder = await folderOf(folderName);
        if (!folder) throw new Error("the test folder is gone");
        await expectOk("email_update", { ids: [selfId], action: "move", folder: folder.folder });
        const filed = await until(60_000, async () => ((await folderOf(folderName))?.total ?? 0) > 0 || null);
        const refused = await call("email_organize", { action: "delete_folder", folder: folder.folder });
        await expectOk("email_organize", { action: "mark_folder_read", folder: folder.folder });
        await expectOk("email_update", { ids: [selfId], action: "trash" });
        const drafts = await until(60_000, () => findMarker("drafts"));
        if (drafts) await expectOk("email_update", { ids: [drafts.id], action: "trash" });
        const empty = await until(60_000, async () => ((await folderOf(folderName))?.total ?? 1) === 0 || null);
        await expectOk("email_organize", { action: "delete_folder", folder: folder.folder });
        state.folderMade = false;
        return JSON.stringify({
          filedCount: filed === true,
          fullFolderRefused: !refused.ok,
          draftFound: drafts !== null,
          emptied: empty === true,
        });
      });
  } finally {
    await step("clean up", async () => {
      const left: string[] = [];
      if (state.tagMade && !(await call("email_organize", { action: "delete_tag", tag: tagName })).ok) left.push("tag");
      for (const folder of ["inbox", "sent"]) {
        const stray = await findMarker(folder).catch(() => null);
        if (stray) await call("email_update", { ids: [stray.id], action: "trash" });
      }
      if (state.folderMade) {
        const folder = await folderOf(folderName).catch(() => null);
        if (!folder || !(await call("email_organize", { action: "delete_folder", folder: folder.folder })).ok)
          left.push(`folder ${folder?.folder ?? folderName}`);
      }
      if (left.length > 0) throw new Error(`delete these by hand: ${left.join(", ")}`);
      return "ok";
    });
    await service.dispose();
    await rm(directory, { recursive: true, force: true });
    await mkdir(OUT, { recursive: true });
    const report = { at: new Date().toISOString(), passed: steps.every((entry) => entry.passed), steps };
    await writeFile(join(OUT, "report.json"), `${redactText(JSON.stringify(report, null, 2))}\n`);
    for (const entry of steps)
      process.stdout.write(
        `${entry.passed ? "PASS" : "FAIL"} ${entry.name} (${entry.ms} ms) ${entry.error ?? entry.details}\n`,
      );
    process.stdout.write(
      `email-agent-tools-live: ${steps.filter((entry) => entry.passed).length}/${steps.length} passed\n`,
    );
    if (!report.passed) process.exitCode = 1;
  }
}

await main();
