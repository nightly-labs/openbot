import "../src/routes/v1/auth/access-token";
import "../src/routes/v1/auth/logout";
import "../src/routes/v1/me";
import "../src/routes/v2/hosting/servers/$serverId/activity";
import "../src/routes/v2/remote/sessions/$sessionId/ticket";
import { defaultFollowUpPreferences } from "@openbot/contracts/follow-up-preferences";
import { accessTokenLifetimeMs } from "../src/server/access-tokens";
import { accountLiveResponse } from "../src/server/account-live-route";
import { withD1RequestSession } from "../src/server/d1-request-session";
import { runApiEffect } from "../src/server/effect-runtime";
import { withRequestAuthEventLeases } from "../src/server/remote-control-plane";
import { tickSessionTruthMinute } from "../src/server/session-truth";
import type { SessionTruthSnapshot } from "../src/server/session-truth-store";
import type { WorkerBindings } from "../src/server/types";
import { shimRouteHandler } from "./file-route-shim";
import { MeasuredAccountLive as CountedAccountLive } from "./measured-account-live";

export class MeasuredAccountLive extends CountedAccountLive {
  async profileUpgrade() {
    const user = { id: "profile-probe" };
    const row = { sessionId: "profile-session", tokenHash: "profile-hash", revokedAt: null };
    const previous = snapshot(1, row, user);
    await this.sessionTruthSync(previous);
    const sql = this.ctx.storage.sql;
    sql.exec("ALTER TABLE truth_profile RENAME TO initial_profile");
    sql.exec(`CREATE TABLE truth_profile (
      slot INTEGER PRIMARY KEY CHECK (slot = 1), id TEXT NOT NULL, email TEXT NOT NULL, name TEXT,
      avatar_url TEXT, analytics_enabled INTEGER, chat_color TEXT, read_at INTEGER NOT NULL, stale_at INTEGER
    )`);
    sql.exec(`INSERT INTO truth_profile SELECT slot, id, email, name, avatar_url, analytics_enabled,
      chat_color, read_at, stale_at FROM initial_profile`);
    const sync = async (value: SessionTruthSnapshot) => {
      const before = this.rowsWritten();
      await this.sessionTruthSync(value);
      return this.rowsWritten() - before;
    };
    const read = () => this.sessionTruthRead(row.sessionId, 10);
    const start = this.rowsWritten();
    const legacy = read();
    const legacyReadRows = this.rowsWritten() - start;
    const saved = JSON.stringify({ ...defaultFollowUpPreferences("Europe/Warsaw"), enabled: false, revision: 1 });
    const current = { ...user, follow_up_preferences: saved };
    const upgradeRows = await sync(snapshot(2, row, current));
    const oldWorkerRows = await sync(snapshot(3, row, user));
    const staleRows = await sync(snapshot(2, row, { ...user, follow_up_preferences: null }));
    const before = this.rowsWritten();
    const updated = read();
    const readRows = this.rowsWritten() - before;
    const revokeRows = await sync(snapshot(4, { ...row, revokedAt: 4 }, current));
    return {
      legacy: legacy.state === "valid" && legacy.user.follow_up_preferences === null,
      preserved:
        updated.state === "valid" && updated.user.id === user.id && updated.user.follow_up_preferences === saved,
      revoked: read().state === "invalid",
      legacyReadRows,
      upgradeRows,
      oldWorkerRows,
      staleRows,
      readRows,
      revokeRows,
    };
  }
}

interface ProbeRoute {
  readonly method: string;
  readonly path: string;
  readonly pattern: RegExp;
  readonly param?: "serverId" | "sessionId";
}

interface ProbeBindings extends WorkerBindings {
  readonly ACCOUNT_LIVE: DurableObjectNamespace<MeasuredAccountLive>;
}

export type RevokeProbeRequest =
  | { op: "lifetime"; minutes: string | null }
  | { op: "profile-upgrade" }
  | { op: "foreign-revoke"; sessionId: string }
  | { op: "stale-sync"; userId: string; sessionId: string; tokenHash: string };

export interface RevokeProbeResult {
  ok: true;
  profile?: Awaited<ReturnType<MeasuredAccountLive["profileUpgrade"]>>;
  pushRowsWritten?: number;
  lifetimeMs?: number;
  withoutLiveMs?: number;
  readLifetimeMs?: number;
}

