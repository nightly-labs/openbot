import type { EmailFolderRole, EmailListInput } from "@openbot/contracts/ipc";
import { Deferred, Effect, Exit, Scope } from "effect";
import type { FolderList } from "./email-folders";
import type { EmailError } from "./email-operations";

const PAGE_CACHE_SIZE = 400;
const READ_FRESH_MS = 10_000;
const SYNC_MS = 30_000;
const IDLE_SYNC_MS = 5 * 60_000;
const ACTIVE_MS = 5 * 60_000;
const FULL_SYNC_MS = 5 * 60_000;
const KICK_FRESH_MS = 3_000;
const SYNC_CONCURRENCY = 2;
const WARM_LIMIT = 20;
const SNAPSHOT_PAGES = 160;
const TAGGED_ROLES: ReadonlySet<EmailFolderRole | null> = new Set([null, "inbox", "archive"]);

export type EmailPageInput = Pick<EmailListInput, "accountId" | "folderPath" | "tagId" | "flag">;

interface Fresh<A> {
  readonly value: A;
  readonly at: number;
  readonly version: string | null;
}

class FreshCache<A> {
  readonly #entries = new Map<string, Fresh<A>>();
  readonly #runs = new Map<string, Deferred.Deferred<A, EmailError>>();
  readonly #limit: number;
  readonly #scope: Scope.Scope;
  #revision = 0;

  constructor(limit: number, scope: Scope.Scope) {
    this.#limit = limit;
    this.#scope = scope;
  }

  peek(key: string): Fresh<A> | undefined {
    return this.#entries.get(key);
  }

  revision(): number {
    return this.#revision;
  }

