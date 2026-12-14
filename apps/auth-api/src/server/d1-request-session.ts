import { AsyncLocalStorage } from "node:async_hooks";
import {
  ACCOUNT_BOOKMARK_HEADER,
  ACCOUNT_HOST_BOOKMARK_HEADER,
  isAccountBookmark,
  newerAccountBookmark,
} from "@openbot/contracts/account-bookmark";

const READ_METHODS = new Set(["GET", "HEAD"]);
const REFUSALS_TO_RECHECK = new Set([403, 404]);

type RequestReads = "replica" | "primary" | "recheck";
type BookmarkHeader = typeof ACCOUNT_BOOKMARK_HEADER | typeof ACCOUNT_HOST_BOOKMARK_HEADER;

interface RequestDatabase {
  readonly source: D1Database;
  readonly header: BookmarkHeader;
  readonly bookmark: D1SessionBookmark | null;
  readonly unbookmarked: D1SessionConstraint;
}

function emptyResult(result: unknown): boolean {
  if (result === null) return true;
  if (Array.isArray(result)) return result.length === 0;
  if (typeof result === "object" && "results" in result && Array.isArray(result.results))
    return result.results.length === 0;
  return false;
}

class MissRecordingStatement implements D1PreparedStatement {
  constructor(
    readonly source: D1PreparedStatement,
    readonly recordMiss: () => void,
  ) {}

  bind(...values: unknown[]): D1PreparedStatement {
    return new MissRecordingStatement(this.source.bind(...values), this.recordMiss);
  }

  first<T>(column?: string): Promise<T | null> {
    return this.#recorded(column === undefined ? this.source.first<T>() : this.source.first<T>(column));
  }

  run<T>(): Promise<D1Result<T>> {
    return this.source.run<T>();
  }

  all<T>(): Promise<D1Result<T>> {
    return this.#recorded(this.source.all<T>());
  }

  raw<T = unknown[]>(options: { columnNames: true }): Promise<[string[], ...T[]]>;
  raw<T = unknown[]>(options?: { columnNames?: false }): Promise<T[]>;
  raw<T = unknown[]>(options?: { columnNames?: boolean }): Promise<[string[], ...T[]] | T[]> {
    if (options?.columnNames)
      return this.source.raw<T>({ columnNames: true }).then((rows) => {
        if (rows.length <= 1) this.recordMiss();
        return rows;
      });
    return this.#recorded(this.source.raw<T>());
  }

  async #recorded<T>(result: Promise<T>): Promise<T> {
    const value = await result;
    if (emptyResult(value)) this.recordMiss();
    return value;
  }
}

class MissRecordingSession implements D1DatabaseSession {
  constructor(
    readonly source: D1DatabaseSession,
    readonly recordMiss: () => void,
  ) {}

  prepare(query: string): D1PreparedStatement {
    return new MissRecordingStatement(this.source.prepare(query), this.recordMiss);
  }

  async batch<T = unknown>(statements: D1PreparedStatement[]): Promise<D1Result<T>[]> {
    const results = await this.source.batch<T>(
      statements.map((statement) => (statement instanceof MissRecordingStatement ? statement.source : statement)),
    );
    if (results.some(emptyResult)) this.recordMiss();
    return results;
  }

  getBookmark(): D1SessionBookmark | null {
    return this.source.getBookmark();
  }
}

class D1RequestSession {
  readonly #sessions: D1DatabaseSession[] = [];
  #shared: D1DatabaseSession | null = null;
  #client: D1DatabaseSession | null = null;
  #replicaMissedRow = false;

  constructor(
    readonly source: D1Database,
    readonly reads: RequestReads,
    readonly bookmark: D1SessionBookmark | null,
    readonly clientBookmark: D1SessionBookmark | null = bookmark,
    readonly unbookmarked: D1SessionConstraint = "first-unconstrained",
  ) {}

  get showsClientWrites(): boolean {
    return this.reads === "recheck" || this.bookmark !== null || this.unbookmarked === "first-primary";
  }

  get replicaMissedRow(): boolean {
    return this.#replicaMissedRow;
  }

  target(): D1DatabaseSession {
    if (this.reads === "primary") return this.#track(this.source.withSession("first-primary"));
    this.#shared ??= this.#sharedSession();
    return this.#shared;
  }

  replicaTarget(): D1DatabaseSession | null {
    return this.reads === "primary" ? null : this.target();
  }

  clientReplicaTarget(): D1DatabaseSession | null {
    if (this.reads !== "primary") return this.bookmark === null ? null : this.target();
    if (this.clientBookmark === null) return null;
    this.#client ??= this.#track(this.source.withSession(this.clientBookmark));
    return this.#client;
  }

  latestBookmark(): D1SessionBookmark | null {
    return this.#sessions.reduce<D1SessionBookmark | null>(
      (latest, session) => newerAccountBookmark(latest, session.getBookmark()),
      null,
    );
  }

  #sharedSession(): D1DatabaseSession {
    const session = this.#track(this.source.withSession(this.#sharedStart()));
    if (this.reads !== "replica") return session;
    return new MissRecordingSession(session, () => {
      this.#replicaMissedRow = true;
    });
  }

  #sharedStart(): D1SessionConstraint | D1SessionBookmark {
    if (this.reads === "recheck") return "first-primary";
    return this.bookmark ?? this.unbookmarked;
  }

  #track(session: D1DatabaseSession): D1DatabaseSession {
    this.#sessions.push(session);
    return session;
  }
}

const requestSessions = new AsyncLocalStorage<readonly D1RequestSession[]>();

