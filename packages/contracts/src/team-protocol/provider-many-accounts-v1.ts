import { type AdminDecoder, boolean, count, fields, identifier, list, nullable, string } from "./admin-wire";
import {
  PROVIDER_ACCOUNT_MODELS_LIMIT,
  PROVIDER_ACCOUNT_MODELS_ROUTES,
  providerAccountModelWire,
} from "./provider-account-models-v1";
import { PROVIDER_ACCOUNT_POOL_ROUTES } from "./provider-account-pool-v1";
import { PROVIDER_ACCOUNT_ID, PROVIDER_ACCOUNTS_ROUTES, providerAccountWire } from "./provider-accounts-v1";
import { PROVIDER_USAGE_RESET_ROUTES } from "./provider-usage-reset-v1";
import { teamRoutePathname } from "./route-pathname";

export const PROVIDER_MANY_ACCOUNTS_CAPABILITY = "provider-many-accounts-v1";
export const PROVIDER_MANY_ACCOUNTS_LIMIT = 20;
export const PROVIDER_FROZEN_ACCOUNTS_LIMIT = 10;

const PROVIDER_LIMIT = 64;
const AGENT_LIMIT = 10_000;
const provider = string(PROVIDER_LIMIT);

export interface ProviderAccountListCodec {
  response(path: string): AdminDecoder | null;
  request(path: string): AdminDecoder | null;
}

function pathname(path: string): string {
  return teamRoutePathname(path);
}

export function providerAccountListCodec(accountLimit: number): ProviderAccountListCodec {
  const leftOut = list(PROVIDER_ACCOUNT_ID, accountLimit);
  const responses: ReadonlyMap<string, AdminDecoder> = new Map([
    [
      PROVIDER_ACCOUNTS_ROUTES.list,
      fields({
        providers: list(fields({ provider, accounts: list(providerAccountWire, accountLimit) }), PROVIDER_LIMIT),
        agents: list(fields({ agentId: identifier, accountId: PROVIDER_ACCOUNT_ID }), AGENT_LIMIT),
      }),
    ],
    [
      PROVIDER_ACCOUNT_MODELS_ROUTES.list,
      fields({
        providers: list(
          fields({
            provider,
            accounts: list(
              fields({
                accountId: PROVIDER_ACCOUNT_ID,
                models: list(providerAccountModelWire, PROVIDER_ACCOUNT_MODELS_LIMIT),
              }),
              accountLimit,
            ),
          }),
          PROVIDER_LIMIT,
        ),
      }),
    ],
    [
      PROVIDER_ACCOUNT_POOL_ROUTES.list,
      fields({ pools: list(fields({ provider, leftOut, inUse: nullable(PROVIDER_ACCOUNT_ID) }), PROVIDER_LIMIT) }),
    ],
    [
      PROVIDER_USAGE_RESET_ROUTES.list,
      fields({ accounts: list(fields({ provider, accountId: PROVIDER_ACCOUNT_ID, available: count }), accountLimit) }),
    ],
  ]);
  const requests: ReadonlyMap<string, AdminDecoder> = new Map([
    [PROVIDER_ACCOUNT_POOL_ROUTES.update, fields({ provider, enabled: boolean, leftOut })],
  ]);
  return {
    response: (path) => responses.get(pathname(path)) ?? null,
    request: (path) => requests.get(pathname(path)) ?? null,
  };
}

const MANY_ACCOUNTS = providerAccountListCodec(PROVIDER_MANY_ACCOUNTS_LIMIT);

export function providerManyAccountsResponse(path: string): AdminDecoder | null {
  return MANY_ACCOUNTS.response(path);
}

export function providerManyAccountsRequest(path: string): AdminDecoder | null {
  return MANY_ACCOUNTS.request(path);
}
