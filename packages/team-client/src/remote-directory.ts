import { type CustomServerPlan, optionalCustomServerPayment } from "@openbot/contracts/custom-server-plans";
import { type HostKeyHandover, optionalHostKeyHandovers } from "@openbot/contracts/host-key-handover";
import {
  createInviteUrl,
  type InviteLinkOptions,
  inviteUseCount,
  isPermanentInvite,
  OPENBOT_CONTROL_PLANE_ORIGIN,
  OPENBOT_INVITE_ORIGIN,
  parseInviteUrl,
  selfHostedApiOrigin,
} from "@openbot/contracts/invite-links";
import type { MobileConnectHostBinding } from "@openbot/contracts/mobile-connect";
import {
  type AcceptedOwnerTransfer,
  decodeAcceptedOwnerTransfer,
  decodeIncomingOwnerTransfers,
  decodeListedOwnerTransfers,
  decodeOwnerTransfer,
  decodePendingOwnerTransfer,
  type OwnerTransfer,
} from "@openbot/contracts/owner-transfer";
import {
  decodeRemoteSession,
  decodeRemoteSessionStart,
  decodeRemoteSessionTicket,
  type RemoteSessionStart,
  type RemoteSessionTicket,
} from "@openbot/contracts/remote-control-plane";
import { isBoolean, isDynamicRecord, isNumber, isString } from "@openbot/contracts/runtime-values";
import {
  optionalServerAppearanceField,
  type ServerAppearance,
} from "@openbot/contracts/team-protocol/host-appearance-v1";
import { sourceText } from "@openbot/i18n/source";
import { referenceFrom, safeReference } from "@openbot/user-errors/reference";
import { Deferred, Effect, Schema, Semaphore } from "effect";
import { accountAccessTokens } from "./account-access-token";
import {
  accountBookmark,
  accountBookmarkHeaders,
  adoptAccountBookmark,
  rememberAccountBookmark,
} from "./account-bookmark";
import { clientRuntime } from "./client-runtime";
import { runTeamEffect } from "./effect-boundary";
import {
  followHostKeyHandovers,
  type HostKeySignatureCheck,
  hostKeyChangedAt,
  remoteHostFingerprint,
} from "./host-key-handover";
import type { TeamClientFetch } from "./index";
import { ListedOwnerTransfers } from "./listed-owner-transfers";

export interface RemoteTeamHost {
  hostId: string;
  name: string;
  logoKey: string | null;
  appearance?: ServerAppearance | null;
  devicePublicKey: string;
  unverifiedPublicKey?: string;
  membershipId: string;
  role: "owner" | "admin" | "member";
  memberLimit?: number;
  licenseRaisesMemberLimit?: boolean;
  hosted?: boolean;
  hidden?: true;
  restartAvailable?: boolean;
  storageGb?: number;
  keyChangedAt?: number;
  paymentRequired?: true;
  customPlan?: CustomServerPlan;
}

export interface RemoteTeamMember {
  membershipId: string;
  email: string;
  name: string | null;
  role: "owner" | "admin" | "member";
  status: "active" | "revoked";
  avatarUrl?: string | null;
  createdAt?: number;
}

export interface RemoteTeamInvite {
  inviteId: string;
  email: string | null;
  role: "admin" | "member";
  expiresAt: number;
  usedAt: number | null;
  revokedAt: number | null;
  permanent: boolean;
  useCount: number;
}

export interface RemoteTeamBootstrap {
  sessionId: string;
  signalUrl: string;
  ticket: string;
}

export interface RemoteInvitePreview {
  hostId: string;
  hostName: string;
  role: "admin" | "member";
  expiresAt: number;
  emailBound: boolean;
  permanent: boolean;
  devicePublicKey: string | null;
  keyHandovers: HostKeyHandover[];
}

export interface RemoteHostKeyStore {
  get(hostId: string): Promise<string | null>;
  set(hostId: string, publicKey: string): Promise<void>;
}

export class RemoteDirectoryError extends Schema.TaggedError<RemoteDirectoryError>()("RemoteDirectoryError", {
  status: Schema.Number,
  message: Schema.String,
  code: Schema.NullOr(Schema.String),
  reference: Schema.NullOr(Schema.String),
}) {
  constructor(status: number, message: string, code: string | null = null, reference: string | null = null) {
    super({ status, message, code, reference: reference ?? referenceFrom("http", status, code) });
  }
}
class RemoteDirectoryOperationError extends Schema.TaggedError<RemoteDirectoryOperationError>()(
  "RemoteDirectoryOperationError",
  { message: Schema.String, reference: Schema.optional(Schema.NullOr(Schema.String)) },
) {}
type DirectoryFailure = RemoteDirectoryError | RemoteDirectoryOperationError;
function directoryFailure(message: string, reference: string | null = null): RemoteDirectoryOperationError {
  return new RemoteDirectoryOperationError({ message, reference });
}

