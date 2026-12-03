import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type {
  EmailAccount,
  EmailAccountInput,
  EmailAccountPatch,
  EmailAccountRef,
  EmailAccountResult,
  EmailApplyResult,
  EmailAttachmentInput,
  EmailChange,
  EmailDetectInput,
  EmailDraftInput,
  EmailDraftRef,
  EmailDraftResult,
  EmailEnhanceInput,
  EmailErrorCode,
  EmailFolder,
  EmailFolderRole,
  EmailListInput,
  EmailListPage,
  EmailMessageRef,
  EmailOwner,
  EmailPictureData,
  EmailPictureResult,
  EmailPictureUpload,
  EmailSaveResult,
  EmailSendInput,
  EmailSendResult,
  EmailServer,
  EmailSettings,
  EmailSignatureDefault,
  EmailSignatureInput,
  EmailSignatureResult,
  EmailSuggestInput,
  EmailSyncStatus,
  EmailTemplateInput,
  EmailTemplateRef,
  EmailTemplateResult,
  EmailThreadInput,
} from "@openbot/contracts/ipc";
import { canSendFromEmailAddress, EMAIL_LIMITS, EMAIL_PICTURE_ERROR } from "@openbot/contracts/ipc";
import { registerSecretValue } from "@openbot/logging";
import { Effect, Exit, Result, Scope, Semaphore } from "effect";
import type { EmailAccountEntry, StoredEmailAccount } from "./email-account-store";
import { EmailAccountStore } from "./email-account-store";
import { findAliases } from "./email-aliases";
import {
  archiveFolder,
  createFolder,
  createTag,
  deleteFolder,
  deleteTag,
  folderIcon,
  type MessageChangeResult,
  markFolderRead,
  moveMessages,
  orderFolders,
  orderTags,
  type PreferenceChange,
  placesAfterDelete,
  placesAfterRename,
  renameFolder,
  rulesAfterDelete,
  rulesAfterRename,
  setFlags,
  setFolderIcon,
  setKeywords,
  setRule,
  updateTag,
} from "./email-apply";
import { downloadAttachment } from "./email-attachment";
import { EmailBodyStore } from "./email-body-store";
import { BoundedCache, messageKey, scopedKey, validityKey } from "./email-cache";
import { detectEmailSettings } from "./email-detect";
import { enhanceDictation } from "./email-dictation";
import { draftReplyHeaders, draftsFolder, knownDraftsFolder, removeDraft, writeDraft } from "./email-drafts";
import { emailError } from "./email-errors";
import { type FolderList, folderWithRole, listFolders } from "./email-folders";
import { closeImap, connectImap, ImapPool, type ImapSession, type MailAccess } from "./email-imap";
import { type CachedListing, type ListedPage, listMessages, withoutFlags } from "./email-list";
import type { EmailError, EmailService, EmailServiceOptions } from "./email-operations";
import type { EmailPreferences } from "./email-preferences";
import { EmailPreferenceStore } from "./email-preferences";
import { domainOf, presetForDomain, presetForHost } from "./email-presets";
import {
  type InFolder,
  type ReadMessage,
  type ReadReuse,
  readThread,
  type StoredBodies,
  type Versioned,
} from "./email-read";
import {
  appendSent,
  composeMessage,
  type MailFile,
  markAnswered,
  replyHeaders,
  SmtpPool,
  sentFolder,
  verifySmtp,
} from "./email-send";
import { EmailSnapshotFile } from "./email-snapshot";
import { suggestReplies } from "./email-suggest";
import { createEmailSync, type EmailPageInput, type EmailSync, type EmailSyncSnapshot } from "./email-sync";
import { EmailTemplateStore } from "./email-template-store";
import { type ListedMessage, summarizeThreads } from "./email-threads";
import { EmailThrottle } from "./email-throttle";
import { EmailWatcher } from "./email-watcher";

const HUES = [155, 75, 300, 25, 240, 95, 200, 340] as const;
const GMAIL_EXTENSION = "X-GM-EXT-1";
const LISTING_CACHE_SIZE = 5_000;
const MESSAGE_CACHE_SIZE = 120;
const REUSE_CACHE_SIZE = 200;
const REUSE_FOLDERS_MAX_AGE_MS = 60_000;
const LISTED_ID_CACHE_SIZE = 2_000;
const CONNECTION_CODES: ReadonlySet<EmailErrorCode> = new Set([
  "auth",
  "app-password",
  "oauth-only",
  "network",
  "tls",
  "timeout",
]);

function nextHue(accounts: readonly StoredEmailAccount[]): number {
  const used = new Set(accounts.map((account) => account.hue));
  return HUES.find((hue) => !used.has(hue)) ?? HUES[accounts.length % HUES.length] ?? HUES[0];
}

function providerIdFor(address: string, imap: EmailServer): string | null {
  return presetForHost(imap.host)?.providerId ?? presetForDomain(domainOf(address))?.providerId ?? null;
}

function sameServer(left: EmailServer, right: EmailServer): boolean {
  return left.host === right.host && left.port === right.port && left.security === right.security;
}

function aliasesOf(address: string, aliases: readonly string[]): string[] {
  const own = new Set([address.toLowerCase()]);
  return aliases.flatMap((alias) => {
    const trimmed = alias.trim();
    const key = trimmed.toLowerCase();
    if (own.has(key)) return [];
    own.add(key);
    return [trimmed];
  });
}

function hasFolders(list: FolderList, paths: readonly string[]): boolean {
  return paths.every((path) => list.folders.some((folder) => folder.path === path && folder.selectable));
}

function sameOwner(left: EmailOwner, right: EmailOwner): boolean {
  return (
    left.catchAll === right.catchAll &&
    left.aliases.length === right.aliases.length &&
    left.aliases.every((alias, index) => alias === right.aliases[index])
  );
}

function failed(error: EmailError): { ok: false; error: EmailErrorCode } {
  return { ok: false, error: error.code };
}

