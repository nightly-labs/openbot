import { ACCOUNT_BOOKMARK_HEADER } from "@openbot/contracts/account-bookmark";
import type {
  ExtensionSignInAnswer,
  ExtensionSignInDenial,
  ExtensionSignInPoll,
  ExtensionSignInRequests,
  ExtensionSignInSnooze,
  ExtensionSignInStart,
} from "@openbot/contracts/extension-sign-in";
import { Cause, Effect, Exit, Option } from "effect";
import { signInListCache, signInNotice, silentSignInNotice } from "../src/server/account-live";
import { withD1RequestSession } from "../src/server/d1-request-session";
import { ExtensionSignInError, ExtensionSignInService } from "../src/server/extension-sign-in";
import { observedD1 } from "../src/server/observed-d1";
import type { WorkerBindings } from "../src/server/types";
import { MeasuredAccountLive } from "./measured-account-live";

export { MeasuredAccountLive };

export type ListMode = "off" | "object" | "replica" | "store";

interface ProbeBindings extends WorkerBindings {
  readonly ACCOUNT_LIVE: DurableObjectNamespace<MeasuredAccountLive>;
}

interface Clock {
  readonly mode: ListMode;
  readonly offsetMs: number;
  readonly bookmark?: string | null;
}

export type ListProbeRequest =
  | (Clock & { op: "start"; email: string; sourceIp: string; notice: boolean })
  | (Clock & { op: "list"; userId: string })
  | (Clock & { op: "answer"; userId: string; id: string; number: number })
  | (Clock & { op: "deny"; userId: string; id: string; snooze: ExtensionSignInSnooze | null })
  | (Clock & { op: "unsnooze"; userId: string })
  | (Clock & { op: "poll"; pollToken: string })
  | { op: "writes"; userId: string }
  | { op: "evict"; userId: string }
  | { op: "stale-remember"; userId: string };

interface ListProbeValue {
  readonly started?: ExtensionSignInStart;
  readonly listed?: ExtensionSignInRequests;
  readonly answered?: ExtensionSignInAnswer;
  readonly denied?: ExtensionSignInDenial;
  readonly polled?: ExtensionSignInPoll;
  readonly listedAfter?: ExtensionSignInRequests;
}

export interface ListProbeResult extends ListProbeValue {
  readonly queries: number;
  readonly primary: number;
  readonly replica: number;
  readonly sessions: readonly string[];
  readonly bookmark: string | null;
  readonly listedAfterReads?: { readonly primary: number; readonly replica: number; readonly sessions: string[] };
  readonly error?: string;
  readonly rowsWritten?: number;
  readonly remembered?: boolean;
  readonly evicted?: boolean;
}

const EXTENSION_ID = "abcdefghijklmnopabcdefghijklmnop";
const CLIENT_CHALLENGE = "extension-sign-in-list-challenge";

type Role = "primary" | "replica";

interface Counter {
  queries: number;
  primary: number;
  replica: number;
  sessions: string[];
}

function newCounter(): Counter {
  return { queries: 0, primary: 0, replica: 0, sessions: [] };
}

function countedD1(source: D1Database, counter: Counter): D1Database {
  const sources = new WeakMap<D1PreparedStatement, D1PreparedStatement>();
  const add = (role: Role, count: number) => {
    counter.queries += count;
    counter[role] += count;
  };
  const counted = (statement: D1PreparedStatement, role: Role): D1PreparedStatement => {
    const wrapped: D1PreparedStatement = {
      bind: (...values: unknown[]) => counted(statement.bind(...values), role),
      async first<T>(column?: string): Promise<T | null> {
        add(role, 1);
        return column === undefined ? statement.first<T>() : statement.first<T>(column);
      },
      async all<T>(): Promise<D1Result<T>> {
        add(role, 1);
        return statement.all<T>();
      },
      async run<T>(): Promise<D1Result<T>> {
        add(role, 1);
        return statement.run<T>();
      },
      raw: () => {
        throw new Error("Unused raw");
      },
    };
    sources.set(wrapped, statement);
    return wrapped;
  };
  const target = (database: D1Database | D1DatabaseSession, role: Role) => ({
    prepare: (query: string) => counted(database.prepare(query), role),
    batch: <T>(statements: D1PreparedStatement[]) => {
      add(role, statements.length);
      return database.batch<T>(statements.map((statement) => sources.get(statement) ?? statement));
    },
  });
  return {
    ...target(source, "primary"),
    exec: (query: string) => source.exec(query),
    dump: () => source.dump(),
    withSession: (constraintOrBookmark?: D1SessionBookmark | D1SessionConstraint) => {
      const start = constraintOrBookmark ?? "first-unconstrained";
      const role: Role = start === "first-primary" ? "primary" : "replica";
      counter.sessions.push(start);
      const session = source.withSession(start);
      return { ...target(session, role), getBookmark: () => session.getBookmark() };
    },
  };
}

async function inRequest<T>(
  source: D1Database,
  method: "GET" | "POST",
  bookmark: string | null,
  run: () => Promise<T>,
): Promise<{ readonly value: T; readonly bookmark: string | null }> {
  const headers = new Headers({ Authorization: "Bearer probe" });
  if (bookmark !== null) headers.set(ACCOUNT_BOOKMARK_HEADER, bookmark);
  const results: T[] = [];
  const response = await withD1RequestSession(new Request("http://probe/", { method, headers }), source, async () => {
    results.push(await run());
    return new Response(null, { status: 200 });
  });
  const [value] = results;
  if (results.length !== 1 || value === undefined) throw new Error("The request did not run.");
  return { value, bookmark: response.headers.get(ACCOUNT_BOOKMARK_HEADER) };
}