function isGoneSession(error: DirectoryFailure): boolean {
  return error instanceof RemoteDirectoryError && (error.status === 403 || error.status === 404);
}

const DIRECTORY_ERROR_TEXT = new Map<string, string>([
  ["invite_already_used", sourceText("error.remote.inviteAlreadyUsed")],
  ["invite_not_found", sourceText("error.remote.inviteNotFound")],
  ["member_limit_reached", sourceText("error.remote.memberLimitReached")],
  ["license_users_full", sourceText("error.remote.licenseUsersFull")],
  ["host_not_found", sourceText("error.remote.hostNotRegistered")],
  ["membership_not_found", sourceText("error.remote.membershipEnded")],
  ["membership_changed", sourceText("error.remote.membershipChanged")],
  ["session_inactive", sourceText("error.remote.accountSessionInactive")],
  ["host_owner_mismatch", sourceText("error.remote.hostOtherAccount")],
  ["remote_not_configured", sourceText("error.remote.remoteNotConfigured")],
]);
function directoryIO<A>(operation: () => Promise<A>): Effect.Effect<A, RemoteDirectoryOperationError> {
  return Effect.tryPromise({
    try: operation,
    catch: (error) => directoryFailure(error instanceof Error ? error.message : String(error)),
  });
}
function directoryDecode<A>(decode: () => A): Effect.Effect<A, RemoteDirectoryOperationError> {
  return Effect.try({
    try: decode,
    catch: (error) => directoryFailure(error instanceof Error ? error.message : String(error)),
  });
}

export type LiveSessionTicket = (sessionId: string, clientPublicKey: string) => Promise<RemoteSessionTicket | null>;
export type LiveHostList = (
  bookmark: string | null,
) => Promise<{ readonly body: unknown; readonly bookmark: string | null } | null>;
export interface HostListCache {
  readonly read: () => Promise<unknown>;
  readonly write: (body: unknown) => Promise<void>;
}

export class RemoteTeamDirectoryClient {
  readonly #apiUrl: string;
  readonly #authentication: { kind: "bearer"; token: string } | { kind: "browser" };
  readonly #fetch: TeamClientFetch;
  readonly #hostKeys: RemoteHostKeyStore;
  readonly #pairedHost: MobileConnectHostBinding | undefined;
  readonly #inviteLinks: InviteLinkOptions;
  readonly #verifyHostKeySignature: HostKeySignatureCheck;
  readonly #liveTicket: LiveSessionTicket | undefined;
  readonly #liveHosts: LiveHostList | undefined;
  readonly #hostListCache: HostListCache | undefined;
  readonly #pinLock = Semaphore.makeUnsafe(1);
  readonly #listedTransfers = new ListedOwnerTransfers();

