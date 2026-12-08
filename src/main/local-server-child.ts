import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { Socket } from "node:net";
import { isAbsolute } from "node:path";
import type { Readable } from "node:stream";
import { isAvatarMimeType, isValidAvatarImage } from "@openbot/contracts/avatar-images";
import type { AgentSummary, AvatarImageInput } from "@openbot/contracts/ipc";
import {
  optionalServerAppearanceField,
  type ServerAppearance,
} from "@openbot/contracts/team-protocol/host-appearance-v1";
import { sourceText } from "@openbot/i18n/source";
import { Deferred, Effect, Exit, Schema, Semaphore } from "effect";
import { CentralAuthOperationError } from "./central-auth-effects";
import { decodeRemoteMembers, type RemoteMemberRecord } from "./central-auth-records";
import type { HostService } from "./host-service";
import { RemoteWorkflowError } from "./remote-service-effects";
import type { TeamIdentity, TeamStore } from "./team-store";

export const LOCAL_SERVER_OWNER_USERNAME = "owner";
export const LOCAL_SERVER_READY_PREFIX = "OPENBOT_LOCAL_SERVER_READY ";
export const LOCAL_SERVER_MEMBERS_REQUEST = "OPENBOT_LOCAL_SERVER_REQUEST members";
export const LOCAL_SERVER_WORKING_PREFIX = "OPENBOT_LOCAL_SERVER_WORKING ";
const LOCAL_SERVER_IDENTITY_PREFIX = "OPENBOT_LOCAL_SERVER_IDENTITY ";
const LOCAL_SERVER_WORKING_DELAY_MS = 100;
const LOCAL_SERVER_MEMBERS_TIMEOUT_MS = 30_000;
const LOCAL_SERVER_MARKETPLACE_REQUEST_PREFIX = "OPENBOT_LOCAL_SERVER_REQUEST marketplace ";
const LOCAL_SERVER_MARKETPLACE_TIMEOUT_MS = 60_000;

export const LOCAL_SERVER_CONTROL_FD = 3;

export function openLocalServerControl(
  platform: NodeJS.Platform,
  onFailure: (cause: unknown) => void,
): Readable | null {
  if (platform !== "win32") return process.stdin;
  try {
    return new Socket({ fd: LOCAL_SERVER_CONTROL_FD, readable: true, writable: false });
  } catch (error) {
    onFailure(error);
    return null;
  }
}

export const LOCAL_SERVER_ENVIRONMENT = {
  child: "OPENBOT_LOCAL_SERVER_CHILD",
  agentRoot: "OPENBOT_LOCAL_SERVER_ROOT",
  name: "OPENBOT_LOCAL_SERVER_NAME",
  secret: "OPENBOT_LOCAL_SERVER_SECRET",
  runtimeRoot: "OPENBOT_LOCAL_SERVER_RUNTIMES",
} as const;

export interface LocalServerChildEnvironment {
  agentRoot: string;
  serverName: string;
  ownerSecret: string;
  runtimeRoot: string | null;
}

export interface LocalServerReady {
  serverId: string;
  serverName: string;
  apiUrl: string;
  fingerprint: string;
  publicKey: string;
  ownerMemberId: string;
}

const localServerCommandSchema = Schema.Union([
  Schema.Struct({ type: Schema.Literal("publish"), machineToken: Schema.String }),
  Schema.Struct({ type: Schema.Literal("unpublish") }),
  Schema.Struct({ type: Schema.Literal("members"), members: Schema.Unknown }),
  Schema.Struct({ type: Schema.Literal("members-unavailable") }),
  Schema.Struct({
    type: Schema.Literal("marketplace"),
    id: Schema.String,
    value: Schema.optional(Schema.Unknown),
    bytes: Schema.optional(Schema.String),
    error: Schema.optional(Schema.String),
  }),
]);
export type LocalServerCommand = typeof localServerCommandSchema.Type;
type ParsedLocalServerCommand =
  | Exclude<LocalServerCommand, { type: "members" }>
  | { type: "members"; members: RemoteMemberRecord[] };
