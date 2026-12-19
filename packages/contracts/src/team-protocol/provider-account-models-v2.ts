import { adminRoute, empty, fields, list, type OptionalRouteCodec, string } from "./admin-wire";
import { PROVIDER_ACCOUNT_MODELS_LIMIT, providerAccountModelWire } from "./provider-account-models-v1";
import { PROVIDER_ACCOUNT_ID } from "./provider-accounts-v1";
import { PROVIDER_MANY_ACCOUNTS_V2_LIMIT } from "./provider-many-accounts-v2";

export const PROVIDER_ACCOUNT_MODELS_V2_CAPABILITY = "provider-account-models-v2";
export const PROVIDER_ACCOUNT_MODELS_V2_ROUTE = "/v1/admin/providers/accounts/models/v2";

const account = fields(
  { accountId: PROVIDER_ACCOUNT_ID, models: list(providerAccountModelWire, PROVIDER_ACCOUNT_MODELS_LIMIT) },
  { listedModelIds: list(string(160), PROVIDER_ACCOUNT_MODELS_LIMIT) },
);
const provider = fields({ provider: string(64), accounts: list(account, PROVIDER_MANY_ACCOUNTS_V2_LIMIT) });

export const PROVIDER_ACCOUNT_MODELS_V2_CODECS: ReadonlyMap<string, OptionalRouteCodec> = new Map([
  [PROVIDER_ACCOUNT_MODELS_V2_ROUTE, adminRoute(empty, fields({ providers: list(provider, 64) }))],
]);
