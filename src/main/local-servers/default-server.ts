import { randomUUID } from "node:crypto";
import { lstat, mkdir, readFile, rename, rmdir, unlink } from "node:fs/promises";
import { basename, dirname, join } from "node:path";
import type { AgentSummary, CentralAuthUser } from "@openbot/contracts/ipc";
import { legacyAgentId } from "@openbot/contracts/validation";
import { sourceText } from "@openbot/i18n/source";
import { Effect, Schema, Semaphore } from "effect";
import { parseStoredJson, writeJsonFileAtomically } from "../../backend/atomic-json-file";
import { RemoteWorkflowError, remoteCall, remoteDecode, toRemoteWorkflowError } from "../remote-service-effects";
import { LEGACY_TEAM_STORE_FILE, TEAM_STORE_FILE, type TeamStore } from "../team-store";

const deletedFile = "openbot-default-server-deleted-v1.json";
const agentId = Schema.String.check(Schema.isPattern(/^[a-z0-9][a-z0-9-]{0,63}$/u));
const retentionMs = 30 * 24 * 60 * 60 * 1000;
const recoverySchema = Schema.Struct({
  id: Schema.String.check(Schema.isPattern(/^[a-f0-9-]{36}$/u)),
  accountId: Schema.String,
  serverId: Schema.NullOr(Schema.String),
  expiresAt: Schema.Number,
  restoreRequested: Schema.optionalKey(Schema.Boolean),
  phase: Schema.Literals(["saving", "ready", "restoring", "discarding"]),
  agents: Schema.Array(agentId),
  identities: Schema.Record(Schema.String, Schema.String),
});
type Recovery = typeof recoverySchema.Type;
const deletion = Schema.Struct({
  version: Schema.Literal(1),
  host: Schema.NullOr(Schema.Struct({ accountId: Schema.String, serverId: Schema.String })),
  recovery: Schema.NullOr(recoverySchema),
  restored: Schema.NullOr(Schema.Struct({ accountId: Schema.String, serverId: Schema.String })),
});
type Deletion = typeof deletion.Type;
const decode = Schema.decodeUnknownSync(deletion);

export interface DefaultServerOwner {
  team: Pick<TeamStore, "getIdentity" | "assertDefaultServerOwner" | "withDefaultServerDeletion">;
  user: () => CentralAuthUser;
  agents: () => readonly Pick<AgentSummary, "id" | "workspacePath">[];
  busy: () => boolean;
}

interface DefaultServerOptions {
  userData: string;
  home: string;
  openbotRoot?: string;
  serverFiles: readonly string[];
  now?: () => number;
  trash: (path: string) => Promise<void>;
  warn: (cause: unknown) => void;
}

async function fileIdentity(path: string, rejectLink = false): Promise<string | null> {
  try {
    const info = await lstat(path, { bigint: true });
    if (info.isSymbolicLink()) {
      if (rejectLink) throw conflict();
      return null;
    }
    return `${info.dev}:${info.ino}:${info.birthtimeNs}`;
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "ENOENT") return null;
    throw error;
  }
}

function conflict(): Error {
  return new Error(sourceText("error.remote.restoreConflict"));
}

function recoveryPath(path: string, recovery: Recovery): string {
  return join(dirname(path), `.openbot-recovery-${recovery.id}`, basename(path));
}

function requiredFile(key: string): boolean {
  return (
    key === "openbot.db" ||
    key === TEAM_STORE_FILE ||
    key === LEGACY_TEAM_STORE_FILE ||
    key.startsWith("Agents/") ||
    key.startsWith("Bots/")
  );
}

export class DefaultServer {
  readonly #options: DefaultServerOptions;
  readonly #path: string;
  readonly #writes = Semaphore.makeUnsafe(1);
  #deleted: Deletion | null = null;
  #restored: Deletion["restored"] = null;
  #restarting = false;

  constructor(options: DefaultServerOptions) {
    this.#options = options;
    this.#path = join(options.userData, deletedFile);
  }

  get deleted(): boolean {
    return this.#deleted !== null;
  }

