// headless-remote-host — publish this host to the account, exactly like the packaged
// server does, but with the Bun WebRTC bridge instead of a hidden Chromium window.
//
// The native host reaches the phone through four steps (host-service.ts:970-1060):
//   1. register the host with the account      POST /v2/remote/hosts/register
//   2. ask the account for a Signal ticket     POST /v2/remote/hosts/{id}/ticket
//   3. connect the Signal socket + WebRTC      TeamWebRtcHostGateway.start()
//   4. answer the client, verify its ticket    TeamWebRtcHostPeer (already reused)
//
// Steps 1 and 2 need the account session (`openbot-central-auth-v1.bin`); the machine
// token they return is stored inside it, so a restart re-uses it without signing in
// again. Step 3 is the only part that used to require Electron, and it now runs on the
// headless bridge.
//
// Nothing here is a fake: the gateway, the peer, the ticket verification and the RPC
// proxying to the loopback team API are the repository's own implementations.

import { join } from "node:path";
import { Effect } from "effect";
import { isFinalClientError } from "../../../src/main/central-auth-manager";
import { toRemoteWorkflowError } from "../../../src/main/remote-service-effects";
import { TeamWebRtcHostGateway } from "../../../src/main/team-webrtc-host-gateway";
import type { TeamWebRtcBridge } from "../../../src/main/team-webrtc-bridge";
import { HeadlessTeamWebRtcBridge } from "./headless-webrtc-bridge";

/** The slice of `TeamStore` this module uses (see team-store.ts:382,390,419). */
export interface HeadlessRemoteHostStore {
  readonly configured: boolean;
  getIdentity(): { serverId: string; serverName: string; publicKey: string } | null;
  getOwnerMemberId(): string | null;
}

/** The slice of `CentralAuthManager` this module uses. */
export interface HeadlessRemoteHostAccount {
  getState(): { status: string; user?: { email: string } };
  registerRemoteHost(input: {
    hostId: string;
    name: string;
    ownerMembershipId: string;
    devicePublicKey?: string | null;
    automatic?: boolean;
  }): Effect.Effect<unknown, unknown>;
  issueRemoteHostTicket(
    hostId: string,
    home?: { failedSignalUrl?: string },
  ): Effect.Effect<{ signalUrl: string; ticket: string }, unknown>;
  verifyRemoteSessionTicket(ticket: string): Effect.Effect<unknown, unknown>;
}

export type HeadlessRemotePhase = "unconfigured" | "signed_out" | "idle" | "connecting" | "online" | "error";

export interface HeadlessRemoteStatus {
  readonly phase: HeadlessRemotePhase;
  readonly hostId: string | null;
  readonly hostName: string | null;
  readonly signalUrl: string | null;
  readonly signalReady: boolean;
  readonly message: string;
}

export interface HeadlessRemoteHostOptions {
  userData: string;
  appVersion: string;
  store: HeadlessRemoteHostStore;
  account: HeadlessRemoteHostAccount;
  /** The live team API port; the peer proxies every RPC frame to it. */
  localApiPort: () => number | null;
}

const HOST_SIGNAL_RECONNECT_NOTE = "The Signal socket is reconnecting.";