  constructor(
    input: {
      apiUrl: string;
      fetch: TeamClientFetch;
      hostKeys?: RemoteHostKeyStore;
      pairedHost?: MobileConnectHostBinding;
      inviteLinks?: InviteLinkOptions;
      verifyHostKeySignature: HostKeySignatureCheck;
      liveTicket?: LiveSessionTicket;
      liveHosts?: LiveHostList;
      hostListCache?: HostListCache;
    } & ({ token: string; authentication?: never } | { token?: never; authentication: { kind: "browser" } }),
  ) {
    this.#apiUrl = input.apiUrl;
    if (!input.authentication && !input.token) throw new Error(sourceText("error.remote.accountAuthRequired"));
    this.#authentication = input.authentication ?? { kind: "bearer", token: input.token ?? "" };
    this.#fetch = input.fetch;
    this.#pairedHost = input.pairedHost;
    this.#verifyHostKeySignature = input.verifyHostKeySignature;
    this.#liveTicket = input.liveTicket;
    this.#liveHosts = input.liveHosts;
    this.#hostListCache = input.hostListCache;
    this.#inviteLinks = { selfHostedApiOrigin: selfHostedApiOrigin(input.apiUrl), ...input.inviteLinks };
    const keys = new Map<string, string>();
    this.#hostKeys = input.hostKeys ?? {
      get: async (hostId) => keys.get(hostId) ?? null,
      set: async (hostId, key) => {
        keys.set(hostId, key);
      },
    };
  }

  listHosts(): Effect.Effect<RemoteTeamHost[], DirectoryFailure> {
    return Effect.gen({ self: this }, function* (): Effect.fn.Return<RemoteTeamHost[], DirectoryFailure> {
      const value = yield* this.#hostList();
      if (!isDynamicRecord(value) || !Array.isArray(value.hosts))
        return yield* directoryFailure("The server list is invalid.");
      this.#listedTransfers.record(decodeListedOwnerTransfers(value));
      const handoversByHost = new Map<string, HostKeyHandover[]>();
      const hosts = yield* Effect.all(
        value.hosts.map((candidate) =>
          Effect.gen({ self: this }, function* (): Effect.fn.Return<RemoteTeamHost[], DirectoryFailure> {
            if (!isDynamicRecord(candidate) || !isString(candidate.devicePublicKey) || !candidate.devicePublicKey)
              return [];
            const memberLimit = candidate.memberLimit;
            const licenseRaisesMemberLimit = candidate.licenseRaisesMemberLimit;
            const hosted = candidate.hosted;
            const restartAvailable = candidate.restartAvailable;
            const storageGb = candidate.storageGb;
            if (
              (memberLimit !== undefined &&
                (!isNumber(memberLimit) || !Number.isSafeInteger(memberLimit) || memberLimit < 1)) ||
              !isString(candidate.hostId) ||
              !isString(candidate.name) ||
              (candidate.logoKey !== null && !isString(candidate.logoKey)) ||
              !isString(candidate.membershipId) ||
              (candidate.role !== "owner" && candidate.role !== "admin" && candidate.role !== "member")
            ) {
              return yield* directoryFailure("A server record is invalid.");
            }
            const hostId = candidate.hostId;
            const handovers = optionalHostKeyHandovers(candidate.keyHandovers);
            handoversByHost.set(hostId, handovers);
            const devicePublicKey = yield* this.#trustedHostKey(hostId, candidate.devicePublicKey, handovers);
            const unverifiedPublicKey =
              remoteHostFingerprint(devicePublicKey) === remoteHostFingerprint(candidate.devicePublicKey)
                ? null
                : candidate.devicePublicKey;
            const keyChangedAt = handovers.length
              ? yield* hostKeyChangedAt({
                  hostId,
                  publicKey: devicePublicKey,
                  handovers,
                  verify: this.#verifyHostKeySignature,
                })
              : null;
            return [
              {
                hostId: candidate.hostId,
                name: candidate.name,
                logoKey: candidate.logoKey,
                ...optionalServerAppearanceField(candidate.appearance),
                devicePublicKey,
                ...(unverifiedPublicKey === null ? {} : { unverifiedPublicKey }),
                membershipId: candidate.membershipId,
                role: candidate.role,
                ...(memberLimit === undefined ? {} : { memberLimit }),
                ...(isBoolean(licenseRaisesMemberLimit) ? { licenseRaisesMemberLimit } : {}),
                ...(isBoolean(hosted) ? { hosted } : {}),
                ...(candidate.hidden === true ? { hidden: true as const } : {}),
                ...(isBoolean(restartAvailable) ? { restartAvailable } : {}),
                ...(isNumber(storageGb) && Number.isSafeInteger(storageGb) && storageGb >= 1 ? { storageGb } : {}),
                ...(keyChangedAt === null ? {} : { keyChangedAt }),
                ...optionalCustomServerPayment(candidate),
              },
            ];
          }),
        ),
        { concurrency: "unbounded" },
      );
      const directory = hosts.flat();
      if (this.#pairedHost) {
        const binding = this.#pairedHost;
        const paired = directory.find((host) => host.hostId === binding.hostId);
        if (
          paired &&
          remoteHostFingerprint(paired.devicePublicKey) !== binding.fingerprint &&
          !(yield* followHostKeyHandovers({
            hostId: paired.hostId,
            trustedFingerprint: binding.fingerprint,
            advertisedPublicKey: paired.devicePublicKey,
            handovers: handoversByHost.get(paired.hostId) ?? [],
            verify: this.#verifyHostKeySignature,
          }))
        ) {
          return yield* directoryFailure(sourceText("error.remote.pairedIdentityChanged"));
        }
        if (paired) yield* this.#pinHostKey(paired.hostId, paired.devicePublicKey);
      }
      return directory;
    });
  }

  listMembers(hostId: string): Effect.Effect<RemoteTeamMember[], DirectoryFailure> {
    return Effect.gen({ self: this }, function* (): Effect.fn.Return<RemoteTeamMember[], DirectoryFailure> {
      const value = yield* this.#request(`/v2/remote/hosts/${encodeURIComponent(hostId)}/members/`);
      if (!isDynamicRecord(value) || !Array.isArray(value.members))
        return yield* directoryFailure("The member list is invalid.");
      const members = value.members;
      return yield* directoryDecode(() => members.map(decodeMember));
    });
  }

  listInvites(hostId: string): Effect.Effect<RemoteTeamInvite[], DirectoryFailure> {
    return Effect.gen({ self: this }, function* (): Effect.fn.Return<RemoteTeamInvite[], DirectoryFailure> {
      const value = yield* this.#request(`/v2/remote/hosts/${encodeURIComponent(hostId)}/invites`);
      if (!isDynamicRecord(value) || !Array.isArray(value.invites))
        return yield* directoryFailure("The invitation list is invalid.");
      const invites = value.invites;
      return yield* directoryDecode(() => invites.map(decodeInvite));
    });
  }

  createInvite(
    host: { hostId: string; devicePublicKey: string },
    input: { role: "admin" | "member"; email?: string; permanent?: boolean },
  ): Effect.Effect<{ inviteId: string; inviteUrl: string; expiresAt: number }, DirectoryFailure> {
    return Effect.gen({ self: this }, function* (): Effect.fn.Return<
      { inviteId: string; inviteUrl: string; expiresAt: number },
      DirectoryFailure
    > {
      if (input.permanent && input.email)
        return yield* directoryFailure(sourceText("error.remote.permanentInviteNoEmail"));
      const payload = {
        apiUrl: yield* directoryDecode(() => this.#inviteApiUrl()),
        serverId: host.hostId,
        fingerprint: remoteHostFingerprint(host.devicePublicKey),
        token: "x".repeat(32),
      };
      yield* directoryDecode(() => createInviteUrl(payload, this.#inviteLinks));
      if (input.email && selfHostedApiOrigin(payload.apiUrl))
        return yield* directoryFailure(sourceText("error.remote.selfHostedInviteNoEmail"));
      const value = yield* this.#request(`/v2/remote/hosts/${encodeURIComponent(host.hostId)}/invites`, {
        method: "POST",
        body: input,
      });
      if (!isDynamicRecord(value) || !isString(value.inviteId) || !isString(value.token) || !isNumber(value.expiresAt))
        return yield* directoryFailure("The invitation is invalid.");
      const token = value.token;
      return {
        inviteId: value.inviteId,
        inviteUrl: yield* directoryDecode(() => createInviteUrl({ ...payload, token }, this.#inviteLinks)),
        expiresAt: value.expiresAt,
      };
    });
  }

  sendInviteEmail(
    host: { hostId: string; devicePublicKey: string; name: string },
    input: { role: "admin" | "member"; email: string },
  ): Effect.Effect<{ inviteId: string; inviteUrl: string; expiresAt: number }, DirectoryFailure> {
    return Effect.gen({ self: this }, function* (): Effect.fn.Return<
      { inviteId: string; inviteUrl: string; expiresAt: number },
      DirectoryFailure
    > {
      const invite = yield* this.createInvite(host, input);
      yield* this.#request("/v1/team-invitations/email", {
        method: "POST",
        body: { ...input, serverName: host.name, inviteUrl: invite.inviteUrl },
      }).pipe(
        Effect.catch((error) =>
          this.revokeInvite(invite.inviteId).pipe(
            Effect.catch(() => Effect.void),
            Effect.andThen(Effect.fail(error)),
          ),
        ),
      );
      return invite;
    });
  }

  revokeInvite(inviteId: string): Effect.Effect<void, DirectoryFailure> {
    return Effect.gen({ self: this }, function* (): Effect.fn.Return<void, DirectoryFailure> {
      yield* this.#request(`/v2/remote/invites/${encodeURIComponent(inviteId)}`, { method: "DELETE" });
    });
  }

  updateMember(
    hostId: string,
    membershipId: string,
    role: "admin" | "member",
    reactivate = false,
  ): Effect.Effect<void, DirectoryFailure> {
    return Effect.gen({ self: this }, function* (): Effect.fn.Return<void, DirectoryFailure> {
      yield* this.#request(
        `/v2/remote/hosts/${encodeURIComponent(hostId)}/members/${encodeURIComponent(membershipId)}`,
        {
          method: "PATCH",
          body: { role, ...(reactivate ? { reactivate: true } : {}) },
        },
      );
    });
  }

  leaveHost(hostId: string, membershipId: string): Effect.Effect<void, DirectoryFailure> {
    return Effect.gen({ self: this }, function* (): Effect.fn.Return<void, DirectoryFailure> {
      yield* this.#request(
        `/v2/remote/hosts/${encodeURIComponent(hostId)}/members/${encodeURIComponent(membershipId)}`,
        {
          method: "DELETE",
        },
      );
    });
  }

  pendingOwnerTransfer(hostId: string): Effect.Effect<OwnerTransfer | null, DirectoryFailure> {
    return Effect.gen({ self: this }, function* (): Effect.fn.Return<OwnerTransfer | null, DirectoryFailure> {
      const value = yield* this.#request(`/v2/remote/hosts/${encodeURIComponent(hostId)}/owner-transfer`);
      return yield* directoryDecode(() => decodePendingOwnerTransfer(value));
    });
  }

  startOwnerTransfer(hostId: string, email: string): Effect.Effect<OwnerTransfer, DirectoryFailure> {
    return Effect.gen({ self: this }, function* (): Effect.fn.Return<OwnerTransfer, DirectoryFailure> {
      const value = yield* this.#request(`/v2/remote/hosts/${encodeURIComponent(hostId)}/owner-transfer`, {
        method: "POST",
        body: { email },
      });
      return yield* directoryDecode(() => decodeOwnerTransfer(value));
    });
  }

  cancelOwnerTransfer(hostId: string): Effect.Effect<void, DirectoryFailure> {
    return Effect.gen({ self: this }, function* (): Effect.fn.Return<void, DirectoryFailure> {
      yield* this.#request(`/v2/remote/hosts/${encodeURIComponent(hostId)}/owner-transfer`, { method: "DELETE" });
    });
  }

  incomingOwnerTransfers(): Effect.Effect<OwnerTransfer[], DirectoryFailure> {
    return Effect.gen({ self: this }, function* (): Effect.fn.Return<OwnerTransfer[], DirectoryFailure> {
      if (!this.#listedTransfers.hostsListed()) return [];
      const listed = this.#listedTransfers.live();
      if (listed) return listed;
      const value = yield* this.#request("/v2/remote/owner-transfers/");
      return yield* directoryDecode(() => decodeIncomingOwnerTransfers(value));
    });
  }

  listedOwnerTransfersKey(): string | null {
    return this.#listedTransfers.key();
  }

  acceptOwnerTransfer(transferId: string): Effect.Effect<AcceptedOwnerTransfer, DirectoryFailure> {
    return Effect.gen({ self: this }, function* (): Effect.fn.Return<AcceptedOwnerTransfer, DirectoryFailure> {
      const value = yield* this.#request(`/v2/remote/owner-transfers/${encodeURIComponent(transferId)}/accept`, {
        method: "POST",
      });
      this.#listedTransfers.settle(transferId);
      return yield* directoryDecode(() => decodeAcceptedOwnerTransfer(value));
    });
  }

  declineOwnerTransfer(transferId: string): Effect.Effect<void, DirectoryFailure> {
    return Effect.gen({ self: this }, function* (): Effect.fn.Return<void, DirectoryFailure> {
      yield* this.#request(`/v2/remote/owner-transfers/${encodeURIComponent(transferId)}/decline`, {
        method: "POST",
      });
      this.#listedTransfers.settle(transferId);
    });
  }

  setHostHidden(hostId: string, hidden: boolean): Effect.Effect<void, DirectoryFailure> {
    return this.#request(`/v2/remote/hosts/${encodeURIComponent(hostId)}/hidden`, {
      method: "PUT",
      body: { hidden },
    }).pipe(Effect.asVoid);
  }

  removeOwnedHost(hostId: string): Effect.Effect<void, DirectoryFailure> {
    return Effect.gen({ self: this }, function* (): Effect.fn.Return<void, DirectoryFailure> {
      yield* this.#request(`/v2/remote/hosts/${encodeURIComponent(hostId)}/`, { method: "DELETE" }).pipe(
        Effect.catch((error) =>
          error instanceof RemoteDirectoryError && (error.status === 403 || error.status === 404)
            ? this.listHosts().pipe(
                Effect.flatMap((hosts) =>
                  hosts.some((host) => host.hostId === hostId) ? Effect.fail(error) : Effect.void,
                ),
              )
            : Effect.fail(error),
        ),
      );
    });
  }

  createBootstrap(
    hostId: string,
    clientPublicKey: string,
    existingSessionId: string | null = null,
    onStarted?: (sessionId: string) => void,
  ): Effect.Effect<RemoteTeamBootstrap, DirectoryFailure> {
    return Effect.gen({ self: this }, function* (): Effect.fn.Return<RemoteTeamBootstrap, DirectoryFailure> {
      if (existingSessionId) {
        const existing = yield* this.#ticket(existingSessionId, clientPublicKey).pipe(
          Effect.catch((error) => (isGoneSession(error) ? Effect.succeed(null) : Effect.fail(error))),
        );
        if (existing) return existing;
      }
      const started = yield* this.#startSessionWithTicket(hostId, clientPublicKey);
      onStarted?.(started.sessionId);
      if (started.ticket) {
        return { sessionId: started.sessionId, signalUrl: started.ticket.signalUrl, ticket: started.ticket.ticket };
      }
      const sessionId = started.sessionId;
      return yield* this.#ticket(sessionId, clientPublicKey).pipe(
        Effect.catch((error) =>
          isGoneSession(error)
            ? this.endSession(sessionId).pipe(
                Effect.catch(() => Effect.void),
                Effect.andThen(Effect.fail(error)),
              )
            : Effect.fail(error),
        ),
      );
    });
  }

  startSession(hostId: string): Effect.Effect<string, DirectoryFailure> {
    return Effect.gen({ self: this }, function* (): Effect.fn.Return<string, DirectoryFailure> {
      const value = yield* this.#request("/v2/remote/sessions/", { method: "POST", body: { hostId } });
      return (yield* directoryDecode(() => decodeRemoteSession(value))).sessionId;
    });
  }

  #startSessionWithTicket(
    hostId: string,
    clientPublicKey: string,
  ): Effect.Effect<RemoteSessionStart, DirectoryFailure> {
    return Effect.gen({ self: this }, function* (): Effect.fn.Return<RemoteSessionStart, DirectoryFailure> {
      const value = yield* this.#request("/v2/remote/sessions/", {
        method: "POST",
        body: { hostId, clientPublicKey },
      });
      return yield* directoryDecode(() => decodeRemoteSessionStart(value));
    });
  }

  #inviteApiUrl(): string {
    const url = new URL(this.#apiUrl);
    return this.#authentication.kind === "browser" && url.origin === OPENBOT_INVITE_ORIGIN
      ? new URL(OPENBOT_CONTROL_PLANE_ORIGIN).toString()
      : url.toString();
  }

  endSession(sessionId: string): Effect.Effect<void, DirectoryFailure> {
    return Effect.gen({ self: this }, function* (): Effect.fn.Return<void, DirectoryFailure> {
      yield* this.#request(`/v2/remote/sessions/${encodeURIComponent(sessionId)}/end`, { method: "POST" });
    });
  }

  previewInvite(inviteUrl: string): Effect.Effect<RemoteInvitePreview, DirectoryFailure> {
    return Effect.gen({ self: this }, function* (): Effect.fn.Return<RemoteInvitePreview, DirectoryFailure> {
      const invite = yield* directoryDecode(() => parseInviteUrl(inviteUrl, this.#inviteLinks));
      const inviteOrigin = new URL(invite.apiUrl).origin;
      const origin = new URL(this.#apiUrl).origin;
      const publicWebsiteInvite =
        this.#authentication.kind === "browser" &&
        origin === "https://openbot.run" &&
        inviteOrigin === "https://api.openbot.run";
      if (inviteOrigin !== origin && !publicWebsiteInvite) {
        return yield* directoryFailure(sourceText("error.remote.inviteOtherService"));
      }
      const value = yield* this.#request("/v2/remote/invites/preview", {
        method: "POST",
        body: { token: invite.token },
        authenticated: false,
      });
      const preview = yield* directoryDecode(() => decodeInvitePreview(value, invite.serverId));
      if (
        !preview.devicePublicKey ||
        (remoteHostFingerprint(preview.devicePublicKey) !== invite.fingerprint &&
          !(yield* followHostKeyHandovers({
            hostId: invite.serverId,
            trustedFingerprint: invite.fingerprint,
            advertisedPublicKey: preview.devicePublicKey,
            handovers: preview.keyHandovers,
            verify: this.#verifyHostKeySignature,
          })))
      ) {
        return yield* directoryFailure(sourceText("error.remote.inviteFingerprintMismatch"));
      }
      return preview;
    });
  }

  acceptInvite(inviteUrl: string): Effect.Effect<RemoteTeamHost, DirectoryFailure> {
    return Effect.gen({ self: this }, function* (): Effect.fn.Return<RemoteTeamHost, DirectoryFailure> {
      const invite = yield* directoryDecode(() => parseInviteUrl(inviteUrl, this.#inviteLinks));
      const preview = yield* this.previewInvite(inviteUrl);
      if (!preview.devicePublicKey) return yield* directoryFailure(sourceText("error.remote.inviteHostKeyMissing"));
      yield* this.#trustedHostKey(invite.serverId, preview.devicePublicKey, preview.keyHandovers);
      yield* this.#pinHostKey(invite.serverId, preview.devicePublicKey);
      const accepted = yield* this.#request("/v2/remote/invites/accept", {
        method: "POST",
        body: { token: invite.token },
      });
      if (
        !isDynamicRecord(accepted) ||
        accepted.hostId !== invite.serverId ||
        !isString(accepted.membershipId) ||
        !accepted.membershipId ||
        accepted.role !== preview.role
      )
        return yield* directoryFailure("The account service returned an invalid invitation acceptance.");
      return {
        hostId: invite.serverId,
        name: preview.hostName,
        logoKey: null,
        devicePublicKey: preview.devicePublicKey,
        membershipId: accepted.membershipId,
        role: preview.role,
      };
    });
  }

  #trustedHostKey(
    hostId: string,
    advertisedPublicKey: string,
    handovers: readonly HostKeyHandover[],
  ): Effect.Effect<string, DirectoryFailure> {
    return this.#pinLock.withPermit(
      Effect.gen({ self: this }, function* () {
        const pinnedKey = yield* directoryIO(() => this.#hostKeys.get(hostId));
        if (!pinnedKey) {
          yield* directoryIO(() => this.#hostKeys.set(hostId, advertisedPublicKey));
          return advertisedPublicKey;
        }
        const pinnedFingerprint = remoteHostFingerprint(pinnedKey);
        if (remoteHostFingerprint(advertisedPublicKey) === pinnedFingerprint) return pinnedKey;
        const followed = yield* followHostKeyHandovers({
          hostId,
          trustedFingerprint: pinnedFingerprint,
          advertisedPublicKey,
          handovers,
          verify: this.#verifyHostKeySignature,
        });
        if (!followed) return pinnedKey;
        yield* directoryIO(() => this.#hostKeys.set(hostId, advertisedPublicKey));
        return advertisedPublicKey;
      }),
    );
  }

  #pinHostKey(hostId: string, publicKey: string): Effect.Effect<void, DirectoryFailure> {
    return this.#pinLock.withPermit(
      Effect.gen({ self: this }, function* () {
        const pinned = yield* directoryIO(() => this.#hostKeys.get(hostId));
        if (pinned && remoteHostFingerprint(pinned) !== remoteHostFingerprint(publicKey)) {
          return yield* directoryFailure(sourceText("error.remote.inviteKeyConflict"));
        }
        yield* directoryIO(() => this.#hostKeys.set(hostId, publicKey));
      }),
    );
  }

  #ticket(sessionId: string, clientPublicKey: string): Effect.Effect<RemoteTeamBootstrap, DirectoryFailure> {
    return Effect.gen({ self: this }, function* () {
      const liveTicket = this.#liveTicket;
      const live = liveTicket ? yield* Effect.promise(() => liveTicket(sessionId, clientPublicKey)) : null;
      if (live) return { sessionId, signalUrl: live.signalUrl, ticket: live.ticket };
      const value = yield* this.#request(`/v2/remote/sessions/${encodeURIComponent(sessionId)}/ticket`, {
        method: "POST",
        body: { clientPublicKey },
      });
      const ticket = yield* directoryDecode(() => decodeRemoteSessionTicket(value));
      return { sessionId, signalUrl: ticket.signalUrl, ticket: ticket.ticket };
    });
  }

  #hostList(): Effect.Effect<unknown, DirectoryFailure> {
    const cache = this.#hostListCache;
    if (!cache) return this.#loadHostList();
    return Effect.gen({ self: this }, function* () {
      const cached = yield* Effect.promise(() => cache.read().catch(() => null));
      if (cached !== null && cached !== undefined) return cached;
      const body = yield* this.#loadHostList();
      yield* Effect.promise(() => cache.write(body).catch(() => undefined));
      return body;
    });
  }

  #loadHostList(): Effect.Effect<unknown, DirectoryFailure> {
    const liveHosts = this.#liveHosts;
    if (!liveHosts) return this.#request("/v2/remote/hosts/");
    return Effect.gen({ self: this }, function* () {
      const live = yield* Effect.promise(() => liveHosts(accountBookmark(this.#apiUrl)));
      if (!live) return yield* this.#request("/v2/remote/hosts/");
      adoptAccountBookmark(this.#apiUrl, live.bookmark);
      return live.body;
    });
  }

  #request(
    path: string,
    options: { method?: string; body?: object; authenticated?: boolean } = {},
  ): Effect.Effect<unknown, DirectoryFailure> {
    return Effect.acquireUseRelease(
      Effect.sync(() => {
        const controller = new AbortController();
        const timer = clientRuntime.setTimeout(() => controller.abort(), 15_000);
        return { controller, timer };
      }),
      ({ controller }) =>
        Effect.gen({ self: this }, function* () {
          const authentication = this.#authentication;
          const browser = authentication.kind === "browser";
          const url = new URL(browser ? `/api/browser${path}` : path, this.#apiUrl);
          const method = options.method ?? "GET";
          const send = (bearer: string | null) =>
            Effect.tryPromise({
              try: () =>
                this.#fetch(url, {
                  ...(browser ? { credentials: "same-origin" as const } : {}),
                  method,
                  headers: {
                    ...accountBookmarkHeaders(url),
                    ...(bearer === null ? {} : { Authorization: `Bearer ${bearer}` }),
                    ...(browser
                      ? { "X-OpenBot-Browser": "1", "Content-Type": "application/json" }
                      : options.body
                        ? { "Content-Type": "application/json" }
                        : {}),
                  },
                  ...(options.body || (browser && options.method === "POST")
                    ? { body: JSON.stringify(options.body ?? {}) }
                    : {}),
                  signal: controller.signal,
                }),
              catch: () =>
                controller.signal.aborted
                  ? directoryFailure(sourceText("error.remote.directoryTimeout"), "timeout/directory")
                  : directoryFailure(sourceText("error.remote.directoryUnreachable"), "network/directory"),
            });
          const response =
            authentication.kind === "bearer" && options.authenticated !== false
              ? yield* accountAccessTokens.send(
                  {
                    apiUrl: this.#apiUrl,
                    sessionToken: authentication.token,
                    path,
                    method,
                    fetch: (input, init) => this.#fetch(input, init),
                  },
                  send,
                )
              : yield* send(null);
          rememberAccountBookmark(url, response);
          const value = yield* directoryIO<unknown>(() => response.json()).pipe(
            Effect.catch(() => Effect.succeed(null)),
          );
          if (!response.ok) return yield* directoryError(response.status, value);
          return value;
        }),
      ({ controller, timer }) =>
        Effect.sync(() => {
          clientRuntime.clearTimeout(timer);
          controller.abort();
        }),
    );
  }
}

