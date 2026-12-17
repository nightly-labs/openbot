import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { DatabaseSync } from "node:sqlite";
import { type DynamicRecord, isDynamicRecord, isString } from "@openbot/contracts/runtime-values";
import { Effect } from "effect";
import { isAccessToken } from "../src/server/access-tokens";
import { AuthService, AuthServiceError, analyticsRegionDefault, readAnalyticsAnswer } from "../src/server/auth-service";
import { D1AuthRepository } from "../src/server/d1-auth-repository";
import { setReplicaRoute } from "../src/server/observed-d1";
import { sqliteD1 } from "./sqlite-d1";

const SOURCE_IP = "127.0.0.1";
const databasePath = process.argv[2];
if (!databasePath) throw new Error("Pass the database path.");
const database = new DatabaseSync(databasePath);
database.exec("PRAGMA foreign_keys = ON");
let laggingReplica = false;
const primaryQueries: string[] = [];
const primary = sqliteD1(database, async (query) => {
  primaryQueries.push(query.replace(/\s+/gu, " ").trim());
});
const replicaBase = sqliteD1(database);
const emptyResult = <T>(): D1Result<T> => ({
  success: true,
  results: [],
  meta: { changes: 0, duration: 0, last_row_id: 0, changed_db: false, size_after: 0, rows_read: 0, rows_written: 0 },
});
function laggingStatement(source: D1PreparedStatement): D1PreparedStatement {
  return {
    bind: (...values: unknown[]) => laggingStatement(source.bind(...values)),
    first: async <T>(column?: string) => (laggingReplica ? null : column ? source.first<T>(column) : source.first<T>()),
    all: async <T>() => (laggingReplica ? emptyResult<T>() : source.all<T>()),
    run: async <T>() => source.run<T>(),
    raw: () => {
      throw new Error("Unused raw");
    },
  };
}
const replica: D1Database = {
  prepare: (query) => laggingStatement(replicaBase.prepare(query)),
  batch: (statements) => replicaBase.batch(statements),
  exec: (query) => replicaBase.exec(query),
  withSession: (constraint) => {
    const session = replicaBase.withSession(constraint);
    return {
      prepare: (query) => laggingStatement(session.prepare(query)),
      batch: (statements) => session.batch(statements),
      getBookmark: () => session.getBookmark(),
    };
  },
  dump: () => replicaBase.dump(),
};
setReplicaRoute(primary, replica);
const service = new AuthService({
  repository: new D1AuthRepository(primary),
  accessTokenSecret: "server-analytics-e2e-access-token-secret",
  delivery: null,
  exposeDevelopmentCode: true,
});

let edgeCountry: string | null = null;
const analyticsRequests: { method: string; accessToken: boolean; token: string }[] = [];

interface Answer {
  status: number;
  body?: unknown;
}

function failure(status: number, code: string, message: string): Answer {
  return { status, body: { error: { code, message } } };
}

function recordOf(value: unknown): DynamicRecord {
  return isDynamicRecord(value) ? value : {};
}

function readBody(request: IncomingMessage): Promise<DynamicRecord> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    request.on("data", (chunk: Buffer) => chunks.push(chunk));
    request.on("error", reject);
    request.on("end", () => {
      try {
        resolve(chunks.length ? recordOf(JSON.parse(Buffer.concat(chunks).toString("utf8"))) : {});
      } catch (error) {
        reject(error);
      }
    });
  });
}

function edgeRequest(url: URL, country: string | null): Request {
  return new Request(url, { method: "POST", headers: country === null ? {} : { "cf-ipcountry": country } });
}