  seed(key: string, value: A, version: string | null): void {
    if (!this.#entries.has(key) && !this.#runs.has(key)) this.#store(key, { value, at: 0, version });
  }

  running(key: string): boolean {
    return this.#runs.has(key);
  }

  put(key: string, value: A, version: string | null): void {
    this.#runs.delete(key);
    this.#store(key, { value, at: Date.now(), version });
  }

  load(key: string, source: Effect.Effect<A, EmailError>, version: string | null): Effect.Effect<A, EmailError> {
    return Effect.suspend(() => {
      const running = this.#runs.get(key);
      if (running) return Deferred.await(running);
      const run = Deferred.makeUnsafe<A, EmailError>();
      this.#runs.set(key, run);
      const owned = () => this.#runs.get(key) === run;
      const task = source.pipe(
        Effect.tap((value) =>
          Effect.sync(() => {
            if (owned()) this.#store(key, { value, at: Date.now(), version });
          }),
        ),
        Effect.ensuring(
          Effect.sync(() => {
            if (owned()) this.#runs.delete(key);
          }),
        ),
        Deferred.into(run),
      );
      return Effect.andThen(Effect.forkIn(task, this.#scope), Deferred.await(run));
    });
  }

  age(key: string): void {
    const entry = this.#entries.get(key);
    if (entry) this.#entries.set(key, { ...entry, at: 0 });
  }

  drop(matches: (key: string) => boolean): void {
    for (const key of [...this.#entries.keys()]) if (matches(key) && this.#entries.delete(key)) this.#revision += 1;
    for (const key of [...this.#runs.keys()]) if (matches(key)) this.#runs.delete(key);
  }

  clear(): void {
    this.#entries.clear();
    this.#runs.clear();
    this.#revision += 1;
  }

  #store(key: string, entry: Fresh<A>): void {
    const previous = this.#entries.get(key);
    if (!previous || previous.version !== entry.version || !same(previous.value, entry.value)) this.#revision += 1;
    this.#entries.delete(key);
    this.#entries.set(key, entry);
    if (this.#entries.size <= this.#limit) return;
    const oldest = this.#entries.keys().next();
    if (!oldest.done) this.#entries.delete(oldest.value);
  }
}

export interface EmailSyncOptions<P> {
  accountIds: () => readonly string[];
  listFolders: (accountId: string) => Effect.Effect<FolderList, EmailError>;
  listPage: (input: EmailPageInput) => Effect.Effect<P, EmailError>;
  notify: () => void;
  save: (snapshot: EmailSyncSnapshot<P>) => Effect.Effect<void>;
  paused: (accountId: string) => boolean;
  progressed: () => void;
}

interface EmailSyncProgress {
  loaded: number;
  total: number;
}

export interface EmailSyncSnapshot<P> {
  folders: Array<{ accountId: string; list: FolderList }>;
  pages: Array<{ input: EmailPageInput; page: P; version: string | null }>;
}

function pageKey(input: EmailPageInput): string {
  return [input.accountId, input.folderPath, input.flag ?? "", input.tagId ?? ""].join("\n");
}

function accountPrefix(accountId: string): string {
  return `${accountId}\n`;
}

function same<A>(left: A, right: A): boolean {
  return JSON.stringify(left) === JSON.stringify(right);
}

function warmInputs(accountId: string, list: FolderList): EmailPageInput[] {
  const selectable = list.folders.filter((folder) => folder.selectable);
  const inbox = selectable.find((folder) => folder.role === "inbox");
  const flagged = selectable.find((folder) => folder.role === "flagged");
  const all = selectable.find((folder) => folder.role === "all");
  const starred = flagged ? [] : all ? [all] : selectable.filter((folder) => TAGGED_ROLES.has(folder.role));
  return [
    ...(inbox ? [inbox] : []).flatMap((folder) => [
      { accountId, folderPath: folder.path },
      { accountId, folderPath: folder.path, flag: "unread" as const },
    ]),
    ...starred.map((folder) => ({ accountId, folderPath: folder.path, flag: "starred" as const })),
    ...selectable
      .filter((folder) => folder !== inbox)
      .sort((left, right) => Number(left.role === null) - Number(right.role === null))
      .map((folder) => ({ accountId, folderPath: folder.path })),
  ].slice(0, WARM_LIMIT);
}

export interface EmailSync<P> {
  folders: (accountId: string) => Effect.Effect<FolderList, EmailError>;
  cachedFolders: (accountId: string) => FolderList | undefined;
  recentFolders: (accountId: string, maxAgeMs: number) => FolderList | undefined;
  putFolders: (accountId: string, list: FolderList) => void;
  page: (input: EmailPageInput) => Effect.Effect<P, EmailError>;
  edited: (accountId: string, paths: readonly string[] | null) => void;
  forget: (accountId: string) => void;
  kick: (accountId: string) => void;
  progress: (accountId: string) => EmailSyncProgress | undefined;
  restore: (snapshot: EmailSyncSnapshot<P>) => void;
  flush: () => Effect.Effect<void>;
  start: () => Effect.Effect<void>;
  stop: () => Effect.Effect<void>;
}

export function createEmailSync<P>(options: EmailSyncOptions<P>, scope: Scope.Scope): EmailSync<P> {
  const folderLists = new FreshCache<FolderList>(Number.POSITIVE_INFINITY, scope);
  const pages = new FreshCache<P>(PAGE_CACHE_SIZE, scope);
  const wanted = new Map<string, EmailPageInput>();
  const fullSyncAt = new Map<string, number>();
  const pending = new Set<string>();
  const planned = new Set<string>();
  const restored = new Set<string>();
  const progress = new Map<string, EmailSyncProgress>();
  let syncing = false;
  let savedRevision = 0;
  let readAt = 0;
  let syncedAt = 0;
  let loop: Scope.Closeable | null = null;

  function want(input: EmailPageInput): void {
    const key = pageKey(input);
    wanted.delete(key);
    wanted.set(key, input);
    if (wanted.size <= PAGE_CACHE_SIZE) return;
    const oldest = wanted.keys().next();
    if (!oldest.done) wanted.delete(oldest.value);
  }

  function versionOf(input: EmailPageInput): string | null {
    return folderLists.peek(input.accountId)?.value.versions[input.folderPath] ?? null;
  }

  function loadFolders(accountId: string): Effect.Effect<FolderList, EmailError> {
    return folderLists.load(accountId, options.listFolders(accountId), null);
  }

  function loadPage(input: EmailPageInput): Effect.Effect<P, EmailError> {
    return pages.load(pageKey(input), options.listPage(input), versionOf(input));
  }

  function revalidate<A>(
    cache: FreshCache<A>,
    key: string,
    load: Effect.Effect<A, EmailError>,
  ): Effect.Effect<boolean> {
    return Effect.suspend(() => {
      if (cache.running(key)) return Effect.succeed(false);
      const before = cache.peek(key);
      return load.pipe(
        Effect.map((after) => !before || !same(before.value, after)),
        Effect.orElseSucceed(() => false),
      );
    });
  }

  function inBackground(work: Effect.Effect<boolean>): void {
    Effect.runFork(
      Effect.forkIn(
        Effect.tap(work, (changed) =>
          Effect.sync(() => {
            if (changed) options.notify();
          }),
        ),
        scope,
      ),
    );
  }

  function stale(at: number): boolean {
    return Date.now() - at > READ_FRESH_MS;
  }

  function active(): boolean {
    return Date.now() - readAt < ACTIVE_MS;
  }

  function refreshLater<A>(
    accountId: string,
    cache: FreshCache<A>,
    key: string,
    cached: Fresh<A>,
    load: Effect.Effect<A, EmailError>,
  ): void {
    if (stale(cached.at) && !options.paused(accountId)) inBackground(revalidate(cache, key, load));
  }

  function report(work: Effect.Effect<readonly boolean[]>): Effect.Effect<void> {
    return Effect.flatMap(work, (results) =>
      Effect.sync(() => {
        if (results.some(Boolean)) options.notify();
      }),
    );
  }

  function syncPage(input: EmailPageInput): Effect.Effect<boolean> {
    return Effect.suspend(() =>
      options.paused(input.accountId) ? Effect.succeed(false) : revalidate(pages, pageKey(input), loadPage(input)),
    );
  }

  function revalidatePages(inputs: readonly EmailPageInput[], concurrency: number): Effect.Effect<boolean[]> {
    return Effect.forEach(inputs, syncPage, { concurrency });
  }

  function inboxPages(accountId: string): EmailPageInput[] {
    const inbox = folderLists.peek(accountId)?.value.folders.find((folder) => folder.role === "inbox");
    if (!inbox) return [];
    const since = Date.now() - KICK_FRESH_MS;
    return [...wanted.entries()].flatMap(([key, input]) => {
      if (input.accountId !== accountId || input.folderPath !== inbox.path) return [];
      const cached = pages.peek(key);
      return cached && cached.at > since ? [] : [input];
    });
  }

  function setProgress(accountId: string, value: EmailSyncProgress | undefined): void {
    if (value) progress.set(accountId, value);
    else if (!progress.delete(accountId)) return;
    options.progressed();
  }

  function withProgress(
    accountId: string,
    inputs: readonly EmailPageInput[],
    concurrency: number,
  ): Effect.Effect<boolean[]> {
    const total = inputs.length;
    let loaded = 0;
    setProgress(accountId, { loaded, total });
    const counted = (input: EmailPageInput) =>
      Effect.tap(syncPage(input), () =>
        Effect.sync(() => {
          loaded += 1;
          if (progress.has(accountId)) setProgress(accountId, { loaded, total });
        }),
      );
    return Effect.ensuring(
      Effect.forEach(inputs, counted, { concurrency }),
      Effect.sync(() => setProgress(accountId, undefined)),
    );
  }

  const syncAccount = Effect.fn("EmailSync.account")(function* (accountId: string, busy: boolean) {
    if (options.paused(accountId)) return;
    const first = !planned.has(accountId) && !restored.has(accountId);
    const full = fullDue(accountId, busy);
    const foldersChanged = yield* revalidate(folderLists, accountId, loadFolders(accountId));
    const list = folderLists.peek(accountId)?.value;
    if (!list) return;
    if (!planned.has(accountId)) {
      planned.add(accountId);
      for (const input of warmInputs(accountId, list)) want(input);
    }
    const paths = new Set(list.folders.filter((folder) => folder.selectable).map((folder) => folder.path));
    const due = [...wanted.values()].filter((input) => {
      if (input.accountId !== accountId) return false;
      if (!paths.has(input.folderPath)) {
        wanted.delete(pageKey(input));
        return false;
      }
      const cached = pages.peek(pageKey(input));
      return full || !cached || cached.version === null || cached.version !== list.versions[input.folderPath];
    });
    const concurrency = first || busy ? SYNC_CONCURRENCY : 1;
    const loading =
      first && due.length > 0 ? withProgress(accountId, due, concurrency) : revalidatePages(due, concurrency);
    yield* report(Effect.map(loading, (changed) => [foldersChanged, ...changed]));
  });

  function revision(): number {
    return folderLists.revision() + pages.revision();
  }

  function snapshot(): EmailSyncSnapshot<P> {
    const accountIds = new Set(options.accountIds());
    const folders = [...accountIds].flatMap((accountId) => {
      const list = folderLists.peek(accountId)?.value;
      return list ? [{ accountId, list }] : [];
    });
    const saved = [...wanted.entries()].flatMap(([key, input]) => {
      const cached = pages.peek(key);
      return cached && accountIds.has(input.accountId) ? [{ input, page: cached.value, version: cached.version }] : [];
    });
    return { folders, pages: saved.slice(-SNAPSHOT_PAGES) };
  }

  const persist = Effect.suspend(() => {
    const current = revision();
    if (current === savedRevision) return Effect.void;
    savedRevision = current;
    return options.save(snapshot());
  });

  function fullDue(accountId: string, busy: boolean): boolean {
    const list = folderLists.peek(accountId)?.value;
    const fromSnapshot = restored.delete(accountId);
    if (list?.modseq) return false;
    if (fromSnapshot) {
      fullSyncAt.set(accountId, Date.now());
      return true;
    }
    if (!busy) return false;
    const last = fullSyncAt.get(accountId) ?? 0;
    if (Date.now() - last < FULL_SYNC_MS) return false;
    fullSyncAt.set(accountId, Date.now());
    return last > 0;
  }

  const drain = Effect.suspend(() => {
    if (syncing) return Effect.void;
    syncing = true;
    const next = (): Effect.Effect<void> =>
      Effect.suspend(() => {
        const accountId = pending.values().next().value;
        if (accountId === undefined) return Effect.void;
        pending.delete(accountId);
        return Effect.andThen(syncAccount(accountId, active()), next());
      });
    return Effect.ensuring(
      Effect.andThen(next(), persist),
      Effect.sync(() => {
        syncing = false;
      }),
    );
  });

  function schedule(accountIds: readonly string[]): Effect.Effect<void> {
    return Effect.suspend(() => {
      for (const accountId of accountIds) pending.add(accountId);
      return drain;
    });
  }

  return {
    folders: (accountId) =>
      Effect.suspend(() => {
        const cached = folderLists.peek(accountId);
        readAt = Date.now();
        if (!cached) return loadFolders(accountId);
        refreshLater(accountId, folderLists, accountId, cached, loadFolders(accountId));
        return Effect.succeed(cached.value);
      }),
    cachedFolders: (accountId) => folderLists.peek(accountId)?.value,
    recentFolders: (accountId, maxAgeMs) => {
      const cached = folderLists.peek(accountId);
      return cached && Date.now() - cached.at <= maxAgeMs ? cached.value : undefined;
    },
    putFolders: (accountId, list) => folderLists.put(accountId, list, null),
    page: (input) =>
      Effect.suspend(() => {
        want(input);
        const key = pageKey(input);
        const cached = pages.peek(key);
        readAt = Date.now();
        if (!cached) return loadPage(input);
        refreshLater(input.accountId, pages, key, cached, loadPage(input));
        return Effect.succeed(cached.value);
      }),
    edited: (accountId, paths) => {
      const prefix = accountPrefix(accountId);
      const matches = (key: string) =>
        paths === null ? key.startsWith(prefix) : paths.some((path) => key.startsWith(`${prefix}${path}\n`));
      pages.drop(matches);
      folderLists.age(accountId);
      const refill = [...wanted].flatMap(([key, input]) => (matches(key) ? [input] : []));
      const pagesBack = Effect.forEach(refill, (input) => Effect.ignore(loadPage(input)), {
        concurrency: SYNC_CONCURRENCY,
        discard: true,
      });
      inBackground(
        Effect.map(
          Effect.all([revalidate(folderLists, accountId, loadFolders(accountId)), pagesBack], {
            concurrency: "unbounded",
          }),
          ([foldersChanged]) => foldersChanged,
        ),
      );
    },
    forget: (accountId) => {
      const prefix = accountPrefix(accountId);
      pages.drop((key) => key.startsWith(prefix));
      folderLists.drop((key) => key === accountId);
      for (const key of [...wanted.keys()]) if (key.startsWith(prefix)) wanted.delete(key);
      fullSyncAt.delete(accountId);
      pending.delete(accountId);
      planned.delete(accountId);
      restored.delete(accountId);
      setProgress(accountId, undefined);
    },
    kick: (accountId) => {
      if (options.paused(accountId)) return;
      inBackground(
        Effect.map(revalidatePages(inboxPages(accountId), SYNC_CONCURRENCY), (changed) => changed.some(Boolean)),
      );
      Effect.runFork(Effect.forkIn(schedule([accountId]), scope));
    },
    progress: (accountId) => progress.get(accountId),
    restore: (saved) => {
      const accountIds = new Set(options.accountIds());
      for (const { accountId, list } of saved.folders) {
        if (!accountIds.has(accountId)) continue;
        folderLists.seed(accountId, list, null);
        restored.add(accountId);
      }
      for (const { input, page, version } of saved.pages) {
        if (!restored.has(input.accountId)) continue;
        pages.seed(pageKey(input), page, version);
        want(input);
      }
      savedRevision = revision();
    },
    flush: () => persist,
    start: () =>
      Effect.gen(function* () {
        if (loop) yield* Scope.close(loop, Exit.void);
        const own = Scope.forkUnsafe(scope);
        loop = own;
        const tick = Effect.suspend(() => {
          const now = Date.now();
          if (!active() && now - syncedAt < IDLE_SYNC_MS) return Effect.void;
          syncedAt = now;
          return schedule(options.accountIds());
        });
        yield* Effect.forkIn(Effect.forever(Effect.andThen(tick, Effect.sleep(SYNC_MS))), own);
        const unplanned = options.accountIds().filter((accountId) => !planned.has(accountId));
        if (unplanned.length > 0) yield* Effect.forkIn(schedule(unplanned), own);
      }),
    stop: () =>
      Effect.suspend(() => {
        const own = loop;
        loop = null;
        pages.clear();
        folderLists.clear();
        wanted.clear();
        fullSyncAt.clear();
        pending.clear();
        planned.clear();
        restored.clear();
        const hadProgress = progress.size > 0;
        progress.clear();
        if (hadProgress) options.progressed();
        readAt = 0;
        syncedAt = 0;
        savedRevision = revision();
        const closed = own ? Scope.close(own, Exit.void) : Effect.void;
        return Effect.andThen(closed, options.save({ folders: [], pages: [] }));
      }),
  };
}