function sessionOf(source: D1Database): D1RequestSession | null {
  return requestSessions.getStore()?.find((session) => session.source === source) ?? null;
}

function requestBookmark(request: Request, header: BookmarkHeader): D1SessionBookmark | null {
  const value = request.headers.get(header);
  return isAccountBookmark(value) ? value : null;
}

export function d1RequestTarget(source: D1Database): D1DatabaseSession | null {
  return sessionOf(source)?.target() ?? null;
}

export function d1RequestReplicaTarget(source: D1Database): D1DatabaseSession | null {
  return sessionOf(source)?.replicaTarget() ?? null;
}

export function d1RequestClientReplicaTarget(source: D1Database): D1DatabaseSession | null {
  return sessionOf(source)?.clientReplicaTarget() ?? null;
}

export function d1RequestClientBookmark(source: D1Database): D1SessionBookmark | null {
  return sessionOf(source)?.clientBookmark ?? null;
}

export function d1RequestLatestBookmark(source: D1Database): D1SessionBookmark | null {
  return sessionOf(source)?.latestBookmark() ?? null;
}

export function d1RequestRechecks(source: D1Database): boolean {
  return sessionOf(source)?.reads === "recheck";
}

export function d1RequestShowsClientWrites(source: D1Database): boolean {
  return sessionOf(source)?.showsClientWrites ?? false;
}

function requestDatabases(request: Request, source: D1Database, host: D1Database | undefined): RequestDatabase[] {
  const main = requestBookmark(request, ACCOUNT_BOOKMARK_HEADER);
  const databases: RequestDatabase[] = [
    { source, header: ACCOUNT_BOOKMARK_HEADER, bookmark: main, unbookmarked: "first-unconstrained" },
  ];
  if (host === undefined) return databases;
  databases.push({
    source: host,
    header: ACCOUNT_HOST_BOOKMARK_HEADER,
    bookmark: requestBookmark(request, ACCOUNT_HOST_BOOKMARK_HEADER),
    unbookmarked: main === null ? "first-unconstrained" : "first-primary",
  });
  return databases;
}

export async function withD1RequestSession(
  request: Request,
  source: D1Database | undefined,
  handle: () => Promise<Response>,
  host?: D1Database,
): Promise<Response> {
  if (!source) return handle();
  const databases = requestDatabases(request, source, host);
  if (!READ_METHODS.has(request.method)) {
    const sessions = databases.map(
      (database) => new D1RequestSession(database.source, "primary", null, database.bookmark),
    );
    const response = await requestSessions.run(sessions, handle);
    return withBookmarks(
      request,
      response,
      databases,
      sessions.map((session) => session.latestBookmark()),
    );
  }
  const { value, bookmarks } = await replicaReads(databases, handle, async (response) => {
    if (!REFUSALS_TO_RECHECK.has(response.status)) return false;
    await response.body?.cancel();
    return true;
  });
  return withBookmarks(request, value, databases, bookmarks);
}

export async function withD1ReplicaReads<T>(
  source: D1Database,
  bookmark: D1SessionBookmark | null,
  handle: () => Promise<T>,
  shouldRecheck?: (value: T) => boolean | Promise<boolean>,
): Promise<{ readonly value: T; readonly bookmark: D1SessionBookmark | null }> {
  const { value, bookmarks } = await replicaReads(
    [{ source, header: ACCOUNT_BOOKMARK_HEADER, bookmark, unbookmarked: "first-unconstrained" }],
    handle,
    shouldRecheck,
  );
  return { value, bookmark: bookmarks[0] ?? null };
}

async function replicaReads<T>(
  databases: readonly RequestDatabase[],
  handle: () => Promise<T>,
  shouldRecheck?: (value: T) => boolean | Promise<boolean>,
): Promise<{ readonly value: T; readonly bookmarks: readonly (D1SessionBookmark | null)[] }> {
  const sessions = databases.map(
    (database) =>
      new D1RequestSession(database.source, "replica", database.bookmark, database.bookmark, database.unbookmarked),
  );
  const value = await requestSessions.run(sessions, handle);
  if (sessions.some((session) => session.replicaMissedRow) && shouldRecheck && (await shouldRecheck(value))) {
    const rechecks = databases.map((database) => new D1RequestSession(database.source, "recheck", null));
    const confirmed = await requestSessions.run(rechecks, handle);
    return {
      value: confirmed,
      bookmarks: sessions.map((session, index) =>
        newerAccountBookmark(session.latestBookmark(), rechecks[index]?.latestBookmark() ?? null),
      ),
    };
  }
  return { value, bookmarks: sessions.map((session) => session.latestBookmark()) };
}

function withBookmarks(
  request: Request,
  response: Response,
  databases: readonly RequestDatabase[],
  bookmarks: readonly (D1SessionBookmark | null)[],
): Response {
  if (bookmarks.every((bookmark) => bookmark === null) || response.status < 200 || !sentByAccountClient(request))
    return response;
  const marked = new Response(response.body, response);
  databases.forEach((database, index) => {
    const bookmark = bookmarks[index];
    if (bookmark) marked.headers.set(database.header, bookmark);
  });
  return marked;
}

function sentByAccountClient(request: Request): boolean {
  return (
    request.headers.has("Authorization") ||
    request.headers.has("X-OpenBot-Browser") ||
    request.headers.has(ACCOUNT_BOOKMARK_HEADER) ||
    request.headers.has(ACCOUNT_HOST_BOOKMARK_HEADER)
  );
}
