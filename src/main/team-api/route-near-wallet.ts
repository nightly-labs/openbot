import {
  type NearWalletStatus,
  parseNearAgentsInput,
  parseNearAllowPaymentInput,
  parseNearBudgetInput,
  parseNearDepositInput,
  parseNearDomainInput,
  parseNearRuleInput,
  parseNearWalletCreateInput,
} from "@openbot/contracts/ipc";
import { isOneOf } from "@openbot/contracts/runtime-values";
import {
  NEAR_WALLET_CAPABILITY,
  NEAR_WALLET_ROUTES,
  NEAR_WALLET_SIGNING_RETURNS,
} from "@openbot/contracts/team-protocol/near-wallet-v1";
import { sourceText } from "@openbot/i18n/source";
import { Effect } from "effect";
import { runCauseEffect } from "../../backend/effect-boundary";
import { NearMemberSigning } from "../near-wallet-service";
import type { TeamApiNearWallet } from "./dependencies";
import { HttpError } from "./http-error";
import type { RouteOutcome, TeamApiRequestContext } from "./request-context";
import { readJson, requireAdmin, stringField } from "./request-helpers";

const OWNER_ACTION_WAIT_MS = 60_000;
const STATUS_REFRESH_MS = 30_000;
const refreshedAt = new WeakMap<TeamApiNearWallet, number>();

function refreshAtMostEvery(wallet: TeamApiNearWallet, intervalMs: number): void {
  const now = Date.now();
  if ((refreshedAt.get(wallet) ?? 0) + intervalMs > now) return;
  refreshedAt.set(wallet, now);
  Effect.runFork(wallet.refresh());
}
const INVALID_REQUEST = "Invalid NEAR wallet request.";
const ROUTES: ReadonlySet<string> = new Set(Object.values(NEAR_WALLET_ROUTES));

function decoded<T>(parse: (value: unknown) => T | null, body: unknown): T {
  const value = parse(body);
  if (value === null) throw new HttpError(400, INVALID_REQUEST);
  return value;
}

function startOwnerAction(
  wallet: TeamApiNearWallet,
  action: Effect.Effect<NearWalletStatus, unknown>,
): Promise<NearWalletStatus> {
  if (wallet.status().signing) return Promise.reject(new HttpError(409, sourceText("error.connector.nearSigningBusy")));
  return new Promise((resolve) => {
    let settled = false;
    const finish = (status: NearWalletStatus) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(status);
    };
    const timer = setTimeout(() => finish(wallet.status()), OWNER_ACTION_WAIT_MS);
    const member: NearMemberSigning = { opened: () => finish(wallet.status()) };
    void Effect.runPromise(action.pipe(Effect.provideService(NearMemberSigning, member))).then(finish, () =>
      finish(wallet.status()),
    );
  });
}

export async function routeNearWallet(
  context: TeamApiRequestContext,
  wallet: TeamApiNearWallet | undefined,
): Promise<RouteOutcome> {
  const { method, url, capabilities, member, request, json } = context;
  if (method !== "POST" || !ROUTES.has(url.pathname)) return "unmatched";
  if (!wallet || !capabilities.has(NEAR_WALLET_CAPABILITY))
    throw new HttpError(400, sourceText("error.team.vaultUnsupported"));
  requireAdmin(member);
  const body = await readJson(request);
  const owner = async (action: Effect.Effect<NearWalletStatus, unknown>) =>
    json(200, await startOwnerAction(wallet, action));
  switch (url.pathname) {
    case NEAR_WALLET_ROUTES.create:
      return owner(wallet.createAndWait(decoded(parseNearWalletCreateInput, body)));
    case NEAR_WALLET_ROUTES.setBudget:
      return owner(wallet.setBudget(decoded(parseNearBudgetInput, body).dailyBudgetUsd));
    case NEAR_WALLET_ROUTES.setAgents:
      return json(200, await runCauseEffect(wallet.setAgents(decoded(parseNearAgentsInput, body))));
    case NEAR_WALLET_ROUTES.renewGrant:
      return owner(wallet.renewGrant());
    case NEAR_WALLET_ROUTES.freeze:
      return owner(wallet.freeze());
    case NEAR_WALLET_ROUTES.unfreeze:
      return owner(wallet.unfreeze());
    case NEAR_WALLET_ROUTES.saveRule:
      return owner(wallet.saveRule(decoded(parseNearRuleInput, body)));
    case NEAR_WALLET_ROUTES.removeRule:
      return owner(wallet.removeRule(decoded(parseNearDomainInput, body).domain));
    case NEAR_WALLET_ROUTES.allowPayment:
      return owner(wallet.allowPayment(decoded(parseNearAllowPaymentInput, body)));
    case NEAR_WALLET_ROUTES.checkBackup:
      return owner(wallet.checkBackup());
    case NEAR_WALLET_ROUTES.deposit:
      try {
        return json(200, await runCauseEffect(wallet.deposit(decoded(parseNearDepositInput, body))));
      } catch (error) {
        if (error instanceof HttpError) throw error;
        throw new HttpError(400, error instanceof Error ? error.message : INVALID_REQUEST);
      }
    case NEAR_WALLET_ROUTES.cancelSigning:
      return json(200, wallet.cancelSigning());
    case NEAR_WALLET_ROUTES.disconnect:
      return json(200, await runCauseEffect(wallet.disconnect()));
    case NEAR_WALLET_ROUTES.signingPage: {
      const returnTo = stringField(body, "returnTo", false, 8);
      if (!isOneOf(NEAR_WALLET_SIGNING_RETURNS, returnTo)) throw new HttpError(400, INVALID_REQUEST);
      return json(200, { page: wallet.signingPage(returnTo) });
    }
    case NEAR_WALLET_ROUTES.signature:
      return json(200, {
        accepted: wallet.receiveSignature(
          stringField(body, "nonce", false, 128),
          stringField(body, "data", false, 16_384),
        ),
      });
    default:
      refreshAtMostEvery(wallet, STATUS_REFRESH_MS);
      return json(200, wallet.status());
  }
}
