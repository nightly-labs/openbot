import type { Effect } from "effect";
import type { WorkerBindings } from "./types";

export type AuthEventPushMode = "off" | "on";

export interface EndedRemoteSession {
  readonly host_id: string;
  readonly session_id: string;
}

export interface RevokeBatchRow {
  readonly host_id?: string;
  readonly session_id?: string;
  readonly id?: string;
  readonly user_id?: string;
}

export interface RemoteSessionEndPush {
  readonly ended: (sessions: readonly EndedRemoteSession[], now: number) => Effect.Effect<void>;
}

export function authEventPushMode(bindings: Pick<WorkerBindings, "AUTH_EVENT_PUSH">): AuthEventPushMode {
  return bindings.AUTH_EVENT_PUSH?.trim() === "on" ? "on" : "off";
}

export function endBoundRemoteSessionsStatement(
  database: D1Database,
  now: number,
  revoking: string,
  binds: readonly (string | number)[],
): D1PreparedStatement {
  return database
    .prepare(
      `UPDATE remote_sessions SET ended_at = ?
        WHERE user_id = (SELECT user_id FROM auth_sessions WHERE ${revoking} AND revoked_at IS NULL LIMIT 1)
          AND ended_at IS NULL
          AND (auth_session_hash IS NULL
            OR auth_session_hash = (SELECT token_hash FROM auth_sessions WHERE ${revoking} AND revoked_at IS NULL LIMIT 1))
        RETURNING host_id, session_id`,
    )
    .bind(now, ...binds, ...binds);
}

export function endedRemoteSessions(rows: readonly RevokeBatchRow[]): EndedRemoteSession[] {
  return rows.flatMap(({ host_id, session_id }) =>
    host_id !== undefined && session_id !== undefined ? [{ host_id, session_id }] : [],
  );
}
