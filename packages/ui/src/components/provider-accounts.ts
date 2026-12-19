import { agentProviderDescriptor, isAgentProvider } from "@openbot/contracts/agent-providers";
import {
  type AgentProviderId,
  type ClientAgentModelOption,
  DEFAULT_PROVIDER_ACCOUNT_ID,
  type ProviderAccountPoolStrategy,
  type ProviderAccountStatus,
  type ProviderUsageResetOutcome,
  type ProviderUsageResets,
} from "@openbot/contracts/ipc";
import { CLAUDE_API_KEY_ACCOUNT_ID } from "@openbot/contracts/team-protocol/claude-api-key-v1";
import type { AppTranslate } from "@openbot/i18n";

export interface ProviderPickerAccount extends ProviderAccountStatus {
  usedBy?: readonly string[] | undefined;
}

export interface ProviderAccountActions {
  connect: (provider: AgentProviderId, accountId: string | null) => Promise<void>;
  connectKey?: ((provider: AgentProviderId, accountId: string | null, key: string) => Promise<void>) | undefined;
  connectWithCode?: ((provider: AgentProviderId, accountId: string | null) => Promise<void>) | undefined;
  showSignInPage?: ((provider: AgentProviderId, accountId: string) => Promise<void>) | undefined;
  pasteCodeSignIn?: boolean | undefined;
  antigravityCodeSignIn?: boolean | undefined;
  cancel: (provider: AgentProviderId, accountId: string) => Promise<void>;
  rename: (provider: AgentProviderId, accountId: string, label: string | null) => Promise<void>;
  remove: (provider: AgentProviderId, accountId: string) => Promise<void>;
  usageResets?: ((provider: AgentProviderId) => Promise<readonly ProviderUsageResets[]>) | undefined;
  resetUsage?: ((provider: AgentProviderId, accountId: string) => Promise<ProviderUsageResetOutcome>) | undefined;
  signOut?: ((provider: AgentProviderId) => Promise<void>) | undefined;
  signOutKeepsAccounts?: boolean | undefined;
  setPool?:
    | ((
        provider: AgentProviderId,
        enabled: boolean,
        leftOut: readonly string[],
        strategy?: ProviderAccountPoolStrategy,
      ) => Promise<void>)
    | undefined;
  poolStrategy?: boolean | undefined;
  setLiveVoiceAccount?: ((accountId: string | null) => Promise<void>) | undefined;
  maxAccounts?: number | undefined;
  local?: boolean | undefined;
  apiKeyAccounts?: boolean | undefined;
}

export function providerAccountName(
  t: AppTranslate,
  accounts: readonly Pick<ProviderAccountStatus, "id" | "label" | "email" | "usesApiKey">[],
  accountId: string,
): string {
  const index = Math.max(
    0,
    accounts.findIndex((account) => account.id === accountId),
  );
  const account = accounts[index];
  const sharesEmail = account !== undefined && accounts.some((other) => other !== account && sameEmail(other, account));
  return (
    account?.label ||
    (sharesEmail ? null : account?.email) ||
    (account && usesKey(account) ? keyAccountName(t, accounts, account) : null) ||
    t("provider.account.numbered", { number: index + 1 })
  );
}

function usesKey(account: Pick<ProviderAccountStatus, "id" | "usesApiKey">): boolean {
  return Boolean(account.usesApiKey) || isApiKeyAccount(account.id);
}

function keyAccountName(
  t: AppTranslate,
  accounts: readonly Pick<ProviderAccountStatus, "id" | "usesApiKey">[],
  account: Pick<ProviderAccountStatus, "id" | "usesApiKey">,
): string {
  const keyAccounts = accounts.filter(usesKey);
  return keyAccounts.length > 1
    ? t("provider.account.apiKeyNumbered", { number: keyAccounts.indexOf(account) + 1 })
    : t("provider.account.apiKey");
}

export function earlierAccountWithSameEmail<Account extends Pick<ProviderAccountStatus, "id" | "email">>(
  accounts: readonly Account[],
  accountId: string,
): Account | undefined {
  const index = accounts.findIndex((account) => account.id === accountId);
  const account = accounts[index];
  return account && accounts.slice(0, index).find((other) => sameEmail(other, account));
}

function sameEmail(first: Pick<ProviderAccountStatus, "email">, second: Pick<ProviderAccountStatus, "email">): boolean {
  const email = first.email?.trim().toLowerCase();
  return Boolean(email) && email === second.email?.trim().toLowerCase();
}

export function isAgentAccount(agentAccountId: string | undefined | null, accountId: string): boolean {
  return (agentAccountId || DEFAULT_PROVIDER_ACCOUNT_ID) === accountId;
}

export function isApiKeyAccount(accountId: string, provider?: string): boolean {
  return (
    accountId === CLAUDE_API_KEY_ACCOUNT_ID || (provider !== undefined && isProviderKeyAccount(provider, accountId))
  );
}

export function hasKeyAccounts(provider: string): boolean {
  return isAgentProvider(provider) && agentProviderDescriptor(provider).accountSignIn === "key";
}

export function accountCodeSignInOffered(provider: string, actions: ProviderAccountActions | undefined): boolean {
  if (!actions?.connectWithCode || !isAgentProvider(provider)) return false;
  const descriptor = agentProviderDescriptor(provider);
  const codeSignIn = descriptor.accountCodeSignIn;
  return (
    codeSignIn === "device" ||
    (codeSignIn === "paste" && actions.pasteCodeSignIn === true) ||
    (provider === "antigravity" && actions.antigravityCodeSignIn === true) ||
    (descriptor.localCodeSignIn === "paste" && actions.local === true && actions.pasteCodeSignIn === true)
  );
}

export function accountSignInLinkOffered(provider: string, actions: ProviderAccountActions | undefined): boolean {
  return (
    actions?.showSignInPage !== undefined &&
    isAgentProvider(provider) &&
    agentProviderDescriptor(provider).windowsCodeSignIn === "link"
  );
}

export function accountApiKeySignInOffered(provider: string, actions: ProviderAccountActions | undefined): boolean {
  return (
    Boolean(actions?.connectKey && actions.apiKeyAccounts) &&
    isAgentProvider(provider) &&
    agentProviderDescriptor(provider).accountApiKeySignIn === true
  );
}

export function isProviderKeyAccount(provider: string, accountId: string): boolean {
  return accountId !== DEFAULT_PROVIDER_ACCOUNT_ID && hasKeyAccounts(provider);
}

export function findModelOption(
  options: readonly ClientAgentModelOption[],
  providers: readonly { id: string; accounts?: readonly ProviderAccountStatus[] | undefined }[] | undefined,
  provider: string,
  model: string,
): ClientAgentModelOption | undefined {
  return (
    options.find((option) => option.provider === provider && option.id === model) ??
    providers
      ?.find((status) => status.id === provider)
      ?.accounts?.flatMap((account) => account.models ?? [])
      .find((option) => option.id === model)
  );
}