const decodeLocalServerCommand = Schema.decodeUnknownSync(localServerCommandSchema);

export function formatLocalServerCommand(command: LocalServerCommand): string {
  return `${JSON.stringify(command)}\n`;
}

export function formatLocalServerMembersRequest(): string {
  return `${LOCAL_SERVER_MEMBERS_REQUEST}\n`;
}

function parseLocalServerCommand(line: string): ParsedLocalServerCommand | null {
  try {
    const command = decodeLocalServerCommand(JSON.parse(line));
    return command.type === "members" ? { type: "members", members: decodeRemoteMembers(command) } : command;
  } catch {
    return null;
  }
}

const localServerMarketplaceRequestSchema = Schema.Struct({
  id: Schema.String,
  method: Schema.Literals(["GET", "POST"]),
  path: Schema.String,
  download: Schema.Boolean,
  body: Schema.optional(Schema.String),
});
export type LocalServerMarketplaceRequest = typeof localServerMarketplaceRequestSchema.Type;
const decodeLocalServerMarketplaceRequest = Schema.decodeUnknownSync(localServerMarketplaceRequestSchema);

export function parseLocalServerMarketplaceRequest(line: string): LocalServerMarketplaceRequest | null {
  if (!line.startsWith(LOCAL_SERVER_MARKETPLACE_REQUEST_PREFIX)) return null;
  try {
    return decodeLocalServerMarketplaceRequest(JSON.parse(line.slice(LOCAL_SERVER_MARKETPLACE_REQUEST_PREFIX.length)));
  } catch {
    return null;
  }
}

function membersUnavailable(): RemoteWorkflowError {
  return new RemoteWorkflowError({ cause: new Error("The desktop app did not read the account directory.") });
}

export class LocalServerMembers {
  readonly #request: () => void;
  #pending: Deferred.Deferred<RemoteMemberRecord[], RemoteWorkflowError> | null = null;

  constructor(request: () => void) {
    this.#request = request;
  }

  readonly list = Effect.fn("LocalServerMembers.list")(function* (
    this: LocalServerMembers,
  ): Effect.fn.Return<RemoteMemberRecord[], RemoteWorkflowError> {
    let pending = this.#pending;
    if (!pending) {
      pending = Deferred.makeUnsafe<RemoteMemberRecord[], RemoteWorkflowError>();
      this.#pending = pending;
      this.#request();
    }
    const current = pending;
    return yield* Deferred.await(current).pipe(
      Effect.timeoutOrElse({
        duration: LOCAL_SERVER_MEMBERS_TIMEOUT_MS,
        orElse: () => Effect.fail(membersUnavailable()),
      }),
      Effect.ensuring(
        Effect.sync(() => {
          if (this.#pending === current) this.#pending = null;
        }),
      ),
    );
  }).bind(this);

  answer(members: RemoteMemberRecord[] | null): boolean {
    const pending = this.#pending;
    if (!pending) return false;
    this.#pending = null;
    Deferred.doneUnsafe(pending, members ? Exit.succeed(members) : Exit.fail(membersUnavailable()));
    return true;
  }
}

type LocalServerMarketplaceAnswer = Extract<LocalServerCommand, { type: "marketplace" }>;

function requestFailed(): CentralAuthOperationError {
  return new CentralAuthOperationError({ cause: new Error(sourceText("error.team.requestFailed")) });
}

export class LocalServerMarketplace {
  readonly #write: (line: string) => void;
  readonly #resolveApiUrl: (path: string) => string;
  readonly #pending = new Map<string, Deferred.Deferred<LocalServerMarketplaceAnswer, CentralAuthOperationError>>();

  constructor(write: (line: string) => void, resolveApiUrl: (path: string) => string) {
    this.#write = write;
    this.#resolveApiUrl = resolveApiUrl;
  }

