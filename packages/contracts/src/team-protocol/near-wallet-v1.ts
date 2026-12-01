import { isDynamicRecord } from "../runtime-values";
import {
  type AdminDecoder,
  adminRoute,
  boolean,
  count,
  empty,
  fields,
  identifier,
  list,
  nullable,
  type OptionalRouteCodec,
  oneOf,
  string,
} from "./admin-wire";

export const NEAR_WALLET_CAPABILITY = "near-wallet-v1";

export const NEAR_WALLET_ROUTES = {
  status: "/v1/admin/near-wallet/v1/status",
  create: "/v1/admin/near-wallet/v1/create",
  setBudget: "/v1/admin/near-wallet/v1/set-budget",
  setAgents: "/v1/admin/near-wallet/v1/set-agents",
  renewGrant: "/v1/admin/near-wallet/v1/renew-grant",
  freeze: "/v1/admin/near-wallet/v1/freeze",
  unfreeze: "/v1/admin/near-wallet/v1/unfreeze",
  deposit: "/v1/admin/near-wallet/v1/deposit",
  saveRule: "/v1/admin/near-wallet/v1/save-rule",
  removeRule: "/v1/admin/near-wallet/v1/remove-rule",
  allowPayment: "/v1/admin/near-wallet/v1/allow-payment",
  cancelSigning: "/v1/admin/near-wallet/v1/cancel-signing",
  checkBackup: "/v1/admin/near-wallet/v1/check-backup",
  disconnect: "/v1/admin/near-wallet/v1/disconnect",
  signingPage: "/v1/admin/near-wallet/v1/signing-page",
  signature: "/v1/admin/near-wallet/v1/signature",
} as const;

export const NEAR_WALLET_SIGNING_RETURNS = ["app", "web"] as const;
export type NearWalletSigningReturn = (typeof NEAR_WALLET_SIGNING_RETURNS)[number];

export interface NearWalletSigningPage {
  url: string;
  nonce: string;
}

export type NearWalletEvent = { type: "near-wallet-changed" };

export function nearWalletEvent(value: unknown): NearWalletEvent | null {
  if (!isDynamicRecord(value) || value.type !== "near-wallet-changed") return null;
  return { type: "near-wallet-changed" };
}

const usd: AdminDecoder = (value) => {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) throw new Error("Invalid admin amount.");
  return value;
};
const short = string(32);
const asset = string(160);
const amount = string(80);
const recipient = string(128);
const requestId = string(128);
const domain = string(253);
const agentIds = list(identifier, 1_000);
const recipients = list(recipient, 8);
const ownerAction = oneOf(
  "register",
  "create",
  "grant",
  "budget",
  "freeze",
  "unfreeze",
  "auto-pay",
  "manual-pay",
  "approve-payment",
  "check-backup",
);

const account = fields({
  accountId: recipient,
  ownerApproval: boolean,
  dailyBudgetUsd: nullable(short),
  spentTodayUsd: nullable(short),
  policyChangeAvailableAt: nullable(short),
  grantExpiresAt: nullable(short),
});
const balance = fields({ assetId: asset, symbol: asset, amount, usd: nullable(short) });
const depositAsset = fields({ assetId: asset, symbol: asset, blockchain: asset });
const rule = fields({ domain, recipients, dailyUsd: usd, spentTodayUsd: usd });
const payment = fields({
  requestId,
  threadId: identifier,
  agentId: identifier,
  domain,
  recipient,
  amount,
  symbol: asset,
  amountUsd: nullable(usd),
  reason: string(500),
  overLimit: boolean,
});
const status = fields({
  state: oneOf("signed-out", "no-wallet", "ready", "frozen"),
  account: nullable(account),
  balances: list(balance, 1_024),
  depositAssets: list(depositAsset, 1_024),
  allAgents: boolean,
  agentIds,
  rules: list(rule, 64),
  payments: list(payment, 64),
  signing: nullable(fields({ action: ownerAction, requestId: nullable(requestId) })),
  ownerBackup: nullable(fields({ state: nullable(oneOf("synced", "notSynced", "deviceOnly")), checkedAt: short })),
  error: nullable(string(100_000)),
});
const depositAddress = fields({
  address: recipient,
  memo: nullable(recipient),
  minAmount: nullable(amount),
  expiresAt: nullable(short),
});
const signingPage = fields({ page: nullable(fields({ url: string(70_000), nonce: string(128) })) });

export const NEAR_WALLET_CODECS: ReadonlyMap<string, OptionalRouteCodec> = new Map([
  [NEAR_WALLET_ROUTES.status, adminRoute(empty, status)],
  [
    NEAR_WALLET_ROUTES.create,
    adminRoute(fields({ dailyBudgetUsd: short }, { passkey: oneOf("keep", "replace") }), status),
  ],
  [NEAR_WALLET_ROUTES.setBudget, adminRoute(fields({ dailyBudgetUsd: short }), status)],
  [NEAR_WALLET_ROUTES.setAgents, adminRoute(fields({ allAgents: boolean, agentIds }), status)],
  [NEAR_WALLET_ROUTES.renewGrant, adminRoute(empty, status)],
  [NEAR_WALLET_ROUTES.freeze, adminRoute(empty, status)],
  [NEAR_WALLET_ROUTES.unfreeze, adminRoute(empty, status)],
  [NEAR_WALLET_ROUTES.deposit, adminRoute(fields({ assetId: asset }), depositAddress)],
  [NEAR_WALLET_ROUTES.saveRule, adminRoute(fields({ domain, recipients, dailyUsd: count }), status)],
  [NEAR_WALLET_ROUTES.removeRule, adminRoute(fields({ domain }), status)],
  [NEAR_WALLET_ROUTES.allowPayment, adminRoute(fields({ requestId, dailyUsd: count }), status)],
  [NEAR_WALLET_ROUTES.cancelSigning, adminRoute(empty, status)],
  [NEAR_WALLET_ROUTES.checkBackup, adminRoute(empty, status)],
  [NEAR_WALLET_ROUTES.disconnect, adminRoute(empty, status)],
  [
    NEAR_WALLET_ROUTES.signingPage,
    adminRoute(fields({ returnTo: oneOf(...NEAR_WALLET_SIGNING_RETURNS) }), signingPage),
  ],
  [
    NEAR_WALLET_ROUTES.signature,
    adminRoute(fields({ nonce: string(128), data: string(16_384) }), fields({ accepted: boolean })),
  ],
]);

export const NEAR_WALLET_SIGNING_ORIGIN = "https://nearintents.openbot.run";
export const NEAR_WALLET_SIGNING_PAGE_PATH = "/near/sign";

export function isNearWalletSigningPage(url: string, origins: readonly string[]): boolean {
  try {
    const page = new URL(url);
    return origins.includes(page.origin) && page.pathname === NEAR_WALLET_SIGNING_PAGE_PATH && page.hash.length > 1;
  } catch {
    return false;
  }
}

export function decodeNearWalletSigningPage(value: unknown): NearWalletSigningPage | null {
  if (!isDynamicRecord(value)) throw new Error("Invalid NEAR signing page response.");
  const page = value.page;
  if (page === null) return null;
  if (!isDynamicRecord(page) || typeof page.url !== "string" || typeof page.nonce !== "string")
    throw new Error("Invalid NEAR signing page response.");
  return { url: page.url, nonce: page.nonce };
}
