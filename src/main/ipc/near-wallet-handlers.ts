import {
  type NearAgentsInput,
  type NearAllowPaymentInput,
  type NearDepositAddress,
  type NearDepositInput,
  type NearRuleInput,
  type NearWalletCreateInput,
  type NearWalletStatus,
  parseNearAgentsInput,
  parseNearAllowPaymentInput,
  parseNearBudgetInput,
  parseNearDepositAddress,
  parseNearDepositInput,
  parseNearDomainInput,
  parseNearRuleInput,
  parseNearWalletCreateInput,
  parseNearWalletStatus,
} from "@openbot/contracts/ipc";
import type { TeamCurrentCapability } from "@openbot/contracts/team-protocol/current";
import {
  decodeNearWalletSigningPage,
  isNearWalletSigningPage,
  NEAR_WALLET_CAPABILITY,
  NEAR_WALLET_ROUTES,
  type NearWalletSigningReturn,
} from "@openbot/contracts/team-protocol/near-wallet-v1";
import { sourceText } from "@openbot/i18n/source";
import { createOpenBotLogger, toLogValue } from "@openbot/logging";
import { Effect } from "effect";
import { runCauseEffect } from "../../backend/effect-boundary";
import type { NearWalletService } from "../near-wallet-service";
import type { RelayedNearSignatures } from "../relayed-near-signatures";
import type { ResponseDecoder } from "../remote-host-decoding";
import type { RemoteRequestInit } from "../remote-server-client";
import type { RemoteWorkflowError } from "../remote-service-effects";
import type { IpcGroupHandlers } from "./define-ipc-group";
import { scopedHandler, scopedQueryHandler } from "./scoped-handler";

const OWNER_ACTION_TIMEOUT_MS = 75_000;
const logger = createOpenBotLogger("near-wallet");

type NearWalletBody =
  | NearWalletCreateInput
  | NearAgentsInput
  | NearDepositInput
  | NearRuleInput
  | NearAllowPaymentInput
  | { dailyBudgetUsd: string }
  | { domain: string }
  | { returnTo: NearWalletSigningReturn }
  | Record<string, never>;

type NearWalletRoute = (typeof NEAR_WALLET_ROUTES)[keyof typeof NEAR_WALLET_ROUTES];

export interface NearWalletIpcDependencies {
  nearWallet: Pick<
    NearWalletService,
    | "status"
    | "refresh"
    | "create"
    | "setBudget"
    | "setAgents"
    | "renewGrant"
    | "freeze"
    | "unfreeze"
    | "deposit"
    | "saveRule"
    | "removeRule"
    | "allowPayment"
    | "openSigning"
    | "cancelSigning"
    | "checkBackup"
    | "disconnect"
  >;
  remoteServers: {
    supportsCapability(serverId: string, capability: TeamCurrentCapability): boolean;
    request<T>(
      serverId: string,
      path: string,
      decoder: ResponseDecoder<T>,
      init?: RemoteRequestInit,
    ): Effect.Effect<T, RemoteWorkflowError>;
  };
  relayedSignatures: Pick<RelayedNearSignatures, "remember">;
  signingPageOrigin: string;
  openExternal: (url: string) => Promise<void>;
}

function required<Payload>(parse: (value: unknown) => Payload | null, name: string): (value: unknown) => Payload {
  return (value) => {
    const payload = parse(value);
    if (payload === null) throw new Error(`Invalid NEAR wallet ${name}.`);
    return payload;
  };
}

const hostStatus: ResponseDecoder<NearWalletStatus> = required(parseNearWalletStatus, "status");
const hostDepositAddress: ResponseDecoder<NearDepositAddress> = required(parseNearDepositAddress, "deposit address");

