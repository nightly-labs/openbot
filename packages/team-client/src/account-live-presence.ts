import type { AccountLivePresence } from "@openbot/contracts/account-live";
import { type ClientTimer, clientRuntime } from "./client-runtime";

export const HOST_PRESENCE_ONLINE_SPREAD_MS = 1_000;
export const HOST_PRESENCE_OFFLINE_RETRY_MS = 5 * 60_000;

export interface HostPresenceTargets {
  readonly known: (hostId: string) => boolean;
  readonly offline: (hostId: string) => void;
  readonly online: (hostId: string) => void;
  readonly cleared: (hostId: string) => void;
}

export interface HostPresenceRouter {
  accept(presence: AccountLivePresence): void;
  lost(): void;
  stop(): void;
}

export function createHostPresenceRouter(
  targets: HostPresenceTargets,
  random: () => number = Math.random,
): HostPresenceRouter {
  const pendingOnline = new Map<string, ClientTimer>();
  const offlineHosts = new Set<string>();
  let stopped = false;

  const cancelOnline = (hostId: string) => {
    const timer = pendingOnline.get(hostId);
    if (timer === undefined) return;
    clientRuntime.clearTimeout(timer);
    pendingOnline.delete(hostId);
  };

  return {
    accept(presence) {
      if (stopped || !targets.known(presence.host)) return;
      const { host } = presence;
      cancelOnline(host);
      if (!presence.online) {
        offlineHosts.add(host);
        targets.offline(host);
        return;
      }
      offlineHosts.delete(host);
      pendingOnline.set(
        host,
        clientRuntime.setTimeout(
          () => {
            pendingOnline.delete(host);
            if (!stopped && targets.known(host)) targets.online(host);
          },
          Math.floor(random() * HOST_PRESENCE_ONLINE_SPREAD_MS),
        ),
      );
    },
    lost() {
      if (stopped) return;
      const hosts = [...offlineHosts];
      offlineHosts.clear();
      for (const host of hosts) if (targets.known(host)) targets.cleared(host);
    },
    stop() {
      stopped = true;
      offlineHosts.clear();
      for (const timer of pendingOnline.values()) clientRuntime.clearTimeout(timer);
      pendingOnline.clear();
    },
  };
}
