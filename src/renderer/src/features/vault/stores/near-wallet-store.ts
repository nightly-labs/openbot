import {
  LOCAL_SERVER_ID,
  type NearWalletDesktopApi,
  type NearWalletStatus,
  NO_NEAR_WALLET,
} from "@openbot/contracts/ipc";
import type { NearWalletActions } from "@openbot/ui/features/vault/VaultNearWallet";
import { createStore } from "solid-js";
import { serverNearWalletApi } from "../near-wallet-port";

export function createNearWalletStore(api: () => NearWalletDesktopApi = () => serverNearWalletApi(LOCAL_SERVER_ID)) {
  const [state, setState] = createStore<{ status: NearWalletStatus }>({ status: structuredClone(NO_NEAR_WALLET) });
  let request = 0;

  const show = (status: NearWalletStatus) => {
    request++;
    setState((draft) => {
      draft.status = status;
    });
    return status;
  };

  const actions: NearWalletActions = {
    create: async (input) => show(await api().create(input)),
    setBudget: async (dailyBudgetUsd) => show(await api().setBudget({ dailyBudgetUsd })),
    setAgents: async (input) => show(await api().setAgents(input)),
    renewGrant: async () => show(await api().renewGrant()),
    freeze: async () => show(await api().freeze()),
    unfreeze: async () => show(await api().unfreeze()),
    deposit: (assetId) => api().deposit({ assetId }),
    saveRule: async (input) => show(await api().saveRule(input)),
    removeRule: async (domain) => show(await api().removeRule({ domain })),
    allowPayment: async (input) => show(await api().allowPayment(input)),
    openSigning: () => api().openSigning(),
    cancelSigning: async () => show(await api().cancelSigning()),
    checkBackup: async () => show(await api().checkBackup()),
    disconnect: async () => show(await api().disconnect()),
  };

  return {
    state,
    actions,
    refresh: async (wallet = api()) => {
      const current = ++request;
      const status = await wallet.status();
      if (current === request) show(status);
    },
    subscribe: (wallet = api()) => wallet.onChanged(show),
    reset: () => show(structuredClone(NO_NEAR_WALLET)),
  };
}

export type NearWalletStore = ReturnType<typeof createNearWalletStore>;
