import { randomBytes } from "node:crypto";
import { access, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import {
  EMAIL_SECURITY,
  type EmailAccount,
  type EmailApplyResult,
  type EmailChange,
  type EmailFolder,
  type EmailListFlag,
  type EmailMessageRef,
  type EmailSecurity,
  type EmailServer,
  type EmailSyncStatus,
  type EmailThreadSummary,
  emailDomainOf,
} from "@openbot/contracts/ipc";
import { redactText, registerSecretValue } from "@openbot/logging";
import { Effect } from "effect";
import { createEmailService } from "../src/main/email/email-service";
import type { SecretStorageCipher } from "../src/main/secret-storage-cipher";

const OUT = resolve(import.meta.dirname, "../.openbot-build/email-live-smoke");
const ARRIVAL_TIMEOUT_MS = 120_000;
const ARRIVAL_POLL_MS = 3_000;
const CACHED_LIST_MS = 100;
const FIRST_SYNC_MS = 180_000;
const NEXT_PAGE_PREFETCH_MS = 3_000;
const SETTLE_TRIES = 4;
const SETTLE_WAIT_MS = 2_000;
const THREAD_FILE = "email-threads.bin";

async function fileExists(path: string): Promise<boolean> {
  return access(path).then(
    () => true,
    () => false,
  );
}

interface Step {
  name: string;
  passed: boolean;
  ms: number;
  details: string;
  error?: string;
}

const cipher: SecretStorageCipher = {
  canPersist: () => true,
  encrypt: (value) => Buffer.from(value, "utf8").reverse(),
  decrypt: (value) => Buffer.from(value).reverse().toString("utf8"),
};

function required(name: string): string {
  const value = process.env[name];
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

function describeError(cause: unknown): string {
  if (cause && typeof cause === "object" && "code" in cause && typeof cause.code === "string") return cause.code;
  return redactText(cause instanceof Error ? cause.message : String(cause));
}

function expectOk(result: EmailApplyResult): { id: string | null; refs: EmailMessageRef[] } {
  if (!result.ok) throw new Error(`apply failed: ${result.error}`);
  return { id: result.id, refs: result.refs };
}

async function main(): Promise<void> {
  const address = required("EMAIL_SMOKE_ADDRESS");
  const password = required("EMAIL_SMOKE_PASSWORD");
  registerSecretValue(password, { allowShort: true });
  const username = process.env.EMAIL_SMOKE_USERNAME || address;
  const directory = await mkdtemp(join(tmpdir(), "openbot-email-smoke-"));
  const fileBytes = randomBytes(48 * 1024);
  const filePath = join(directory, "smoke-file.bin");
  await writeFile(filePath, fileBytes);
  const draftId = `smoke-${randomBytes(4).toString("hex")}`;
  const discarded: string[] = [];
  const syncEvents: EmailSyncStatus[][] = [];
  const syncWaiters = new Set<() => void>();
  const syncSeen = (ready: (events: readonly EmailSyncStatus[][]) => boolean) =>
    new Promise<boolean>((resolveSeen) => {
      const check = () => {
        if (!ready(syncEvents)) return;
        clearTimeout(timer);
        syncWaiters.delete(check);
        resolveSeen(true);
      };
      const timer = setTimeout(() => {
        syncWaiters.delete(check);
        resolveSeen(false);
      }, FIRST_SYNC_MS);
      syncWaiters.add(check);
      check();
    });
  const makeService = () =>
    createEmailService({
      directory,
      cipher,
      onChanged: () => {},
      onTemplatesChanged: () => {},
      onSyncChanged: (accounts) => {
        syncEvents.push(accounts);
        for (const wake of syncWaiters) wake();
      },
      generateText: () => Effect.succeed(""),
      drafts: {
        read: (id) =>
          Effect.succeed(
            id === draftId
              ? {
                  path: filePath,
                  name: "smoke-file.bin",
                  mimeType: "application/octet-stream",
                  size: fileBytes.byteLength,
                }
              : null,
          ),
        discard: (ids) => Effect.sync(() => discarded.push(...ids)),
      },
    });
  let service = makeService();
  const steps: Step[] = [];
  const marker = `OpenBot smoke ${randomBytes(4).toString("hex")}`;
  const state: {
    account: EmailAccount | null;
    folders: EmailFolder[];
    inbox: string;
    found: EmailThreadSummary | null;
    smokeFolder: string | null;
    tagId: string | null;
    keywords: boolean;
  } = { account: null, folders: [], inbox: "INBOX", found: null, smokeFolder: null, tagId: null, keywords: false };

  async function step(name: string, run: () => Promise<string>): Promise<boolean> {
    const started = Date.now();
    try {
      const details = await run();
      steps.push({ name, passed: true, ms: Date.now() - started, details: redactText(details) });
      return true;
    } catch (cause) {
      steps.push({ name, passed: false, ms: Date.now() - started, details: "", error: describeError(cause) });
      return false;
    }
  }

  function accountId(): string {
    if (!state.account) throw new Error("no account");
    return state.account.id;
  }

  async function apply(change: EmailChange) {
    return expectOk(await Effect.runPromise(service.apply(change)));
  }

  async function taggedSubjects(folderPath: string, tagId: string): Promise<string[]> {
    const page = await Effect.runPromise(service.list({ accountId: accountId(), folderPath, tagId }));
    return page.threads.filter((thread) => thread.tagIds.includes(tagId)).map((thread) => thread.subject);
  }

  function messageRefs() {
    if (!state.found) throw new Error("the test message was not found");
    return state.found.refs;
  }

  async function timedThread() {
    const started = performance.now();
    const thread = await Effect.runPromise(
      service.thread({ accountId: accountId(), refs: messageRefs(), drafts: true }),
    );
    return { thread, ms: Math.round(performance.now() - started), encoded: JSON.stringify(thread.messages) };
  }

  try {
    await step("experimental-switch", async () => {
      const initial = await Effect.runPromise(service.settings());
      const on = await Effect.runPromise(service.setSettings({ enabled: true }));
      const off = await Effect.runPromise(service.setSettings({ enabled: false }));
      const final = await Effect.runPromise(service.settings());
      if (initial.enabled || !on.enabled || off.enabled || final.enabled)
        throw new Error("the email switch did not keep its value");
      return JSON.stringify({ initial, on, off, final });
    });
    await Effect.runPromise(service.setSettings({ enabled: true }));
    const detected = await Effect.runPromise(service.detect({ address }));
    const imap = serverOverride("IMAP", detected.imap);
    const smtp = serverOverride("SMTP", detected.smtp);
    steps.push({
      name: "detect",
      passed: imap !== null && smtp !== null,
      ms: 0,
      details: JSON.stringify({ providerId: detected.providerId, auth: detected.auth, imap, smtp }),
    });

    const added =
      imap &&
      smtp &&
      (await step("add-account", async () => {
        const result = await Effect.runPromise(
          service.addAccount({ address, name: "OpenBot Smoke", username, password, imap, smtp }),
        );
        if (!result.ok) throw new Error(`add failed: ${result.error}`);
        state.account = result.account;
        return JSON.stringify({ providerId: result.account.providerId, savesSent: result.account.savesSent });
      }));

    if (added) {
      await step("first-sync-progress", async () => {
        const id = accountId();
        const statusOf = (event: readonly EmailSyncStatus[]) => event.find((status) => status.accountId === id);
        const started = await syncSeen((events) => events.some((event) => (statusOf(event)?.total ?? 0) > 0));
        if (!started) throw new Error("the first sync sent no progress");
        const finished = await syncSeen((events) => {
          const last = events.at(-1);
          return last !== undefined && statusOf(last)?.total === 0;
        });
        if (!finished) throw new Error("the first sync did not finish");
        const progress = syncEvents.flatMap((event) => {
          const status = statusOf(event);
          return status ? [`${status.loaded}/${status.total}`] : [];
        });
        const throttled = syncEvents.some((event) => statusOf(event)?.retryAt);
        const overview = await Effect.runPromise(service.overview());
        const current = overview.sync?.find((status) => status.accountId === id);
        if (current?.total !== 0) throw new Error("the overview does not show the finished sync");
        return JSON.stringify({ events: syncEvents.length, progress, throttled });
      });

      await step("overview", async () => {
        const overview = await Effect.runPromise(service.overview());
        state.folders = overview.folders;
        state.inbox = overview.folders.find((folder) => folder.role === "inbox")?.path ?? "INBOX";
        const roles = overview.folders.flatMap((folder) => (folder.role ? [`${folder.role}=${folder.path}`] : []));
        if (overview.folders.length === 0) throw new Error("no folders");
        return JSON.stringify({ folders: overview.folders.length, roles });
      });

      await step("one-mailbox-limit", async () => {
        const second = await Effect.runPromise(
          service.addAccount({
            address: `second-${marker}@example.invalid`,
            name: "OpenBot Smoke",
            username: `second-${marker}@example.invalid`,
            password: marker,
            imap,
            smtp,
          }),
        );
        if (second.ok || second.error !== "duplicate") throw new Error("a second mailbox was accepted");
        const overview = await Effect.runPromise(service.overview());
        if (overview.accounts.length !== 1) throw new Error("the account count is wrong");
        return JSON.stringify({ refused: second.error });
      });

      await step("cached-folders", async () => {
        const paths = [
          state.inbox,
          ...state.folders.map((folder) => folder.path).filter((path) => path !== state.inbox),
        ].slice(0, 4);
        const timeList = async (concurrency: number) => {
          const started = performance.now();
          await Effect.runPromise(
            Effect.forEach(paths, (folderPath) => service.list({ accountId: accountId(), folderPath }), {
              concurrency,
            }),
          );
          return Math.round(performance.now() - started);
        };
        const warmMs = await timeList(1);
        const serialMs = await timeList(1);
        const parallelMs = await timeList(paths.length);
        const pooledMs = await timeList(paths.length);
        const timings = JSON.stringify({ folders: paths.length, warmMs, serialMs, parallelMs, pooledMs });
        if (Math.max(serialMs, parallelMs, pooledMs) > CACHED_LIST_MS)
          throw new Error(`warm lists are not served from the cache: ${timings}`);
        return timings;
      });

      await step("list-inbox", async () => {
        const page = await Effect.runPromise(service.list({ accountId: accountId(), folderPath: state.inbox }));
        return JSON.stringify({ threads: page.threads.length, next: page.next });
      });

      await step("send-to-self", async () => {
        const result = await Effect.runPromise(
          service.send({
            accountId: accountId(),
            from: address,
            to: [address],
            cc: [address],
            subject: marker,
            text: `${marker}\n\nThis message tests the OpenBot email client.`,
            replyTo: null,
            attachments: [draftId],
          }),
        );
        if (!result.ok) throw new Error(`send failed: ${result.error}`);
        if (discarded.join() !== draftId) throw new Error("the sent file draft was not discarded");
        return "sent";
      });

      await step("arrival", async () => {
        const deadline = Date.now() + ARRIVAL_TIMEOUT_MS;
        while (Date.now() < deadline) {
          const page = await Effect.runPromise(
            service.list({ accountId: accountId(), folderPath: state.inbox, query: marker }),
          );
          const found = page.threads.find((thread) => thread.subject.includes(marker));
          if (found) {
            state.found = found;
            return JSON.stringify({ count: found.count, unread: found.unread });
          }
          await new Promise((done) => setTimeout(done, ARRIVAL_POLL_MS));
        }
        throw new Error("the test message did not arrive");
      });

      await step("thread", async () => {
        const thread = await Effect.runPromise(service.thread({ accountId: accountId(), refs: messageRefs() }));
        const own = thread.messages.find((message) => message.subject.includes(marker));
        if (!own?.text.includes(marker)) throw new Error("the message text is missing");
        return JSON.stringify({ messages: thread.messages.length, outgoing: thread.messages.map((m) => m.outgoing) });
      });

      await step("cc-and-attachment", async () => {
        const thread = await Effect.runPromise(service.thread({ accountId: accountId(), refs: messageRefs() }));
        const own = thread.messages.find(
          (message) => message.subject.includes(marker) && message.attachments.length > 0 && !message.outgoing,
        );
        const fallback = thread.messages.find((message) => message.attachments.length > 0);
        const message = own ?? fallback;
        if (!message) throw new Error("no message has the attachment");
        const ccMatches = message.cc.some((person) => person.address.toLowerCase() === address.toLowerCase());
        if (!ccMatches) throw new Error("the Cc address is missing");
        const file = message.attachments.find((entry) => entry.name === "smoke-file.bin");
        if (!file?.part) throw new Error("the attachment has no part");
        const started = Date.now();
        const downloaded = await Effect.runPromise(
          service.attachment({ accountId: accountId(), ref: message.ref, part: file.part }),
        );
        const downloadMs = Date.now() - started;
        if (!Buffer.from(downloaded.bytes).equals(fileBytes)) throw new Error("the downloaded bytes are different");
        if (Math.abs(file.size - fileBytes.byteLength) > fileBytes.byteLength / 50)
          throw new Error(`the listed size is wrong: ${file.size}`);
        const missing = await Effect.runPromise(
          Effect.result(service.attachment({ accountId: accountId(), ref: message.ref, part: "99" })),
        );
        if (missing._tag !== "Failure") throw new Error("a missing part did not fail");
        return JSON.stringify({
          part: file.part,
          size: file.size,
          type: downloaded.type,
          downloadMs,
          missingPart: missing._tag,
        });
      });

      await step("reply", async () => {
        const [first] = messageRefs();
        if (!first) throw new Error("no message ref");
        const result = await Effect.runPromise(
          service.send({
            accountId: accountId(),
            from: address,
            to: [address],
            cc: [],
            subject: `Re: ${marker}`,
            text: "Reply from the OpenBot email smoke.",
            replyTo: first,
            attachments: [],
          }),
        );
        if (!result.ok) throw new Error(`reply failed: ${result.error}`);
        return "replied";
      });

      await step("aliases", async () => {
        const alias = `alias-${marker}@example.invalid`;
        const added = await Effect.runPromise(
          service.updateAccount({ accountId: accountId(), aliases: [alias, address.toUpperCase()], catchAll: true }),
        );
        if (!added.ok || added.account.aliases.join() !== alias) throw new Error("the alias list is wrong");
        if (!added.account.catchAll) throw new Error("catch-all did not turn on");
        const refused = await Effect.runPromise(
          service.send({
            accountId: accountId(),
            from: `other-${marker}@example.invalid`,
            to: [address],
            cc: [],
            subject: marker,
            text: marker,
            replyTo: null,
            attachments: [],
          }),
        );
        if (refused.ok || refused.error !== "missing") throw new Error("an unknown From address was accepted");
        const cleared = await Effect.runPromise(
          service.updateAccount({ accountId: accountId(), aliases: [], catchAll: false }),
        );
        if (!cleared.ok || cleared.account.aliases.length > 0) throw new Error("the alias list did not clear");
        if (cleared.account.catchAll) throw new Error("catch-all did not turn off");
        const sameDomain = await Effect.runPromise(
          service.send({
            accountId: accountId(),
            from: `other-${marker}@${address.split("@")[1]}`,
            to: [address],
            cc: [],
            subject: marker,
            text: marker,
            replyTo: null,
            attachments: [],
          }),
        );
        if (sameDomain.ok || sameDomain.error !== "missing")
          throw new Error("a same-domain From address was accepted without catch-all");
        return JSON.stringify({
          added: added.account.aliases.length,
          refused: refused.error,
          sameDomain: sameDomain.error,
        });
      });

      await step("thread-cache", async () => {
        let cold = await timedThread();
        let warm = await timedThread();
        let tries = 1;
        while (warm.ms > CACHED_LIST_MS && tries < SETTLE_TRIES) {
          await new Promise((done) => setTimeout(done, SETTLE_WAIT_MS));
          cold = warm;
          warm = await timedThread();
          tries += 1;
        }
        if (warm.ms > CACHED_LIST_MS) throw new Error(`a reopened conversation is not cached: ${warm.ms} ms`);
        if (warm.encoded !== cold.encoded) throw new Error("the cached conversation is different");
        const refs = messageRefs();
        const isOwn = (ref: EmailMessageRef) =>
          refs.some((own) => own.folderPath === ref.folderPath && own.uid === ref.uid);
        await apply({ kind: "flags", accountId: accountId(), refs, seen: true, flagged: true });
        const flagged = await timedThread();
        const shown = flagged.thread.messages.filter((message) => isOwn(message.ref));
        await apply({ kind: "flags", accountId: accountId(), refs, seen: false, flagged: false });
        const cleared = await timedThread();
        const back = cleared.thread.messages.filter((message) => isOwn(message.ref));
        if (shown.length === 0 || shown.some((message) => message.unread || !message.starred))
          throw new Error("the cached conversation does not show the read and star change");
        if (back.some((message) => !message.unread || message.starred))
          throw new Error("the cached conversation does not show the cleared flags");
        if (Math.max(flagged.ms, cleared.ms) > CACHED_LIST_MS)
          throw new Error(`a flag change made the conversation load again: ${flagged.ms}/${cleared.ms} ms`);
        return JSON.stringify({
          tries,
          coldMs: cold.ms,
          warmMs: warm.ms,
          flaggedMs: flagged.ms,
          clearedMs: cleared.ms,
        });
      });

      await step("thread-cache-restart", async () => {
        const before = await timedThread();
        await service.dispose();
        if (!(await fileExists(join(directory, THREAD_FILE)))) throw new Error("the conversation cache was not saved");
        service = makeService();
        service.start();
        const after = await timedThread();
        if (after.ms > CACHED_LIST_MS)
          throw new Error(`the conversation is not cached after a restart: ${after.ms} ms`);
        if (after.encoded !== before.encoded) throw new Error("the restored conversation is different");
        return JSON.stringify({ restoredMs: after.ms });
      });

      await step("next-page-prefetch", async () => {
        const nextPage = async () => {
          const first = await Effect.runPromise(service.list({ accountId: accountId(), folderPath: state.inbox }));
          if (first.next === null) return null;
          await new Promise((done) => setTimeout(done, NEXT_PAGE_PREFETCH_MS));
          const started = performance.now();
          const next = await Effect.runPromise(
            service.list({ accountId: accountId(), folderPath: state.inbox, before: first.next }),
          );
          return { ms: Math.round(performance.now() - started), threads: next.threads.length };
        };
        let next = await nextPage();
        let tries = 1;
        while (next !== null && next.ms > CACHED_LIST_MS && tries < SETTLE_TRIES) {
          next = await nextPage();
          tries += 1;
        }
        if (next === null) return "the inbox has one page only";
        if (next.ms > CACHED_LIST_MS) throw new Error(`the next page was not loaded ahead: ${next.ms} ms`);
        return JSON.stringify({ tries, ...next });
      });

      await step("flags", async () => {
        const listed = async (flag: EmailListFlag) => {
          const found = state.found;
          if (!found) throw new Error("the test message was not found");
          const page = await Effect.runPromise(
            service.list({ accountId: accountId(), folderPath: found.folderPath, query: marker, flag }),
          );
          return page.threads.some((thread) => thread.id === found.id);
        };
        await apply({ kind: "flags", accountId: accountId(), refs: messageRefs(), seen: true, flagged: true });
        const set = { starred: await listed("starred"), unread: await listed("unread") };
        await apply({ kind: "flags", accountId: accountId(), refs: messageRefs(), seen: false, flagged: false });
        const cleared = { starred: await listed("starred"), unread: await listed("unread") };
        if (!set.starred || set.unread || cleared.starred || !cleared.unread)
          throw new Error(`flag lists are wrong: ${JSON.stringify({ set, cleared })}`);
        return "seen and flagged set and cleared; Starred and Unread lists follow them";
      });

      await step("tags", async () => {
        const created = await apply({ kind: "tag-create", name: marker.slice(-12), hue: 200 });
        const tagId = created.id;
        state.tagId = tagId;
        if (!tagId) throw new Error("no tag id");
        const added = await Effect.runPromise(
          service.apply({ kind: "tags", accountId: accountId(), refs: messageRefs(), add: [tagId], remove: [] }),
        );
        if (!added.ok) return JSON.stringify({ keywords: added.error });
        state.keywords = true;
        const tagged = await taggedSubjects(state.inbox, tagId);
        if (!tagged.some((subject) => subject.includes(marker)))
          throw new Error("the tag search does not find the message");
        await apply({ kind: "tag-update", tagId, name: `${marker.slice(-12)} renamed`, hue: 25 });
        const overview = await Effect.runPromise(service.overview());
        const updated = overview.tags.find((tag) => tag.id === tagId);
        if (updated?.hue !== 25 || !updated.name.endsWith("renamed"))
          throw new Error("the tag change does not read back");
        const thread = await Effect.runPromise(service.thread({ accountId: accountId(), refs: messageRefs() }));
        await apply({ kind: "tags", accountId: accountId(), refs: messageRefs(), add: [], remove: [tagId] });
        const after = await taggedSubjects(state.inbox, tagId);
        if (after.some((subject) => subject.includes(marker))) throw new Error("the tag stays after it is removed");
        return JSON.stringify({ keywords: "supported", found: tagged.length, threadMessages: thread.messages.length });
      });

      await step("folder-create-rename", async () => {
        const created = await apply({
          kind: "folder-create",
          accountId: accountId(),
          parentPath: null,
          name: marker.replaceAll(" ", "-"),
        });
        if (!created.id) throw new Error("no folder path");
        const renamed = await apply({
          kind: "folder-rename",
          accountId: accountId(),
          path: created.id,
          name: `${marker.replaceAll(" ", "-")}-renamed`,
        });
        state.smokeFolder = renamed.id;
        return JSON.stringify({ created: created.id, renamed: renamed.id });
      });

      await step("rule", async () => {
        if (!state.smokeFolder) throw new Error("no smoke folder");
        await apply({
          kind: "rule-set",
          accountId: accountId(),
          address: "nobody@openbot-smoke.invalid",
          folderPath: state.smokeFolder,
        });
        await apply({
          kind: "rule-set",
          accountId: accountId(),
          address: "nobody@openbot-smoke.invalid",
          folderPath: null,
        });
        return "set and removed";
      });

      async function returnOtherMail(folderPath: string): Promise<number> {
        const page = await Effect.runPromise(service.list({ accountId: accountId(), folderPath }));
        const refs = page.threads.filter((thread) => !thread.subject.includes(marker)).flatMap((thread) => thread.refs);
        if (refs.length > 0) await apply({ kind: "move", accountId: accountId(), refs, to: state.inbox });
        return refs.length;
      }

      async function clearDomainRule(domain: string, folderPath: string): Promise<number> {
        await apply({ kind: "domain-rule-set", accountId: accountId(), domain, folderPath: null });
        const left = (await Effect.runPromise(service.overview())).domainRules ?? [];
        if (left.length > 0) throw new Error("the domain rule stays after it is removed");
        return returnOtherMail(folderPath);
      }

      async function checkDomainRule(domain: string, folderPath: string): Promise<number> {
        const saved = (await Effect.runPromise(service.overview())).domainRules ?? [];
        if (!saved.some((rule) => rule.domain === domain.toLowerCase() && rule.folderPath === folderPath))
          throw new Error("the overview does not show the domain rule");
        const subject = `${marker} domain rule`;
        const sent = await Effect.runPromise(
          service.send({
            accountId: accountId(),
            from: address,
            to: [address],
            cc: [],
            subject,
            text: subject,
            replyTo: null,
            attachments: [],
          }),
        );
        if (!sent.ok) throw new Error(`send failed: ${sent.error}`);
        const started = Date.now();
        let moved = false;
        while (!moved && Date.now() - started < ARRIVAL_TIMEOUT_MS) {
          const page = await Effect.runPromise(service.list({ accountId: accountId(), folderPath }));
          moved = page.threads.some((thread) => thread.subject.includes(subject));
          if (!moved) await new Promise((done) => setTimeout(done, ARRIVAL_POLL_MS));
        }
        if (!moved) throw new Error("the domain rule did not move the new message");
        const inbox = await Effect.runPromise(service.list({ accountId: accountId(), folderPath: state.inbox }));
        if (inbox.threads.some((thread) => thread.subject.includes(subject)))
          throw new Error("the moved message stays in the inbox");
        return Date.now() - started;
      }

      await step("domain-rule", async () => {
        const folderPath = state.smokeFolder;
        if (!folderPath) throw new Error("no smoke folder");
        const domain = emailDomainOf(address).toUpperCase();
        await apply({ kind: "domain-rule-set", accountId: accountId(), domain, folderPath });
        const movedMs = await checkDomainRule(domain, folderPath).catch(async (error: unknown) => {
          await clearDomainRule(domain, folderPath).catch(() => 0);
          throw error;
        });
        const returnedToInbox = await clearDomainRule(domain, folderPath);
        return JSON.stringify({ domain: domain.toLowerCase(), movedMs, returnedToInbox });
      });

      await step("move-and-archive", async () => {
        if (!state.smokeFolder) throw new Error("no smoke folder");
        if (state.keywords && state.tagId)
          await apply({ kind: "tags", accountId: accountId(), refs: messageRefs(), add: [state.tagId], remove: [] });
        const moved = await apply({ kind: "move", accountId: accountId(), refs: messageRefs(), to: state.smokeFolder });
        if (moved.refs.length === 0) throw new Error("the move returned no refs");
        if (state.keywords && state.tagId) {
          const kept = await taggedSubjects(state.smokeFolder, state.tagId);
          if (!kept.some((subject) => subject.includes(marker))) throw new Error("the tag is lost after a move");
        }
        await apply({ kind: "flags", accountId: accountId(), refs: moved.refs, seen: false });
        await apply({ kind: "folder-read", accountId: accountId(), path: state.smokeFolder });
        const read = await Effect.runPromise(service.list({ accountId: accountId(), folderPath: state.smokeFolder }));
        const unread = read.threads.filter((thread) => thread.unread).length;
        if (read.threads.length === 0 || unread > 0) throw new Error("mark all as read leaves unread mail");
        const archived = await apply({ kind: "archive", accountId: accountId(), refs: moved.refs });
        const trashed = await apply({ kind: "trash", accountId: accountId(), refs: archived.refs });
        return JSON.stringify({
          moved: moved.id,
          archived: archived.id,
          trashed: trashed.id,
          markedRead: read.threads.length,
        });
      });

      await step("email-off-deletes-cache", async () => {
        await timedThread();
        await Effect.runPromise(service.setSettings({ enabled: false }));
        const kept = await fileExists(join(directory, THREAD_FILE));
        await Effect.runPromise(service.setSettings({ enabled: true }));
        if (kept) throw new Error("turning Email off kept the conversation cache");
        return "deleted";
      });

      await step("cleanup", async () => {
        if (state.smokeFolder) await apply({ kind: "folder-delete", accountId: accountId(), path: state.smokeFolder });
        if (state.tagId) await apply({ kind: "tag-delete", tagId: state.tagId });
        const removed = await Effect.runPromise(service.removeAccount({ accountId: accountId() }));
        if (!removed.ok) throw new Error(`remove failed: ${removed.error}`);
        await service.dispose();
        if (await fileExists(join(directory, THREAD_FILE)))
          throw new Error("removing the mailbox kept the conversation cache");
        return "folder, tag and account removed";
      });
    }
  } finally {
    await service.dispose();
    await rm(directory, { recursive: true, force: true });
  }

  const passed = steps.every((item) => item.passed);
  const report = { at: new Date().toISOString(), passed, steps };
  await mkdir(OUT, { recursive: true });
  const reportPath = join(OUT, "report.json");
  await writeFile(reportPath, `${redactText(JSON.stringify(report, null, 2))}\n`);
  for (const item of steps) {
    process.stdout.write(`${item.passed ? "ok  " : "FAIL"} ${item.name} ${item.ms} ms ${item.error ?? ""}\n`);
  }
  process.stdout.write(`${reportPath}\n`);
  if (!passed) process.exitCode = 1;
}

main().catch((cause: unknown) => {
  process.stderr.write(`${describeError(cause)}\n`);
  process.exitCode = 1;
});