export function nearWalletIpcHandlers({
  nearWallet,
  remoteServers,
  relayedSignatures,
  signingPageOrigin,
  openExternal,
}: NearWalletIpcDependencies): Pick<IpcGroupHandlers, "nearWallet"> {
  const post = <T>(
    serverId: string,
    route: NearWalletRoute,
    decode: ResponseDecoder<T>,
    body: NearWalletBody = {},
    timeoutMs?: number,
  ): Promise<T> => {
    if (!remoteServers.supportsCapability(serverId, NEAR_WALLET_CAPABILITY))
      return Promise.reject(new Error(sourceText("error.team.vaultUnsupported")));
    return runCauseEffect(
      remoteServers.request(serverId, route, decode, {
        method: "POST",
        body,
        ...(timeoutMs === undefined ? {} : { timeoutMs }),
      }),
    );
  };
  const openHostSigning = async (serverId: string): Promise<void> => {
    const page = await post(serverId, NEAR_WALLET_ROUTES.signingPage, decodeNearWalletSigningPage, {
      returnTo: "app",
    });
    if (!page) return;
    if (!isNearWalletSigningPage(page.url, [signingPageOrigin]))
      throw new Error(sourceText("error.team.connectorPageRefused"));
    relayedSignatures.remember(page.nonce, serverId);
    await openExternal(page.url);
  };
  const ownerAction = async (serverId: string, route: NearWalletRoute, body: NearWalletBody = {}) => {
    const status = await post(serverId, route, hostStatus, body, OWNER_ACTION_TIMEOUT_MS);
    if (status.signing)
      await openHostSigning(serverId).catch((error: unknown) =>
        logger.warn("The signing page of a joined server's NEAR wallet could not be opened.", {
          cause: toLogValue(error),
        }),
      );
    return status;
  };

  return {
    nearWallet: {
      status: scopedQueryHandler({
        local: () => {
          Effect.runFork(nearWallet.refresh());
          return nearWallet.status();
        },
        remote: (serverId) => post(serverId, NEAR_WALLET_ROUTES.status, hostStatus),
      }),
      create: scopedHandler(required(parseNearWalletCreateInput, "setup"), {
        local: (input) => runCauseEffect(nearWallet.create(input)),
        remote: (input, serverId) => ownerAction(serverId, NEAR_WALLET_ROUTES.create, input),
      }),
      setBudget: scopedHandler(required(parseNearBudgetInput, "budget"), {
        local: ({ dailyBudgetUsd }) => runCauseEffect(nearWallet.setBudget(dailyBudgetUsd)),
        remote: (input, serverId) => ownerAction(serverId, NEAR_WALLET_ROUTES.setBudget, input),
      }),
      setAgents: scopedHandler(required(parseNearAgentsInput, "agent list"), {
        local: (input) => runCauseEffect(nearWallet.setAgents(input)),
        remote: (input, serverId) => post(serverId, NEAR_WALLET_ROUTES.setAgents, hostStatus, input),
      }),
      renewGrant: scopedQueryHandler({
        local: () => runCauseEffect(nearWallet.renewGrant()),
        remote: (serverId) => ownerAction(serverId, NEAR_WALLET_ROUTES.renewGrant),
      }),
      freeze: scopedQueryHandler({
        local: () => runCauseEffect(nearWallet.freeze()),
        remote: (serverId) => ownerAction(serverId, NEAR_WALLET_ROUTES.freeze),
      }),
      unfreeze: scopedQueryHandler({
        local: () => runCauseEffect(nearWallet.unfreeze()),
        remote: (serverId) => ownerAction(serverId, NEAR_WALLET_ROUTES.unfreeze),
      }),
      deposit: scopedHandler(required(parseNearDepositInput, "deposit"), {
        local: (input) => runCauseEffect(nearWallet.deposit(input)),
        remote: (input, serverId) =>
          post(serverId, NEAR_WALLET_ROUTES.deposit, hostDepositAddress, input, OWNER_ACTION_TIMEOUT_MS),
      }),
      saveRule: scopedHandler(required(parseNearRuleInput, "rule"), {
        local: (input) => runCauseEffect(nearWallet.saveRule(input)),
        remote: (input, serverId) => ownerAction(serverId, NEAR_WALLET_ROUTES.saveRule, input),
      }),
      removeRule: scopedHandler(required(parseNearDomainInput, "domain"), {
        local: ({ domain }) => runCauseEffect(nearWallet.removeRule(domain)),
        remote: (input, serverId) => ownerAction(serverId, NEAR_WALLET_ROUTES.removeRule, input),
      }),
      allowPayment: scopedHandler(required(parseNearAllowPaymentInput, "payment"), {
        local: (input) => runCauseEffect(nearWallet.allowPayment(input)),
        remote: (input, serverId) => ownerAction(serverId, NEAR_WALLET_ROUTES.allowPayment, input),
      }),
      openSigning: scopedQueryHandler({
        local: () => runCauseEffect(nearWallet.openSigning()),
        remote: (serverId) => openHostSigning(serverId),
      }),
      cancelSigning: scopedQueryHandler({
        local: () => nearWallet.cancelSigning(),
        remote: (serverId) => post(serverId, NEAR_WALLET_ROUTES.cancelSigning, hostStatus),
      }),
      checkBackup: scopedQueryHandler({
        local: () => runCauseEffect(nearWallet.checkBackup()),
        remote: (serverId) => ownerAction(serverId, NEAR_WALLET_ROUTES.checkBackup),
      }),
      disconnect: scopedQueryHandler({
        local: () => runCauseEffect(nearWallet.disconnect()),
        remote: (serverId) => post(serverId, NEAR_WALLET_ROUTES.disconnect, hostStatus),
      }),
    },
  };
}