  get cleanupPending(): boolean {
    const phase = this.#deleted?.recovery?.phase;
    return phase === "saving" || phase === "discarding";
  }

  recoveryAvailable(accountId: string | null): boolean {
    const recovery = this.#deleted?.recovery;
    return !this.#restarting && !!recovery && recovery.accountId === accountId && recovery.phase !== "discarding";
  }

  shouldRegister(accountId: string, serverId: string): boolean {
    return this.#restored?.accountId === accountId && this.#restored.serverId === serverId;
  }

  readonly registered = Effect.fn("DefaultServer.registered")(
    function* (this: DefaultServer, serverId: string) {
      if (this.#restored?.serverId !== serverId || this.deleted) return;
      yield* remoteCall(() => unlink(this.#path));
      this.#restored = null;
    },
    (operation) => this.#writes.withPermit(operation),
  );

  get removedHostId(): string | null {
    return this.#deleted?.host?.serverId ?? null;
  }

  readonly #save = Effect.fn("DefaultServer.save")(function* (this: DefaultServer, state: Deletion) {
    yield* writeJsonFileAtomically(this.#path, state).pipe(toRemoteWorkflowError);
    this.#deleted = state;
  });

  async #files(
    agents: readonly string[],
    workspaces: readonly Pick<AgentSummary, "id" | "workspacePath">[] = [],
  ): Promise<Map<string, string>> {
    const { userData, home, serverFiles } = this.#options;
    const files = new Map<string, string>();
    for (const name of [
      "openbot.db",
      "openbot.db-wal",
      "openbot.db-shm",
      "openbot.db-journal",
      "bots.json",
      "mailbox.json",
      "legacy-backup-v1",
      "attachment-drafts",
      "agent-duplications",
      "agent-profile-creations",
      "agent-api-keys",
      "provider-handoffs",
      "provider-toolsets",
      "provider-work-steps",
      TEAM_STORE_FILE,
      LEGACY_TEAM_STORE_FILE,
      `${TEAM_STORE_FILE}.assets`,
      `${LEGACY_TEAM_STORE_FILE}.assets`,
      ...serverFiles,
    ])
      files.set(name, join(userData, name));
    if (await fileIdentity(join(userData, "avatars"))) {
      for (const name of ["agents", "channels"]) files.set(`avatars/${name}`, join(userData, "avatars", name));
    }
    const root = this.#options.openbotRoot ?? join(home, "OpenBot");
    if (await fileIdentity(root)) {
      for (const folder of ["Agents", "Bots"]) {
        if (!(await fileIdentity(join(root, folder)))) continue;
        for (const id of agents) {
          const key = folder === "Bots" ? legacyAgentId(id) : id;
          files.set(`${folder}/${key}`, join(root, folder, key));
        }
      }
    }
    for (const agent of workspaces) {
      const folder = basename(dirname(agent.workspacePath));
      if (folder === "Agents" || folder === "Bots")
        files.set(`${folder}/${basename(agent.workspacePath)}`, agent.workspacePath);
    }
    return files;
  }

  readonly request = Effect.fn("DefaultServer.request")(
    function* (this: DefaultServer, actions: DefaultServerOwner, childrenBusy: () => boolean) {
      if (this.deleted)
        return yield* new RemoteWorkflowError({ cause: new Error(sourceText("error.remote.localServerNotFound")) });
      const owner = yield* remoteDecode(actions.user);
      const serverId = actions.team.getIdentity()?.serverId;
      const authorize = () => {
        if (actions.user().id !== owner.id || actions.team.getIdentity()?.serverId !== serverId)
          throw new Error(sourceText("error.team.serverNotActive"));
        actions.team.assertDefaultServerOwner(owner);
        if (actions.busy() || childrenBusy()) throw new Error(sourceText("error.remote.localServerBusy"));
      };
      yield* remoteDecode(authorize);
      const agents = actions.agents();
      const ids = agents.map((agent) => agent.id);
      const workspaces = new Set(agents.map((agent) => agent.workspacePath));
      const files = yield* remoteCall(() => this.#files(ids, agents));
      const identities: Record<string, string> = {};
      for (const [key, path] of files) {
        if ((key.startsWith("Agents/") || key.startsWith("Bots/")) && !workspaces.has(path)) continue;
        const identity = yield* remoteCall(() => fileIdentity(path));
        if (identity) identities[key] = identity;
      }
      yield* remoteDecode(authorize);
      const host = serverId ? { accountId: owner.id, serverId } : null;
      if (!identities["openbot.db"]) return yield* new RemoteWorkflowError({ cause: conflict() });
      yield* this.#save({
        version: 1,
        host,
        restored: null,
        recovery: {
          id: randomUUID(),
          accountId: owner.id,
          serverId: serverId ?? null,
          expiresAt: (this.#options.now ?? Date.now)() + retentionMs,
          phase: "saving",
          agents: ids,
          identities,
        },
      });
      this.#restarting = true;
    },
    (operation, actions) => this.#writes.withPermit(actions.team.withDefaultServerDeletion(operation)),
  );

  readonly load = Effect.fn("DefaultServer.load")(function* (this: DefaultServer) {
    const contents = yield* remoteCall(() => readFile(this.#path, "utf8")).pipe(
      Effect.catchIf(
        ({ cause }) => cause instanceof Error && "code" in cause && cause.code === "ENOENT",
        () => Effect.succeed(null),
      ),
    );
    if (contents === null) return;
    const state = yield* remoteDecode(() => parseStoredJson(this.#path, contents, decode));
    if (state.restored) {
      this.#restored = state.restored;
      return;
    }
    this.#deleted = state;
    const recovery = state.recovery;
    if (!recovery || recovery.phase === "restoring") return;
    const expired = !recovery.restoreRequested && (this.#options.now ?? Date.now)() >= recovery.expiresAt;
    if (recovery.phase === "ready" && !expired) return;
    yield* this.#resume(state, recovery, expired).pipe(
      Effect.catch(({ cause }) => Effect.sync(() => this.#options.warn(cause))),
    );
  });

  readonly #resume = Effect.fn("DefaultServer.resume")(function* (
    this: DefaultServer,
    state: Deletion,
    recovery: Recovery,
    expired: boolean,
  ) {
    if (recovery.phase === "discarding") return yield* this.#collect(state, recovery, true);
    if (recovery.phase === "saving") yield* this.#collect(state, recovery, false);
    const ready = this.#deleted?.recovery;
    if (!expired || ready?.phase !== "ready") return;
    yield* this.#restorePlan(ready);
    yield* this.#collect(state, ready, true);
  });

  readonly #collect = Effect.fn("DefaultServer.collect")(function* (
    this: DefaultServer,
    state: Deletion,
    recovery: Recovery,
    discard: boolean,
  ) {
    if (discard && recovery.phase !== "discarding")
      yield* this.#save({ ...state, recovery: { ...recovery, phase: "discarding" } });
    const files = yield* remoteCall(() => this.#files(recovery.agents));
    const identities: Record<string, string> = {};
    const folders = new Set<string>();
    for (const [key, identity] of Object.entries(recovery.identities)) {
      const path = files.get(key);
      if (!path) {
        if (!discard && requiredFile(key)) identities[key] = identity;
        continue;
      }
      const saved = recoveryPath(path, recovery);
      const folder = dirname(saved);
      folders.add(folder);
      yield* remoteCall(async () => {
        const exists = await fileIdentity(folder, true);
        const archived = exists && (await fileIdentity(saved, true));
        if (archived && archived !== identity) throw conflict();
        if (archived === identity) {
          if (discard) await this.#options.trash(saved);
          else identities[key] = identity;
          return;
        }
        if ((await fileIdentity(path)) !== identity) {
          if (!discard && requiredFile(key)) identities[key] = identity;
          return;
        }
        if (discard) {
          if (recovery.phase !== "ready") await this.#options.trash(path);
          return;
        }
        if (!exists) await mkdir(folder, { mode: 0o700 });
        await rename(path, saved);
        identities[key] = identity;
      });
    }
    if (discard) yield* this.#removeFolders(folders);
    yield* this.#save({ ...state, recovery: discard ? null : { ...recovery, phase: "ready", identities } });
  });

  readonly #removeFolders = Effect.fn("DefaultServer.removeFolders")(function* (
    this: DefaultServer,
    folders: Set<string>,
  ) {
    for (const folder of folders) yield* remoteCall(() => rmdir(folder)).pipe(Effect.ignore);
  });

  readonly #restorePlan = Effect.fn("DefaultServer.restorePlan")(function* (this: DefaultServer, recovery: Recovery) {
    const files = yield* remoteCall(() => this.#files(recovery.agents));
    const moves = new Map<string, string>();
    const folders = new Set<string>();
    yield* remoteCall(async () => {
      for (const [key, identity] of Object.entries(recovery.identities)) {
        const path = files.get(key);
        if (!path) throw conflict();
        const saved = recoveryPath(path, recovery);
        const folder = dirname(saved);
        folders.add(folder);
        const existing = await fileIdentity(path, true);
        const archived = (await fileIdentity(folder, true)) && (await fileIdentity(saved, true));
        if (!archived && existing === identity) continue;
        if (existing || archived !== identity) throw conflict();
        moves.set(saved, path);
      }
      for (const [key, path] of files)
        if (
          (key.startsWith("openbot.db") || key === TEAM_STORE_FILE || key === LEGACY_TEAM_STORE_FILE) &&
          !recovery.identities[key] &&
          (await fileIdentity(path, true))
        )
          throw conflict();
    });
    return { moves, folders };
  });

