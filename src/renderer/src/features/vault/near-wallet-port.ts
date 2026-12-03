import {
  LOCAL_SERVER_ID,
  type NearWalletDesktopApi,
  type NearWalletStatus,
  type ServerSummary,
} from "@openbot/contracts/ipc";

const serverApis = new Map<string, NearWalletDesktopApi>();

export function serverNearWalletApi(serverId: string): NearWalletDesktopApi {
  const known = serverApis.get(serverId);
  if (known) return known;
  const api = serverApiFor(serverId);
  serverApis.set(serverId, api);
  return api;
}

function serverApiFor(serverId: string): NearWalletDesktopApi {
  const near = () => window.openbot.nearWallet;
  const listeners = new Set<(status: NearWalletStatus) => void>();
  let stop: (() => void) | null = null;
  return {
    status: () => near().status(serverId),
    create: (input) => near().create(input, serverId),
    setBudget: (input) => near().setBudget(input, serverId),
    setAgents: (input) => near().setAgents(input, serverId),
    renewGrant: () => near().renewGrant(serverId),
    freeze: () => near().freeze(serverId),
    unfreeze: () => near().unfreeze(serverId),
    deposit: (input) => near().deposit(input, serverId),
    saveRule: (input) => near().saveRule(input, serverId),
    removeRule: (input) => near().removeRule(input, serverId),
    allowPayment: (input) => near().allowPayment(input, serverId),
    openSigning: () => near().openSigning(serverId),
    cancelSigning: () => near().cancelSigning(serverId),
    checkBackup: () => near().checkBackup(serverId),
    disconnect: () => near().disconnect(serverId),
    onChanged: (listener: (status: NearWalletStatus) => void) => {
      if (serverId === LOCAL_SERVER_ID) return near().onChanged(listener);
      listeners.add(listener);
      stop ??= watchHost();
      return () => {
        listeners.delete(listener);
        if (listeners.size > 0) return;
        stop?.();
        stop = null;
      };
    },
  };

  function watchHost(): () => void {
    let generation = 0;
    const read = () => {
      const current = ++generation;
      near()
        .status(serverId)
        .then(
          (status) => {
            if (current !== generation) return;
            for (const listener of [...listeners]) listener(status);
          },
          () => undefined,
        );
    };
    const unsubscribe = window.openbot.agent.onScopedEvent((scoped) => {
      if (scoped.serverId === serverId && scoped.event.type === "near-wallet-changed") read();
    });
    const isOnline = (servers: readonly ServerSummary[]) =>
      servers.some((server) => server.id === serverId && server.state === "online");
    let online: boolean | null = null;
    void window.openbot.servers.list().then(
      (servers) => {
        online ??= isOnline(servers);
      },
      () => undefined,
    );
    const reconnect = window.openbot.servers.onEvent((servers) => {
      const now = isOnline(servers);
      if (now && online === false) read();
      online = now;
    });
    return () => {
      unsubscribe();
      reconnect();
    };
  }
}