export class HeadlessRemoteHost {
  readonly #options: HeadlessRemoteHostOptions;
  readonly #bridge: HeadlessTeamWebRtcBridge;
  readonly #gateway: TeamWebRtcHostGateway;
  readonly #status: {
    phase: HeadlessRemotePhase;
    hostId: string | null;
    hostName: string | null;
    signalUrl: string | null;
    signalReady: boolean;
    message: string;
  };
  #starting: Promise<void> | null = null;

  constructor(options: HeadlessRemoteHostOptions) {
    this.#options = options;
    this.#bridge = new HeadlessTeamWebRtcBridge();
    this.#status = {
      phase: options.store.configured ? "idle" : "unconfigured",
      hostId: options.store.getIdentity()?.serverId ?? null,
      hostName: options.store.getIdentity()?.serverName ?? null,
      signalUrl: null,
      signalReady: false,
      message: "the remote host is not published",
    };
    this.#gateway = new TeamWebRtcHostGateway({
      // The gateway only speaks the bridge interface (events + connect/send/…), which the
      // headless bridge implements; the class type differs, so the cast is the seam.
      bridge: this.#bridge as unknown as TeamWebRtcBridge,
      store: options.store as never,
      appVersion: options.appVersion,
      transferDirectory: join(options.userData, "logs", "remote", "transfers"),
      verifyClientTicket: (ticket: string) =>
        options.account.verifyRemoteSessionTicket(ticket).pipe(toRemoteWorkflowError) as never,
      renewSignal: (hostId: string, failedSignalUrl?: string) =>
        options.account
          .issueRemoteHostTicket(hostId, failedSignalUrl === undefined ? {} : { failedSignalUrl })
          .pipe(toRemoteWorkflowError) as never,
      renewalRefused: (cause: unknown) => isFinalClientError(cause),
      onSignalRecoveryFailure: (error: Error, reason: string) => {
        this.#set({ phase: "error", signalReady: false, message: `Signal ${reason}: ${error.message}` });
      },
      onSignalLost: (lost: boolean) => {
        if (lost) this.#set({ signalReady: false, message: HOST_SIGNAL_RECONNECT_NOTE });
        else this.#set({ signalReady: true, phase: "online", message: "the phone can reach this host" });
      },
      pathChanged: () => undefined,
      unknownMemberConnected: () => undefined,
      closeSession: () => Effect.void,
    });

    this.#bridge.on("signalReady", () => {
      this.#set({ signalReady: true, phase: "online", message: "the phone can reach this host" });
    });
    this.#bridge.on("signalClosed", (_peerId: string, code: string, terminal: boolean) => {
      if (terminal) this.#set({ signalReady: false, phase: "error", message: `Signal closed (${code}).` });
      else this.#set({ signalReady: false, message: HOST_SIGNAL_RECONNECT_NOTE });
    });
    this.#bridge.on("error", (_peerId: string, code: string, message: string, terminal: boolean) => {
      if (terminal) this.#set({ phase: "error", signalReady: false, message: `${code}: ${message}` });
    });
  }

  status(): HeadlessRemoteStatus {
    return { ...this.#status };
  }

  /** Step 1: register this host with the account (idempotent, stores the machine token). */
  readonly register = Effect.fn("HeadlessRemoteHost.register")(function* (this: HeadlessRemoteHost) {
    const identity = this.#options.store.getIdentity();
    if (!identity) throw new Error("This host has no team identity yet.");
    const ownerMembershipId = this.#options.store.getOwnerMemberId();
    if (!ownerMembershipId) throw new Error("This host has no owner membership.");
    if (this.#options.account.getState().status !== "signed_in")
      throw new Error("The host cannot register while the account is signed out.");
    this.#set({ phase: "idle", hostId: identity.serverId, hostName: identity.serverName });
    yield* this.#options.account
      .registerRemoteHost({
        hostId: identity.serverId,
        name: identity.serverName,
        ownerMembershipId,
        devicePublicKey: identity.publicKey,
        automatic: true,
      })
      .pipe(Effect.mapError(toRemoteWorkflowError)) as never;
  }).bind(this);

  /**
   * Steps 1-3: register (when signed in), take a Signal ticket, connect and stay up.
   * Resolves once the Signal socket is ready; a closed socket keeps reconnecting inside
   * the gateway.
   */
  start(): Promise<void> {
    if (this.#starting) return this.#starting;
    this.#starting = this.#start().finally(() => {
      this.#starting = null;
    });
    return this.#starting;
  }

  async #start(): Promise<void> {
    const port = this.#options.localApiPort();
    if (port === null) throw new Error("The team API is not listening yet.");
    const identity = this.#options.store.getIdentity();
    if (!identity) throw new Error("This host has no team identity yet.");
    if (this.#options.account.getState().status !== "signed_in") {
      this.#set({ phase: "signed_out", message: "sign in to publish this host to the account" });
      throw new Error("The host cannot publish while the account is signed out.");
    }
    this.#set({ phase: "connecting", hostId: identity.serverId, hostName: identity.serverName });
    try {
      await Effect.runPromise(this.register());
      const ticket = await Effect.runPromise(
        this.#options.account
          .issueRemoteHostTicket(identity.serverId, {})
          .pipe(Effect.mapError(toRemoteWorkflowError)) as never,
      );
      this.#set({ signalUrl: ticket.signalUrl, phase: "connecting" });
      await Effect.runPromise(
        this.#gateway.start({
          hostId: identity.serverId,
          signalUrl: ticket.signalUrl,
          ticket: ticket.ticket,
          localApiPort: port,
        }) as never,
      );
    } catch (error) {
      this.#set({
        phase: "error",
        signalReady: false,
        message: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }

  async stop(): Promise<void> {
    await Effect.runPromise(this.#gateway.dispose() as never).catch(() => undefined);
    this.#set({ signalReady: false, signalUrl: null, phase: "idle", message: "the remote host stopped" });
  }

  #set(patch: Partial<HeadlessRemoteHostStatus>): void {
    Object.assign(this.#status, patch);
  }
}