  readonly recover = Effect.fn("DefaultServer.recover")(
    function* (
      this: DefaultServer,
      actions: DefaultServerOwner,
      childrenBusy: () => boolean,
      operation: "restore" | "discard",
    ) {
      const state = this.#deleted;
      const recovery = state?.recovery;
      const authorize = () => {
        if (!this.recoveryAvailable(actions.user().id)) throw new Error(sourceText("error.remote.localServerNotFound"));
        if (operation === "restore" && (actions.busy() || childrenBusy()))
          throw new Error(sourceText("error.remote.localServerBusy"));
      };
      yield* remoteDecode(authorize);
      if (!state || !recovery) return yield* new RemoteWorkflowError({ cause: conflict() });
      if (operation === "discard") {
        yield* this.#collect(state, recovery, true).pipe(
          Effect.mapError((error) =>
            this.#deleted?.recovery?.phase === "discarding"
              ? new RemoteWorkflowError({ cause: new Error(sourceText("error.remote.localServerCleanupPending")) })
              : error,
          ),
        );
        return;
      }
      if (recovery.phase !== "restoring" && !recovery.restoreRequested)
        yield* this.#save({ ...state, recovery: { ...recovery, restoreRequested: true } });
      const { moves, folders } = yield* this.#restorePlan(recovery);
      yield* remoteDecode(authorize);
      if (recovery.phase !== "restoring")
        yield* this.#save({ ...state, recovery: { ...recovery, phase: "restoring" } });
      for (const [saved, path] of moves)
        yield* remoteCall(async () => {
          if (await fileIdentity(path, true)) throw conflict();
          await rename(saved, path);
        });
      yield* remoteDecode(authorize);
      const restored = recovery.serverId ? { accountId: recovery.accountId, serverId: recovery.serverId } : null;
      if (restored) yield* this.#save({ version: 1, host: null, recovery: null, restored });
      else yield* remoteCall(() => unlink(this.#path));
      this.#restarting = true;
      yield* this.#removeFolders(folders);
    },
    (operation) => this.#writes.withPermit(operation),
  );

  readonly removeFromAccount = Effect.fn("DefaultServer.removeFromAccount")(
    function* (
      this: DefaultServer,
      accountId: string,
      remove: (serverId: string) => Effect.Effect<void, RemoteWorkflowError>,
    ) {
      const state = this.#deleted;
      if (this.#restarting || state?.host?.accountId !== accountId) return;
      yield* remove(state.host.serverId);
      yield* this.#save({ ...state, host: null });
    },
    (operation) => this.#writes.withPermit(operation),
  );
}
