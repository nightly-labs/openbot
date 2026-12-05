import { isDynamicRecord } from "../runtime-values";

export const PROVIDER_ACCOUNTS_EVENTS_CAPABILITY = "provider-accounts-events-v1";

export type ProviderAccountsEvent = { type: "provider-accounts-changed" };

export function providerAccountsEvent(value: unknown): ProviderAccountsEvent | null {
  if (!isDynamicRecord(value) || value.type !== "provider-accounts-changed") return null;
  return { type: "provider-accounts-changed" };
}
