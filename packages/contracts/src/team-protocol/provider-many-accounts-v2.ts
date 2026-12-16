import type { AdminDecoder } from "./admin-wire";
import {
  PROVIDER_FROZEN_ACCOUNTS_LIMIT,
  PROVIDER_MANY_ACCOUNTS_CAPABILITY,
  PROVIDER_MANY_ACCOUNTS_LIMIT,
  providerAccountListCodec,
} from "./provider-many-accounts-v1";

export const PROVIDER_MANY_ACCOUNTS_V2_CAPABILITY = "provider-many-accounts-v2";
export const PROVIDER_MANY_ACCOUNTS_V2_LIMIT = 100;

const MANY_ACCOUNTS_V2 = providerAccountListCodec(PROVIDER_MANY_ACCOUNTS_V2_LIMIT);

export function providerManyAccountsV2Response(path: string): AdminDecoder | null {
  return MANY_ACCOUNTS_V2.response(path);
}

export function providerManyAccountsV2Request(path: string): AdminDecoder | null {
  return MANY_ACCOUNTS_V2.request(path);
}

type ProviderAccountListCapability =
  | typeof PROVIDER_MANY_ACCOUNTS_CAPABILITY
  | typeof PROVIDER_MANY_ACCOUNTS_V2_CAPABILITY;

export function peerProviderAccountLimit(supports: (capability: ProviderAccountListCapability) => boolean) {
  if (supports(PROVIDER_MANY_ACCOUNTS_V2_CAPABILITY)) return PROVIDER_MANY_ACCOUNTS_V2_LIMIT;
  if (supports(PROVIDER_MANY_ACCOUNTS_CAPABILITY)) return PROVIDER_MANY_ACCOUNTS_LIMIT;
  return PROVIDER_FROZEN_ACCOUNTS_LIMIT;
}