const ROUTES: readonly ProbeRoute[] = [
  { method: "POST", path: "/v1/auth/access-token", pattern: /^\/v1\/auth\/access-token$/u },
  { method: "POST", path: "/v1/auth/logout", pattern: /^\/v1\/auth\/logout$/u },
  { method: "GET", path: "/v1/me", pattern: /^\/v1\/me$/u },
  {
    method: "POST",
    path: "/v2/hosting/servers/$serverId/activity",
    pattern: /^\/v2\/hosting\/servers\/([^/]+)\/activity$/u,
    param: "serverId",
  },
  {
    method: "POST",
    path: "/v2/remote/sessions/$sessionId/ticket",
    pattern: /^\/v2\/remote\/sessions\/([^/]+)\/ticket$/u,
    param: "sessionId",
  },
];

function routeResponse(request: Request): Response | Promise<Response> {
  const url = new URL(request.url);
  for (const route of ROUTES) {
    const match = route.pattern.exec(url.pathname);
    if (!match || route.method !== request.method) continue;
    const handler = shimRouteHandler(route.method, route.path);
    if (!handler) throw new Error(`No handler for ${route.method} ${route.path}.`);
    const params = route.param ? { [route.param]: decodeURIComponent(match[1] ?? "") } : {};
    return handler({ request, params });
  }
  return new Response(null, { status: 404 });
}

function snapshot(
  readAt: number,
  row: { sessionId: string; tokenHash: string; revokedAt: number | null },
  user: { id: string; follow_up_preferences?: string | null },
): SessionTruthSnapshot {
  return {
    readAt,
    userExists: true,
    user: {
      ...user,
      email: `${user.id}@example.test`,
      name: user.id,
      avatar_url: null,
      analytics_enabled: null,
      chat_color: null,
    },
    authComplete: false,
    watchComplete: false,
    auth: [
      {
        id: row.sessionId,
        tokenHash: row.tokenHash,
        createdAt: 1,
        expiresAt: Number.MAX_SAFE_INTEGER,
        usedAt: 1,
        revokedAt: row.revokedAt,
        deviceId: null,
        deviceName: null,
        platform: null,
        linkHostId: null,
      },
    ],
    watch: [],
  };
}

async function probe(request: RevokeProbeRequest, env: ProbeBindings): Promise<RevokeProbeResult> {
  if (request.op === "profile-upgrade") {
    const stub = env.ACCOUNT_LIVE.get(env.ACCOUNT_LIVE.idFromName("profile-probe"));
    return { ok: true, profile: await stub.profileUpgrade() };
  }
  if (request.op === "lifetime") {
    const setting = request.minutes === null ? {} : { ACCESS_TOKEN_LIFETIME_MINUTES: request.minutes };
    return {
      ok: true,
      lifetimeMs: accessTokenLifetimeMs({ ...setting, SESSION_TRUTH_MODE: "off", ACCOUNT_LIVE: env.ACCOUNT_LIVE }),
      withoutLiveMs: accessTokenLifetimeMs({ ...setting, SESSION_TRUTH_MODE: "read" }),
      readLifetimeMs: accessTokenLifetimeMs({ ...setting, SESSION_TRUTH_MODE: "read", ACCOUNT_LIVE: env.ACCOUNT_LIVE }),
    };
  }
  if (request.op === "foreign-revoke") {
    await env.DB.prepare("UPDATE auth_sessions SET revoked_at = ? WHERE id = ?")
      .bind(Date.now(), request.sessionId)
      .run();
    return { ok: true };
  }
  const stub = env.ACCOUNT_LIVE.get(env.ACCOUNT_LIVE.idFromName(request.userId));
  const session = { sessionId: request.sessionId, tokenHash: request.tokenHash };
  await stub.sessionTruthSync(snapshot(Date.now(), { ...session, revokedAt: null }, { id: request.userId }));
  const before = await stub.rowsWritten();
  await stub.sessionTruthSync(snapshot(1, { ...session, revokedAt: 1 }, { id: request.userId }));
  return { ok: true, pushRowsWritten: (await stub.rowsWritten()) - before };
}

function serve(request: Request, env: ProbeBindings): Promise<Response> {
  if (new URL(request.url).pathname === "/v1/live") return accountLiveResponse(request, env);
  return Promise.resolve(routeResponse(request));
}

export default {
  async fetch(request: Request, env: ProbeBindings): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === "/__probe" && request.method === "POST") {
      const body: RevokeProbeRequest = await request.json();
      return Response.json(await probe(body, env));
    }
    return withRequestAuthEventLeases(() => withD1RequestSession(request, env.DB, () => serve(request, env)));
  },
  scheduled(controller: ScheduledController, env: ProbeBindings): Promise<void> {
    return runApiEffect(tickSessionTruthMinute(env, controller.scheduledTime));
  },
};
