import { Effect } from "effect";
import {
  type CachedSession,
  SessionCache,
  type SessionCacheKey,
  type SessionCacheSubject,
} from "../src/server/session-cache";
import { countedDatabase, type D1Call } from "./host-state-object-worker";

interface ProbeEnv {
  DB: D1Database;
  SESSION_FEED_SHARED: string;
  PEER?: Fetcher;
}

interface LookupAnswer {
  cached: boolean;
  mark: number | null;
}

type ProbeValue = LookupAnswer[] | boolean | null;

export type ProbeRequest =
  | { op: "lookup"; key: SessionCacheKey; now: number; parallel?: number; failFeed?: boolean; failCache?: boolean }
  | { op: "store"; key: SessionCacheKey; session: CachedSession; mark: number; now: number }
  | { op: "forget"; keys: SessionCacheKey[]; subjects: SessionCacheSubject[]; now: number }
  | { op: "peek" }
  | { op: "sql"; sql: string; params: (string | number)[] };

const FEED_TABLE = "auth_session_changes";
const FAILING_FEED_SQL = "SELECT * FROM session_feed_probe_failure";
const SESSION_CACHE_NAME = "auth-sessions";
const SHARED_LIST_URL = "https://openbot.run/__openbot/auth-session-changes/v2";

function failingFeed(database: D1Database): D1Database {
  const swap = (sql: string) => (sql.includes(FEED_TABLE) ? FAILING_FEED_SQL : sql);
  return {
    prepare: (sql) => database.prepare(swap(sql)),
    batch: (statements) => database.batch(statements),
    exec: (query) => database.exec(query),
    withSession: (constraint) => {
      const session = database.withSession(constraint);
      return {
        prepare: (sql) => session.prepare(swap(sql)),
        batch: (statements) => session.batch(statements),
        getBookmark: () => session.getBookmark(),
      };
    },
    dump: () => database.dump(),
  };
}

const failure = () => Promise.reject(new Error("Cache API failed in the probe"));
const brokenCache = { match: failure, put: failure, delete: failure };

async function withBrokenCache<A>(broken: boolean, operation: () => Promise<A>): Promise<A> {
  if (!broken) return operation();
  Object.defineProperty(caches, "open", { configurable: true, value: () => Promise.resolve(brokenCache) });
  try {
    return await operation();
  } finally {
    Reflect.deleteProperty(caches, "open");
  }
}

async function run(request: ProbeRequest, env: ProbeEnv, calls: D1Call[]): Promise<ProbeValue> {
  const failFeed = request.op === "lookup" && request.failFeed === true;
  const database = countedDatabase(failFeed ? failingFeed(env.DB) : env.DB, calls, { rowsRead: 0 }, false);
  const cache = new SessionCache(database, env.SESSION_FEED_SHARED);
  switch (request.op) {
    case "lookup": {
      const lookups = Array.from({ length: request.parallel ?? 1 }, () => cache.lookup(request.key, request.now));
      const answers = await withBrokenCache(request.failCache === true, () =>
        Effect.runPromise(Effect.all(lookups, { concurrency: "unbounded" })),
      );
      return answers.map((answer): LookupAnswer => ({ cached: answer.cached !== null, mark: answer.mark }));
    }
    case "store":
      await Effect.runPromise(cache.store(request.key, request.session, request.mark, request.now));
      return null;
    case "forget":
      await Effect.runPromise(cache.forget({ keys: request.keys, subjects: request.subjects }, request.now));
      return null;
    case "peek": {
      const shared = await caches.open(SESSION_CACHE_NAME);
      return (await shared.match(SHARED_LIST_URL)) !== undefined;
    }
    case "sql":
      return (
        await env.DB.prepare(request.sql)
          .bind(...request.params)
          .run()
      ).success;
  }
}

export default {
  async fetch(request: Request, env: ProbeEnv): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === "/peer" && env.PEER) return env.PEER.fetch(new Request(new URL("/", url.origin), request));
    const body = await request.json<{ request: ProbeRequest }>();
    const calls: D1Call[] = [];
    const value = await run(body.request, env, calls);
    const failed = body.request.op === "lookup" && body.request.failFeed === true;
    return Response.json({
      value,
      calls: calls.filter((call) => call.sql.includes(FEED_TABLE)).map((call) => ({ ...call, failed })),
    });
  },
};
