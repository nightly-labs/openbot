import {
  type NearDepositAddress,
  type NearWalletDesktopApi,
  type NearWalletStatus,
  parseNearDepositAddress,
  parseNearWalletStatus,
} from "@openbot/contracts/ipc";
import { isDynamicRecord } from "@openbot/contracts/runtime-values";
import {
  decodeNearWalletSigningPage,
  isNearWalletSigningPage,
  NEAR_WALLET_ROUTES,
  NEAR_WALLET_SIGNING_ORIGIN,
} from "@openbot/contracts/team-protocol/near-wallet-v1";
import {
  decodeWebNearSignature,
  encodeWebNearSignatureMark,
  WEB_NEAR_SIGNATURE_CHANNEL,
  WEB_NEAR_SIGNATURE_TTL_MS,
  webNearSignatureKey,
  webNearSignatureReceipt,
} from "@openbot/contracts/web-near-signature";
import { sourceText } from "@openbot/i18n/source";
import type { TeamApiRequest } from "@openbot/team-client/team-api-requests";
import { currentText } from "@openbot/ui/text";
import type { WebWorkspace } from "./web-client-context";

type NearWalletRoute = (typeof NEAR_WALLET_ROUTES)[keyof typeof NEAR_WALLET_ROUTES];

function decodeStatus(value: unknown): NearWalletStatus {
  const status = parseNearWalletStatus(value);
  if (!status) throw new Error("Invalid NEAR wallet status.");
  return status;
}

function decodeDepositAddress(value: unknown): NearDepositAddress {
  const address = parseNearDepositAddress(value);
  if (!address) throw new Error("Invalid NEAR deposit address.");
  return address;
}

function decodeAccepted(value: unknown): boolean {
  return isDynamicRecord(value) && value.accepted === true;
}

function withStorage(action: (storage: Storage) => void): void {
  try {
    action(localStorage);
  } catch {}
}

function blankTab(): Window | null {
  const tab = window.open("about:blank", "_blank");
  if (tab) tab.opener = null;
  return tab;
}

export function webNearWalletApi(
  request: () => TeamApiRequest,
  onHostEvent: WebWorkspace["onHostEvent"],
): NearWalletDesktopApi {
  const pending = new Map<string, number>();
  const listeners = new Set<(status: NearWalletStatus) => void>();
  let stopEvents: (() => void) | null = null;
  let channel: BroadcastChannel | null = null;
  const post = <T>(path: NearWalletRoute, decode: (value: unknown) => T, body: Parameters<TeamApiRequest>[3] = {}) =>
    request()("POST", path, decode, body);

  const watchHost = () => {
    let generation = 0;
    return onHostEvent((event) => {
      if (event.type !== "near-wallet-changed") return;
      const current = ++generation;
      post(NEAR_WALLET_ROUTES.status, decodeStatus).then(
        (status) => {
          if (current !== generation) return;
          for (const listener of [...listeners]) listener(status);
        },
        () => undefined,
      );
    });
  };
  const forget = (nonce: string) => {
    pending.delete(nonce);
    withStorage((storage) => storage.removeItem(webNearSignatureKey(nonce)));
    if (pending.size > 0) return;
    channel?.close();
    channel = null;
  };
  const receive = (event: MessageEvent) => {
    const signature = decodeWebNearSignature(event.data);
    const expiresAt = signature ? pending.get(signature.nonce) : undefined;
    if (!signature || expiresAt === undefined) return;
    pending.delete(signature.nonce);
    if (expiresAt < Date.now()) {
      forget(signature.nonce);
      return;
    }
    void post(NEAR_WALLET_ROUTES.signature, decodeAccepted, { ...signature })
      .then(
        (accepted) => {
          if (accepted) channel?.postMessage(webNearSignatureReceipt(signature.nonce));
        },
        () => undefined,
      )
      .finally(() => forget(signature.nonce));
  };
  const remember = (nonce: string) => {
    const now = Date.now();
    for (const [known, expiresAt] of pending) if (expiresAt < now) forget(known);
    withStorage((storage) => storage.setItem(webNearSignatureKey(nonce), encodeWebNearSignatureMark(now)));
    pending.set(nonce, now + WEB_NEAR_SIGNATURE_TTL_MS);
    if (channel) return;
    channel = new BroadcastChannel(WEB_NEAR_SIGNATURE_CHANNEL);
    channel.onmessage = receive;
  };
  const openSigning = async (tab: Window | null) => {
    if (!tab) throw new Error(currentText().t("browser.popupBlocked.title"));
    try {
      const page = await post(NEAR_WALLET_ROUTES.signingPage, decodeNearWalletSigningPage, { returnTo: "web" });
      if (!page) {
        tab.close();
        return;
      }
      if (!isNearWalletSigningPage(page.url, [NEAR_WALLET_SIGNING_ORIGIN, window.location.origin]))
        throw new Error(sourceText("error.team.connectorPageRefused"));
      remember(page.nonce);
      tab.location.href = page.url;
    } catch (error) {
      tab.close();
      throw error;
    }
  };
  const ownerAction = async (path: NearWalletRoute, body: Parameters<TeamApiRequest>[3] = {}) => {
    const tab = blankTab();
    try {
      const status = await post(path, decodeStatus, body);
      if (status.signing && tab) await openSigning(tab);
      else tab?.close();
      return status;
    } catch (error) {
      tab?.close();
      throw error;
    }
  };

  return {
    status: () => post(NEAR_WALLET_ROUTES.status, decodeStatus),
    create: (input) => ownerAction(NEAR_WALLET_ROUTES.create, { ...input }),
    setBudget: (input) => ownerAction(NEAR_WALLET_ROUTES.setBudget, { ...input }),
    setAgents: (input) => post(NEAR_WALLET_ROUTES.setAgents, decodeStatus, { ...input }),
    renewGrant: () => ownerAction(NEAR_WALLET_ROUTES.renewGrant),
    freeze: () => ownerAction(NEAR_WALLET_ROUTES.freeze),
    unfreeze: () => ownerAction(NEAR_WALLET_ROUTES.unfreeze),
    deposit: (input) => post(NEAR_WALLET_ROUTES.deposit, decodeDepositAddress, { ...input }),
    saveRule: (input) => ownerAction(NEAR_WALLET_ROUTES.saveRule, { ...input }),
    removeRule: (input) => ownerAction(NEAR_WALLET_ROUTES.removeRule, { ...input }),
    allowPayment: (input) => ownerAction(NEAR_WALLET_ROUTES.allowPayment, { ...input }),
    openSigning: () => openSigning(blankTab()),
    cancelSigning: () => post(NEAR_WALLET_ROUTES.cancelSigning, decodeStatus),
    checkBackup: () => ownerAction(NEAR_WALLET_ROUTES.checkBackup),
    disconnect: () => post(NEAR_WALLET_ROUTES.disconnect, decodeStatus),
    onChanged: (listener) => {
      listeners.add(listener);
      stopEvents ??= watchHost();
      return () => {
        listeners.delete(listener);
        if (listeners.size > 0) return;
        stopEvents?.();
        stopEvents = null;
      };
    },
  };
}
