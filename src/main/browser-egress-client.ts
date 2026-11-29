import { connect, isIP, type Socket } from "node:net";
import type { BrowserEgressRefusal } from "@openbot/contracts/team-protocol/browser-egress-v1";
import { Effect } from "effect";
import { isPublicAddress, systemAddressLookup } from "../backend/network-address";
import { type BrowserEgressBridge, BrowserEgressMux, type BrowserEgressRequest } from "./browser-egress-mux";

const CONNECT_TIMEOUT_MS = 20_000;
const REOPEN_FIRST_DELAY_MS = 1_000;
const REOPEN_MAX_DELAY_MS = 60_000;
const STABLE_CHANNEL_MS = 30_000;

interface Reopen {
  delayMs: number;
  timer: ReturnType<typeof setTimeout> | null;
}

interface BrowserEgressServers {
  serverIds(): readonly string[];
  browserEgressWanted(serverId: string): boolean;
}

export class BrowserEgressClient {
  readonly #bridge: BrowserEgressBridge;
  readonly #servers: BrowserEgressServers;
  readonly #requested = new Set<string>();
  readonly #muxes = new Map<string, BrowserEgressMux>();
  readonly #openedAt = new Map<string, number>();
  readonly #reopens = new Map<string, Reopen>();
  #disposed = false;

  constructor(bridge: BrowserEgressBridge, servers: BrowserEgressServers) {
    this.#bridge = bridge;
    this.#servers = servers;
    bridge.on("egressOpen", this.#onOpen);
    bridge.on("egressClosed", this.#onClosed);
    bridge.on("egressData", this.#onData);
    bridge.on("disconnected", this.#onClosed);
  }

  readonly reconcile = (): void => {
    const wanted = new Set(this.#servers.serverIds().filter((serverId) => this.#servers.browserEgressWanted(serverId)));
    for (const serverId of wanted) {
      if (this.#requested.has(serverId)) continue;
      this.#requested.add(serverId);
      void Effect.runPromise(this.#bridge.openEgress(serverId)).catch(() => {
        this.#requested.delete(serverId);
        this.#scheduleReopen(serverId);
      });
    }
    for (const serverId of [...this.#requested]) {
      if (wanted.has(serverId)) continue;
      this.#stop(serverId);
      void Effect.runPromise(this.#bridge.closeEgress(serverId)).catch(() => undefined);
    }
    for (const serverId of [...this.#reopens.keys()]) if (!wanted.has(serverId)) this.#cancelReopen(serverId);
  };

  dispose(): void {
    this.#bridge.off("egressOpen", this.#onOpen);
    this.#bridge.off("egressClosed", this.#onClosed);
    this.#bridge.off("egressData", this.#onData);
    this.#bridge.off("disconnected", this.#onClosed);
    this.#disposed = true;
    for (const serverId of [...this.#requested]) this.#stop(serverId);
    for (const serverId of [...this.#reopens.keys()]) this.#cancelReopen(serverId);
  }

  readonly #onOpen = (peerId: string): void => {
    if (!this.#requested.has(peerId)) return;
    this.#muxes.get(peerId)?.close();
    this.#openedAt.set(peerId, Date.now());
    const mux: BrowserEgressMux = new BrowserEgressMux({
      send: (frame) => Effect.runPromise(this.#bridge.sendEgress(peerId, frame)),
      onRequest: openSite,
      onFailure: () => {
        if (this.#muxes.get(peerId) !== mux) return;
        this.#stop(peerId);
        void Effect.runPromise(this.#bridge.closeEgress(peerId)).catch(() => undefined);
        this.#scheduleReopen(peerId);
      },
    });
    this.#muxes.set(peerId, mux);
  };

  readonly #onClosed = (peerId: string): void => {
    if (!this.#requested.has(peerId)) return;
    this.#stop(peerId);
    this.#scheduleReopen(peerId);
  };

  readonly #onData = (peerId: string, data: string | ArrayBuffer): void => {
    this.#muxes.get(peerId)?.receive(data);
  };

  #stop(serverId: string): void {
    this.#requested.delete(serverId);
    this.#muxes.get(serverId)?.close();
    this.#muxes.delete(serverId);
  }

  #scheduleReopen(serverId: string): void {
    if (this.#disposed) return;
    const openedAt = this.#openedAt.get(serverId);
    this.#openedAt.delete(serverId);
    const previous = this.#reopens.get(serverId);
    if (previous?.timer) clearTimeout(previous.timer);
    const stable = openedAt !== undefined && Date.now() - openedAt >= STABLE_CHANNEL_MS;
    const delayMs =
      previous === undefined || stable ? REOPEN_FIRST_DELAY_MS : Math.min(previous.delayMs * 2, REOPEN_MAX_DELAY_MS);
    const reopen: Reopen = { delayMs, timer: null };
    reopen.timer = setTimeout(() => {
      reopen.timer = null;
      this.reconcile();
    }, delayMs);
    reopen.timer.unref?.();
    this.#reopens.set(serverId, reopen);
  }

  #cancelReopen(serverId: string): void {
    const reopen = this.#reopens.get(serverId);
    if (reopen?.timer) clearTimeout(reopen.timer);
    this.#reopens.delete(serverId);
    this.#openedAt.delete(serverId);
  }
}

function openSite({ stream, host, port }: BrowserEgressRequest): void {
  const attempt = new AbortController();
  const stop = () => attempt.abort();
  stream.once("close", stop);
  connectPublic(host, port, attempt.signal).then(
    (site) => {
      stream.off("close", stop);
      if (stream.destroyed) return site.destroy();
      site.once("close", () => stream.destroy());
      stream.once("close", () => site.destroy());
      site.on("error", () => site.destroy());
      stream.on("error", () => stream.destroy());
      stream.opened().then(
        () => {
          site.pipe(stream);
          stream.pipe(site);
        },
        () => site.destroy(),
      );
    },
    (error: unknown) => stream.refuse(error instanceof SiteRefused ? error.reason : "connect"),
  );
}

class SiteRefused extends Error {
  readonly reason: BrowserEgressRefusal;

  constructor(reason: BrowserEgressRefusal) {
    super("The site connection did not open.");
    this.reason = reason;
  }
}

async function connectPublic(host: string, port: number, signal: AbortSignal): Promise<Socket> {
  const bare = host.startsWith("[") && host.endsWith("]") ? host.slice(1, -1) : host;
  let addresses: readonly string[];
  if (isIP(bare)) addresses = [bare];
  else {
    try {
      addresses = await Effect.runPromise(systemAddressLookup(bare));
    } catch {
      throw new SiteRefused("lookup");
    }
  }
  const address = addresses.find(isPublicAddress);
  if (address === undefined) throw new SiteRefused("address");
  if (signal.aborted) throw new SiteRefused("connect");
  return new Promise<Socket>((resolve, reject) => {
    const socket = connect({ host: address, port });
    const fail = () => {
      clearTimeout(timer);
      signal.removeEventListener("abort", fail);
      socket.destroy();
      reject(new SiteRefused("connect"));
    };
    const timer = setTimeout(fail, CONNECT_TIMEOUT_MS);
    signal.addEventListener("abort", fail, { once: true });
    socket.once("error", fail);
    socket.once("connect", () => {
      clearTimeout(timer);
      signal.removeEventListener("abort", fail);
      socket.off("error", fail);
      resolve(socket);
    });
  });
}
