import type {
  ExtensionSignInAnswer,
  ExtensionSignInDenial,
  ExtensionSignInRequests,
  ExtensionSignInSnooze,
  ExtensionSignInStart,
} from "@openbot/contracts/extension-sign-in";
import { Cause, Effect, Exit, Option } from "effect";
import { signInListCache, signInNotice } from "../src/server/account-live";
import { ExtensionSignInError, ExtensionSignInService } from "../src/server/extension-sign-in";
import type { WorkerBindings } from "../src/server/types";
import { MeasuredAccountLive } from "./measured-account-live";

export { MeasuredAccountLive };

export type ListMode = "off" | "object";

interface ProbeBindings extends WorkerBindings {
  readonly ACCOUNT_LIVE: DurableObjectNamespace<MeasuredAccountLive>;
}

interface Clock {
  readonly mode: ListMode;
  readonly offsetMs: number;
}

export type ListProbeRequest =
  | (Clock & { op: "start"; email: string; sourceIp: string; notice: boolean })
  | (Clock & { op: "list"; userId: string })
  | (Clock & { op: "answer"; userId: string; id: string; number: number })
  | (Clock & { op: "deny"; userId: string; id: string; snooze: ExtensionSignInSnooze | null })
  | (Clock & { op: "unsnooze"; userId: string })
  | { op: "writes"; userId: string }
  | { op: "stale-remember"; userId: string };

interface ListProbeValue {
  readonly started?: ExtensionSignInStart;
  readonly listed?: ExtensionSignInRequests;
  readonly answered?: ExtensionSignInAnswer;
  readonly denied?: ExtensionSignInDenial;
  readonly listedAfter?: ExtensionSignInRequests;
}

export interface ListProbeResult extends ListProbeValue {
  readonly queries: number;
  readonly error?: string;
  readonly rowsWritten?: number;
  readonly remembered?: boolean;
}

const EXTENSION_ID = "abcdefghijklmnopabcdefghijklmnop";
const CLIENT_CHALLENGE = "extension-sign-in-list-challenge";

interface Counter {
  queries: number;
}

function countedD1(source: D1Database, counter: Counter): D1Database {
  const sources = new WeakMap<D1PreparedStatement, D1PreparedStatement>();
  const counted = (statement: D1PreparedStatement): D1PreparedStatement => {
    const wrapped: D1PreparedStatement = {
      bind: (...values: unknown[]) => counted(statement.bind(...values)),
      async first<T>(column?: string): Promise<T | null> {
        counter.queries += 1;
        return column === undefined ? statement.first<T>() : statement.first<T>(column);
      },
      async all<T>(): Promise<D1Result<T>> {
        counter.queries += 1;
        return statement.all<T>();
      },
      async run<T>(): Promise<D1Result<T>> {
        counter.queries += 1;
        return statement.run<T>();
      },
      raw: () => {
        throw new Error("Unused raw");
      },
    };
    sources.set(wrapped, statement);
    return wrapped;
  };
  const prepare = (query: string) => counted(source.prepare(query));
  const batch = <T>(statements: D1PreparedStatement[]) => {
    counter.queries += statements.length;
    return source.batch<T>(statements.map((statement) => sources.get(statement) ?? statement));
  };
  return {
    prepare,
    batch,
    exec: (query: string) => source.exec(query),
    dump: () => source.dump(),
    withSession: () => ({ prepare, batch, getBookmark: () => null }),
  };
}

function service(
  env: ProbeBindings,
  clock: Clock,
  counter: Counter,
  scheduled: Effect.Effect<void>[],
  notice: boolean,
): ExtensionSignInService {
  const bindings = {
    ...env,
    DB: countedD1(env.DB, counter),
    EXTENSION_SIGN_IN_LIST_MODE: clock.mode,
    AUTH_EXPOSE_DEVELOPMENT_CODE: "true",
  };
  const schedule = (work: Effect.Effect<void>) => {
    scheduled.push(work);
  };
  const sendNotice = signInNotice(bindings, schedule);
  return new ExtensionSignInService(bindings, {
    issueCode: () => Effect.succeed({ code: "unused" }),
    now: () => Date.now() + clock.offsetMs,
    notify: (userId) => (notice ? sendNotice(userId) : Effect.void),
    listCache: signInListCache(bindings, schedule),
  });
}

function operation(
  request: Exclude<ListProbeRequest, { op: "writes" | "stale-remember" }>,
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
  }
}

function changesList(
  request: ListProbeRequest,
): request is Extract<ListProbeRequest, { op: "answer" | "deny" | "unsnooze" }> {
  return request.op === "answer" || request.op === "deny" || request.op === "unsnooze";
}

async function probe(request: ListProbeRequest, env: ProbeBindings): Promise<ListProbeResult> {
  if (request.op === "writes") {
    const object = env.ACCOUNT_LIVE.get(env.ACCOUNT_LIVE.idFromName(request.userId));
    return { queries: 0, rowsWritten: await object.rowsWritten() };
  }
  if (request.op === "stale-remember") {
    const object = env.ACCOUNT_LIVE.get(env.ACCOUNT_LIVE.idFromName(request.userId));
    const now = Date.now();
    const read = await object.signInList(now);
    await object.signInRequests();
    const remembered = await object.signInListed(read.version, { requests: [], snoozedUntil: null }, now);
    return { queries: 0, remembered };
  }
  const counter: Counter = { queries: 0 };
  const scheduled: Effect.Effect<void>[] = [];
  const signIn = service(env, request, counter, scheduled, request.op !== "start" || request.notice);
  const exit = await Effect.runPromise(Effect.exit(operation(request, signIn)));
  const queries = counter.queries;
  const listedAfter =
    Exit.isSuccess(exit) && changesList(request) ? await Effect.runPromise(signIn.list(request.userId)) : undefined;
  for (const work of scheduled) await Effect.runPromise(work);
  if (Exit.isSuccess(exit)) return { queries, ...exit.value, ...(listedAfter ? { listedAfter } : {}) };
  const failure = Option.getOrUndefined(Cause.findErrorOption(exit.cause));
  return { queries: counter.queries, error: failure instanceof ExtensionSignInError ? failure.code : "failed" };
}

export default {
  async fetch(request: Request, env: ProbeBindings): Promise<Response> {
    if (new URL(request.url).pathname !== "/__probe" || request.method !== "POST")
      return new Response(null, { status: 404 });
    const body: ListProbeRequest = await request.json();
    return Response.json(await probe(body, env));
  },
};