function decodeInvitePreview(value: unknown, expectedHostId: string): RemoteInvitePreview {
  if (
    !isDynamicRecord(value) ||
    value.hostId !== expectedHostId ||
    !isString(value.hostName) ||
    (value.role !== "admin" && value.role !== "member") ||
    !isNumber(value.expiresAt) ||
    !isBoolean(value.emailBound) ||
    (value.devicePublicKey !== null && !isString(value.devicePublicKey))
  ) {
    throw new Error("The invitation preview is invalid.");
  }
  return {
    hostId: expectedHostId,
    hostName: value.hostName,
    role: value.role,
    expiresAt: value.expiresAt,
    emailBound: value.emailBound,
    permanent: isPermanentInvite(value.permanent, value.expiresAt),
    devicePublicKey: value.devicePublicKey,
    keyHandovers: optionalHostKeyHandovers(value.keyHandovers),
  };
}

function directoryError(status: number, value: unknown): RemoteDirectoryError {
  const body = isDynamicRecord(value) ? value.error : undefined;
  if (isString(body)) return new RemoteDirectoryError(status, body);
  if (!isDynamicRecord(body)) return new RemoteDirectoryError(status, sourceText("error.remote.serviceRequestFailed"));
  const code = isString(body.code) && /^[a-z][a-z0-9_]{0,39}$/u.test(body.code) ? body.code : null;
  const known = code === null ? undefined : DIRECTORY_ERROR_TEXT.get(code);
  const message = known
    ? known
    : isString(body.message)
      ? body.message
      : sourceText("error.remote.serviceRequestFailed");
  return new RemoteDirectoryError(status, message, code, safeReference(body.reference));
}

