import type { AccountLivePresence } from "@openbot/contracts/account-live";

export const HOST_PRESENCE_ONLINE_SPREAD_MS = 1_000;
export const HOST_PRESENCE_OFFLINE_RETRY_MS = 5 * 60_000;

export interface HostPresenceTargets {
  readonly known: (hostId: string) => boolean;
  readonly offline: (hostId: string) => void;
  readonly online: (hostId: string) => void;
}

export interface HostPresenceRouter {
  accept(presence: AccountLivePresence): void;
  stop(): void;
}

export function createHostPresenceRouter(
  targets: HostPresenceTargets,
  random: () => number = Math.random,
): HostPresenceRouter {
  const pendingOnline = new Map<string, ReturnType<typeof setTimeout>>();
  let stopped = false;

  const cancelOnline = (hostId: string) => {
    const timer = pendingOnline.get(hostId);
    if (timer === undefined) return;
    clearTimeout(timer);
    pendingOnline.delete(hostId);
  };

  return {
    accept(presence) {
      if (stopped || !targets.known(presence.host)) return;
      const { host } = presence;
      cancelOnline(host);
      if (!presence.online) {
        targets.offline(host);
        return;
      }
      pendingOnline.set(
        host,
        setTimeout(
          () => {
            pendingOnline.delete(host);
            if (!stopped && targets.known(host)) targets.online(host);
          },
          Math.floor(random() * HOST_PRESENCE_ONLINE_SPREAD_MS),
        ),
      );
    },
    stop() {
      stopped = true;
      for (const timer of pendingOnline.values()) clearTimeout(timer);
      pendingOnline.clear();
    },
  };
}