function route(request: IncomingMessage, body: DynamicRecord) {
  const url = new URL(request.url ?? "/", "http://127.0.0.1");
  const token = /^Bearer (\S+)$/u.exec(request.headers.authorization ?? "")?.[1] ?? null;
  const key = `${request.method} ${url.pathname}`;
  return Effect.gen(function* (): Effect.fn.Return<Answer, unknown> {
    if (key === "GET /health/live") return { status: 200, body: { status: "ok" } };
    if (key === "POST /test/edge-country") {
      edgeCountry = isString(body.country) ? body.country : null;
      return { status: 204 };
    }
    if (key === "POST /test/lagging-replica") {
      laggingReplica = body.lagging === true;
      return { status: 204 };
    }
    if (key === "GET /test/primary-queries") return { status: 200, body: primaryQueries };
    if (key === "POST /test/region-rule") {
      const country = isString(body.country) ? body.country : null;
      return { status: 200, body: { onByDefault: analyticsRegionDefault(edgeRequest(url, country), body) } };
    }
    if (key === "GET /test/analytics-requests") return { status: 200, body: analyticsRequests };
    if (key === "POST /v1/auth/email/start") {
      if (!isString(body.email)) return failure(400, "invalid_email", "Enter a valid email address.");
      return { status: 200, body: yield* service.startEmailSignIn(body.email, SOURCE_IP) };
    }
    if (key === "POST /v1/auth/email/verify") {
      if (!isString(body.challengeId) || !isString(body.code)) {
        return failure(400, "invalid_sign_in_code", "The sign-in code is invalid.");
      }
      return {
        status: 200,
        body: yield* service.verifyEmailCode({
          challengeId: body.challengeId,
          code: body.code,
          sourceIp: SOURCE_IP,
          surface: "desktop",
        }),
      };
    }
    if (!token) return failure(401, "unauthorized", "Sign in is required.");
    if (key === "POST /v1/auth/access-token") {
      if (isAccessToken(token)) return failure(401, "unauthorized", "Sign in is required.");
      return { status: 200, body: yield* service.issueAccessToken(token) };
    }
    if (key === "GET /v1/me") {
      const user = isAccessToken(token)
        ? yield* service.authenticateAccessToken(token)
        : yield* service.authenticate(token);
      return user ? { status: 200, body: user } : failure(401, "unauthorized", "The session is invalid.");
    }
    if (url.pathname !== "/v1/me/analytics") return failure(404, "not_found", "Not found.");
    analyticsRequests.push({ method: request.method ?? "", accessToken: isAccessToken(token), token });
    if (request.method === "GET") return { status: 200, body: yield* service.readAnalytics(token) };
    if (request.method === "POST") {
      const onByDefault = analyticsRegionDefault(edgeRequest(url, edgeCountry), body);
      return { status: 200, body: yield* service.recordAnalyticsRegion(token, onByDefault) };
    }
    if (request.method === "PUT") {
      const answer = readAnalyticsAnswer(body);
      if (!answer) return failure(400, "invalid_analytics_preference", "The analytics setting is not valid.");
      return { status: 200, body: yield* service.updateAnalytics(token, answer) };
    }
    return failure(404, "not_found", "Not found.");
  }).pipe(
    Effect.catchIf(
      (error) => error instanceof AuthServiceError,
      (error) => Effect.succeed(failure(error.status, error.code, error.message)),
    ),
  );
}

function send(response: ServerResponse, answer: Answer) {
  response.writeHead(answer.status, { "Content-Type": "application/json", "Cache-Control": "no-store" });
  response.end(answer.body === undefined ? undefined : JSON.stringify(answer.body));
}

const server = createServer((request, response) => {
  readBody(request)
    .then((body) => Effect.runPromise(route(request, body)))
    .then(
      (answer) => send(response, answer),
      () => send(response, failure(500, "internal_error", "Internal error.")),
    );
});
server.listen(0, "127.0.0.1", () => {
  const address = server.address();
  if (!address || typeof address !== "object") throw new Error("The account server has no port.");
  process.stdout.write(`${JSON.stringify({ port: address.port })}\n`);
});
process.on("SIGTERM", () => {
  server.close();
  database.close();
  process.exit(0);
});