function decodeMember(value: unknown): RemoteTeamMember {
  if (
    !isDynamicRecord(value) ||
    !isString(value.membershipId) ||
    !isString(value.email) ||
    (value.name !== null && !isString(value.name)) ||
    (value.role !== "owner" && value.role !== "admin" && value.role !== "member") ||
    (value.status !== "active" && value.status !== "revoked")
  )
    throw new Error("The member record is invalid.");
  return {
    membershipId: value.membershipId,
    email: value.email,
    name: value.name,
    role: value.role,
    status: value.status,
    ...(value.avatarUrl === null || isString(value.avatarUrl) ? { avatarUrl: value.avatarUrl } : {}),
    ...(isNumber(value.createdAt) ? { createdAt: value.createdAt } : {}),
  };
}

function decodeInvite(value: unknown): RemoteTeamInvite {
  if (
    !isDynamicRecord(value) ||
    !isString(value.inviteId) ||
    (value.email !== null && !isString(value.email)) ||
    (value.role !== "admin" && value.role !== "member") ||
    !isNumber(value.expiresAt) ||
    (value.usedAt !== null && !isNumber(value.usedAt)) ||
    (value.revokedAt !== null && !isNumber(value.revokedAt))
  )
    throw new Error("The invitation record is invalid.");
  return {
    inviteId: value.inviteId,
    email: value.email,
    role: value.role,
    expiresAt: value.expiresAt,
    usedAt: value.usedAt,
    revokedAt: value.revokedAt,
    permanent: isPermanentInvite(value.permanent, value.expiresAt),
    useCount: inviteUseCount(value.useCount),
  };
}