function service(
  env: ProbeBindings,
  database: D1Database,
  clock: Clock,
  scheduled: Effect.Effect<void>[],
  notice: boolean,
): ExtensionSignInService {
  const bindings = {
    ...env,
    DB: observedD1(database),
    EXTENSION_SIGN_IN_LIST_MODE: clock.mode === "off" ? "off" : "object",
    TRUTH_ADD_BACK_CUTS: clock.mode === "replica" || clock.mode === "store" ? "list" : "off",
    EXTENSION_SIGN_IN_LIST_STORE: clock.mode === "store" ? "on" : "off",
    AUTH_EXPOSE_DEVELOPMENT_CODE: "true",
  };
  const schedule = (work: Effect.Effect<void>) => {
    scheduled.push(work);
  };
  return new ExtensionSignInService(bindings, {
    issueCode: () => Effect.succeed({ code: "unused" }),
    now: () => Date.now() + clock.offsetMs,
    notify: notice ? signInNotice(bindings, schedule) : silentSignInNotice,
    listCache: signInListCache(bindings, schedule),
  });
}

function operation(
  request: Exclude<ListProbeRequest, { op: "writes" | "stale-remember" | "evict" }>,
  signIn: ExtensionSignInService,
) {
  switch (request.op) {
    case "start":
      return signIn
        .start({
          email: request.email,
          extensionId: EXTENSION_ID,
          clientChallenge: CLIENT_CHALLENGE,
          userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0)",
          sourceIp: request.sourceIp,
        })
        .pipe(Effect.map((started): ListProbeValue => ({ started })));
    case "list":
      return signIn.list(request.userId).pipe(Effect.map((listed): ListProbeValue => ({ listed })));
    case "answer":
      return signIn
        .answer(request.userId, { id: request.id, number: request.number })
        .pipe(Effect.map((answered): ListProbeValue => ({ answered })));
    case "deny":
      return signIn
        .deny(request.userId, { id: request.id, snooze: request.snooze })
        .pipe(Effect.map((denied): ListProbeValue => ({ denied })));
    case "unsnooze":
      return signIn.unsnooze(request.userId).pipe(Effect.as<ListProbeValue>({}));
    case "poll":
      return signIn
        .poll({ pollToken: request.pollToken, sourceIp: "198.51.100.250" })
        .pipe(Effect.map((polled): ListProbeValue => ({ polled })));
  }
}

function changesList(
  request: ListProbeRequest,
): request is Extract<ListProbeRequest, { op: "answer" | "deny" | "unsnooze" }> {
  return request.op === "answer" || request.op === "deny" || request.op === "unsnooze";
}

const EMPTY_READS = { queries: 0, primary: 0, replica: 0, sessions: [], bookmark: null } as const;

async function probe(request: ListProbeRequest, env: ProbeBindings): Promise<ListProbeResult> {
  if (request.op === "writes") {
    const object = env.ACCOUNT_LIVE.get(env.ACCOUNT_LIVE.idFromName(request.userId));
    return { ...EMPTY_READS, rowsWritten: await object.rowsWritten() };
  }
  if (request.op === "evict") {
    const object = env.ACCOUNT_LIVE.get(env.ACCOUNT_LIVE.idFromName(request.userId));
    const evicted = await object.restart().then(
      () => false,
      () => true,
    );
    return { ...EMPTY_READS, evicted };
  }
  if (request.op === "stale-remember") {
    const object = env.ACCOUNT_LIVE.get(env.ACCOUNT_LIVE.idFromName(request.userId));
    const now = Date.now();
    const read = await object.signInList(now);
    await object.signInRequests();
    const remembered = await object.signInListed(read.version, { requests: [], snoozedUntil: null }, now);
    return { ...EMPTY_READS, remembered };
  }
  const counter = newCounter();
  const database = countedD1(env.DB, counter);
  const scheduled: Effect.Effect<void>[] = [];
  const signIn = service(env, database, request, scheduled, request.op !== "start" || request.notice);
  const method = request.op === "list" ? "GET" : "POST";
  const ran = await inRequest(database, method, request.bookmark ?? null, () =>
    Effect.runPromise(Effect.exit(operation(request, signIn))),
  );
  const exit = ran.value;
  const reads = { queries: counter.queries, primary: counter.primary, replica: counter.replica };
  const measured = { ...reads, sessions: [...counter.sessions], bookmark: ran.bookmark };
  const after = newCounter();
  const afterDatabase = countedD1(env.DB, after);
  const afterService = service(env, afterDatabase, request, scheduled, true);
  const listedAfter =
    Exit.isSuccess(exit) && changesList(request)
      ? (
          await inRequest(afterDatabase, "GET", ran.bookmark, () =>
            Effect.runPromise(afterService.list(request.userId)),
          )
        ).value
      : undefined;
  const listedAfterReads = { primary: after.primary, replica: after.replica, sessions: after.sessions };
  for (const work of scheduled) await Effect.runPromise(work);
  if (Exit.isSuccess(exit))
    return { ...measured, ...exit.value, ...(listedAfter ? { listedAfter, listedAfterReads } : {}) };
  const failure = Option.getOrUndefined(Cause.findErrorOption(exit.cause));
  return { ...measured, error: failure instanceof ExtensionSignInError ? failure.code : "failed" };
}

export default {
  async fetch(request: Request, env: ProbeBindings): Promise<Response> {
    if (new URL(request.url).pathname !== "/__probe" || request.method !== "POST")
      return new Response(null, { status: 404 });
    const body: ListProbeRequest = await request.json();
    return Response.json(await probe(body, env));
  },
};