const testAccount = Effect.fn("EmailService.testAccount")(function* (access: MailAccess) {
  const savesSent = yield* Effect.acquireUseRelease(
    connectImap(access, false),
    (client) => Effect.succeed(client.capabilities.has(GMAIL_EXTENSION)),
    (client) => closeImap(client),
  );
  yield* verifySmtp(access);
  return savesSent;
});

export function createEmailService(options: EmailServiceOptions): EmailService {
  const accounts = new EmailAccountStore({
    path: join(options.directory, "email-accounts.json"),
    cipher: options.cipher,
  });
  const preferences = new EmailPreferenceStore(join(options.directory, "email-preferences.json"));
  const templateStore = new EmailTemplateStore({ directory: options.directory });
  const bodies = new EmailBodyStore({ directory: join(options.directory, "email-bodies"), cipher: options.cipher });
  const snapshotFile = new EmailSnapshotFile({
    path: join(options.directory, "email-cache.bin"),
    cipher: options.cipher,
  });
  const throttle = new EmailThrottle(() => syncChanged());
  const pool = new ImapPool(throttle);
  const smtp = new SmtpPool();
  const listings = new BoundedCache<CachedListing>(LISTING_CACHE_SIZE);
  const messages = new BoundedCache<ReadMessage>(MESSAGE_CACHE_SIZE);
  const reusedReads = new BoundedCache<Versioned<ReadMessage[]>>(REUSE_CACHE_SIZE);
  const reusedReplies = new BoundedCache<Versioned<number[]>>(REUSE_CACHE_SIZE);
  const listedIds = new BoundedCache<string | null>(LISTED_ID_CACHE_SIZE);
  const sentAt = new Map<string, number>();
  const generations = new Map<string, number>();
  const background = Scope.makeUnsafe();
  const states = new Map<string, EmailErrorCode | null>();
  const loading = Semaphore.makeUnsafe(1);
  let loaded = false;
  let disposed = false;

  const sync: EmailSync<ListedPage> = createEmailSync<ListedPage>(
    {
      accountIds: () => accounts.list().flatMap((entry) => (entry.password === null ? [] : [entry.account.id])),
      listFolders: (accountId) => withSession(accountId, (session) => listFolders(session, accountId)),
      listPage: (input) => withSession(input.accountId, (session) => firstPage(session, input), input.folderPath),
      notify: () => options.onChanged(),
      save: (snapshot) => snapshotFile.write(snapshot),
      paused: (accountId) => throttle.cooling(accountId),
      progressed: () => syncChanged(),
    },
    background,
  );

  function syncStatus(): EmailSyncStatus[] {
    return accounts.list().map(({ account }) => {
      const progress = sync.progress(account.id);
      const until = throttle.until(account.id);
      return {
        accountId: account.id,
        loaded: progress?.loaded ?? 0,
        total: progress?.total ?? 0,
        retryAt: until === null ? null : new Date(until).toISOString(),
      };
    });
  }

  let sentStatus = "[]";
  function syncChanged(): void {
    if (disposed) return;
    const status = syncStatus();
    const encoded = JSON.stringify(status);
    if (encoded === sentStatus) return;
    sentStatus = encoded;
    options.onSyncChanged(status);
  }

  const watcher = new EmailWatcher({
    rules: (accountId) => preferences.get().rules.filter((rule) => rule.accountId === accountId),
    onMail: (accountId) => sync.kick(accountId),
    onState: (accountId, error) => {
      if (states.get(accountId) === error) return;
      states.set(accountId, error);
      options.onChanged();
    },
    throttle,
  });

  const load = loading.withPermit(
    Effect.suspend(() => {
      if (loaded) return Effect.void;
      return Effect.all([accounts.load(), preferences.load(), templateStore.load()], {
        concurrency: "unbounded",
        discard: true,
      }).pipe(
        Effect.andThen(restoreSnapshot),
        Effect.tap(() =>
          Effect.sync(() => {
            loaded = true;
          }),
        ),
      );
    }),
  );

  const restoreSnapshot = Effect.suspend(() => {
    if (!preferences.get().enabled) return Effect.void;
    return Effect.flatMap(snapshotFile.read(), (saved) =>
      Effect.sync(() => {
        if (!saved) return;
        sync.restore(saved);
        restoreListings(saved.pages);
      }),
    );
  });

  function restoreListings(pages: EmailSyncSnapshot<ListedPage>["pages"]): void {
    for (const { input, page, version } of pages) {
      const uidValidity = version?.split(":")[0];
      if (!uidValidity || !accounts.get(input.accountId)) continue;
      const box = validityKey(input, uidValidity);
      for (const message of page.messages) listings.set(messageKey(box, message.uid), withoutFlags(message));
    }
  }

  function accessOf(entry: EmailAccountEntry): MailAccess | null {
    return entry.password === null ? null : { account: entry.account, password: entry.password };
  }

  function requireAccess(accountId: string): Effect.Effect<MailAccess, EmailError> {
    return Effect.suspend(() => {
      const entry = accounts.get(accountId);
      if (!entry) return Effect.fail(emailError("missing"));
      const access = accessOf(entry);
      return access ? Effect.succeed(access) : Effect.fail(emailError("auth"));
    });
  }

  function view({ aliasesFound: _found, ...account }: StoredEmailAccount): EmailAccount {
    const errorCode = states.get(account.id) ?? null;
    return { ...account, state: errorCode ? "error" : "ok", errorCode };
  }

  function track<A>(accountId: string, effect: Effect.Effect<A, EmailError>): Effect.Effect<A, EmailError> {
    return effect.pipe(
      Effect.tap(() => Effect.sync(() => states.set(accountId, null))),
      Effect.tapError((error) =>
        Effect.sync(() => {
          if (CONNECTION_CODES.has(error.code)) states.set(accountId, error.code);
        }),
      ),
    );
  }

  function withSession<A>(
    accountId: string,
    operation: (session: ImapSession, access: MailAccess) => Effect.Effect<A, EmailError>,
    mailbox: string | null = null,
  ): Effect.Effect<A, EmailError> {
    return Effect.flatMap(requireAccess(accountId), (access) =>
      track(
        accountId,
        pool.use(access, (session) => operation(session, access), mailbox),
      ),
    );
  }

  const folderList = Effect.fn("EmailService.folderList")(function* (
    session: ImapSession,
    accountId: string,
    refresh: boolean,
  ) {
    const cached = sync.cachedFolders(accountId);
    if (cached && !refresh) return cached;
    const list = yield* listFolders(session, accountId);
    sync.putFolders(accountId, list);
    return list;
  });

  const firstPage = Effect.fn("EmailService.firstPage")(function* (session: ImapSession, input: EmailPageInput) {
    yield* knownFolders(session, input.accountId, [input.folderPath]);
    return yield* listMessages(
      session,
      { accountId: input.accountId, folderPath: input.folderPath },
      { query: undefined, before: undefined, tagId: input.tagId, flag: input.flag },
      listings,
    );
  });

  const knownFolders = Effect.fn("EmailService.knownFolders")(function* (
    session: ImapSession,
    accountId: string,
    paths: readonly string[],
  ) {
    const cached = yield* folderList(session, accountId, false);
    if (hasFolders(cached, paths)) return cached;
    const fresh = yield* folderList(session, accountId, true);
    if (!hasFolders(fresh, paths)) return yield* emailError("missing");
    return fresh;
  });

  function threadFolders(accountId: string, paths: readonly string[]): Effect.Effect<FolderList, EmailError> {
    return Effect.suspend(() => {
      const cached = sync.cachedFolders(accountId);
      if (cached && hasFolders(cached, paths)) return Effect.succeed(cached);
      return withSession(accountId, (session) => knownFolders(session, accountId, paths));
    });
  }

  function restartWatcher(): Effect.Effect<void> {
    return Effect.suspend(() => {
      if (disposed) return Effect.void;
      if (!preferences.get().enabled)
        return Effect.andThen(watcher.stop(), sync.stop()).pipe(Effect.andThen(bodies.clear()));
      const accesses = accounts.list().flatMap((entry) => {
        const access = accessOf(entry);
        return access ? [access] : [];
      });
      bodies.reopen();
      return Effect.andThen(watcher.restart(accesses), sync.start());
    });
  }

  const storedBodies: StoredBodies = {
    read: (accountId, key) => bodies.read(accountId, key),
    save: (accountId, key, body) => Effect.asVoid(Effect.forkIn(bodies.write(accountId, key, body), background)),
  };

  function generation(accountId: string): number {
    return generations.get(accountId) ?? 0;
  }

  function nextGeneration(accountId: string): void {
    generations.set(accountId, generation(accountId) + 1);
  }

  function dropMessages(accountId: string): Effect.Effect<void> {
    return Effect.andThen(
      Effect.sync(() => {
        nextGeneration(accountId);
        messages.dropAccount(accountId);
      }),
      bodies.dropAccount(accountId),
    );
  }

  function dropReuse(accountId: string): void {
    nextGeneration(accountId);
    reusedReads.dropAccount(accountId);
    reusedReplies.dropAccount(accountId);
  }

  function sentRecently(accountId: string): boolean {
    return Date.now() - (sentAt.get(accountId) ?? 0) < REUSE_FOLDERS_MAX_AGE_MS;
  }

  function reuseFor(accountId: string): ReadReuse {
    const recent = sentRecently(accountId) ? undefined : sync.recentFolders(accountId, REUSE_FOLDERS_MAX_AGE_MS);
    const version = (folderPath: string) => recent?.versions[folderPath] || null;
    const started = generation(accountId);
    return {
      version,
      empty: (folderPath) =>
        version(folderPath) !== null &&
        (recent?.folders.some((folder) => folder.path === folderPath && folder.total === 0) ?? false),
      flagsVersioned: (folderPath) => !(version(folderPath) ?? ":").endsWith(":"),
      current: () => generation(accountId) === started,
      reads: reusedReads,
      replies: reusedReplies,
    };
  }

  function rememberIds(accountId: string, listed: readonly ListedMessage[]): void {
    for (const message of listed)
      listedIds.set(scopedKey({ accountId, folderPath: message.folderPath }, ["id", message.uid]), message.messageId);
  }

  function listedIdsOf(accountId: string, refs: readonly EmailMessageRef[]): string[] | null {
    const ids: string[] = [];
    for (const ref of refs) {
      const id = listedIds.get(scopedKey({ accountId, folderPath: ref.folderPath }, ["id", ref.uid]));
      if (id === undefined) return null;
      if (id !== null) ids.push(id);
    }
    return ids;
  }

  function forget(accountId: string): Effect.Effect<void> {
    return Effect.suspend(() => {
      sync.forget(accountId);
      listedIds.dropAccount(accountId);
      throttle.forget(accountId);
      states.delete(accountId);
      listings.dropAccount(accountId);
      dropReuse(accountId);
      return Effect.all([pool.close(accountId), smtp.close(accountId), sync.flush(), dropMessages(accountId)], {
        concurrency: "unbounded",
        discard: true,
      });
    });
  }

  const changed = Effect.sync(() => options.onChanged());
  const templatesChanged = Effect.sync(() => options.onTemplatesChanged());

  const detectAliases = Effect.fn("EmailService.detectAliases")(function* (accountId: string) {
    const entry = accounts.get(accountId);
    if (!entry || entry.account.aliasesFound || entry.password === null) return;
    const address = entry.account.address;
    const found = yield* withSession(accountId, (session) =>
      Effect.flatMap(folderList(session, accountId, false), (list) => findAliases(session, list, address)),
    );
    const saved = yield* accounts.update(accountId, (latest) =>
      latest.account.aliasesFound
        ? { account: latest.account }
        : {
            account: {
              ...latest.account,
              aliases: aliasesOf(address, [...latest.account.aliases, ...found.aliases]).slice(0, EMAIL_LIMITS.aliases),
              aliasesFound: true,
              catchAll: latest.account.catchAll || found.catchAll,
            },
          },
    );
    if (!saved || sameOwner(entry.account, saved.account)) return;
    yield* dropMessages(accountId);
    dropReuse(accountId);
    yield* changed;
  });

  function detectAliasesLater(accountIds: readonly string[]): Effect.Effect<void> {
    return Effect.suspend(() => {
      if (disposed || !preferences.get().enabled || accountIds.length === 0) return Effect.void;
      const detection = Effect.forEach(accountIds, (accountId) => detectAliases(accountId).pipe(Effect.ignore), {
        discard: true,
      });
      return Effect.asVoid(Effect.forkIn(detection, background));
    });
  }

  const accountFolders = Effect.fn("EmailService.accountFolders")(function* (entry: EmailAccountEntry) {
    const accountId = entry.account.id;
    const none: EmailFolder[] = [];
    if (entry.password === null) {
      states.set(accountId, "auth");
      return none;
    }
    const listed = yield* Effect.result(sync.folders(accountId));
    if (Result.isSuccess(listed)) return listed.success.folders;
    return sync.cachedFolders(accountId)?.folders ?? [];
  });

  const settings = Effect.fn("EmailService.settings")(function* () {
    yield* load;
    return { enabled: preferences.get().enabled } satisfies EmailSettings;
  });

  const setSettings = Effect.fn("EmailService.setSettings")(function* (input: EmailSettings) {
    yield* load;
    if (preferences.get().enabled === input.enabled) return input;
    yield* preferences.update((current) => ({ ...current, enabled: input.enabled }));
    yield* restartWatcher();
    if (!input.enabled)
      yield* Effect.all([pool.closeAll(), smtp.closeAll()], { concurrency: "unbounded", discard: true });
    yield* changed;
    return input;
  });

  const overview = Effect.fn("EmailService.overview")(function* () {
    yield* load;
    const entries = accounts.list();
    const folders = yield* Effect.forEach(entries, accountFolders, { concurrency: "unbounded" });
    const prefs = preferences.get();
    return {
      accounts: entries.map((entry) => view(entry.account)),
      folders: folders.flat().map((folder) => ({ ...folder, icon: folderIcon(prefs.icons, folder) })),
      tags: prefs.tags,
      rules: prefs.rules,
      order: prefs.order,
      sync: syncStatus(),
    };
  });

  const addAccount = Effect.fn("EmailService.addAccount")(function* (input: EmailAccountInput) {
    yield* load;
    const address = input.address.trim();
    const existing = accounts.list().map((entry) => entry.account);
    if (existing.some((account) => account.address.toLowerCase() === address.toLowerCase()))
      return { ok: false, error: "duplicate" } satisfies EmailAccountResult;
    if (existing.length >= EMAIL_LIMITS.accounts) return { ok: false, error: "duplicate" } satisfies EmailAccountResult;
    registerSecretValue(input.password, { allowShort: true });
    const candidate: StoredEmailAccount = {
      id: randomUUID(),
      address,
      name: input.name.trim(),
      hue: nextHue(existing),
      username: input.username.trim(),
      imap: input.imap,
      smtp: input.smtp,
      providerId: providerIdFor(address, input.imap),
      savesSent: false,
      aliases: [],
      aliasesFound: false,
      catchAll: false,
    };
    const tested = yield* Effect.result(testAccount({ account: candidate, password: input.password }));
    if (Result.isFailure(tested)) return failed(tested.failure) satisfies EmailAccountResult;
    const entry = yield* accounts.add(
      { ...candidate, savesSent: tested.success },
      input.password,
      EMAIL_LIMITS.accounts,
    );
    if (!entry) return { ok: false, error: "duplicate" } satisfies EmailAccountResult;
    states.set(entry.account.id, null);
    yield* restartWatcher();
    yield* detectAliasesLater([entry.account.id]);
    yield* changed;
    return { ok: true, account: view(entry.account) } satisfies EmailAccountResult;
  });

  const updateAccount = Effect.fn("EmailService.updateAccount")(function* (patch: EmailAccountPatch) {
    yield* load;
    const entry = accounts.get(patch.accountId);
    if (!entry) return { ok: false, error: "missing" } satisfies EmailAccountResult;
    const current = entry.account;
    const imap = patch.imap ?? current.imap;
    const smtp = patch.smtp ?? current.smtp;
    const username = patch.username?.trim() ?? current.username;
    const reconnect =
      patch.password !== undefined ||
      username !== current.username ||
      !sameServer(imap, current.imap) ||
      !sameServer(smtp, current.smtp);
    const next: StoredEmailAccount = {
      ...current,
      name: patch.name?.trim() ?? current.name,
      hue: patch.hue ?? current.hue,
      username,
      imap,
      smtp,
      providerId: sameServer(imap, current.imap) ? current.providerId : providerIdFor(current.address, imap),
      aliases: patch.aliases ? aliasesOf(current.address, patch.aliases) : current.aliases,
      aliasesFound: current.aliasesFound || patch.aliases !== undefined || patch.catchAll !== undefined,
      catchAll: patch.catchAll ?? current.catchAll,
    };
    const serverMoved = !sameServer(imap, current.imap) || !sameServer(smtp, current.smtp);
    if (serverMoved && patch.password === undefined) return { ok: false, error: "auth" } satisfies EmailAccountResult;
    if (reconnect) {
      const password = patch.password ?? entry.password;
      if (password === null) return { ok: false, error: "auth" } satisfies EmailAccountResult;
      registerSecretValue(password, { allowShort: true });
      const tested = yield* Effect.result(testAccount({ account: next, password }));
      if (Result.isFailure(tested)) return failed(tested.failure) satisfies EmailAccountResult;
      next.savesSent = tested.success;
    }
    const saved = yield* accounts.update(patch.accountId, (latest) => {
      const account: StoredEmailAccount = {
        ...next,
        aliases: patch.aliases ? next.aliases : latest.account.aliases,
        aliasesFound: next.aliasesFound || latest.account.aliasesFound,
        catchAll: patch.catchAll ?? latest.account.catchAll,
      };
      return patch.password === undefined ? { account } : { account, password: patch.password };
    });
    if (!saved) return { ok: false, error: "missing" } satisfies EmailAccountResult;
    if (!sameOwner(current, saved.account)) {
      yield* dropMessages(patch.accountId);
      dropReuse(patch.accountId);
    }
    if (reconnect) {
      yield* forget(patch.accountId);
      states.set(patch.accountId, null);
      yield* restartWatcher();
    }
    yield* changed;
    return { ok: true, account: view(saved.account) } satisfies EmailAccountResult;
  });

  const removeAccount = Effect.fn("EmailService.removeAccount")(function* (ref: EmailAccountRef) {
    yield* load;
    const removed = yield* accounts.remove(ref.accountId);
    if (!removed) return { ok: false, error: "missing" } satisfies EmailApplyResult;
    yield* bodies.forgetAccount(ref.accountId);
    yield* forget(ref.accountId);
    yield* preferences.update((current) => ({
      ...current,
      rules: current.rules.filter((rule) => rule.accountId !== ref.accountId),
      icons: current.icons.filter((entry) => entry.accountId !== ref.accountId),
      order: { ...current.order, folders: current.order.folders.filter((entry) => entry.accountId !== ref.accountId) },
    }));
    yield* templateStore.forgetAccount(ref.accountId);
    yield* restartWatcher();
    yield* changed;
    yield* templatesChanged;
    return { ok: true, id: null, refs: [] } satisfies EmailApplyResult;
  });

  const list = Effect.fn("EmailService.list")(function* (input: EmailListInput) {
    yield* load;
    const tagId = input.tagId;
    if (tagId !== undefined && !preferences.get().tags.some((tag) => tag.id === tagId))
      return { threads: [], next: null } satisfies EmailListPage;
    const access = yield* requireAccess(input.accountId);
    const first = input.query === undefined && input.before === undefined;
    const page = first
      ? yield* sync.page({
          accountId: input.accountId,
          folderPath: input.folderPath,
          ...(input.tagId === undefined ? {} : { tagId: input.tagId }),
          ...(input.flag === undefined ? {} : { flag: input.flag }),
        })
      : yield* withSession(input.accountId, (session) =>
          Effect.andThen(
            knownFolders(session, input.accountId, [input.folderPath]),
            listMessages(
              session,
              { accountId: input.accountId, folderPath: input.folderPath },
              { query: input.query, before: input.before, tagId: input.tagId, flag: input.flag },
              listings,
            ),
          ),
        );
    rememberIds(input.accountId, page.messages);
    const threads = summarizeThreads(
      input.accountId,
      input.folderPath,
      access.account,
      page.messages,
      preferences.get().tags,
    );
    return { threads: threads.slice(0, EMAIL_LIMITS.page), next: page.next } satisfies EmailListPage;
  });

  const thread = Effect.fn("EmailService.thread")(function* (input: EmailThreadInput) {
    yield* load;
    const access = yield* requireAccess(input.accountId);
    const folders = yield* threadFolders(
      input.accountId,
      input.refs.map((ref) => ref.folderPath),
    );
    const sent = folderWithRole(folders, "sent")?.path ?? null;
    const drafts = input.drafts ? knownDraftsFolder(folders, input.accountId) : null;
    const inFolder: InFolder = (folderPath, use) => withSession(input.accountId, use, folderPath);
    return yield* readThread(
      inFolder,
      access.account,
      input.refs,
      { sent, drafts },
      messages,
      storedBodies,
      reuseFor(input.accountId),
      listedIdsOf(input.accountId, input.refs),
    );
  });

  function changePreferences(
    run: (current: EmailPreferences) => PreferenceChange,
  ): Effect.Effect<EmailApplyResult, EmailError> {
    return Effect.gen(function* () {
      const holder: { outcome: PreferenceChange | null } = { outcome: null };
      yield* preferences.update((current) => {
        const outcome = run(current);
        holder.outcome = outcome;
        return outcome.ok ? outcome.preferences : current;
      });
      const result = holder.outcome;
      if (!result) return { ok: false, error: "server" } satisfies EmailApplyResult;
      if (!result.ok) return failed(result.error) satisfies EmailApplyResult;
      yield* changed;
      return { ok: true, id: result.id, refs: [] } satisfies EmailApplyResult;
    });
  }

  function touched(
    accountId: string,
    paths: readonly string[] | null,
    refs: readonly EmailMessageRef[],
  ): Effect.Effect<void> {
    return Effect.sync(() => {
      dropReuse(accountId);
      sync.edited(accountId, paths === null ? null : [...new Set([...paths, ...refs.map((ref) => ref.folderPath)])]);
      options.onChanged();
    });
  }

  function refPaths(refs: readonly EmailMessageRef[]): string[] {
    return refs.map((ref) => ref.folderPath);
  }

  function rolePath(accountId: string, roles: readonly EmailFolderRole[]): string | null {
    const list = sync.cachedFolders(accountId);
    if (!list) return null;
    for (const role of roles) {
      const found = folderWithRole(list, role);
      if (found) return found.path;
    }
    return null;
  }

  function mailChange(
    accountId: string,
    paths: readonly string[] | null,
    operation: (session: ImapSession) => Effect.Effect<MessageChangeResult, EmailError>,
  ): Effect.Effect<EmailApplyResult, EmailError> {
    return Effect.gen(function* () {
      const outcome = yield* Effect.result(withSession(accountId, operation));
      if (Result.isFailure(outcome)) {
        yield* touched(accountId, paths, []);
        return failed(outcome.failure) satisfies EmailApplyResult;
      }
      yield* touched(accountId, paths, outcome.success.refs);
      return { ok: true, id: outcome.success.id, refs: outcome.success.refs } satisfies EmailApplyResult;
    });
  }

  const moveToRole = Effect.fn("EmailService.moveToRole")(function* (
    session: ImapSession,
    accountId: string,
    refs: readonly EmailMessageRef[],
    role: "archive" | "trash",
  ) {
    const folders = yield* knownFolders(
      session,
      accountId,
      refs.map((ref) => ref.folderPath),
    );
    if (role === "trash") {
      const trash = folderWithRole(folders, "trash");
      if (!trash) return yield* emailError("missing");
      return yield* moveMessages(session, folders, refs, trash.path);
    }
    const target = yield* archiveFolder(session, folders);
    const current = target.created ? yield* folderList(session, accountId, true) : folders;
    return yield* moveMessages(session, current, refs, target.path);
  });

  const ruleChange = Effect.fn("EmailService.ruleChange")(function* (
    accountId: string,
    address: string,
    folderPath: string | null,
  ) {
    if (!accounts.get(accountId)) return { ok: false, error: "missing" } satisfies EmailApplyResult;
    const folders =
      folderPath === null
        ? Result.succeed<FolderList | null>(null)
        : yield* Effect.result(withSession(accountId, (session) => knownFolders(session, accountId, [folderPath])));
    if (Result.isFailure(folders)) return failed(folders.failure) satisfies EmailApplyResult;
    return yield* changePreferences((current) => setRule(current, folders.success, accountId, address, folderPath));
  });

  const iconChange = Effect.fn("EmailService.iconChange")(function* (
    accountId: string,
    path: string,
    icon: string | null,
  ) {
    if (!accounts.get(accountId)) return { ok: false, error: "missing" } satisfies EmailApplyResult;
    const folders = yield* Effect.result(withSession(accountId, (session) => folderList(session, accountId, true)));
    if (Result.isFailure(folders)) return failed(folders.failure) satisfies EmailApplyResult;
    return yield* changePreferences((current) => setFolderIcon(current, folders.success, accountId, path, icon));
  });

  const folderChange = Effect.fn("EmailService.folderChange")(function* (
    accountId: string,
    operation: (session: ImapSession, folders: FolderList) => Effect.Effect<MessageChangeResult, EmailError>,
    rules: ((current: EmailPreferences, folders: FolderList) => EmailPreferences) | null,
  ) {
    let folders: FolderList | null = null;
    const result = yield* mailChange(accountId, null, (session) =>
      Effect.gen(function* () {
        const listed = yield* folderList(session, accountId, true);
        folders = listed;
        const outcome = yield* operation(session, listed);
        yield* folderList(session, accountId, true).pipe(Effect.ignore);
        return outcome;
      }),
    );
    const known: FolderList | null = folders;
    if (result.ok && rules && known) {
      const list = known;
      yield* preferences.update((current) => rules(current, list));
    }
    return result;
  });

  const apply = Effect.fn("EmailService.apply")(function* (change: EmailChange) {
    yield* load;
    switch (change.kind) {
      case "flags":
        return yield* mailChange(change.accountId, refPaths(change.refs), (session) =>
          Effect.gen(function* () {
            yield* knownFolders(
              session,
              change.accountId,
              change.refs.map((ref) => ref.folderPath),
            );
            return yield* setFlags(session, change.refs, change);
          }),
        );
      case "tags":
        return yield* mailChange(change.accountId, refPaths(change.refs), (session) =>
          Effect.gen(function* () {
            yield* knownFolders(
              session,
              change.accountId,
              change.refs.map((ref) => ref.folderPath),
            );
            return yield* setKeywords(session, change.refs, preferences.get().tags, change.add, change.remove);
          }),
        );
      case "move":
        return yield* mailChange(change.accountId, [...refPaths(change.refs), change.to], (session) =>
          Effect.gen(function* () {
            const folders = yield* knownFolders(session, change.accountId, [
              ...change.refs.map((ref) => ref.folderPath),
              change.to,
            ]);
            return yield* moveMessages(session, folders, change.refs, change.to);
          }),
        );
      case "archive":
      case "trash": {
        const target = rolePath(change.accountId, change.kind === "trash" ? ["trash"] : ["archive", "all"]);
        return yield* mailChange(
          change.accountId,
          target === null ? null : [...refPaths(change.refs), target],
          (session) => moveToRole(session, change.accountId, change.refs, change.kind),
        );
      }
      case "folder-create":
        return yield* folderChange(
          change.accountId,
          (session, folders) => createFolder(session, folders, change.parentPath, change.name),
          null,
        );
      case "folder-rename": {
        let renamed: { from: string; to: string } | null = null;
        return yield* folderChange(
          change.accountId,
          (session, folders) =>
            Effect.tap(renameFolder(session, folders, change.path, change.name), (result) =>
              Effect.sync(() => {
                renamed = { from: result.from, to: result.to };
              }),
            ),
          (current, folders) => {
            const moved: { from: string; to: string } | null = renamed;
            return moved
              ? {
                  ...current,
                  rules: rulesAfterRename(current.rules, change.accountId, moved.from, moved.to, folders.delimiter),
                  icons: placesAfterRename(current.icons, change.accountId, moved.from, moved.to, folders.delimiter),
                  order: {
                    ...current.order,
                    folders: placesAfterRename(
                      current.order.folders,
                      change.accountId,
                      moved.from,
                      moved.to,
                      folders.delimiter,
                    ),
                  },
                }
              : current;
          },
        );
      }
      case "folder-delete":
        return yield* folderChange(
          change.accountId,
          (session, folders) => deleteFolder(session, folders, change.path),
          (current, folders) => ({
            ...current,
            rules: rulesAfterDelete(current.rules, change.accountId, change.path, folders.delimiter),
            icons: placesAfterDelete(current.icons, change.accountId, change.path, folders.delimiter),
            order: {
              ...current.order,
              folders: placesAfterDelete(current.order.folders, change.accountId, change.path, folders.delimiter),
            },
          }),
        );
      case "folder-icon":
        return yield* iconChange(change.accountId, change.path, change.icon);
      case "folder-order":
        if (!accounts.get(change.accountId)) return { ok: false, error: "missing" } satisfies EmailApplyResult;
        return yield* changePreferences((current) =>
          orderFolders(current, sync.cachedFolders(change.accountId), change.accountId, change.paths),
        );
      case "tag-order":
        return yield* changePreferences((current) => orderTags(current, change.tagIds));
      case "folder-read":
        return yield* mailChange(change.accountId, [change.path], (session) =>
          Effect.gen(function* () {
            yield* knownFolders(session, change.accountId, [change.path]);
            return yield* markFolderRead(session, change.path);
          }),
        );
      case "tag-create":
        return yield* changePreferences((current) => createTag(current, change.name, change.hue));
      case "tag-update":
        return yield* changePreferences((current) =>
          updateTag(current, change.tagId, {
            ...(change.name === undefined ? {} : { name: change.name }),
            ...(change.hue === undefined ? {} : { hue: change.hue }),
          }),
        );
      case "tag-delete":
        return yield* changePreferences((current) => deleteTag(current, change.tagId));
      case "rule-set":
        return yield* ruleChange(change.accountId, change.address, change.folderPath);
    }
  });

  const draftFiles = Effect.fn("EmailService.draftFiles")(function* (ids: readonly string[]) {
    const drafts = yield* Effect.forEach(ids, (id) =>
      options.drafts.read(id).pipe(
        Effect.mapError(() => emailError("server")),
        Effect.flatMap((draft) => (draft ? Effect.succeed(draft) : Effect.fail(emailError("files-gone")))),
      ),
    );
    const total = drafts.reduce((sum, draft) => sum + draft.size, 0);
    if (total > EMAIL_LIMITS.sendBytes) return yield* emailError("too-large");
    const files = yield* Effect.forEach(drafts, (draft) =>
      Effect.tryPromise({ try: () => readFile(draft.path), catch: () => emailError("files-gone") }).pipe(
        Effect.map((content) => ({ filename: draft.name, contentType: draft.mimeType, content }) satisfies MailFile),
      ),
    );
    const bytes = files.reduce((sum, file) => sum + file.content.byteLength, 0);
    if (bytes > EMAIL_LIMITS.sendBytes) return yield* emailError("too-large");
    return files;
  });

  const deliver = Effect.fn("EmailService.deliver")(function* (access: MailAccess, input: EmailSendInput) {
    const accountId = access.account.id;
    const replyTo = input.replyTo;
    const files = yield* draftFiles(input.attachments ?? []);
    const draft = input.draft ?? null;
    const reply = replyTo
      ? yield* withSession(accountId, (session) => replyHeaders(session, replyTo))
      : draft
        ? yield* withSession(accountId, (session) => draftReplyHeaders(session, draft)).pipe(
            Effect.catch(() => Effect.succeed(null)),
          )
        : null;
    const message = yield* composeMessage(access.account, input, reply, files, (id) => templateStore.readPicture(id));
    yield* track(accountId, smtp.send(access, message));
    dropReuse(accountId);
    if (access.account.savesSent && !replyTo && !draft) return;
    const followUp = withSession(accountId, (session) =>
      Effect.gen(function* () {
        const folders = yield* folderList(session, accountId, false);
        if (!access.account.savesSent) {
          const sent = yield* sentFolder(session, folders);
          if (sent.created) yield* folderList(session, accountId, true);
          yield* appendSent(session, sent.path, message.raw);
        }
        if (replyTo) yield* markAnswered(session, replyTo).pipe(Effect.ignore);
        if (draft && draft.folderPath === knownDraftsFolder(folders, accountId)) yield* removeDraft(session, draft);
      }),
    );
    const sentPath = rolePath(accountId, ["sent"]);
    const paths =
      sentPath === null
        ? null
        : [sentPath, ...(replyTo ? [replyTo.folderPath] : []), ...(draft ? [draft.folderPath] : [])];
    yield* Effect.forkIn(followUp.pipe(Effect.ignore, Effect.andThen(touched(accountId, paths, []))), background);
  });

  const send = Effect.fn("EmailService.send")(function* (input: EmailSendInput) {
    yield* load;
    const access = yield* Effect.result(requireAccess(input.accountId));
    if (Result.isFailure(access)) return failed(access.failure) satisfies EmailSendResult;
    if (!canSendFromEmailAddress(access.success.account, input.from))
      return { ok: false, error: "missing" } satisfies EmailSendResult;
    const sent = yield* Effect.result(deliver(access.success, input));
    if (Result.isFailure(sent)) return failed(sent.failure) satisfies EmailSendResult;
    sentAt.set(input.accountId, Date.now());
    yield* options.drafts.discard(input.attachments ?? []);
    const sentPath = rolePath(input.accountId, ["sent"]);
    yield* touched(input.accountId, sentPath === null ? [] : [sentPath], []);
    return { ok: true } satisfies EmailSendResult;
  });

  const templates = Effect.fn("EmailService.templates")(function* () {
    yield* load;
    return templateStore.library();
  });

  const saveTemplate = Effect.fn("EmailService.saveTemplate")(function* (input: EmailTemplateInput) {
    yield* load;
    const saved = yield* templateStore.save(input, Date.now());
    if (!saved) return { ok: false, error: "missing" } satisfies EmailTemplateResult;
    yield* templatesChanged;
    return { ok: true, template: saved } satisfies EmailTemplateResult;
  });

  const removeTemplate = Effect.fn("EmailService.removeTemplate")(function* (ref: EmailTemplateRef) {
    yield* load;
    const removed = yield* templateStore.remove(ref.id, Date.now());
    if (!removed) return { ok: false, error: "missing" } satisfies EmailSaveResult;
    yield* templatesChanged;
    return { ok: true } satisfies EmailSaveResult;
  });

  const saveSignature = Effect.fn("EmailService.saveSignature")(function* (input: EmailSignatureInput) {
    yield* load;
    const saved = yield* templateStore.saveSignature(input, Date.now());
    if (!saved) return { ok: false, error: "missing" } satisfies EmailSignatureResult;
    yield* templatesChanged;
    return { ok: true, signature: saved } satisfies EmailSignatureResult;
  });

  const removeSignature = Effect.fn("EmailService.removeSignature")(function* (ref: EmailTemplateRef) {
    yield* load;
    const removed = yield* templateStore.removeSignature(ref.id);
    if (!removed) return { ok: false, error: "missing" } satisfies EmailSaveResult;
    yield* templatesChanged;
    return { ok: true } satisfies EmailSaveResult;
  });

  const setDefaultSignature = Effect.fn("EmailService.setDefaultSignature")(function* (input: EmailSignatureDefault) {
    yield* load;
    if (!accounts.get(input.accountId)) return { ok: false, error: "missing" } satisfies EmailSaveResult;
    const set = yield* templateStore.setDefaultSignature(input);
    if (!set) return { ok: false, error: "missing" } satisfies EmailSaveResult;
    yield* templatesChanged;
    return { ok: true } satisfies EmailSaveResult;
  });

  const addPicture = Effect.fn("EmailService.addPicture")(function* (upload: EmailPictureUpload) {
    yield* load;
    const picture = yield* templateStore.addPicture(upload, Date.now());
    if (!picture) return { ok: false, error: EMAIL_PICTURE_ERROR } satisfies EmailPictureResult;
    return { ok: true, picture } satisfies EmailPictureResult;
  });

  const picture = Effect.fn("EmailService.picture")(function* (ref: EmailTemplateRef) {
    yield* load;
    const stored = yield* templateStore.readPicture(ref.id);
    if (!stored) return { ok: false, error: "missing" } satisfies EmailPictureData;
    return { ok: true, type: stored.type, data: stored.bytes.toString("base64") } satisfies EmailPictureData;
  });

  const suggest = Effect.fn("EmailService.suggest")(function* (input: EmailSuggestInput) {
    yield* load;
    const access = yield* requireAccess(input.accountId);
    const loaded = yield* thread({ accountId: input.accountId, refs: input.refs.slice(-EMAIL_LIMITS.suggestThread) });
    const account = access.account;
    const address = canSendFromEmailAddress(account, input.from) ? input.from : account.address;
    return yield* suggestReplies(options.generateText, {
      input,
      sender: { name: account.name, address },
      messages: loaded.messages,
      now: new Date(),
    });
  });

  const attachment = Effect.fn("EmailService.attachment")(function* (input: EmailAttachmentInput) {
    yield* load;
    return yield* withSession(input.accountId, (session) => downloadAttachment(session, input));
  });

  const saveDraft = Effect.fn("EmailService.saveDraft")(function* (input: EmailDraftInput) {
    yield* load;
    const access = yield* Effect.result(requireAccess(input.accountId));
    if (Result.isFailure(access)) return failed(access.failure) satisfies EmailDraftResult;
    if (!canSendFromEmailAddress(access.success.account, input.from))
      return { ok: false, error: "missing" } satisfies EmailDraftResult;
    const saved = yield* Effect.result(
      withSession(input.accountId, (session) =>
        Effect.gen(function* () {
          const folders = yield* folderList(session, input.accountId, false);
          const drafts = yield* draftsFolder(session, folders, input.accountId);
          if (drafts.created) yield* folderList(session, input.accountId, true);
          return yield* writeDraft(session, access.success.account, drafts.path, input);
        }),
      ),
    );
    if (Result.isFailure(saved)) return failed(saved.failure) satisfies EmailDraftResult;
    yield* touched(input.accountId, [saved.success.folderPath], []);
    return { ok: true, ref: saved.success } satisfies EmailDraftResult;
  });

  const deleteDraft = Effect.fn("EmailService.deleteDraft")(function* (input: EmailDraftRef) {
    yield* load;
    const removed = yield* Effect.result(
      withSession(input.accountId, (session) =>
        Effect.gen(function* () {
          const folders = yield* folderList(session, input.accountId, false);
          if (input.ref.folderPath !== knownDraftsFolder(folders, input.accountId)) return yield* emailError("missing");
          yield* removeDraft(session, input.ref);
        }),
      ),
    );
    if (Result.isFailure(removed)) return failed(removed.failure) satisfies EmailSendResult;
    yield* touched(input.accountId, [input.ref.folderPath], []);
    return { ok: true } satisfies EmailSendResult;
  });

  const whileEnabled = Effect.andThen(load, () =>
    preferences.get().enabled ? Effect.void : Effect.fail(emailError("missing")),
  );

  function gated<I extends unknown[], A>(
    operation: (...input: I) => Effect.Effect<A, EmailError>,
  ): (...input: I) => Effect.Effect<A, EmailError> {
    return (...input) => Effect.andThen(whileEnabled, operation(...input));
  }

  return {
    settings,
    setSettings,
    overview: gated(overview),
    detect: gated((input: EmailDetectInput) => detectEmailSettings(input)),
    addAccount: gated(addAccount),
    updateAccount: gated(updateAccount),
    removeAccount: gated(removeAccount),
    list: gated(list),
    thread: gated(thread),
    apply: gated(apply),
    send: gated(send),
    saveDraft: gated(saveDraft),
    deleteDraft: gated(deleteDraft),
    enhance: gated((input: EmailEnhanceInput) => enhanceDictation(options.generateText, input)),
    templates: gated(templates),
    saveTemplate: gated(saveTemplate),
    removeTemplate: gated(removeTemplate),
    saveSignature: gated(saveSignature),
    removeSignature: gated(removeSignature),
    setDefaultSignature: gated(setDefaultSignature),
    addPicture: gated(addPicture),
    picture: gated(picture),
    suggest: gated(suggest),
    attachment: gated(attachment),
    start: () => {
      const unscanned = Effect.suspend(() =>
        detectAliasesLater(
          accounts
            .list()
            .filter((entry) => !entry.account.aliasesFound)
            .map((entry) => entry.account.id),
        ),
      );
      Effect.runFork(load.pipe(Effect.andThen(restartWatcher()), Effect.andThen(unscanned), Effect.ignore));
    },
    dispose: () =>
      Effect.runPromise(
        Effect.suspend(() => {
          disposed = true;
          listings.clear();
          messages.clear();
          reusedReads.clear();
          reusedReplies.clear();
          listedIds.clear();
          return Effect.andThen(sync.flush(), Scope.close(background, Exit.void)).pipe(
            Effect.andThen(
              Effect.all([watcher.stop(), pool.closeAll(), smtp.closeAll()], {
                concurrency: "unbounded",
                discard: true,
              }),
            ),
          );
        }),
      ),
  };
}