export const REMOTE_ACCOUNT_CHECK_INTERVAL_MS = 15 * 60_000;

export function watchRemoteDirectory<E>(refresh: () => Effect.Effect<void, E>): () => void {
  const timer = clientRuntime.setInterval(
    () => void runTeamEffect(refresh()).catch(() => undefined),
    REMOTE_ACCOUNT_CHECK_INTERVAL_MS,
  );
  return () => clientRuntime.clearInterval(timer);
}

export function createRemoteDirectoryRefresh<E, R>(load: () => Effect.Effect<void, E, R>, now = Date.now) {
  let pending: Deferred.Deferred<void, E> | null = null;
  let lastAttempt = Number.NEGATIVE_INFINITY;
  const refresh = Effect.fn("RemoteDirectory.refresh")(function* (force = false) {
    if (pending) return yield* Deferred.await(pending);
    if (!force && now() - lastAttempt < REMOTE_ACCOUNT_CHECK_INTERVAL_MS) return;
    lastAttempt = now();
    const operation = Deferred.makeUnsafe<void, E>();
    pending = operation;
    return yield* load().pipe(
      Effect.onExit((exit) =>
        Effect.gen(function* () {
          yield* Deferred.done(operation, exit);
          if (pending === operation) pending = null;
        }),
      ),
    );
  });
  return {
    refresh,
    invalidate(): void {
      pending = null;
      lastAttempt = Number.NEGATIVE_INFINITY;
    },
  };
}