  resolveApiUrl(path: string): string {
    return this.#resolveApiUrl(path);
  }

  requestAuthorized<T>(
    path: string,
    init: RequestInit,
    decoder: (value: unknown) => T,
  ): Effect.Effect<T, CentralAuthOperationError> {
    return this.#ask(path, init, false).pipe(
      Effect.flatMap((answer) =>
        Effect.try({ try: () => decoder(answer.value), catch: (cause) => new CentralAuthOperationError({ cause }) }),
      ),
    );
  }

  downloadAuthorized(path: string): Effect.Effect<Uint8Array, CentralAuthOperationError> {
    return this.#ask(path, { method: "GET" }, true).pipe(
      Effect.flatMap((answer) =>
        answer.bytes === undefined
          ? Effect.fail(requestFailed())
          : Effect.succeed(new Uint8Array(Buffer.from(answer.bytes, "base64"))),
      ),
    );
  }

  answer(answer: LocalServerMarketplaceAnswer): boolean {
    const pending = this.#pending.get(answer.id);
    if (!pending) return false;
    this.#pending.delete(answer.id);
    Deferred.doneUnsafe(
      pending,
      answer.error === undefined
        ? Exit.succeed(answer)
        : Exit.fail(new CentralAuthOperationError({ cause: new Error(answer.error) })),
    );
    return true;
  }

  #ask(
    path: string,
    init: RequestInit,
    download: boolean,
  ): Effect.Effect<LocalServerMarketplaceAnswer, CentralAuthOperationError> {
    return Effect.suspend(() => {
      const method = init.method ?? "GET";
      if (method !== "GET" && method !== "POST") return Effect.fail(requestFailed());
      const id = randomUUID();
      const pending = Deferred.makeUnsafe<LocalServerMarketplaceAnswer, CentralAuthOperationError>();
      this.#pending.set(id, pending);
      const request: LocalServerMarketplaceRequest = {
        id,
        method,
        path,
        download,
        ...(typeof init.body === "string" ? { body: init.body } : {}),
      };
      this.#write(`${LOCAL_SERVER_MARKETPLACE_REQUEST_PREFIX}${JSON.stringify(request)}\n`);
      return Deferred.await(pending).pipe(
        Effect.timeoutOrElse({
          duration: LOCAL_SERVER_MARKETPLACE_TIMEOUT_MS,
          orElse: () => Effect.fail(requestFailed()),
        }),
        Effect.ensuring(Effect.sync(() => this.#pending.delete(id))),
      );
    });
  }
}

interface LocalServerPublisher {
  publish(machineToken: string): Effect.Effect<void, RemoteWorkflowError>;
  unpublish(): Effect.Effect<void, RemoteWorkflowError>;
}

export function takeLocalServerChildEnvironment(
  environment: NodeJS.ProcessEnv,
  userDataDirectory: string,
): LocalServerChildEnvironment | null {
  const flag = environment[LOCAL_SERVER_ENVIRONMENT.child];
  const agentRoot = environment[LOCAL_SERVER_ENVIRONMENT.agentRoot]?.trim() ?? "";
  const serverName = environment[LOCAL_SERVER_ENVIRONMENT.name]?.trim() ?? "";
  const ownerSecret = environment[LOCAL_SERVER_ENVIRONMENT.secret] ?? "";
  const runtimeRoot = environment[LOCAL_SERVER_ENVIRONMENT.runtimeRoot]?.trim() ?? "";
  for (const name of Object.values(LOCAL_SERVER_ENVIRONMENT)) delete environment[name];
  if (flag !== "1" || !userDataDirectory || !isAbsolute(agentRoot) || !serverName || !ownerSecret) return null;
  return { agentRoot, serverName, ownerSecret, runtimeRoot: isAbsolute(runtimeRoot) ? runtimeRoot : null };
}

export function reportLocalServerWorkingAgents({
  read,
  subscribe,
  write,
}: {
  read: () => AgentSummary[];
  subscribe: (listener: () => void) => void;
  write: (line: string) => void;
}): void {
  let last = "[]";
  let timer: ReturnType<typeof setTimeout> | null = null;
  subscribe(() => {
    if (timer) return;
    timer = setTimeout(() => {
      timer = null;
      const agents = JSON.stringify(read());
      if (agents === last) return;
      last = agents;
      write(`${LOCAL_SERVER_WORKING_PREFIX}${agents}\n`);
    }, LOCAL_SERVER_WORKING_DELAY_MS);
  });
}

export interface LocalServerIdentityUpdate {
  logo?: { image: AvatarImageInput; version: string } | null;
  appearance?: ServerAppearance | null;
}

const localServerIdentityLineSchema = Schema.Struct({
  logo: Schema.optional(
    Schema.NullOr(Schema.Struct({ version: Schema.String, mimeType: Schema.String, bytes: Schema.String })),
  ),
  appearance: Schema.optional(Schema.Unknown),
});
const decodeLocalServerIdentityLine = Schema.decodeUnknownSync(localServerIdentityLineSchema);

export function formatLocalServerIdentity(update: LocalServerIdentityUpdate): string {
  const logo =
    update.logo === undefined
      ? {}
      : {
          logo: update.logo && {
            version: update.logo.version,
            mimeType: update.logo.image.mimeType,
            bytes: Buffer.from(update.logo.image.bytes).toString("base64"),
          },
        };
  const appearance = update.appearance === undefined ? {} : { appearance: update.appearance };
  return `${LOCAL_SERVER_IDENTITY_PREFIX}${JSON.stringify({ ...logo, ...appearance })}\n`;
}

function decodeIdentityLogo(logo: { version: string; mimeType: string; bytes: string }): LocalServerIdentityUpdate {
  const { mimeType, version } = logo;
  const bytes = new Uint8Array(Buffer.from(logo.bytes, "base64"));
  if (!isAvatarMimeType(mimeType) || !isValidAvatarImage(mimeType, bytes)) return {};
  return { logo: { version, image: { mimeType, bytes } } };
}

export function parseLocalServerIdentity(line: string): LocalServerIdentityUpdate | null {
  if (!line.startsWith(LOCAL_SERVER_IDENTITY_PREFIX)) return null;
  try {
    const value = decodeLocalServerIdentityLine(JSON.parse(line.slice(LOCAL_SERVER_IDENTITY_PREFIX.length)));
    const logo = value.logo === undefined ? {} : value.logo === null ? { logo: null } : decodeIdentityLogo(value.logo);
    return { ...logo, ...(value.appearance === undefined ? {} : optionalServerAppearanceField(value.appearance)) };
  } catch {
    return null;
  }
}

const readLocalServerIdentity = Effect.fn("LocalServerChild.readIdentity")(function* (
  teamStore: Pick<TeamStore, "getIdentity" | "resolveLogo">,
  fields: { logo: boolean; appearance: boolean },
  keepEmpty: boolean,
) {
  const update: LocalServerIdentityUpdate = {};
  const appearance = teamStore.getIdentity()?.appearance ?? null;
  if (fields.appearance && (appearance !== null || keepEmpty)) update.appearance = appearance;
  if (!fields.logo) return update;
  const logo = teamStore.resolveLogo();
  if (!logo) {
    if (keepEmpty) update.logo = null;
    return update;
  }
  const bytes = yield* Effect.tryPromise({
    try: () => readFile(logo.path),
    catch: (cause) => new RemoteWorkflowError({ cause }),
  });
  update.logo = { version: logo.version, image: { mimeType: logo.mimeType, bytes: new Uint8Array(bytes) } };
  return update;
});

function identityFields(identity: TeamIdentity | null): { logo: string | null; appearance: string } {
  return { logo: identity?.logoVersion ?? null, appearance: JSON.stringify(identity?.appearance ?? null) };
}

export function formatLocalServerReady(ready: LocalServerReady): string {
  return `${LOCAL_SERVER_READY_PREFIX}${JSON.stringify(ready)}\n`;
}

export interface StartLocalServerChildOptions {
  environment: LocalServerChildEnvironment;
  teamStore: Pick<TeamStore, "configured" | "configure" | "getIdentity" | "getOwnerMemberId" | "resolveLogo">;
  host: Pick<HostService, "startLoopbackOnly" | "applyAccountDirectory" | "on">;
  members: Pick<LocalServerMembers, "answer">;
  marketplace: Pick<LocalServerMarketplace, "answer">;
  writeReady: (line: string) => void;
  writeIdentity: (line: string) => void;
  readCommands: (onLine: (line: string) => void) => void;
  publisher: LocalServerPublisher;
  warn: (message: string, cause: unknown) => void;
}

export const startLocalServerChild = Effect.fn("LocalServerChild.start")(function* ({
  environment,
  teamStore,
  host,
  writeReady,
  writeIdentity,
  readCommands,
  publisher,
  members,
  marketplace,
  warn,
}: StartLocalServerChildOptions) {
  if (!teamStore.configured)
    yield* teamStore.configure(environment.serverName, LOCAL_SERVER_OWNER_USERNAME, environment.ownerSecret);
  const status = yield* host.startLoopbackOnly();
  const identity = teamStore.getIdentity();
  const ownerMemberId = teamStore.getOwnerMemberId();
  if (!identity || !status.apiUrl || !ownerMemberId)
    return yield* new RemoteWorkflowError({ cause: new Error("The local server has no identity or API address.") });
  const commands = Semaphore.makeUnsafe(1);
  const identityReports = Semaphore.makeUnsafe(1);
  const reportIdentity = (fields: { logo: boolean; appearance: boolean }, keepEmpty: boolean) =>
    identityReports.withPermit(
      readLocalServerIdentity(teamStore, fields, keepEmpty).pipe(
        Effect.flatMap((update) =>
          Effect.sync(() => {
            if (update.logo !== undefined || update.appearance !== undefined)
              writeIdentity(formatLocalServerIdentity(update));
          }),
        ),
        Effect.catch((error) =>
          Effect.sync(() => warn("The server on this computer did not send its logo to the desktop app.", error.cause)),
        ),
      ),
    );
  let reported = identityFields(identity);
  host.on("changed", () => {
    const next = identityFields(teamStore.getIdentity());
    const fields = { logo: next.logo !== reported.logo, appearance: next.appearance !== reported.appearance };
    reported = next;
    if (fields.logo || fields.appearance) Effect.runFork(reportIdentity(fields, true));
  });
  readCommands((line) => {
    const command = parseLocalServerCommand(line);
    if (!command) return;
    if (command.type === "marketplace") {
      marketplace.answer(command);
      return;
    }
    if (command.type === "members-unavailable") {
      members.answer(null);
      return;
    }
    if (command.type === "members") {
      if (members.answer(command.members)) return;
      Effect.runFork(
        host
          .applyAccountDirectory(command.members)
          .pipe(
            Effect.catch((error) =>
              Effect.sync(() => warn("The server on this computer did not apply the account directory.", error.cause)),
            ),
          ),
      );
      return;
    }
    const run =
      command.type === "publish"
        ? publisher
            .publish(command.machineToken)
            .pipe(Effect.andThen(reportIdentity({ logo: true, appearance: true }, false)))
        : publisher.unpublish();
    Effect.runFork(
      commands.withPermit(
        run.pipe(
          Effect.catch((error) =>
            Effect.sync(() => warn(`The server on this computer did not ${command.type}.`, error.cause)),
          ),
        ),
      ),
    );
  });
  writeReady(
    formatLocalServerReady({
      serverId: identity.serverId,
      serverName: identity.serverName,
      apiUrl: status.apiUrl,
      fingerprint: identity.fingerprint,
      publicKey: identity.publicKey,
      ownerMemberId,
    }),
  );
});
