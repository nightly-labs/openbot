import {
  type AgentModelOption,
  type AgentProviderId,
  type CustomProviderHarness,
  type CustomProviderSummary,
  DEFAULT_CUSTOM_PROVIDER_HARNESS,
  type HostProviderAccounts,
} from "@openbot/contracts/ipc";
import { CLAUDE_API_KEY_ACCOUNT_ID } from "@openbot/contracts/team-protocol/claude-api-key-v1";
import { create } from "zustand";
import { isProviderKeyAccount } from "@/features/servers/model/provider-admin";

export interface AgentModelPickerRequest {
  serverId: string;
  provider: AgentProviderId;
  model: string | undefined;
  accountModels: readonly AgentModelOption[];
  shows: (option: AgentModelOption) => boolean;
  choose: (option: AgentModelOption) => void;
}

export const useAgentModelPicker = create<{
  request: AgentModelPickerRequest | null;
  open: (request: AgentModelPickerRequest) => void;
}>((set) => ({
  request: null,
  open: (request) => set({ request }),
}));

export type CustomEndpointIds = ReadonlyMap<string, CustomProviderHarness>;

export function customEndpointIds(providers: readonly CustomProviderSummary[] | undefined): CustomEndpointIds {
  return new Map(providers?.map((provider) => [provider.id, provider.harness ?? DEFAULT_CUSTOM_PROVIDER_HARNESS]));
}

export function isCustomEndpointModel(
  option: Pick<AgentModelOption, "provider" | "id">,
  customIds: CustomEndpointIds,
): boolean {
  const separator = option.id.indexOf("/");
  return separator > 0 && customIds.get(option.id.slice(0, separator)) === option.provider;
}

export function withAccountModels(
  options: readonly AgentModelOption[],
  accountModels: readonly AgentModelOption[],
): AgentModelOption[] {
  const listed = new Set(options.map((option) => option.id));
  return [
    ...options,
    ...accountModels.filter((option) => {
      if (listed.has(option.id)) return false;
      listed.add(option.id);
      return true;
    }),
  ];
}

export function poolAccountModels(
  host: HostProviderAccounts | null,
  provider: AgentProviderId,
  accountId: string,
): AgentModelOption[] {
  const pool = host?.pools?.find((entry) => entry.provider === provider)?.pool;
  const member = (id: string) =>
    id !== CLAUDE_API_KEY_ACCOUNT_ID && !isProviderKeyAccount(provider, id) && !pool?.leftOut.includes(id);
  if (!pool?.accountModels || !member(accountId)) return [];
  return (host?.providers.find((entry) => entry.provider === provider)?.accounts ?? []).flatMap((account) =>
    account.state === "connected" && member(account.id) ? (account.models ?? []) : [],
  );
}
